import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ActivityLogRecord,
  AdminSettings,
  BillAssignmentRecord,
  BillRecord,
  MemberRecord,
  PaymentStatus,
  PublicSettings,
  TransactionRecord,
} from '../src/types.ts';

export interface StoredFileMeta {
  id: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  relativePath: string;
  sizeBytes: number;
  createdAt: string;
}

export interface DatabaseState {
  members: MemberRecord[];
  bills: BillRecord[];
  assignments: BillAssignmentRecord[];
  transactions: TransactionRecord[];
  settings: AdminSettings & {
    qrCodeFileId: string;
    qrCodeFileName: string;
    qrCodeMimeType: string;
  };
  activityLogs: ActivityLogRecord[];
  storedFiles: Record<string, StoredFileMeta>;
  auth: {
    adminSalt: string;
    adminHash: string;
    adminLabel: string;
    accessCodeSalt: string;
    accessCodeHash: string;
  };
  counters: {
    member: number;
    bill: number;
    assignment: number;
    transaction: number;
    log: number;
  };
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const DB_FILE = path.join(DATA_DIR, 'store.json');
export const PROOFS_DIR = path.join(DATA_DIR, 'payment-proofs');
export const QR_DIR = path.join(DATA_DIR, 'qr-code');

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(PROOFS_DIR, { recursive: true });
  fs.mkdirSync(QR_DIR, { recursive: true });
}

export function getBangkokDateTime(): { date: string; time: string; year: string; month: string; iso: string } {
  const now = new Date();
  const dateFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const date = dateFmt.format(now); // YYYY-MM-DD
  const time = timeFmt.format(now); // HH:MM:SS
  const [year, month] = date.split('-');
  return { date, time, year, month, iso: `${date} ${time} ICT` };
}

