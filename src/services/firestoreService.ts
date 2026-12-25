import {
  collection,
  doc,
  getCountFromServer,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { firebaseApp, firebaseAuth } from './googleAuth';
import type { BillingSyncSnapshot } from './googleWorkspace';

// CRITICAL: Pass firestoreDatabaseId explicitly — never rely on (default)
export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: firebaseAuth.currentUser?.uid,
      email: firebaseAuth.currentUser?.email,
      emailVerified: firebaseAuth.currentUser?.emailVerified,
      isAnonymous: firebaseAuth.currentUser?.isAnonymous,
      tenantId: firebaseAuth.currentUser?.tenantId,
      providerInfo:
        firebaseAuth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<{ connected: boolean; offline: boolean }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { connected: true, offline: false };
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { connected: false, offline: true };
    }
    // Permission denied confirms server connectivity while rules protect the path
    return { connected: true, offline: false };
  }
}

// Validation helpers synchronized with firebase-blueprint.json
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PERIOD_REGEX = /^\d{4}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}:\d{2}$/;

function cleanId(val: string, fallback: string, maxLen = 64): string {
  const trimmed = String(val || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return ID_REGEX.test(trimmed) ? trimmed : fallback;
}

function clampStr(val: string | undefined | null, maxLen: number, fallback = ''): string {
  const s = String(val ?? fallback).trim().slice(0, maxLen);
  return s.length > 0 ? s : fallback.slice(0, maxLen);
}

function clampNum(val: number, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
}

export interface FirestoreCollectionCounts {
  members: number;
  bills: number;
  assignments: number;
  transactions: number;
  settings: number;
  activityLogs: number;
}

export async function fetchFirestoreCounts(): Promise<FirestoreCollectionCounts> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) {
    return { members: 0, bills: 0, assignments: 0, transactions: 0, settings: 0, activityLogs: 0 };
  }
  const names: Array<keyof FirestoreCollectionCounts> = [
    'members',
    'bills',
    'assignments',
    'transactions',
    'settings',
    'activityLogs',
  ];
  const counts: FirestoreCollectionCounts = {
    members: 0,
    bills: 0,
    assignments: 0,
    transactions: 0,
    settings: 0,
    activityLogs: 0,
  };
  for (const colName of names) {
    try {
      const snap = await getCountFromServer(collection(db, colName));
      counts[colName] = snap.data().count;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  }
  return counts;
}

