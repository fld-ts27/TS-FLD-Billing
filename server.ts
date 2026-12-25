import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  checkRateLimit,
  createSession,
  extractBearerToken,
  getSession,
  hashSecret,
  requireAdmin,
  revokeSession,
  verifyEnvPasscode,
  verifySecret,
  type AuthedRequest,
} from './server/auth.ts';
import {
  QR_DIR,
  PROOFS_DIR,
  acquireSubmissionLock,
  addActivityLog,
  getBangkokDateTime,
  getPublicSettings,
  isValidAppsScriptUrl,
  isValidExternalHttpsUrl,
  loadState,
  recalculateAllAssignments,
  recalculateAssignment,
  releaseSubmissionLock,
  resolveSafeSubPath,
  sanitizeCsvCell,
  sanitizeText,
  saveProofImage,
  saveQrCodeImage,
  saveState,
} from './server/store.ts';
import type { DashboardMemberRow, PublicDashboardPayload, PublicTransactionLookup } from './src/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));

// Security response headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function getClientIp(req: express.Request): string {
  return String(req.ip || req.socket.remoteAddress || 'unknown');
}

function getEnvAdminPasscode(): string {
  return String(process.env.ADMIN_PASSCODE || '').trim();
}

function isMemberAuthorized(req: express.Request): boolean {
  const state = loadState();
  if (!state.settings.accessCodeEnabled || !state.auth.accessCodeHash) {
    return true;
  }
  const token = extractBearerToken(req);
  const session = getSession(token);
  return Boolean(session);
}

// ---------- PUBLIC ENDPOINTS ----------

app.get('/api/public/access-status', (req, res) => {
  const state = loadState();
  const required = Boolean(state.settings.accessCodeEnabled && state.auth.accessCodeHash);
  res.json({
    accessCodeRequired: required,
    unlocked: !required || isMemberAuthorized(req),
    departmentName: state.settings.departmentName,
    defaultLanguage: state.settings.defaultLanguage,
  });
});

app.post('/api/public/unlock', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`unlock:${ip}`, 12, 60_000)) {
    res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
    return;
  }
  const parsed = z.object({ accessCode: z.string().min(1).max(64) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter the department access code.' });
    return;
  }
  const state = loadState();
  if (!state.settings.accessCodeEnabled || !state.auth.accessCodeHash) {
    res.json({ token: createSession('member', 'Department Member'), unlocked: true });
    return;
  }
  const ok = verifySecret(parsed.data.accessCode, state.auth.accessCodeSalt, state.auth.accessCodeHash);
  if (!ok) {
    res.status(401).json({ error: 'Incorrect department access code.' });
    return;
  }
  res.json({ token: createSession('member', 'Department Member'), unlocked: true });
});

app.get('/api/public/qr-code', (req, res) => {
  const state = loadState();
  if (!state.settings.hasQrCode || !state.settings.qrCodeFileName) {
    res.status(404).json({ error: 'No payment QR code uploaded yet.' });
    return;
  }
  const absPath = resolveSafeSubPath(QR_DIR, state.settings.qrCodeFileName);
  if (!absPath || !fs.existsSync(absPath)) {
    res.status(404).json({ error: 'QR code file not found.' });
    return;
  }
  res.setHeader('Content-Type', state.settings.qrCodeMimeType || 'image/png');
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(absPath);
});

app.get('/api/public/dashboard', (req, res) => {
  const state = loadState();
  if (!isMemberAuthorized(req)) {
    res.status(403).json({ error: 'Department access code required.', accessCodeRequired: true });
    return;
  }

  const billIdFilter = sanitizeText(String(req.query.billId || 'all'), 64);
  const periodFilter = sanitizeText(String(req.query.period || 'all'), 32);

  const activeBills = state.bills.filter((b) => b.status !== 'archived');
  const periodsSet = new Set<string>(state.bills.map((b) => b.billingPeriod));
  const periods = Array.from(periodsSet).sort().reverse();

  const matchingBillIds = new Set(
    activeBills
      .filter((b) => {
        if (billIdFilter !== 'all' && b.id !== billIdFilter) return false;
        if (periodFilter !== 'all' && b.billingPeriod !== periodFilter) return false;
        return true;
      })
      .map((b) => b.id)
  );

  const billMap = new Map(state.bills.map((b) => [b.id, b]));
  const memberMap = new Map(state.members.map((m) => [m.id, m]));

  const rows: DashboardMemberRow[] = state.assignments
    .filter((a) => {
      if (!matchingBillIds.has(a.billId)) return false;
      const member = memberMap.get(a.memberId);
      return member && member.status === 'active';
    })
    .map((a) => {
      const bill = billMap.get(a.billId)!;
      const member = memberMap.get(a.memberId)!;
      const pendingCount = state.transactions.filter(
        (t) =>
          t.billId === a.billId &&
          t.memberId === a.memberId &&
          t.verificationStatus === 'pending_verification'
      ).length;
      const hasVerifiedPayment = state.transactions.some(
        (t) =>
          t.billId === a.billId &&
          t.memberId === a.memberId &&
          t.verificationStatus === 'verified'
      );
      return {
        assignmentId: a.id,
        billId: a.billId,
        billNameEn: bill.nameEn,
        billNameTh: bill.nameTh,
        billingPeriod: bill.billingPeriod,
        memberId: a.memberId,
        nickname: member.nickname,
        requiredAmount: a.requiredAmount,
        verifiedAmountPaid: a.verifiedAmountPaid,
        outstandingBalance: a.outstandingBalance,
        paymentStatus: a.paymentStatus,
        pendingCount,
        hasVerifiedPayment,
      };
    });

  const activeMemberIds = new Set(state.members.filter((m) => m.status === 'active').map((m) => m.id));
  const totalExpected = Math.round(rows.reduce((sum, r) => sum + r.requiredAmount, 0) * 100) / 100;
  const totalVerified = Math.round(rows.reduce((sum, r) => sum + r.verifiedAmountPaid, 0) * 100) / 100;
  const totalOutstanding = Math.round(rows.reduce((sum, r) => sum + r.outstandingBalance, 0) * 100) / 100;
  const paidCount = rows.filter((r) => r.paymentStatus === 'paid').length;
  const unpaidCount = rows.filter((r) => r.paymentStatus === 'unpaid').length;
  const pendingCount = rows.reduce((sum, r) => sum + r.pendingCount, 0);
  const partialCount = rows.filter((r) => r.paymentStatus === 'partially_paid').length;
  const collectionPercent = totalExpected > 0 ? Math.min(100, Math.round((totalVerified / totalExpected) * 1000) / 10) : 0;

  const payload: PublicDashboardPayload = {
    summary: {
      totalMembers: activeMemberIds.size,
      totalExpected,
      totalVerified,
      totalOutstanding,
      paidCount,
      unpaidCount,
      pendingCount,
      partialCount,
      collectionPercent,
    },
    rows,
    bills: activeBills,
    members: state.members.filter((m) => m.status === 'active'),
    periods,
    settings: getPublicSettings(state),
  };

  res.json(payload);
});

