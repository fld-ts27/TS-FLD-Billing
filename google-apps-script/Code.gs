/**
 * TS-FLD Billing System — Google Apps Script Backend (Code.gs)
 * Executes strictly under the designated central Google account owner.
 * Members never need to sign in to personal Google accounts.
 */

const TIMEZONE = 'Asia/Bangkok';
const CURRENCY = 'THB';
const ROOT_FOLDER_NAME = 'TS-FLD Billing System';
const PROOFS_FOLDER_NAME = 'Payment Proofs';
const QR_FOLDER_NAME = 'Official QR Codes';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const ADMIN_SESSION_TTL_SEC = 60 * 60 * 8; // 8 hours
const MEMBER_SESSION_TTL_SEC = 60 * 60 * 12; // 12 hours

const SHEETS = {
  MEMBERS: 'Members',
  BILLS: 'Bills',
  ASSIGNMENTS: 'Bill Assignments',
  TRANSACTIONS: 'Transactions',
  SETTINGS: 'Settings',
  LOGS: 'Activity Logs',
};

const HEADERS = {
  [SHEETS.MEMBERS]: ['Member ID', 'Nickname', 'Status', 'Date Added'],
  [SHEETS.BILLS]: ['Bill ID', 'Bill Name (English)', 'Bill Name (Thai)', 'Billing Period', 'Description', 'Required Amount', 'Due Date', 'Status'],
  [SHEETS.ASSIGNMENTS]: ['Assignment ID', 'Bill ID', 'Member ID', 'Required Amount', 'Verified Amount Paid', 'Outstanding Balance', 'Payment Status'],
  [SHEETS.TRANSACTIONS]: [
    'Transaction ID', 'Date', 'Time', 'Member ID', 'Member Nickname', 'Bill ID', 'Bill Type',
    'Billing Period', 'Required Amount', 'Amount Paid', 'Payment Method', 'Proof of Payment File ID',
    'Proof of Payment URL', 'Verification Status', 'Verified By', 'Verification Date', 'Rejection Reason', 'Remarks', 'Submission Key'
  ],
  [SHEETS.SETTINGS]: ['Key', 'Value'],
  [SHEETS.LOGS]: ['Log ID', 'Date and Time', 'Action', 'Authorized User', 'Reference ID', 'Description'],
};

function doGet(e) {
  const page = e && e.parameter && e.parameter.page === 'admin' ? 'admin' : 'member';
  const template = HtmlService.createTemplateFromFile('Index');
  template.initialView = page;
  return template.evaluate()
    .setTitle('TS-FLD Billing System')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Run this function once manually from the Apps Script editor to initialize
 * the Google Sheet tabs, default settings, and private Google Drive folders.
 */
function setupSystem() {
  const props = PropertiesService.getScriptProperties();
  let ssId = props.getProperty('SPREADSHEET_ID');
  let ss = null;

  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (err) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('TS-FLD Billing System Database');
    ss.setSpreadsheetTimeZone(TIMEZONE);
    ssId = ss.getId();
    props.setProperty('SPREADSHEET_ID', ssId);
  }

  Object.keys(HEADERS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
    }
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });

  // Remove default empty Sheet1 if present
  const defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1) {
    ss.deleteSheet(defaultSheet);
  }

  // Initialize Drive folders
  const rootFolder = getOrCreateFolder_(props, 'ROOT_FOLDER_ID', ROOT_FOLDER_NAME, null);
  const proofsFolder = getOrCreateFolder_(props, 'PROOFS_FOLDER_ID', PROOFS_FOLDER_NAME, rootFolder);
  const qrFolder = getOrCreateFolder_(props, 'QR_FOLDER_ID', QR_FOLDER_NAME, rootFolder);

  // Move spreadsheet into root folder (best effort)
  try {
    DriveApp.getFileById(ssId).moveTo(rootFolder);
  } catch (err) { /* ignore if already moved */ }

  // Seed default Settings rows if empty
  const settingsSheet = ss.getSheetByName(SHEETS.SETTINGS);
  if (settingsSheet.getLastRow() <= 1) {
    const defaults = [
      ['Department Name', 'TS-FLD Billing System'],
      ['Bank Name', 'Kasikornbank (KBank)'],
      ['Bank Code', 'KBANK'],
      ['Account Holder', 'REPLACE_WITH_ACCOUNT_HOLDER'],
      ['Bank Account Number', '000-0-00000-0'],
      ['QR Code File ID', ''],
      ['Currency', CURRENCY],
      ['Default Language', 'en'],
      ['Time Zone', TIMEZONE],
      ['Access Code Enabled', 'false'],
      ['Spreadsheet URL', ss.getUrl()],
      ['Drive Proofs Folder URL', proofsFolder.getUrl()],
      ['Admin Email', Session.getEffectiveUser().getEmail() || ''],
    ];
    settingsSheet.getRange(2, 1, defaults.length, 2).setValues(defaults);
  }

  // Seed sample placeholder bill/member only if completely empty
  const memSheet = ss.getSheetByName(SHEETS.MEMBERS);
  if (memSheet.getLastRow() <= 1) {
    const today = formatDateBangkok_();
    memSheet.appendRow(['MEM-001', 'SampleMember', 'active', today]);
  }

  logActivity_(ss, 'SYSTEM_INITIALIZED', 'Owner', 'SETUP', 'Initialized spreadsheet tabs and private Google Drive folder hierarchy.');

  return {
    spreadsheetId: ssId,
    spreadsheetUrl: ss.getUrl(),
    rootFolderUrl: rootFolder.getUrl(),
    proofsFolderUrl: proofsFolder.getUrl(),
    qrFolderId: qrFolder.getId(),
  };
}

