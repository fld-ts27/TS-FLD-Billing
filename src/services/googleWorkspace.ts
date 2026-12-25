import type {
  ActivityLogRecord,
  AdminSettings,
  BillAssignmentRecord,
  BillRecord,
  MemberRecord,
  TransactionRecord,
} from '../types';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

export const WORKSPACE_FOLDER_NAME = 'TS-FLD Billing System';
export const PROOFS_FOLDER_NAME = 'Payment Proofs';
export const QR_FOLDER_NAME = 'Official QR Codes';
export const SPREADSHEET_NAME = 'TS-FLD Billing System Database';

export const TAB_NAMES = {
  MEMBERS: 'Members',
  BILLS: 'Bills',
  ASSIGNMENTS: 'Bill Assignments',
  TRANSACTIONS: 'Transactions',
  SETTINGS: 'Settings',
  LOGS: 'Activity Logs',
} as const;

export interface WorkspaceResources {
  spreadsheetId: string;
  spreadsheetUrl: string;
  rootFolderId: string;
  rootFolderUrl: string;
  proofsFolderId: string;
  proofsFolderUrl: string;
  qrFolderId: string;
}

export interface SheetTabSummary {
  title: string;
  rowCount: number;
}

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface BillingSyncSnapshot {
  members: MemberRecord[];
  bills: BillRecord[];
  assignments: BillAssignmentRecord[];
  transactions: TransactionRecord[];
  settings: AdminSettings;
  activityLogs: ActivityLogRecord[];
}

export class WorkspaceAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    throw new WorkspaceAuthError('Google session expired. Please sign in again.', 401);
  }
  if (!res.ok) {
    let detail = '';
    try {
      const json = await res.json();
      detail = json?.error?.message || '';
    } catch {
      detail = await res.text();
    }
    throw new Error(detail || `Google API request failed (${res.status}).`);
  }
  return res;
}

function escapeDriveQueryValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function neutralizeCell(value: unknown): string | number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const s = String(value ?? '');
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function sanitizeSegment(value: string): string {
  return (
    String(value || 'Bill')
      .replace(/[^a-zA-Z0-9ก-๙_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'Bill'
  );
}

export function extractSpreadsheetIdFromUrl(url: string): string | null {
  if (!url) return null;
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
}

export function extractDriveFolderIdFromUrl(url: string): string | null {
  if (!url) return null;
  const match = url.match(/\/folders\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
}

async function findFolderByName(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFileSummary | null> {
  const parts = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${escapeDriveQueryValue(name)}'`,
    `trashed = false`,
  ];
  if (parentId) {
    parts.push(`'${escapeDriveQueryValue(parentId)}' in parents`);
  }
  const q = encodeURIComponent(parts.join(' and '));
  const fields = encodeURIComponent('files(id, name, mimeType, webViewLink)');
  const res = await apiFetch(`${DRIVE_API}/files?q=${q}&fields=${fields}&pageSize=5`, accessToken);
  const data = await res.json();
  return Array.isArray(data.files) && data.files.length > 0 ? data.files[0] : null;
}

async function createFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFileSummary> {
  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) body.parents = [parentId];
  const fields = encodeURIComponent('id, name, mimeType, webViewLink');
  const res = await apiFetch(`${DRIVE_API}/files?fields=${fields}`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function findOrCreateFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFileSummary> {
  const existing = await findFolderByName(accessToken, name, parentId);
  if (existing) return existing;
  return createFolder(accessToken, name, parentId);
}

async function findSpreadsheetByName(
  accessToken: string,
  name: string
): Promise<DriveFileSummary | null> {
  const q = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.spreadsheet' and name = '${escapeDriveQueryValue(name)}' and trashed = false`
  );
  const fields = encodeURIComponent('files(id, name, mimeType, webViewLink)');
  const res = await apiFetch(`${DRIVE_API}/files?q=${q}&fields=${fields}&pageSize=5`, accessToken);
  const data = await res.json();
  return Array.isArray(data.files) && data.files.length > 0 ? data.files[0] : null;
}

async function fetchSpreadsheetTitles(
  accessToken: string,
  spreadsheetId: string
): Promise<Array<{ sheetId: number; title: string }>> {
  const res = await apiFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(sheetId,title)`,
    accessToken
  );
  const data = await res.json();
  return (data.sheets || []).map((s: { properties: { sheetId: number; title: string } }) => ({
    sheetId: s.properties.sheetId,
    title: s.properties.title,
  }));
}

async function ensureAllTabs(accessToken: string, spreadsheetId: string): Promise<void> {
  const existing = await fetchSpreadsheetTitles(accessToken, spreadsheetId);
  const existingTitles = new Set(existing.map((s) => s.title));
  const desired = Object.values(TAB_NAMES);
  const requests: Array<Record<string, unknown>> = [];

  for (const title of desired) {
    if (!existingTitles.has(title)) {
      requests.push({ addSheet: { properties: { title } } });
    }
  }

  if (requests.length > 0) {
    await apiFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests }),
    });
  }
}

export async function initializeWorkspaceResources(
  accessToken: string
): Promise<WorkspaceResources> {
  const rootFolder = await findOrCreateFolder(accessToken, WORKSPACE_FOLDER_NAME);
  const proofsFolder = await findOrCreateFolder(accessToken, PROOFS_FOLDER_NAME, rootFolder.id);
  const qrFolder = await findOrCreateFolder(accessToken, QR_FOLDER_NAME, rootFolder.id);

  let spreadsheet = await findSpreadsheetByName(accessToken, SPREADSHEET_NAME);
  if (!spreadsheet) {
    const createBody = {
      properties: {
        title: SPREADSHEET_NAME,
        timeZone: 'Asia/Bangkok',
        locale: 'en_US',
      },
      sheets: Object.values(TAB_NAMES).map((title) => ({
        properties: { title, gridProperties: { frozenRowCount: 1 } },
      })),
    };
    const res = await apiFetch(SHEETS_API, accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createBody),
    });
    const created = await res.json();
    spreadsheet = {
      id: created.spreadsheetId,
      name: SPREADSHEET_NAME,
      mimeType: 'application/vnd.google-apps.spreadsheet',
      webViewLink:
        created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    };

    // Move newly created spreadsheet into TS-FLD Billing System folder
    const metaRes = await apiFetch(
      `${DRIVE_API}/files/${encodeURIComponent(spreadsheet.id)}?fields=parents`,
      accessToken
    );
    const meta = await metaRes.json();
    const removeParents = Array.isArray(meta.parents) ? meta.parents.join(',') : '';
    const moveQuery = new URLSearchParams({ addParents: rootFolder.id });
    if (removeParents) moveQuery.set('removeParents', removeParents);
    await apiFetch(
      `${DRIVE_API}/files/${encodeURIComponent(spreadsheet.id)}?${moveQuery.toString()}`,
      accessToken,
      { method: 'PATCH' }
    );
  } else {
    await ensureAllTabs(accessToken, spreadsheet.id);
  }

  return {
    spreadsheetId: spreadsheet.id,
    spreadsheetUrl:
      spreadsheet.webViewLink || `https://docs.google.com/spreadsheets/d/${spreadsheet.id}/edit`,
    rootFolderId: rootFolder.id,
    rootFolderUrl: rootFolder.webViewLink || `https://drive.google.com/drive/folders/${rootFolder.id}`,
    proofsFolderId: proofsFolder.id,
    proofsFolderUrl:
      proofsFolder.webViewLink || `https://drive.google.com/drive/folders/${proofsFolder.id}`,
    qrFolderId: qrFolder.id,
  };
}

export async function findExistingWorkspaceResources(
  accessToken: string,
  settings?: Partial<AdminSettings>
): Promise<Partial<WorkspaceResources>> {
  const result: Partial<WorkspaceResources> = {};

  const existingSheetId = extractSpreadsheetIdFromUrl(settings?.googleSheetUrl || '');
  if (existingSheetId) {
    result.spreadsheetId = existingSheetId;
    result.spreadsheetUrl = settings!.googleSheetUrl;
  } else {
    const foundSheet = await findSpreadsheetByName(accessToken, SPREADSHEET_NAME);
    if (foundSheet) {
      result.spreadsheetId = foundSheet.id;
      result.spreadsheetUrl =
        foundSheet.webViewLink || `https://docs.google.com/spreadsheets/d/${foundSheet.id}/edit`;
    }
  }

  const root = await findFolderByName(accessToken, WORKSPACE_FOLDER_NAME);
  if (root) {
    result.rootFolderId = root.id;
    result.rootFolderUrl = root.webViewLink || `https://drive.google.com/drive/folders/${root.id}`;
    const proofs = await findFolderByName(accessToken, PROOFS_FOLDER_NAME, root.id);
    if (proofs) {
      result.proofsFolderId = proofs.id;
      result.proofsFolderUrl =
        proofs.webViewLink || `https://drive.google.com/drive/folders/${proofs.id}`;
    }
    const qr = await findFolderByName(accessToken, QR_FOLDER_NAME, root.id);
    if (qr) result.qrFolderId = qr.id;
  } else {
    const urlFolderId = extractDriveFolderIdFromUrl(settings?.googleDriveFolderUrl || '');
    if (urlFolderId) {
      result.proofsFolderId = urlFolderId;
      result.proofsFolderUrl = settings!.googleDriveFolderUrl;
    }
  }

  return result;
}

export async function readSpreadsheetSummary(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetTabSummary[]> {
  const tabs = await fetchSpreadsheetTitles(accessToken, spreadsheetId);
  if (tabs.length === 0) return [];

  const ranges = tabs
    .map((t) => `ranges=${encodeURIComponent(`'${t.title.replace(/'/g, "''")}'!A1:A1000`)}`)
    .join('&');
  const res = await apiFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${ranges}`,
    accessToken
  );
  const data = await res.json();
  const valueRanges = data.valueRanges || [];
  return tabs.map((tab, idx) => {
    const vals: unknown[][] = valueRanges[idx]?.values || [];
    return {
      title: tab.title,
      rowCount: Math.max(0, vals.length - 1),
    };
  });
}

export async function syncAllToGoogleSheets(
  accessToken: string,
  spreadsheetId: string,
  snapshot: BillingSyncSnapshot
): Promise<{ updatedCells: number; tabs: SheetTabSummary[] }> {
  await ensureAllTabs(accessToken, spreadsheetId);

  const memberRows: (string | number)[][] = [
    ['Member ID', 'Nickname', 'Status', 'Date Added'],
    ...snapshot.members.map((m) => [
      neutralizeCell(m.id),
      neutralizeCell(m.nickname),
      neutralizeCell(m.status),
      neutralizeCell(m.dateAdded),
    ]),
  ];

  const billRows: (string | number)[][] = [
    ['Bill ID', 'Bill Name (English)', 'Bill Name (Thai)', 'Billing Period', 'Description', 'Required Amount', 'Due Date', 'Status'],
    ...snapshot.bills.map((b) => [
      neutralizeCell(b.id),
      neutralizeCell(b.nameEn),
      neutralizeCell(b.nameTh),
      neutralizeCell(b.billingPeriod),
      neutralizeCell(b.description),
      b.requiredAmount,
      neutralizeCell(b.dueDate),
      neutralizeCell(b.status),
    ]),
  ];

  const assignmentRows: (string | number)[][] = [
    ['Assignment ID', 'Bill ID', 'Member ID', 'Required Amount', 'Verified Amount Paid', 'Outstanding Balance', 'Payment Status'],
    ...snapshot.assignments.map((a) => [
      neutralizeCell(a.id),
      neutralizeCell(a.billId),
      neutralizeCell(a.memberId),
      a.requiredAmount,
      a.verifiedAmountPaid,
      a.outstandingBalance,
      neutralizeCell(a.paymentStatus),
    ]),
  ];

  const txnRows: (string | number)[][] = [
    [
      'Transaction ID', 'Date', 'Time', 'Member ID', 'Member Nickname', 'Bill ID', 'Bill Type',
      'Billing Period', 'Required Amount', 'Amount Paid', 'Payment Method', 'Proof File ID',
      'Proof File Name', 'Verification Status', 'Verified By', 'Verification Date', 'Rejection Reason', 'Remarks',
    ],
    ...snapshot.transactions.map((t) => [
      neutralizeCell(t.id),
      neutralizeCell(t.date),
      neutralizeCell(t.time),
      neutralizeCell(t.memberId),
      neutralizeCell(t.memberNickname),
      neutralizeCell(t.billId),
      neutralizeCell(t.billType),
      neutralizeCell(t.billingPeriod),
      t.requiredAmount,
      t.amountPaid,
      neutralizeCell(t.paymentMethod),
      neutralizeCell(t.proofFileId),
      neutralizeCell(t.proofFileName),
      neutralizeCell(t.verificationStatus),
      neutralizeCell(t.verifiedBy),
      neutralizeCell(t.verificationDate),
      neutralizeCell(t.rejectionReason),
      neutralizeCell(t.remarks),
    ]),
  ];

  const s = snapshot.settings;
  const settingsRows: (string | number)[][] = [
    ['Setting Key', 'Value'],
    ['Department Name', neutralizeCell(s.departmentName)],
    ['Bank Name', neutralizeCell(s.bankName)],
    ['Bank Code', neutralizeCell(s.bankCode)],
    ['Account Holder', neutralizeCell(s.accountHolder)],
    ['Bank Account Number', neutralizeCell(s.bankAccountNumber)],
    ['Currency', neutralizeCell(s.currency)],
    ['Default Language', neutralizeCell(s.defaultLanguage)],
    ['Time Zone', neutralizeCell(s.timezone)],
    ['Admin Email', neutralizeCell(s.adminEmail)],
    ['Google Sheet URL', neutralizeCell(s.googleSheetUrl)],
    ['Google Drive Folder URL', neutralizeCell(s.googleDriveFolderUrl)],
  ];

  const logRows: (string | number)[][] = [
    ['Log ID', 'Date and Time', 'Action', 'Authorized User', 'Reference ID', 'Description'],
    ...snapshot.activityLogs.map((l) => [
      neutralizeCell(l.id),
      neutralizeCell(l.timestamp),
      neutralizeCell(l.action),
      neutralizeCell(l.authorizedUser),
      neutralizeCell(l.referenceId),
      neutralizeCell(l.description),
    ]),
  ];

  // Clear existing values first so removed rows don't linger
  const clearRanges = Object.values(TAB_NAMES).map((title) => `'${title}'!A1:Z1000`);
  await apiFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchClear`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ranges: clearRanges }),
  });

  const data = [
    { range: `'${TAB_NAMES.MEMBERS}'!A1`, values: memberRows },
    { range: `'${TAB_NAMES.BILLS}'!A1`, values: billRows },
    { range: `'${TAB_NAMES.ASSIGNMENTS}'!A1`, values: assignmentRows },
    { range: `'${TAB_NAMES.TRANSACTIONS}'!A1`, values: txnRows },
    { range: `'${TAB_NAMES.SETTINGS}'!A1`, values: settingsRows },
    { range: `'${TAB_NAMES.LOGS}'!A1`, values: logRows },
  ];

  const updateRes = await apiFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ valueInputOption: 'RAW', data }),
    }
  );
  const updateJson = await updateRes.json();
  const tabs = await readSpreadsheetSummary(accessToken, spreadsheetId);
  return {
    updatedCells: Number(updateJson.totalUpdatedCells || 0),
    tabs,
  };
}