app.get('/api/public/check-duplicate', (req, res) => {
  const state = loadState();
  if (!isMemberAuthorized(req)) {
    res.status(403).json({ error: 'Department access code required.' });
    return;
  }
  const billId = sanitizeText(String(req.query.billId || ''), 64);
  const memberId = sanitizeText(String(req.query.memberId || ''), 64);
  const assignment = state.assignments.find((a) => a.billId === billId && a.memberId === memberId);
  const pendingCount = state.transactions.filter(
    (t) =>
      t.billId === billId &&
      t.memberId === memberId &&
      t.verificationStatus === 'pending_verification'
  ).length;
  const verifiedTotal = assignment?.verifiedAmountPaid || 0;
  const requiredAmount = assignment?.requiredAmount || state.bills.find((b) => b.id === billId)?.requiredAmount || 0;
  res.json({
    assigned: Boolean(assignment),
    requiredAmount,
    verifiedAmountPaid: verifiedTotal,
    outstandingBalance: assignment ? assignment.outstandingBalance : requiredAmount,
    paymentStatus: assignment?.paymentStatus || 'unpaid',
    pendingCount,
    hasDuplicateRisk: Boolean(assignment && (assignment.paymentStatus === 'paid' || pendingCount > 0)),
  });
});

app.post('/api/public/payments', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`submit:${ip}`, 15, 60_000)) {
    res.status(429).json({ error: 'Too many submissions. Please wait a minute and try again.' });
    return;
  }
  const state = loadState();
  if (!isMemberAuthorized(req)) {
    res.status(403).json({ error: 'Department access code required.' });
    return;
  }

  const schema = z.object({
    billId: z.string().min(1).max(64),
    memberId: z.string().min(1).max(64),
    amountPaid: z.number().finite().positive().max(1_000_000),
    paymentMethod: z.enum(['cash', 'bank_transfer']),
    proofImageBase64: z.string().min(30),
    remarks: z.string().max(400).optional().default(''),
    clientSubmissionId: z.string().min(8).max(120),
    confirmDuplicate: z.boolean().optional().default(false),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required payment fields and attach proof of payment.' });
    return;
  }

  const data = parsed.data;
  if (!acquireSubmissionLock(data.clientSubmissionId)) {
    res.status(409).json({ error: 'Your payment is already being processed. Please wait.' });
    return;
  }

  try {
    // Check idempotency if client retried after network drop
    const existing = state.transactions.find((t) => t.clientSubmissionId === data.clientSubmissionId);
    if (existing) {
      res.status(200).json({
        transaction: {
          id: existing.id,
          date: existing.date,
          time: existing.time,
          memberNickname: existing.memberNickname,
          billType: existing.billType,
          billNameTh: existing.billNameTh,
          billingPeriod: existing.billingPeriod,
          requiredAmount: existing.requiredAmount,
          amountPaid: existing.amountPaid,
          paymentMethod: existing.paymentMethod,
          verificationStatus: existing.verificationStatus,
        },
        deduplicated: true,
      });
      return;
    }

    const bill = state.bills.find((b) => b.id === data.billId && b.status === 'active');
    if (!bill) {
      res.status(404).json({ error: 'Selected bill is not available for payment.' });
      return;
    }
    const member = state.members.find((m) => m.id === data.memberId && m.status === 'active');
    if (!member) {
      res.status(404).json({ error: 'Selected member was not found.' });
      return;
    }

    let assignment = state.assignments.find((a) => a.billId === bill.id && a.memberId === member.id);
    if (!assignment) {
      state.counters.assignment += 1;
      assignment = {
        id: `ASN-${String(state.counters.assignment).padStart(4, '0')}`,
        billId: bill.id,
        memberId: member.id,
        requiredAmount: bill.requiredAmount,
        verifiedAmountPaid: 0,
        outstandingBalance: bill.requiredAmount,
        paymentStatus: 'unpaid',
      };
      state.assignments.push(assignment);
    }

    const pendingCount = state.transactions.filter(
      (t) => t.billId === bill.id && t.memberId === member.id && t.verificationStatus === 'pending_verification'
    ).length;

    if ((assignment.paymentStatus === 'paid' || pendingCount > 0) && !data.confirmDuplicate) {
      res.status(409).json({
        error: 'A payment for this bill is already paid or pending verification. Please confirm before submitting again.',
        requiresDuplicateConfirmation: true,
      });
      return;
    }

    const dt = getBangkokDateTime();
    state.counters.transaction += 1;
    const compactDate = dt.date.replace(/-/g, '');
    const txnId = `TXN-${compactDate}-${String(state.counters.transaction).padStart(3, '0')}`;

    const savedFile = saveProofImage(
      state,
      data.proofImageBase64,
      bill.category || bill.nameEn,
      member.nickname,
      txnId
    );

    const txn = {
      id: txnId,
      date: dt.date,
      time: dt.time,
      memberId: member.id,
      memberNickname: member.nickname,
      billId: bill.id,
      billType: bill.nameEn,
      billNameTh: bill.nameTh,
      billingPeriod: bill.billingPeriod,
      requiredAmount: assignment.requiredAmount,
      amountPaid: Math.round(data.amountPaid * 100) / 100,
      paymentMethod: data.paymentMethod,
      proofFileId: savedFile.fileId,
      proofFileName: savedFile.fileName,
      proofUrl: `/api/admin/proofs/${savedFile.fileId}`,
      verificationStatus: 'pending_verification' as const,
      verifiedBy: '',
      verificationDate: '',
      rejectionReason: '',
      remarks: sanitizeText(data.remarks, 400),
      clientSubmissionId: data.clientSubmissionId,
    };

    state.transactions.unshift(txn);
    recalculateAssignment(state, bill.id, member.id);
    addActivityLog(
      state,
      'PAYMENT_SUBMITTED',
      `Member:${member.nickname}`,
      txnId,
      `${member.nickname} submitted ฿${txn.amountPaid.toFixed(2)} for ${bill.nameEn} (${txn.paymentMethod}).`
    );
    saveState(state);

    res.status(201).json({
      transaction: {
        id: txn.id,
        date: txn.date,
        time: txn.time,
        memberNickname: txn.memberNickname,
        billType: txn.billType,
        billNameTh: txn.billNameTh,
        billingPeriod: txn.billingPeriod,
        requiredAmount: txn.requiredAmount,
        amountPaid: txn.amountPaid,
        paymentMethod: txn.paymentMethod,
        verificationStatus: txn.verificationStatus,
      },
      deduplicated: false,
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save payment record.' });
  } finally {
    releaseSubmissionLock(data.clientSubmissionId);
  }
});

app.post('/api/public/lookup', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`lookup:${ip}`, 30, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
    return;
  }
  const state = loadState();
  if (!isMemberAuthorized(req)) {
    res.status(403).json({ error: 'Department access code required.' });
    return;
  }

  const parsed = z
    .object({
      referenceId: z.string().max(80).optional().default(''),
      nickname: z.string().max(80).optional().default(''),
      billId: z.string().max(64).optional().default('all'),
      period: z.string().max(32).optional().default('all'),
      method: z.string().max(32).optional().default('all'),
      status: z.string().max(32).optional().default('all'),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid search parameters.' });
    return;
  }

  const { referenceId, nickname, billId, period, method, status } = parsed.data;
  const refQ = referenceId.trim().toUpperCase();
  const nickQ = nickname.trim().toLowerCase();

  // Protect privacy: require either a reference ID OR an exact nickname selection for public lookup
  if (!refQ && !nickQ) {
    res.json({ records: [], requiresFilter: true });
    return;
  }

  const filtered: PublicTransactionLookup[] = state.transactions
    .filter((t) => {
      if (refQ && !t.id.toUpperCase().includes(refQ)) return false;
      if (nickQ && t.memberNickname.toLowerCase() !== nickQ) return false;
      if (billId !== 'all' && t.billId !== billId) return false;
      if (period !== 'all' && t.billingPeriod !== period) return false;
      if (method !== 'all' && t.paymentMethod !== method) return false;
      if (status !== 'all' && t.verificationStatus !== status) return false;
      return true;
    })
    .map((t) => ({
      id: t.id,
      date: t.date,
      time: t.time,
      memberNickname: t.memberNickname,
      billType: t.billType,
      billNameTh: t.billNameTh,
      billingPeriod: t.billingPeriod,
      requiredAmount: t.requiredAmount,
      amountPaid: t.amountPaid,
      paymentMethod: t.paymentMethod,
      verificationStatus: t.verificationStatus,
      verificationDate: t.verificationDate,
      rejectionReason: t.rejectionReason,
    }));

  res.json({ records: filtered, requiresFilter: false });
});