function getOrCreateFolder_(props, propKey, folderName, parentFolder) {
  const existingId = props.getProperty(propKey);
  if (existingId) {
    try { return DriveApp.getFolderById(existingId); } catch (err) { /* recreate */ }
  }
  const folder = parentFolder ? parentFolder.createFolder(folderName) : DriveApp.createFolder(folderName);
  folder.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  props.setProperty(propKey, folder.getId());
  return folder;
}

function getSpreadsheet_() {
  const ssId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!ssId) throw new Error('System not initialized. Please run setupSystem() first.');
  return SpreadsheetApp.openById(ssId);
}

function getOrCreateProofSubFolder_(billCategory, dateStr) {
  const props = PropertiesService.getScriptProperties();
  const proofsRoot = DriveApp.getFolderById(props.getProperty('PROOFS_FOLDER_ID'));
  const parts = dateStr.split('-');
  const year = parts[0] || String(new Date().getFullYear());
  const month = parts[1] || '01';
  const safeBill = sanitizeSegment_(billCategory);

  const yearFolder = findOrCreateChildFolder_(proofsRoot, year);
  const monthFolder = findOrCreateChildFolder_(yearFolder, month);
  return findOrCreateChildFolder_(monthFolder, safeBill);
}

function findOrCreateChildFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  const created = parent.createFolder(name);
  created.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  return created;
}

function formatDateBangkok_() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
}

function formatTimeBangkok_() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'HH:mm:ss');
}

function formatDateTimeBangkok_() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss') + ' ICT';
}

function sanitizeText_(value, maxLen) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen || 300);
}

function sanitizeSegment_(value) {
  return String(value || 'Bill')
    .replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'Bill';
}

function neutralizeFormula_(value) {
  const s = String(value == null ? '' : value);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function checkRateLimit_(bucket, maxCount, windowSec) {
  const cache = CacheService.getScriptCache();
  const key = 'rl_' + bucket;
  const current = Number(cache.get(key) || '0');
  if (current >= maxCount) return false;
  cache.put(key, String(current + 1), windowSec);
  return true;
}

function sha256Hex_(input) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    const v = b < 0 ? b + 256 : b;
    return ('0' + v.toString(16)).slice(-2);
  }).join('');
}