export function subscribeFirestoreTransactionCount(
  onUpdate: (count: number) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const colPath = 'transactions';
  const q = query(collection(db, colPath), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      onUpdate(snapshot.size);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function backupSnapshotToFirestore(snapshot: BillingSyncSnapshot): Promise<{ writtenDocs: number }> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) {
    throw new Error('Please sign in with the authorized Google account first.');
  }

  // Build validated payloads matching firebase-blueprint.json verbatim
  const ops: Array<{ path: string; id: string; data: Record<string, unknown> }> = [];

  for (const m of snapshot.members) {
    const id = cleanId(m.id, 'MEM-001', 64);
    ops.push({
      path: 'members',
      id,
      data: {
        id,
        nickname: clampStr(m.nickname, 60, 'Member'),
        status: m.status === 'inactive' ? 'inactive' : 'active',
        dateAdded: DATE_REGEX.test(m.dateAdded) ? m.dateAdded : '2026-12-24',
        updatedAt: serverTimestamp(),
      },
    });
  }

  for (const b of snapshot.bills) {
    const id = cleanId(b.id, 'BILL-001', 64);
    ops.push({
      path: 'bills',
      id,
      data: {
        id,
        nameEn: clampStr(b.nameEn, 100, 'Bill'),
        nameTh: clampStr(b.nameTh, 100, 'รายการบิล'),
        category: clampStr(b.category, 60, 'General'),
        billingPeriod: PERIOD_REGEX.test(b.billingPeriod) ? b.billingPeriod : '2026-12',
        description: clampStr(b.description, 400, ''),
        requiredAmount: clampNum(b.requiredAmount, 0.01, 1_000_000),
        dueDate: DATE_REGEX.test(b.dueDate) ? b.dueDate : '2026-12-31',
        status: b.status === 'inactive' || b.status === 'archived' ? b.status : 'active',
        updatedAt: serverTimestamp(),
      },
    });
  }

  for (const a of snapshot.assignments) {
    const id = cleanId(a.id, 'ASN-0001', 64);
    ops.push({
      path: 'assignments',
      id,
      data: {
        id,
        billId: cleanId(a.billId, 'BILL-001', 64),
        memberId: cleanId(a.memberId, 'MEM-001', 64),
        requiredAmount: clampNum(a.requiredAmount, 0, 1_000_000),
        verifiedAmountPaid: clampNum(a.verifiedAmountPaid, 0, 1_000_000),
        outstandingBalance: clampNum(a.outstandingBalance, 0, 1_000_000),
        paymentStatus: ['paid', 'unpaid', 'pending_verification', 'partially_paid'].includes(a.paymentStatus)
          ? a.paymentStatus
          : 'unpaid',
        updatedAt: serverTimestamp(),
      },
    });
  }

  for (const t of snapshot.transactions) {
    const id = cleanId(t.id, 'TXN-001', 64);
    ops.push({
      path: 'transactions',
      id,
      data: {
        id,
        date: DATE_REGEX.test(t.date) ? t.date : '2026-12-24',
        time: TIME_REGEX.test(t.time) ? t.time : '00:00:00',
        memberId: cleanId(t.memberId, 'MEM-001', 64),
        memberNickname: clampStr(t.memberNickname, 60, 'Member'),
        billId: cleanId(t.billId, 'BILL-001', 64),
        billType: clampStr(t.billType, 100, 'Bill'),
        billNameTh: clampStr(t.billNameTh, 100, 'รายการบิล'),
        billingPeriod: PERIOD_REGEX.test(t.billingPeriod) ? t.billingPeriod : '2026-12',
        requiredAmount: clampNum(t.requiredAmount, 0, 1_000_000),
        amountPaid: clampNum(t.amountPaid, 0.01, 1_000_000),
        paymentMethod: t.paymentMethod === 'cash' ? 'cash' : 'bank_transfer',
        proofFileId: clampStr(t.proofFileId, 120, ''),
        proofFileName: clampStr(t.proofFileName, 180, ''),
        verificationStatus: ['pending_verification', 'verified', 'rejected'].includes(t.verificationStatus)
          ? t.verificationStatus
          : 'pending_verification',
        verifiedBy: clampStr(t.verifiedBy, 80, ''),
        verificationDate: clampStr(t.verificationDate, 40, ''),
        rejectionReason: clampStr(t.rejectionReason, 400, ''),
        remarks: clampStr(t.remarks, 400, ''),
        updatedAt: serverTimestamp(),
      },
    });
  }

  const s = snapshot.settings;
  ops.push({
    path: 'settings',
    id: 'default',
    data: {
      id: 'default',
      departmentName: clampStr(s.departmentName, 100, 'TS-FLD Billing System'),
      bankName: clampStr(s.bankName, 100, 'Bank'),
      bankCode: clampStr(s.bankCode, 20, ''),
      accountHolder: clampStr(s.accountHolder, 120, 'Account Holder'),
      bankAccountNumber: clampStr(s.bankAccountNumber, 60, '000-0-00000-0'),
      currency: clampStr(s.currency, 8, 'THB'),
      defaultLanguage: s.defaultLanguage === 'th' ? 'th' : 'en',
      timezone: clampStr(s.timezone, 64, 'Asia/Bangkok'),
      googleSheetUrl: clampStr(s.googleSheetUrl, 300, ''),
      googleDriveFolderUrl: clampStr(s.googleDriveFolderUrl, 300, ''),
      updatedAt: serverTimestamp(),
    },
  });

  // Check existing immutable activityLogs so we only CREATE new log entries
  const existingLogIds = new Set<string>();
  try {
    const existingLogsSnap = await getDocs(query(collection(db, 'activityLogs'), limit(100)));
    existingLogsSnap.forEach((d) => existingLogIds.add(d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activityLogs');
  }

  for (const log of snapshot.activityLogs.slice(0, 50)) {
    const id = cleanId(log.id, 'LOG-0001', 64);
    if (existingLogIds.has(id)) continue;
    ops.push({
      path: 'activityLogs',
      id,
      data: {
        id,
        timestamp: clampStr(log.timestamp, 60, '2026-12-24 00:00:00 ICT'),
        action: clampStr(log.action, 80, 'EVENT'),
        authorizedUser: clampStr(log.authorizedUser, 120, 'System'),
        referenceId: clampStr(log.referenceId, 80, 'REF'),
        description: clampStr(log.description, 500, 'Activity recorded'),
        createdAt: serverTimestamp(),
      },
    });
  }

  // Write atomically in a single batch (max 450 ops per batch)
  const batch = writeBatch(db);
  const limitedOps = ops.slice(0, 450);
  for (const item of limitedOps) {
    batch.set(doc(db, item.path, item.id), item.data);
  }
  try {
    await batch.commit();
    return { writtenDocs: limitedOps.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_sync');
  }
}