// ---------- ADMIN AUTH ENDPOINTS ----------

app.get('/api/admin/auth-status', (req, res) => {
  const state = loadState();
  const envConfigured = Boolean(getEnvAdminPasscode());
  const hasStoredHash = Boolean(state.auth.adminHash && state.auth.adminSalt);
  const token = extractBearerToken(req);
  const session = getSession(token);
  const authenticated = Boolean(session && session.role === 'admin');
  res.json({
    needsSetup: !envConfigured && !hasStoredHash,
    envConfigured,
    authenticated,
    adminLabel: authenticated ? session!.label : state.auth.adminLabel || 'Administrator',
  });
});

app.post('/api/admin/setup', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`admin_setup:${ip}`, 8, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
    return;
  }
  const state = loadState();
  if (getEnvAdminPasscode() || (state.auth.adminHash && state.auth.adminSalt)) {
    res.status(403).json({ error: 'Administrator password has already been configured.' });
    return;
  }
  const parsed = z
    .object({
      password: z.string().min(8).max(128),
      adminLabel: z.string().min(2).max(64).optional().default('Department Admin'),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
    return;
  }
  const { salt, hash } = hashSecret(parsed.data.password);
  state.auth.adminSalt = salt;
  state.auth.adminHash = hash;
  state.auth.adminLabel = sanitizeText(parsed.data.adminLabel, 64) || 'Department Admin';
  addActivityLog(state, 'ADMIN_SETUP', state.auth.adminLabel, 'AUTH', 'First-run administrator password configured.');
  saveState(state);

  const token = createSession('admin', state.auth.adminLabel);
  res.status(201).json({ token, adminLabel: state.auth.adminLabel });
});