function timingSafeEquals_(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function createSessionToken_(role, label) {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const ttl = role === 'admin' ? ADMIN_SESSION_TTL_SEC : MEMBER_SESSION_TTL_SEC;
  CacheService.getScriptCache().put('sess_' + token, JSON.stringify({ role: role, label: label }), ttl);
  return token;
}

function requireAdmin_(token) {
  if (!token) throw new Error('Administrator authentication required.');
  const raw = CacheService.getScriptCache().get('sess_' + token);
  if (!raw) throw new Error('Session expired. Please sign in again.');
  const parsed = JSON.parse(raw);
  if (parsed.role !== 'admin') throw new Error('Unauthorized access.');
  return parsed;
}

function readTable_(ss, sheetName) {
  const sh = ss.getSheetByName(sheetName);
  if (!sh || sh.getLastRow() <= 1) return [];
  const data = sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
  return data;
}

function readSettingsMap_(ss) {
  const rows = readTable_(ss, SHEETS.SETTINGS);
  const map = {};
  rows.forEach(function (r) {
    if (r[0]) map[String(r[0])] = String(r[1] == null ? '' : r[1]);
  });
  return map;
}

function upsertSetting_(ss, key, value) {
  const sh = ss.getSheetByName(SHEETS.SETTINGS);
  const last = sh.getLastRow();
  if (last >= 2) {
    const keys = sh.getRange(2, 1, last - 1, 1).getValues();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === key) {
        sh.getRange(i + 2, 2).setValue(neutralizeFormula_(value));
        return;
      }
    }
  }
  sh.appendRow([key, neutralizeFormula_(value)]);
}

function logActivity_(ss, action, user, refId, description) {
  const sh = ss.getSheetByName(SHEETS.LOGS);
  const logId = 'LOG-' + ('0000' + sh.getLastRow()).slice(-4);
  sh.appendRow([
    logId,
    formatDateTimeBangkok_(),
    sanitizeText_(action, 80),
    sanitizeText_(user, 100),
    sanitizeText_(refId, 80),
    neutralizeFormula_(sanitizeText_(description, 500)),
  ]);
}

function parseBase64Image_(dataUrl) {
  const allowed = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  const match = String(dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);
  if (!match) throw new Error('Only JPG, JPEG, PNG, or WebP images are supported.');
  const mime = match[1].toLowerCase();
  const bytes = Utilities.base64Decode(match[2]);
  if (bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) {
    throw new Error('Image size must be between 1 byte and 5 MB.');
  }
  return { mime: mime, ext: allowed[mime] || 'jpg', bytes: bytes };
}

function recalculateAssignment_(ss, billId, memberId) {
  const asnSheet = ss.getSheetByName(SHEETS.ASSIGNMENTS);
  const asnRows = readTable_(ss, SHEETS.ASSIGNMENTS);
  const txnRows = readTable_(ss, SHEETS.TRANSACTIONS);

  let verified = 0;
  let pendingCount = 0;
  txnRows.forEach(function (t) {
    if (String(t[5]) === billId && String(t[3]) === memberId) {
      const st = String(t[13]);
      if (st === 'verified') verified += Number(t[9] || 0);
      if (st === 'pending_verification') pendingCount += 1;
    }
  });

  for (let i = 0; i < asnRows.length; i++) {
    if (String(asnRows[i][1]) === billId && String(asnRows[i][2]) === memberId) {
      const required = Number(asnRows[i][3] || 0);
      const roundedVerified = Math.round(verified * 100) / 100;
      const balance = Math.max(0, Math.round((required - roundedVerified) * 100) / 100);
      let status = 'unpaid';
      if (roundedVerified >= required && required > 0) status = 'paid';
      else if (pendingCount > 0) status = 'pending_verification';
      else if (roundedVerified > 0) status = 'partially_paid';

      asnSheet.getRange(i + 2, 5, 1, 3).setValues([[roundedVerified, balance, status]]);
      return;
    }
  }
}

/* ================= PUBLIC API ================= */