export async function listDriveFolderItems(
  accessToken: string,
  folderId: string
): Promise<DriveFileSummary[]> {
  const q = encodeURIComponent(`'${escapeDriveQueryValue(folderId)}' in parents and trashed = false`);
  const fields = encodeURIComponent('files(id, name, mimeType, size, modifiedTime, webViewLink)');
  const res = await apiFetch(
    `${DRIVE_API}/files?q=${q}&fields=${fields}&orderBy=folder,modifiedTime desc&pageSize=100`,
    accessToken
  );
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

export async function uploadProofBlobToDrive(
  accessToken: string,
  proofsFolderId: string,
  blob: Blob,
  fileName: string,
  year: string,
  month: string,
  billCategory: string
): Promise<DriveFileSummary> {
  const yearFolder = await findOrCreateFolder(accessToken, year, proofsFolderId);
  const monthFolder = await findOrCreateFolder(accessToken, month, yearFolder.id);
  const billFolder = await findOrCreateFolder(accessToken, sanitizeSegment(billCategory), monthFolder.id);

  const metadata = {
    name: fileName,
    parents: [billFolder.id],
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, fileName);

  const fields = encodeURIComponent('id, name, mimeType, size, modifiedTime, webViewLink');
  const res = await apiFetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=${fields}`,
    accessToken,
    { method: 'POST', body: form }
  );
  return res.json();
}