app.post('/api/admin/login', (req, res) => {
  const ip = getClientIp(req);
  if (!checkRateLimit(`admin_login:${ip}`, 10, 60_000)) {
    res.status(429).json({ error: 'Too many login attempts. Please wait a minute and try again.' });
    return;
  }
  const parsed = z.object({ password: z.string().min(1).max(128) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter your administrator password.' });
    return;
  }
  const state = loadState();
  const envPass = getEnvAdminPasscode();
  let ok = false;
  if (envPass) {
    ok = verifyEnvPasscode(parsed.data.password, envPass);
  } else if (state.auth.adminHash && state.auth.adminSalt) {
    ok = verifySecret(parsed.data.password, state.auth.adminSalt, state.auth.adminHash);
  } else {
    res.status(403).json({ error: 'Administrator password is not set up yet.', needsSetup: true });
    return;
  }

  if (!ok) {
    addActivityLog(state, 'ADMIN_LOGIN_FAILED', 'Unknown', 'AUTH', 'Failed administrator sign-in attempt.');
    saveState(state);
    res.status(401).json({ error: 'Invalid administrator password.' });
    return;
  }

  const label = state.auth.adminLabel || 'Department Admin';
  const token = createSession('admin', label);
  addActivityLog(state, 'ADMIN_LOGIN', label, 'AUTH', 'Administrator signed in.');
  saveState(state);
  res.json({ token, adminLabel: label });
});

app.post('/api/admin/logout', (req, res) => {
  revokeSession(extractBearerToken(req));
  res.json({ ok: true });
});

// ---------- PROTECTED ADMIN ENDPOINTS ----------

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const state = loadState();
  const { qrCodeFileName: _ignoredFile, qrCodeMimeType: _ignoredMime, ...safeSettings } = state.settings;
  res.json({
    members: state.members,
    bills: state.bills,
    assignments: state.assignments,
    transactions: state.transactions,
    settings: {
      ...safeSettings,
      hasQrCode: Boolean(state.settings.hasQrCode && state.settings.qrCodeFileName),
      accessCodeEnabled: Boolean(state.settings.accessCodeEnabled && state.auth.accessCodeHash),
    },
    activityLogs: state.activityLogs,
    hasEnvAdminPasscode: Boolean(getEnvAdminPasscode()),
  });
});

app.get('/api/admin/proofs/:fileId', requireAdmin, (req, res) => {
  const state = loadState();
  const fileId = sanitizeText(String(req.params.fileId || ''), 64);
  const meta = state.storedFiles[fileId];
  if (!meta) {
    res.status(404).json({ error: 'Receipt image not found.' });
    return;
  }
  const absPath = resolveSafeSubPath(PROOFS_DIR, meta.relativePath);
  if (!absPath || !fs.existsSync(absPath)) {
    res.status(404).json({ error: 'Receipt file missing on server.' });
    return;
  }
  res.setHeader('Content-Type', meta.mimeType);
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(absPath);
});

// Members CRUD
app.post('/api/admin/members', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z.object({ nickname: z.string().min(1).max(60) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid nickname.' });
    return;
  }
  const state = loadState();
  const nickname = sanitizeText(parsed.data.nickname, 60);
  if (state.members.some((m) => m.nickname.toLowerCase() === nickname.toLowerCase())) {
    res.status(409).json({ error: 'A member with this nickname already exists.' });
    return;
  }
  state.counters.member += 1;
  const dt = getBangkokDateTime();
  const member = {
    id: `MEM-${String(state.counters.member).padStart(3, '0')}`,
    nickname,
    status: 'active' as const,
    dateAdded: dt.date,
  };
  state.members.push(member);
  addActivityLog(state, 'MEMBER_ADDED', req.session!.label, member.id, `Added member ${member.nickname}.`);
  saveState(state);
  res.status(201).json({ member });
});