function getPublicDashboard(billIdFilter, periodFilter) {
  const ss = getSpreadsheet_();
  const settings = readSettingsMap_(ss);
  const members = readTable_(ss, SHEETS.MEMBERS)
    .filter(function (r) { return String(r[2]) === 'active'; })
    .map(function (r) { return { id: String(r[0]), nickname: String(r[1]), status: String(r[2]), dateAdded: String(r[3]) }; });

  const bills = readTable_(ss, SHEETS.BILLS)
    .filter(function (r) { return String(r[7]) !== 'archived'; })
    .map(function (r) {
      return {
        id: String(r[0]), nameEn: String(r[1]), nameTh: String(r[2]), billingPeriod: String(r[3]),
        description: String(r[4]), requiredAmount: Number(r[5] || 0), dueDate: String(r[6]), status: String(r[7])
      };
    });

  const billMap = {};
  bills.forEach(function (b) { billMap[b.id] = b; });
  const memberMap = {};
  members.forEach(function (m) { memberMap[m.id] = m; });

  const matchingBillIds = {};
  bills.forEach(function (b) {
    if (billIdFilter && billIdFilter !== 'all' && b.id !== billIdFilter) return;
    if (periodFilter && periodFilter !== 'all' && b.billingPeriod !== periodFilter) return;
    matchingBillIds[b.id] = true;
  });

  const txns = readTable_(ss, SHEETS.TRANSACTIONS);
  const rows = [];
  readTable_(ss, SHEETS.ASSIGNMENTS).forEach(function (a) {
    const bId = String(a[1]);
    const mId = String(a[2]);
    if (!matchingBillIds[bId] || !memberMap[mId]) return;
    const pendingCount = txns.filter(function (t) {
      return String(t[5]) === bId && String(t[3]) === mId && String(t[13]) === 'pending_verification';
    }).length;
    rows.push({
      assignmentId: String(a[0]), billId: bId, billNameEn: billMap[bId].nameEn, billNameTh: billMap[bId].nameTh,
      billingPeriod: billMap[bId].billingPeriod, memberId: mId, nickname: memberMap[mId].nickname,
      requiredAmount: Number(a[3] || 0), verifiedAmountPaid: Number(a[4] || 0),
      outstandingBalance: Number(a[5] || 0), paymentStatus: String(a[6] || 'unpaid'), pendingCount: pendingCount
    });
  });

  const totalExpected = rows.reduce(function (s, r) { return s + r.requiredAmount; }, 0);
  const totalVerified = rows.reduce(function (s, r) { return s + r.verifiedAmountPaid; }, 0);
  const totalOutstanding = rows.reduce(function (s, r) { return s + r.outstandingBalance; }, 0);
  const paidCount = rows.filter(function (r) { return r.paymentStatus === 'paid'; }).length;
  const unpaidCount = rows.filter(function (r) { return r.paymentStatus === 'unpaid'; }).length;
  const pendingCount = rows.reduce(function (s, r) { return s + r.pendingCount; }, 0);
  const partialCount = rows.filter(function (r) { return r.paymentStatus === 'partially_paid'; }).length;

  let qrDataUrl = '';
  if (settings['QR Code File ID']) {
    try {
      const f = DriveApp.getFileById(settings['QR Code File ID']);
      qrDataUrl = 'data:' + f.getMimeType() + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes());
    } catch (err) { qrDataUrl = ''; }
  }

  return {
    summary: {
      totalMembers: members.length,
      totalExpected: Math.round(totalExpected * 100) / 100,
      totalVerified: Math.round(totalVerified * 100) / 100,
      totalOutstanding: Math.round(totalOutstanding * 100) / 100,
      paidCount: paidCount, unpaidCount: unpaidCount, pendingCount: pendingCount, partialCount: partialCount,
      collectionPercent: totalExpected > 0 ? Math.round((totalVerified / totalExpected) * 1000) / 10 : 0
    },
    rows: rows,
    bills: bills,
    members: members,
    settings: {
      departmentName: settings['Department Name'] || 'TS-FLD Billing System',
      bankName: settings['Bank Name'] || '',
      accountHolder: settings['Account Holder'] || '',
      bankAccountNumber: settings['Bank Account Number'] || '',
      qrDataUrl: qrDataUrl,
      currency: settings['Currency'] || CURRENCY,
      defaultLanguage: settings['Default Language'] || 'en',
      timezone: settings['Time Zone'] || TIMEZONE,
    }
  };
}