export function sanitizeText(value: string, maxLen = 300): string {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeFileSegment(value: string): string {
  const cleaned = String(value ?? '')
    .replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return cleaned || 'item';
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function detectImageMime(buffer: Buffer): { mime: 'image/jpeg' | 'image/png' | 'image/webp'; ext: string } | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

export function resolveSafeSubPath(baseDir: string, relativePath: string): string | null {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, relativePath);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return resolvedTarget;
}

function createInitialState(): DatabaseState {
  const members: MemberRecord[] = [
    { id: 'MEM-001', nickname: 'Ploy', status: 'active', dateAdded: '2026-10-01' },
    { id: 'MEM-002', nickname: 'Bank', status: 'active', dateAdded: '2026-10-01' },
    { id: 'MEM-003', nickname: 'May', status: 'active', dateAdded: '2026-10-01' },
    { id: 'MEM-004', nickname: 'Ton', status: 'active', dateAdded: '2026-10-05' },
    { id: 'MEM-005', nickname: 'Fern', status: 'active', dateAdded: '2026-10-08' },
    { id: 'MEM-006', nickname: 'Ice', status: 'active', dateAdded: '2026-10-12' },
    { id: 'MEM-007', nickname: 'Nook', status: 'active', dateAdded: '2026-10-15' },
    { id: 'MEM-008', nickname: 'Beam', status: 'active', dateAdded: '2026-10-18' },
  ];

  const bills: BillRecord[] = [
    {
      id: 'BILL-001',
      nameEn: 'Electricity Bill',
      nameTh: 'ค่าไฟฟ้า',
      category: 'Electricity',
      billingPeriod: '2026-12',
      description: 'Monthly shared office electricity expense for TS-FLD room.',
      requiredAmount: 450,
      dueDate: '2026-12-30',
      status: 'active',
    },
    {
      id: 'BILL-002',
      nameEn: 'Water Bill',
      nameTh: 'ค่าน้ำประปา',
      category: 'Water',
      billingPeriod: '2026-12',
      description: 'Monthly departmental water utility bill.',
      requiredAmount: 120,
      dueDate: '2026-12-30',
      status: 'active',
    },
    {
      id: 'BILL-003',
      nameEn: 'Internet Bill',
      nameTh: 'ค่าอินเทอร์เน็ต',
      category: 'Internet',
      billingPeriod: '2026-12',
      description: 'High-speed fiber internet package shared by all members.',
      requiredAmount: 180,
      dueDate: '2026-12-28',
      status: 'active',
    },
    {
      id: 'BILL-004',
      nameEn: 'Department Fund',
      nameTh: 'เงินกองกลางแผนก',
      category: 'Department Fund',
      billingPeriod: '2026-12',
      description: 'Monthly contribution for office supplies, water filter, and team activities.',
      requiredAmount: 200,
      dueDate: '2026-12-31',
      status: 'active',
    },
    {
      id: 'BILL-005',
      nameEn: 'Food and Snacks',
      nameTh: 'ค่าอาหารและของว่าง',
      category: 'Food and Snacks',
      billingPeriod: '2026-12',
      description: 'Shared pantry snacks and coffee fund for December.',
      requiredAmount: 150,
      dueDate: '2026-12-31',
      status: 'active',
    },
  ];

  const assignments: BillAssignmentRecord[] = [];
  let assignSeq = 1;
  for (const bill of bills) {
    for (const member of members) {
      assignments.push({
        id: `ASN-${String(assignSeq++).padStart(4, '0')}`,
        billId: bill.id,
        memberId: member.id,
        requiredAmount: bill.requiredAmount,
        verifiedAmountPaid: 0,
        outstandingBalance: bill.requiredAmount,
        paymentStatus: 'unpaid',
      });
    }
  }

  const transactions: TransactionRecord[] = [
    {
      id: 'TXN-20261220-001',
      date: '2026-12-20',
      time: '10:15:22',
      memberId: 'MEM-001',
      memberNickname: 'Ploy',
      billId: 'BILL-001',
      billType: 'Electricity Bill',
      billNameTh: 'ค่าไฟฟ้า',
      billingPeriod: '2026-12',
      requiredAmount: 450,
      amountPaid: 450,
      paymentMethod: 'bank_transfer',
      proofFileId: '',
      proofFileName: '',
      proofUrl: '',
      verificationStatus: 'verified',
      verifiedBy: 'Department Admin',
      verificationDate: '2026-12-20 11:05:10 ICT',
      rejectionReason: '',
      remarks: 'Initial sample verified record',
    },
    {
      id: 'TXN-20261221-002',
      date: '2026-12-21',
      time: '14:22:08',
      memberId: 'MEM-002',
      memberNickname: 'Bank',
      billId: 'BILL-001',
      billType: 'Electricity Bill',
      billNameTh: 'ค่าไฟฟ้า',
      billingPeriod: '2026-12',
      requiredAmount: 450,
      amountPaid: 450,
      paymentMethod: 'cash',
      proofFileId: '',
      proofFileName: '',
      proofUrl: '',
      verificationStatus: 'verified',
      verifiedBy: 'Department Admin',
      verificationDate: '2026-12-21 15:10:00 ICT',
      rejectionReason: '',
      remarks: 'Cash received at desk',
    },
    {
      id: 'TXN-20261222-003',
      date: '2026-12-22',
      time: '09:40:11',
      memberId: 'MEM-003',
      memberNickname: 'May',
      billId: 'BILL-001',
      billType: 'Electricity Bill',
      billNameTh: 'ค่าไฟฟ้า',
      billingPeriod: '2026-12',
      requiredAmount: 450,
      amountPaid: 250,
      paymentMethod: 'bank_transfer',
      proofFileId: '',
      proofFileName: '',
      proofUrl: '',
      verificationStatus: 'verified',
      verifiedBy: 'Department Admin',
      verificationDate: '2026-12-22 10:12:44 ICT',
      rejectionReason: '',
      remarks: 'First installment paid',
    },
    {
      id: 'TXN-20261223-004',
      date: '2026-12-23',
      time: '16:05:39',
      memberId: 'MEM-004',
      memberNickname: 'Ton',
      billId: 'BILL-001',
      billType: 'Electricity Bill',
      billNameTh: 'ค่าไฟฟ้า',
      billingPeriod: '2026-12',
      requiredAmount: 450,
      amountPaid: 450,
      paymentMethod: 'bank_transfer',
      proofFileId: '',
      proofFileName: '',
      proofUrl: '',
      verificationStatus: 'pending_verification',
      verifiedBy: '',
      verificationDate: '',
      rejectionReason: '',
      remarks: 'Transferred via mobile banking',
    },
    {
      id: 'TXN-20261222-005',
      date: '2026-12-22',
      time: '11:30:05',
      memberId: 'MEM-001',
      memberNickname: 'Ploy',
      billId: 'BILL-003',
      billType: 'Internet Bill',
      billNameTh: 'ค่าอินเทอร์เน็ต',
      billingPeriod: '2026-12',
      requiredAmount: 180,
      amountPaid: 180,
      paymentMethod: 'bank_transfer',
      proofFileId: '',
      proofFileName: '',
      proofUrl: '',
      verificationStatus: 'verified',
      verifiedBy: 'Department Admin',
      verificationDate: '2026-12-22 12:00:00 ICT',
      rejectionReason: '',
      remarks: 'Paid in full',
    },
    {
      id: 'TXN-20261223-006',
      date: '2026-12-23',
      time: '13:18:45',
      memberId: 'MEM-005',
      memberNickname: 'Fern',
      billId: 'BILL-004',
      billType: 'Department Fund',
      billNameTh: 'เงินกองกลางแผนก',
      billingPeriod: '2026-12',
      requiredAmount: 200,
      amountPaid: 200,
      paymentMethod: 'bank_transfer',
      proofFileId: '',
      proofFileName: '',
      proofUrl: '',
      verificationStatus: 'verified',
      verifiedBy: 'Department Admin',
      verificationDate: '2026-12-23 13:55:19 ICT',
      rejectionReason: '',
      remarks: 'December contribution',
    },
  ];

  const dt = getBangkokDateTime();
  const state: DatabaseState = {
    members,
    bills,
    assignments,
    transactions,
    settings: {
      departmentName: 'TS-FLD Billing System',
      bankName: 'Kasikornbank (KBank)',
      bankCode: 'KBANK',
      accountHolder: 'TS-FLD Department Fund (Placeholder)',
      bankAccountNumber: '000-0-00000-0',
      hasQrCode: false,
      qrCodeFileId: '',
      qrCodeFileName: '',
      qrCodeMimeType: '',
      qrCodeUpdatedAt: '',
      currency: 'THB',
      defaultLanguage: 'en',
      timezone: 'Asia/Bangkok',
      accessCodeEnabled: false,
      googleSheetUrl: '',
      googleDriveFolderUrl: '',
      appsScriptWebAppUrl: '',
      adminEmail: 'fld.ts27@gmail.com',
    },
    activityLogs: [
      {
        id: 'LOG-0001',
        timestamp: dt.iso,
        action: 'SYSTEM_INITIALIZED',
        authorizedUser: 'System',
        referenceId: 'INIT',
        description: 'Initialized TS-FLD Billing System database tables and starter bills.',
      },
    ],
    storedFiles: {},
    auth: {
      adminSalt: '',
      adminHash: '',
      adminLabel: 'Administrator',
      accessCodeSalt: '',
      accessCodeHash: '',
    },
    counters: {
      member: members.length,
      bill: bills.length,
      assignment: assignSeq - 1,
      transaction: transactions.length,
      log: 1,
    },
  };

  recalculateAllAssignments(state);
  return state;
}

let cachedState: DatabaseState | null = null;
const activeSubmissionIds = new Set<string>();

export function loadState(): DatabaseState {
  ensureDirs();
  if (cachedState) return cachedState;
  if (!fs.existsSync(DB_FILE)) {
    cachedState = createInitialState();
    saveState(cachedState);
    return cachedState;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf8');
  cachedState = JSON.parse(raw) as DatabaseState;
  return cachedState;
}

export function saveState(state: DatabaseState): void {
  ensureDirs();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  cachedState = state;
}

export function recalculateAssignment(state: DatabaseState, billId: string, memberId: string): void {
  const assignment = state.assignments.find((a) => a.billId === billId && a.memberId === memberId);
  if (!assignment) return;

  const related = state.transactions.filter((t) => t.billId === billId && t.memberId === memberId);
  const verifiedTotal = related
    .filter((t) => t.verificationStatus === 'verified')
    .reduce((sum, t) => sum + Number(t.amountPaid || 0), 0);
  const pendingCount = related.filter((t) => t.verificationStatus === 'pending_verification').length;

  const required = Number(assignment.requiredAmount || 0);
  const roundedVerified = Math.round(verifiedTotal * 100) / 100;
  const remaining = Math.max(0, Math.round((required - roundedVerified) * 100) / 100);

  let status: PaymentStatus = 'unpaid';
  if (roundedVerified >= required && required > 0) {
    status = 'paid';
  } else if (pendingCount > 0) {
    status = 'pending_verification';
  } else if (roundedVerified > 0) {
    status = 'partially_paid';
  } else {
    status = 'unpaid';
  }

  assignment.verifiedAmountPaid = roundedVerified;
  assignment.outstandingBalance = remaining;
  assignment.paymentStatus = status;
}

export function recalculateAllAssignments(state: DatabaseState): void {
  for (const a of state.assignments) {
    recalculateAssignment(state, a.billId, a.memberId);
  }
}

export function addActivityLog(
  state: DatabaseState,
  action: string,
  authorizedUser: string,
  referenceId: string,
  description: string
): void {
  state.counters.log += 1;
  const dt = getBangkokDateTime();
  state.activityLogs.unshift({
    id: `LOG-${String(state.counters.log).padStart(4, '0')}`,
    timestamp: dt.iso,
    action: sanitizeText(action, 80),
    authorizedUser: sanitizeText(authorizedUser, 120),
    referenceId: sanitizeText(referenceId, 80),
    description: sanitizeText(description, 500),
  });
  if (state.activityLogs.length > 500) {
    state.activityLogs.length = 500;
  }
}

export function getPublicSettings(state: DatabaseState): PublicSettings {
  const s = state.settings;
  return {
    departmentName: s.departmentName,
    bankName: s.bankName,
    bankCode: s.bankCode,
    accountHolder: s.accountHolder,
    bankAccountNumber: s.bankAccountNumber,
    hasQrCode: Boolean(s.hasQrCode && s.qrCodeFileName),
    qrCodeUpdatedAt: s.qrCodeUpdatedAt,
    currency: s.currency || 'THB',
    defaultLanguage: s.defaultLanguage || 'en',
    timezone: s.timezone || 'Asia/Bangkok',
    accessCodeEnabled: Boolean(s.accessCodeEnabled && state.auth.accessCodeHash),
  };
}

export function saveProofImage(
  state: DatabaseState,
  base64DataUrl: string,
  billCategory: string,
  nickname: string,
  transactionId: string
): { fileId: string; fileName: string; relativePath: string } {
  ensureDirs();
  const commaIdx = base64DataUrl.indexOf(',');
  const rawBase64 = commaIdx >= 0 ? base64DataUrl.slice(commaIdx + 1) : base64DataUrl;
  const buffer = Buffer.from(rawBase64, 'base64');

  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    throw new Error('Proof image must be between 1 byte and 5 MB.');
  }

  const detected = detectImageMime(buffer);
  if (!detected) {
    throw new Error('Unsupported image format. Please upload JPG, JPEG, PNG, or WebP.');
  }

  const dt = getBangkokDateTime();
  const safeBill = sanitizeFileSegment(billCategory);
  const safeNick = sanitizeFileSegment(nickname);
  const safeTxn = sanitizeFileSegment(transactionId);
  const fileName = `${dt.date}_${safeBill}_${safeNick}_${safeTxn}.${detected.ext}`;
  const relativePath = path.join(dt.year, dt.month, safeBill, fileName);
  const absPath = resolveSafeSubPath(PROOFS_DIR, relativePath);
  if (!absPath) {
    throw new Error('Invalid file storage path.');
  }

  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, buffer);

  const fileId = `FILE-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  state.storedFiles[fileId] = {
    id: fileId,
    fileName,
    mimeType: detected.mime,
    relativePath,
    sizeBytes: buffer.length,
    createdAt: dt.iso,
  };

  return { fileId, fileName, relativePath };
}

export function saveQrCodeImage(state: DatabaseState, base64DataUrl: string): { fileId: string; fileName: string; mimeType: string } {
  ensureDirs();
  const commaIdx = base64DataUrl.indexOf(',');
  const rawBase64 = commaIdx >= 0 ? base64DataUrl.slice(commaIdx + 1) : base64DataUrl;
  const buffer = Buffer.from(rawBase64, 'base64');

  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    throw new Error('QR code image must be under 5 MB.');
  }

  const detected = detectImageMime(buffer);
  if (!detected) {
    throw new Error('Unsupported QR image format. Please upload JPG, PNG, or WebP.');
  }

  const fileId = `QR-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  const fileName = `promptpay_qr_${Date.now()}.${detected.ext}`;
  const absPath = resolveSafeSubPath(QR_DIR, fileName);
  if (!absPath) {
    throw new Error('Invalid QR storage path.');
  }

  // Remove old QR file safely if present
  if (state.settings.qrCodeFileName) {
    const oldAbs = resolveSafeSubPath(QR_DIR, state.settings.qrCodeFileName);
    if (oldAbs && fs.existsSync(oldAbs)) {
      fs.unlinkSync(oldAbs);
    }
  }

  fs.writeFileSync(absPath, buffer);
  const dt = getBangkokDateTime();
  state.settings.hasQrCode = true;
  state.settings.qrCodeFileId = fileId;
  state.settings.qrCodeFileName = fileName;
  state.settings.qrCodeMimeType = detected.mime;
  state.settings.qrCodeUpdatedAt = dt.iso;

  return { fileId, fileName, mimeType: detected.mime };
}

export function acquireSubmissionLock(clientSubmissionId: string): boolean {
  if (!clientSubmissionId) return true;
  if (activeSubmissionIds.has(clientSubmissionId)) {
    return false;
  }
  activeSubmissionIds.add(clientSubmissionId);
  return true;
}

export function releaseSubmissionLock(clientSubmissionId: string): void {
  if (clientSubmissionId) {
    activeSubmissionIds.delete(clientSubmissionId);
  }
}

export function isValidAppsScriptUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    return parsed.hostname === 'script.google.com' || parsed.hostname === 'script.googleusercontent.com';
  } catch {
    return false;
  }
}

export function isValidExternalHttpsUrl(raw: string): boolean {
  if (!raw) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