app.patch('/api/admin/members/:id', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      nickname: z.string().min(1).max(60).optional(),
      status: z.enum(['active', 'inactive']).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid member update fields.' });
    return;
  }
  const state = loadState();
  const member = state.members.find((m) => m.id === req.params.id);
  if (!member) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }
  if (parsed.data.nickname !== undefined) {
    const clean = sanitizeText(parsed.data.nickname, 60);
    const conflict = state.members.find(
      (m) => m.id !== member.id && m.nickname.toLowerCase() === clean.toLowerCase()
    );
    if (conflict) {
      res.status(409).json({ error: 'Another member already uses this nickname.' });
      return;
    }
    member.nickname = clean;
  }
  if (parsed.data.status !== undefined) {
    member.status = parsed.data.status;
  }
  addActivityLog(state, 'MEMBER_UPDATED', req.session!.label, member.id, `Updated member ${member.nickname} (${member.status}).`);
  saveState(state);
  res.json({ member });
});

// Bills CRUD + Assignments
app.post('/api/admin/bills', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      nameEn: z.string().min(1).max(100),
      nameTh: z.string().min(1).max(100),
      category: z.string().min(1).max(60).optional(),
      billingPeriod: z.string().regex(/^\d{4}-\d{2}$/),
      description: z.string().max(400).optional().default(''),
      requiredAmount: z.number().finite().positive().max(1_000_000),
      dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      assignToAll: z.boolean().optional().default(true),
      memberIds: z.array(z.string()).optional().default([]),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please fill in all bill fields accurately.' });
    return;
  }
  const state = loadState();
  state.counters.bill += 1;
  const bill = {
    id: `BILL-${String(state.counters.bill).padStart(3, '0')}`,
    nameEn: sanitizeText(parsed.data.nameEn, 100),
    nameTh: sanitizeText(parsed.data.nameTh, 100),
    category: sanitizeText(parsed.data.category || parsed.data.nameEn, 60),
    billingPeriod: parsed.data.billingPeriod,
    description: sanitizeText(parsed.data.description, 400),
    requiredAmount: Math.round(parsed.data.requiredAmount * 100) / 100,
    dueDate: parsed.data.dueDate,
    status: 'active' as const,
  };
  state.bills.push(bill);

  const targets = parsed.data.assignToAll
    ? state.members.filter((m) => m.status === 'active').map((m) => m.id)
    : parsed.data.memberIds.filter((id) => state.members.some((m) => m.id === id));

  for (const memberId of targets) {
    state.counters.assignment += 1;
    state.assignments.push({
      id: `ASN-${String(state.counters.assignment).padStart(4, '0')}`,
      billId: bill.id,
      memberId,
      requiredAmount: bill.requiredAmount,
      verifiedAmountPaid: 0,
      outstandingBalance: bill.requiredAmount,
      paymentStatus: 'unpaid',
    });
  }

  addActivityLog(
    state,
    'BILL_CREATED',
    req.session!.label,
    bill.id,
    `Created bill "${bill.nameEn}" (${bill.billingPeriod}) ฿${bill.requiredAmount.toFixed(2)}, assigned to ${targets.length} member(s).`
  );
  saveState(state);
  res.status(201).json({ bill, assignedCount: targets.length });
});

app.patch('/api/admin/bills/:id', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      nameEn: z.string().min(1).max(100).optional(),
      nameTh: z.string().min(1).max(100).optional(),
      category: z.string().min(1).max(60).optional(),
      billingPeriod: z.string().regex(/^\d{4}-\d{2}$/).optional(),
      description: z.string().max(400).optional(),
      requiredAmount: z.number().finite().positive().max(1_000_000).optional(),
      dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      status: z.enum(['active', 'inactive', 'archived']).optional(),
      memberIds: z.array(z.string()).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid bill update fields.' });
    return;
  }
  const state = loadState();
  const bill = state.bills.find((b) => b.id === req.params.id);
  if (!bill) {
    res.status(404).json({ error: 'Bill not found.' });
    return;
  }
  const d = parsed.data;
  if (d.nameEn !== undefined) bill.nameEn = sanitizeText(d.nameEn, 100);
  if (d.nameTh !== undefined) bill.nameTh = sanitizeText(d.nameTh, 100);
  if (d.category !== undefined) bill.category = sanitizeText(d.category, 60);
  if (d.billingPeriod !== undefined) bill.billingPeriod = d.billingPeriod;
  if (d.description !== undefined) bill.description = sanitizeText(d.description, 400);
  if (d.dueDate !== undefined) bill.dueDate = d.dueDate;
  if (d.status !== undefined) bill.status = d.status;
  if (d.requiredAmount !== undefined) {
    bill.requiredAmount = Math.round(d.requiredAmount * 100) / 100;
    for (const a of state.assignments.filter((item) => item.billId === bill.id)) {
      a.requiredAmount = bill.requiredAmount;
      recalculateAssignment(state, bill.id, a.memberId);
    }
  }
  if (d.memberIds) {
    const validIds = new Set(d.memberIds.filter((id) => state.members.some((m) => m.id === id)));
    for (const memberId of validIds) {
      const exists = state.assignments.some((a) => a.billId === bill.id && a.memberId === memberId);
      if (!exists) {
        state.counters.assignment += 1;
        state.assignments.push({
          id: `ASN-${String(state.counters.assignment).padStart(4, '0')}`,
          billId: bill.id,
          memberId,
          requiredAmount: bill.requiredAmount,
          verifiedAmountPaid: 0,
          outstandingBalance: bill.requiredAmount,
          paymentStatus: 'unpaid',
        });
        recalculateAssignment(state, bill.id, memberId);
      }
    }
  }
  addActivityLog(state, 'BILL_UPDATED', req.session!.label, bill.id, `Updated bill "${bill.nameEn}" (${bill.status}).`);
  saveState(state);
  res.json({ bill });
});