function submitPayment(payload) {
  if (!checkRateLimit_('submit', 30, 60)) {
    throw new Error('Too many submissions. Please wait a minute and try again.');
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('System is busy processing another payment. Please retry.');
  }
  try {
    const ss = getSpreadsheet_();
    const submissionKey = sanitizeText_(payload.clientSubmissionId, 120);
    const txnSheet = ss.getSheetByName(SHEETS.TRANSACTIONS);
    const existingTxns = readTable_(ss, SHEETS.TRANSACTIONS);
    for (let i = 0; i < existingTxns.length; i++) {
      if (submissionKey && String(existingTxns[i][18]) === submissionKey) {
        return { id: String(existingTxns[i][0]), deduplicated: true };
      }
    }

    const billId = sanitizeText_(payload.billId, 64);
    const memberId = sanitizeText_(payload.memberId, 64);
    const amountPaid = Number(payload.amountPaid);
    if (!isFinite(amountPaid) || amountPaid <= 0) throw new Error('Invalid payment amount.');
    const method = payload.paymentMethod === 'cash' ? 'cash' : 'bank_transfer';

    const billRow = readTable_(ss, SHEETS.BILLS).find(function (r) { return String(r[0]) === billId && String(r[7]) === 'active'; });
    const memberRow = readTable_(ss, SHEETS.MEMBERS).find(function (r) { return String(r[0]) === memberId && String(r[2]) === 'active'; });
    if (!billRow || !memberRow) throw new Error('Bill or member not found.');

    const dateStr = formatDateBangkok_();
    const timeStr = formatTimeBangkok_();
    const seq = ('000' + txnSheet.getLastRow()).slice(-3);
    const txnId = 'TXN-' + dateStr.replace(/-/g, '') + '-' + seq;

    const img = parseBase64Image_(payload.proofImageBase64);
    const folder = getOrCreateProofSubFolder_(String(billRow[1]), dateStr);
    const fileName = dateStr + '_' + sanitizeSegment_(String(billRow[1])) + '_' + sanitizeSegment_(String(memberRow[1])) + '_' + txnId + '.' + img.ext;
    const blob = Utilities.newBlob(img.bytes, img.mime, fileName);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);

    txnSheet.appendRow([
      txnId, dateStr, timeStr, memberId, neutralizeFormula_(String(memberRow[1])), billId,
      neutralizeFormula_(String(billRow[1])), String(billRow[3]), Number(billRow[5] || 0),
      Math.round(amountPaid * 100) / 100, method, file.getId(), file.getUrl(),
      'pending_verification', '', '', '', neutralizeFormula_(sanitizeText_(payload.remarks, 400)), submissionKey
    ]);

    recalculateAssignment_(ss, billId, memberId);
    logActivity_(ss, 'PAYMENT_SUBMITTED', 'Member:' + memberRow[1], txnId, 'Submitted ฿' + amountPaid.toFixed(2) + ' (' + method + ')');
    return { id: txnId, date: dateStr, time: timeStr, deduplicated: false };
  } finally {
    lock.releaseLock();
  }
}

function lookupPaymentStatus(referenceId, nickname) {
  const ss = getSpreadsheet_();
  const refQ = sanitizeText_(referenceId, 80).toUpperCase();
  const nickQ = sanitizeText_(nickname, 80).toLowerCase();
  if (!refQ && !nickQ) return [];

  return readTable_(ss, SHEETS.TRANSACTIONS)
    .filter(function (t) {
      if (refQ && String(t[0]).toUpperCase().indexOf(refQ) === -1) return false;
      if (nickQ && String(t[4]).toLowerCase() !== nickQ) return false;
      return true;
    })
    .map(function (t) {
      return {
        id: String(t[0]), date: String(t[1]), time: String(t[2]), memberNickname: String(t[4]),
        billType: String(t[6]), billingPeriod: String(t[7]), amountPaid: Number(t[9] || 0),
        paymentMethod: String(t[10]), verificationStatus: String(t[13]), rejectionReason: String(t[16] || '')
      };
    });
}

/* ================= ADMIN AUTH & API ================= */

function getAdminAuthStatus() {
  const props = PropertiesService.getScriptProperties();
  return { needsSetup: !props.getProperty('ADMIN_PASSWORD_HASH') };
}

function adminSetup(password, label) {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('ADMIN_PASSWORD_HASH')) throw new Error('Administrator password is already set.');
  if (!password || String(password).length < 8) throw new Error('Password must be at least 8 characters.');
  const salt = Utilities.getUuid();
  props.setProperty('ADMIN_SALT', salt);
  props.setProperty('ADMIN_PASSWORD_HASH', sha256Hex_(salt + ':' + String(password)));
  props.setProperty('ADMIN_LABEL', sanitizeText_(label || 'Department Admin', 60));
  return { token: createSessionToken_('admin', sanitizeText_(label || 'Department Admin', 60)) };
}

function adminLogin(password) {
  if (!checkRateLimit_('admin_login', 10, 60)) throw new Error('Too many login attempts. Please wait.');
  const props = PropertiesService.getScriptProperties();
  const salt = props.getProperty('ADMIN_SALT');
  const expected = props.getProperty('ADMIN_PASSWORD_HASH');
  if (!salt || !expected) throw new Error('Administrator account not set up yet.');
  const actual = sha256Hex_(salt + ':' + String(password || ''));
  if (!timingSafeEquals_(actual, expected)) throw new Error('Invalid administrator password.');
  return { token: createSessionToken_('admin', props.getProperty('ADMIN_LABEL') || 'Admin') };
}

function adminGetOverview(token) {
  requireAdmin_(token);
  const ss = getSpreadsheet_();
  return {
    settings: readSettingsMap_(ss),
    members: readTable_(ss, SHEETS.MEMBERS),
    bills: readTable_(ss, SHEETS.BILLS),
    transactions: readTable_(ss, SHEETS.TRANSACTIONS),
    logs: readTable_(ss, SHEETS.LOGS),
  };
}

function adminGetProofDataUrl(token, fileId) {
  requireAdmin_(token);
  const f = DriveApp.getFileById(sanitizeText_(fileId, 120));
  return 'data:' + f.getMimeType() + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes());
}

function adminVerifyTransaction(token, txnId, action, rejectionReason) {
  const session = requireAdmin_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = getSpreadsheet_();
    const sh = ss.getSheetByName(SHEETS.TRANSACTIONS);
    const rows = readTable_(ss, SHEETS.TRANSACTIONS);
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0]) === txnId) {
        if (action === 'reject' && !sanitizeText_(rejectionReason, 400)) {
          throw new Error('Rejection reason is required.');
        }
        const status = action === 'verify' ? 'verified' : 'rejected';
        sh.getRange(i + 2, 14, 1, 4).setValues([[
          status, session.label, formatDateTimeBangkok_(),
          action === 'reject' ? neutralizeFormula_(sanitizeText_(rejectionReason, 400)) : ''
        ]]);
        recalculateAssignment_(ss, String(rows[i][5]), String(rows[i][3]));
        logActivity_(ss, action === 'verify' ? 'PAYMENT_VERIFIED' : 'PAYMENT_REJECTED', session.label, txnId, action + ' payment');
        return { ok: true };
      }
    }
    throw new Error('Transaction not found.');
  } finally {
    lock.releaseLock();
  }
}

function adminUploadQrCode(token, qrDataUrl) {
  const session = requireAdmin_(token);
  const props = PropertiesService.getScriptProperties();
  const img = parseBase64Image_(qrDataUrl);
  const qrFolder = DriveApp.getFolderById(props.getProperty('QR_FOLDER_ID'));
  const file = qrFolder.createFile(Utilities.newBlob(img.bytes, img.mime, 'official_qr_' + Date.now() + '.' + img.ext));
  const ss = getSpreadsheet_();
  upsertSetting_(ss, 'QR Code File ID', file.getId());
  logActivity_(ss, 'QR_CODE_UPDATED', session.label, file.getId(), 'Updated official payment QR code.');
  return { ok: true, fileId: file.getId() };
}

function adminSaveBankSettings(token, bankName, accountHolder, accountNumber) {
  const session = requireAdmin_(token);
  const ss = getSpreadsheet_();
  upsertSetting_(ss, 'Bank Name', sanitizeText_(bankName, 100));
  upsertSetting_(ss, 'Account Holder', sanitizeText_(accountHolder, 120));
  upsertSetting_(ss, 'Bank Account Number', sanitizeText_(accountNumber, 60));
  logActivity_(ss, 'SETTINGS_UPDATED', session.label, 'BANK', 'Updated bank receiving account details.');
  return { ok: true };
}