app.post('/api/admin/bills/archive-period', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z.object({ period: z.string().regex(/^\d{4}-\d{2}$/) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid billing period format.' });
    return;
  }
  const state = loadState();
  let count = 0;
  for (const bill of state.bills) {
    if (bill.billingPeriod === parsed.data.period && bill.status !== 'archived') {
      bill.status = 'archived';
      count += 1;
    }
  }
  addActivityLog(state, 'PERIOD_ARCHIVED', req.session!.label, parsed.data.period, `Archived ${count} bill(s) for period ${parsed.data.period}.`);
  saveState(state);
  res.json({ archivedCount: count });
});

// Verify / Reject / Edit Transaction
app.post('/api/admin/transactions/:id/verify', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      action: z.enum(['verify', 'reject']),
      rejectionReason: z.string().max(400).optional().default(''),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification action.' });
    return;
  }
  if (parsed.data.action === 'reject' && !parsed.data.rejectionReason.trim()) {
    res.status(400).json({ error: 'A rejection reason is required when rejecting a payment.' });
    return;
  }
  const state = loadState();
  const txn = state.transactions.find((t) => t.id === req.params.id);
  if (!txn) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }
  const dt = getBangkokDateTime();
  if (parsed.data.action === 'verify') {
    txn.verificationStatus = 'verified';
    txn.rejectionReason = '';
  } else {
    txn.verificationStatus = 'rejected';
    txn.rejectionReason = sanitizeText(parsed.data.rejectionReason, 400);
  }
  txn.verifiedBy = req.session!.label;
  txn.verificationDate = dt.iso;

  recalculateAssignment(state, txn.billId, txn.memberId);
  addActivityLog(
    state,
    parsed.data.action === 'verify' ? 'PAYMENT_VERIFIED' : 'PAYMENT_REJECTED',
    req.session!.label,
    txn.id,
    parsed.data.action === 'verify'
      ? `Verified ฿${txn.amountPaid.toFixed(2)} from ${txn.memberNickname} for ${txn.billType}.`
      : `Rejected ฿${txn.amountPaid.toFixed(2)} from ${txn.memberNickname}: ${txn.rejectionReason}`
  );
  saveState(state);
  res.json({ transaction: txn });
});

app.post('/api/admin/transactions/manual', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      billId: z.string().min(1).max(64),
      memberId: z.string().min(1).max(64),
      amountPaid: z.number().finite().positive().max(1_000_000),
      paymentMethod: z.enum(['cash', 'bank_transfer']),
      remarks: z.string().max(400).optional().default(''),
      autoVerify: z.boolean().optional().default(true),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all manual payment fields.' });
    return;
  }
  const state = loadState();
  const bill = state.bills.find((b) => b.id === parsed.data.billId);
  const member = state.members.find((m) => m.id === parsed.data.memberId);
  if (!bill || !member) {
    res.status(404).json({ error: 'Bill or member not found.' });
    return;
  }
  let assignment = state.assignments.find((a) => a.billId === bill.id && a.memberId === member.id);
  if (!assignment) {
    state.counters.assignment += 1;
    assignment = {
      id: `ASN-${String(state.counters.assignment).padStart(4, '0')}`,
      billId: bill.id,
      memberId: member.id,
      requiredAmount: bill.requiredAmount,
      verifiedAmountPaid: 0,
      outstandingBalance: bill.requiredAmount,
      paymentStatus: 'unpaid',
    };
    state.assignments.push(assignment);
  }
  const dt = getBangkokDateTime();
  state.counters.transaction += 1;
  const txnId = `TXN-${dt.date.replace(/-/g, '')}-${String(state.counters.transaction).padStart(3, '0')}`;
  const txn = {
    id: txnId,
    date: dt.date,
    time: dt.time,
    memberId: member.id,
    memberNickname: member.nickname,
    billId: bill.id,
    billType: bill.nameEn,
    billNameTh: bill.nameTh,
    billingPeriod: bill.billingPeriod,
    requiredAmount: assignment.requiredAmount,
    amountPaid: Math.round(parsed.data.amountPaid * 100) / 100,
    paymentMethod: parsed.data.paymentMethod,
    proofFileId: '',
    proofFileName: '',
    proofUrl: '',
    verificationStatus: parsed.data.autoVerify ? ('verified' as const) : ('pending_verification' as const),
    verifiedBy: parsed.data.autoVerify ? req.session!.label : '',
    verificationDate: parsed.data.autoVerify ? dt.iso : '',
    rejectionReason: '',
    remarks: sanitizeText(parsed.data.remarks || 'Recorded manually by administrator', 400),
  };
  state.transactions.unshift(txn);
  recalculateAssignment(state, bill.id, member.id);
  addActivityLog(
    state,
    'MANUAL_PAYMENT_RECORDED',
    req.session!.label,
    txnId,
    `Manually recorded ฿${txn.amountPaid.toFixed(2)} for ${member.nickname} (${bill.nameEn}, ${txn.verificationStatus}).`
  );
  saveState(state);
  res.status(201).json({ transaction: txn });
});

app.patch('/api/admin/transactions/:id', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      amountPaid: z.number().finite().positive().max(1_000_000).optional(),
      paymentMethod: z.enum(['cash', 'bank_transfer']).optional(),
      remarks: z.string().max(400).optional(),
      auditNote: z.string().min(3).max(300),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please include an audit note explaining this correction.' });
    return;
  }
  const state = loadState();
  const txn = state.transactions.find((t) => t.id === req.params.id);
  if (!txn) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }
  const prevAmount = txn.amountPaid;
  if (parsed.data.amountPaid !== undefined) txn.amountPaid = Math.round(parsed.data.amountPaid * 100) / 100;
  if (parsed.data.paymentMethod !== undefined) txn.paymentMethod = parsed.data.paymentMethod;
  if (parsed.data.remarks !== undefined) txn.remarks = sanitizeText(parsed.data.remarks, 400);

  recalculateAssignment(state, txn.billId, txn.memberId);
  addActivityLog(
    state,
    'TRANSACTION_CORRECTED',
    req.session!.label,
    txn.id,
    `Corrected ${txn.id} (฿${prevAmount} -> ฿${txn.amountPaid}): ${sanitizeText(parsed.data.auditNote, 300)}`
  );
  saveState(state);
  res.json({ transaction: txn });
});

// Settings & QR Upload
app.put('/api/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z
    .object({
      departmentName: z.string().min(2).max(100),
      bankName: z.string().min(1).max(100),
      bankCode: z.string().max(20).optional().default(''),
      accountHolder: z.string().min(1).max(120),
      bankAccountNumber: z.string().min(1).max(60),
      defaultLanguage: z.enum(['en', 'th']),
      accessCodeEnabled: z.boolean().optional(),
      newAccessCode: z.string().max(64).optional(),
      googleSheetUrl: z.string().max(300).optional().default(''),
      googleDriveFolderUrl: z.string().max(300).optional().default(''),
      appsScriptWebAppUrl: z.string().max(300).optional().default(''),
      adminEmail: z.string().max(120).optional().default(''),
      newAdminPassword: z.string().max(128).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please check the settings fields and try again.' });
    return;
  }
  const d = parsed.data;
  if (!isValidExternalHttpsUrl(d.googleSheetUrl) || !isValidExternalHttpsUrl(d.googleDriveFolderUrl)) {
    res.status(400).json({ error: 'Google Sheet and Drive links must be valid https:// URLs.' });
    return;
  }
  if (!isValidAppsScriptUrl(d.appsScriptWebAppUrl)) {
    res.status(400).json({ error: 'Apps Script Web App URL must use https://script.google.com.' });
    return;
  }

  const state = loadState();
  state.settings.departmentName = sanitizeText(d.departmentName, 100);
  state.settings.bankName = sanitizeText(d.bankName, 100);
  state.settings.bankCode = sanitizeText(d.bankCode, 20);
  state.settings.accountHolder = sanitizeText(d.accountHolder, 120);
  state.settings.bankAccountNumber = sanitizeText(d.bankAccountNumber, 60);
  state.settings.defaultLanguage = d.defaultLanguage;
  state.settings.googleSheetUrl = d.googleSheetUrl.trim();
  state.settings.googleDriveFolderUrl = d.googleDriveFolderUrl.trim();
  state.settings.appsScriptWebAppUrl = d.appsScriptWebAppUrl.trim();
  state.settings.adminEmail = sanitizeText(d.adminEmail, 120);

  if (d.newAccessCode && d.newAccessCode.trim().length >= 4) {
    const { salt, hash } = hashSecret(d.newAccessCode.trim());
    state.auth.accessCodeSalt = salt;
    state.auth.accessCodeHash = hash;
  }
  if (d.accessCodeEnabled !== undefined) {
    state.settings.accessCodeEnabled = d.accessCodeEnabled && Boolean(state.auth.accessCodeHash);
  }
  if (d.newAdminPassword && d.newAdminPassword.length >= 8 && !getEnvAdminPasscode()) {
    const { salt, hash } = hashSecret(d.newAdminPassword);
    state.auth.adminSalt = salt;
    state.auth.adminHash = hash;
  }

  addActivityLog(state, 'SETTINGS_UPDATED', req.session!.label, 'SETTINGS', 'Updated bank details and system settings.');
  saveState(state);
  res.json({ ok: true, settings: getPublicSettings(state) });
});

app.post('/api/admin/settings/qr', requireAdmin, (req: AuthedRequest, res) => {
  const parsed = z.object({ qrImageBase64: z.string().min(30) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please select a valid QR code image.' });
    return;
  }
  try {
    const state = loadState();
    const saved = saveQrCodeImage(state, parsed.data.qrImageBase64);
    addActivityLog(state, 'QR_CODE_UPDATED', req.session!.label, saved.fileId, `Uploaded new payment QR code (${saved.fileName}).`);
    saveState(state);
    res.json({ ok: true, fileId: saved.fileId, updatedAt: state.settings.qrCodeUpdatedAt });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to upload QR code.' });
  }
});

app.delete('/api/admin/settings/qr', requireAdmin, (req: AuthedRequest, res) => {
  const state = loadState();
  if (state.settings.qrCodeFileName) {
    const oldAbs = resolveSafeSubPath(QR_DIR, state.settings.qrCodeFileName);
    if (oldAbs && fs.existsSync(oldAbs)) {
      fs.unlinkSync(oldAbs);
    }
  }
  state.settings.hasQrCode = false;
  state.settings.qrCodeFileId = '';
  state.settings.qrCodeFileName = '';
  state.settings.qrCodeMimeType = '';
  state.settings.qrCodeUpdatedAt = '';
  addActivityLog(state, 'QR_CODE_REMOVED', req.session!.label, 'QR', 'Removed payment QR code.');
  saveState(state);
  res.json({ ok: true });
});

// CSV Export
app.get('/api/admin/export/csv', requireAdmin, (req, res) => {
  const state = loadState();
  const type = String(req.query.type || 'transactions');
  let csv = '';

  if (type === 'summary') {
    const headers = ['Assignment ID', 'Bill ID', 'Billing Period', 'Member ID', 'Nickname', 'Required Amount', 'Verified Amount Paid', 'Outstanding Balance', 'Payment Status'];
    const billMap = new Map(state.bills.map((b) => [b.id, b]));
    const memberMap = new Map(state.members.map((m) => [m.id, m]));
    const rows = state.assignments.map((a) => [
      a.id,
      a.billId,
      billMap.get(a.billId)?.billingPeriod || '',
      a.memberId,
      memberMap.get(a.memberId)?.nickname || '',
      a.requiredAmount.toFixed(2),
      a.verifiedAmountPaid.toFixed(2),
      a.outstandingBalance.toFixed(2),
      a.paymentStatus,
    ]);
    csv = [headers, ...rows].map((row) => row.map(sanitizeCsvCell).join(',')).join('\r\n');
  } else {
    const headers = [
      'Transaction ID', 'Date', 'Time', 'Member ID', 'Member Nickname', 'Bill ID', 'Bill Type',
      'Billing Period', 'Required Amount', 'Amount Paid', 'Payment Method', 'Proof File ID',
      'Verification Status', 'Verified By', 'Verification Date', 'Rejection Reason', 'Remarks',
    ];
    const rows = state.transactions.map((t) => [
      t.id, t.date, t.time, t.memberId, t.memberNickname, t.billId, t.billType,
      t.billingPeriod, t.requiredAmount.toFixed(2), t.amountPaid.toFixed(2), t.paymentMethod,
      t.proofFileId, t.verificationStatus, t.verifiedBy, t.verificationDate, t.rejectionReason, t.remarks,
    ]);
    csv = [headers, ...rows].map((row) => row.map(sanitizeCsvCell).join(',')).join('\r\n');
  }

  addActivityLog(state, 'CSV_EXPORTED', (req as AuthedRequest).session!.label, type, `Exported ${type} CSV report.`);
  saveState(state);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="ts-fld-${type}-${getBangkokDateTime().date}.csv"`);
  res.send('\uFEFF' + csv);
});

// Recalculate endpoint for maintenance
app.post('/api/admin/recalculate', requireAdmin, (req: AuthedRequest, res) => {
  const state = loadState();
  recalculateAllAssignments(state);
  addActivityLog(state, 'RECALCULATED', req.session!.label, 'ALL', 'Recalculated all bill assignment balances.');
  saveState(state);
  res.json({ ok: true });
});

// Serve Google Apps Script deliverable files to authorized admin
const GAS_DIR = path.resolve(process.cwd(), 'google-apps-script');
const GAS_FILES = [
  { filename: 'Code.gs', title: 'Code.gs', language: 'javascript', description: 'Google Apps Script backend, Sheets/Drive initializer, LockService, auth, and API handlers' },
  { filename: 'Index.html', title: 'Index.html', language: 'html', description: 'Bilingual mobile-responsive member portal shell' },
  { filename: 'Styles.html', title: 'Styles.html', language: 'css', description: 'Pastel design system, Poppins + Noto Sans Thai typography, 48px touch targets' },
  { filename: 'JavaScript.html', title: 'JavaScript.html', language: 'javascript', description: 'EN/TH dictionary, 7-step payment wizard, canvas image compression, lookup, and API bridge' },
  { filename: 'Admin.html', title: 'Admin.html', language: 'html', description: 'Protected administrator console for verification, bills, members, QR upload, and CSV export' },
  { filename: 'SETUP_GUIDE.md', title: 'SETUP_GUIDE.md', language: 'markdown', description: 'Step-by-step non-technical deployment guide and testing checklist' },
];

app.get('/api/admin/apps-script-bundle', requireAdmin, (_req, res) => {
  const files = GAS_FILES.map((item) => {
    const abs = resolveSafeSubPath(GAS_DIR, item.filename);
    const content = abs && fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
    return { ...item, content };
  });
  res.json({ files });
});

// ---------- VITE / STATIC SERVING ----------

async function startServer() {
  loadState();
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TS-FLD Billing System running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
