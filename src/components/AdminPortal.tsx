import {
  Archive,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FolderOpen,
  Lock,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { getMethodLabel, type Translations } from '../i18n';
import type {
  ActivityLogRecord,
  AdminSettings,
  BillAssignmentRecord,
  BillRecord,
  Language,
  MemberRecord,
  PaymentMethod,
  TransactionRecord,
} from '../types';
import { compressImageFile, formatBaht } from '../utils';
import { AppsScriptPanel } from './AppsScriptPanel';
import { CollectionChart } from './CollectionChart';
import { GoogleWorkspacePanel } from './GoogleWorkspacePanel';
import { StatusLabel } from './StatusLabel';

type AdminTab = 'overview' | 'verify' | 'bills' | 'members' | 'manual' | 'bank' | 'workspace' | 'logs' | 'gas';

interface AdminOverviewData {
  members: MemberRecord[];
  bills: BillRecord[];
  assignments: BillAssignmentRecord[];
  transactions: TransactionRecord[];
  settings: AdminSettings;
  activityLogs: ActivityLogRecord[];
  hasEnvAdminPasscode: boolean;
}

interface AdminPortalProps {
  lang: Language;
  t: Translations;
  adminToken: string | null;
  onTokenChange: (token: string | null) => void;
  onDataChanged: () => void;
  onExit: () => void;
  onNotify: (msg: string, type: 'success' | 'error') => void;
}

export function AdminPortal({
  lang,
  t,
  adminToken,
  onTokenChange,
  onDataChanged,
  onExit,
  onNotify,
}: AdminPortalProps) {
  const [authChecking, setAuthChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [adminLabel, setAdminLabel] = useState('Department Admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [setupName, setSetupName] = useState('Department Admin');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [tab, setTab] = useState<AdminTab>('verify');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Verify tab filters
  const [txnSearch, setTxnSearch] = useState('');
  const [txnStatusFilter, setTxnStatusFilter] = useState('all');
  const [txnBillFilter, setTxnBillFilter] = useState('all');

  // Receipt modal
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptTitle, setReceiptTitle] = useState<string>('');
  const [receiptLoading, setReceiptLoading] = useState(false);

  // Reject modal
  const [rejectTarget, setRejectTarget] = useState<TransactionRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Correct modal
  const [correctTarget, setCorrectTarget] = useState<TransactionRecord | null>(null);
  const [correctAmount, setCorrectAmount] = useState('');
  const [correctMethod, setCorrectMethod] = useState<PaymentMethod>('bank_transfer');
  const [correctRemarks, setCorrectRemarks] = useState('');
  const [correctAuditNote, setCorrectAuditNote] = useState('');

  // Member form
  const [newNickname, setNewNickname] = useState('');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editingMemberName, setEditingMemberName] = useState('');

  // Bill form
  const [billNameEn, setBillNameEn] = useState('');
  const [billNameTh, setBillNameTh] = useState('');
  const [billCategory, setBillCategory] = useState('Electricity');
  const [billPeriod, setBillPeriod] = useState('2026-12');
  const [billDesc, setBillDesc] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDue, setBillDue] = useState('2026-12-31');
  const [assignAll, setAssignAll] = useState(true);
  const [selectedBillMembers, setSelectedBillMembers] = useState<string[]>([]);
  const [archivePeriodInput, setArchivePeriodInput] = useState('2026-12');

  // Manual entry form
  const [manualBillId, setManualBillId] = useState('');
  const [manualMemberId, setManualMemberId] = useState('');
  const [manualAmount, setManualAmount] = useState('');
  const [manualMethod, setManualMethod] = useState<PaymentMethod>('cash');
  const [manualRemarks, setManualRemarks] = useState('');
  const [manualAutoVerify, setManualAutoVerify] = useState(true);

  // Settings form
  const [settingsDraft, setSettingsDraft] = useState<AdminSettings | null>(null);
  const [newAccessCode, setNewAccessCode] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const qrInputRef = useRef<HTMLInputElement>(null);

  const authHeaders = useCallback(
    (): Record<string, string> => (adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
    [adminToken]
  );

  const fetchAuthStatus = useCallback(async () => {
    setAuthChecking(true);
    try {
      const res = await fetch('/api/admin/auth-status', { headers: authHeaders() });
      const json = await res.json();
      setNeedsSetup(Boolean(json.needsSetup));
      if (json.adminLabel) setAdminLabel(json.adminLabel);
      if (!json.authenticated && adminToken) {
        onTokenChange(null);
      }
    } catch {
      setAuthError(t.errorGeneric);
    } finally {
      setAuthChecking(false);
    }
  }, [adminToken, authHeaders, onTokenChange, t.errorGeneric]);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  const loadOverview = useCallback(async () => {
    if (!adminToken) return;
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/overview', { headers: authHeaders() });
      if (res.status === 401) {
        onTokenChange(null);
        return;
      }
      const json: AdminOverviewData = await res.json();
      setOverview(json);
      setSettingsDraft(json.settings);
      if (!manualBillId && json.bills[0]) setManualBillId(json.bills[0].id);
      if (!manualMemberId && json.members[0]) setManualMemberId(json.members[0].id);
    } catch {
      onNotify(t.errorGeneric, 'error');
    } finally {
      setLoadingData(false);
    }
  }, [adminToken, authHeaders, onTokenChange, onNotify, t.errorGeneric, manualBillId, manualMemberId]);

  useEffect(() => {
    if (adminToken) {
      loadOverview();
    }
  }, [adminToken, loadOverview]);

  useEffect(() => {
    return () => {
      if (receiptUrl) {
        URL.revokeObjectURL(receiptUrl);
      }
    };
  }, [receiptUrl]);

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (setupPassword.length < 8) {
      setAuthError('Password must be at least 8 characters.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: setupPassword, adminLabel: setupName }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || t.errorGeneric);
        return;
      }
      onTokenChange(json.token);
      setNeedsSetup(false);
      onNotify('Administrator account configured.', 'success');
    } catch {
      setAuthError(t.errorGeneric);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: loginPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.needsSetup) setNeedsSetup(true);
        setAuthError(json.error || t.errorGeneric);
        return;
      }
      setLoginPassword('');
      onTokenChange(json.token);
    } catch {
      setAuthError(t.errorGeneric);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST', headers: authHeaders() });
    } catch {
      // ignore
    }
    onTokenChange(null);
    setOverview(null);
  };

  const openReceiptPreview = async (txn: TransactionRecord) => {
    if (!txn.proofFileId) return;
    setReceiptLoading(true);
    setReceiptTitle(`${txn.id} · ${txn.memberNickname}`);
    if (receiptUrl) URL.revokeObjectURL(receiptUrl);
    setReceiptUrl(null);
    try {
      const res = await fetch(`/api/admin/proofs/${encodeURIComponent(txn.proofFileId)}`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        onNotify('Receipt file could not be loaded.', 'error');
        return;
      }
      const blob = await res.blob();
      setReceiptUrl(URL.createObjectURL(blob));
    } catch {
      onNotify(t.errorGeneric, 'error');
    } finally {
      setReceiptLoading(false);
    }
  };

  const handleVerifyApprove = async (txn: TransactionRecord) => {
    const res = await fetch(`/api/admin/transactions/${encodeURIComponent(txn.id)}/verify`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify' }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || t.errorGeneric, 'error');
      return;
    }
    onNotify(`Verified ${txn.id}`, 'success');
    await loadOverview();
    onDataChanged();
  };

  const handleConfirmReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) return;
    const res = await fetch(`/api/admin/transactions/${encodeURIComponent(rejectTarget.id)}/verify`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reject', rejectionReason: rejectReason.trim() }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || t.errorGeneric, 'error');
      return;
    }
    onNotify(`Rejected ${rejectTarget.id}`, 'success');
    setRejectTarget(null);
    setRejectReason('');
    await loadOverview();
    onDataChanged();
  };

  const handleSaveCorrection = async (e: FormEvent) => {
    e.preventDefault();
    if (!correctTarget) return;
    const res = await fetch(`/api/admin/transactions/${encodeURIComponent(correctTarget.id)}`, {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amountPaid: Number(correctAmount),
        paymentMethod: correctMethod,
        remarks: correctRemarks,
        auditNote: correctAuditNote.trim(),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || t.errorGeneric, 'error');
      return;
    }
    onNotify(`Updated ${correctTarget.id}`, 'success');
    setCorrectTarget(null);
    await loadOverview();
    onDataChanged();
  };

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!newNickname.trim()) return;
    const res = await fetch('/api/admin/members', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: newNickname.trim() }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || t.errorGeneric, 'error');
      return;
    }
    setNewNickname('');
    onNotify(`Added ${json.member.nickname}`, 'success');
    await loadOverview();
    onDataChanged();
  };

  const handleToggleMemberStatus = async (m: MemberRecord) => {
    const nextStatus = m.status === 'active' ? 'inactive' : 'active';
    const res = await fetch(`/api/admin/members/${encodeURIComponent(m.id)}`, {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadOverview();
      onDataChanged();
    }
  };

  const handleSaveMemberName = async (id: string) => {
    if (!editingMemberName.trim()) return;
    const res = await fetch(`/api/admin/members/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: editingMemberName.trim() }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || t.errorGeneric, 'error');
      return;
    }
    setEditingMemberId(null);
    await loadOverview();
    onDataChanged();
  };

  const handleCreateBill = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/bills', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nameEn: billNameEn.trim(),
        nameTh: billNameTh.trim(),
        category: billCategory.trim(),
        billingPeriod: billPeriod,
        description: billDesc.trim(),
        requiredAmount: Number(billAmount),
        dueDate: billDue,
        assignToAll: assignAll,
        memberIds: assignAll ? [] : selectedBillMembers,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || t.errorGeneric, 'error');
      return;
    }
    setBillNameEn('');
    setBillNameTh('');
    setBillDesc('');
    setBillAmount('');
    onNotify(`Created bill (${json.assignedCount} assigned)`, 'success');
    await loadOverview();
    onDataChanged();
  };

  const handleToggleBillStatus = async (bill: BillRecord, status: BillRecord['status']) => {
    const res = await fetch(`/api/admin/bills/${encodeURIComponent(bill.id)}`, {
      method: 'PATCH',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadOverview();
      onDataChanged();
    }
  };

  const handleArchivePeriod = async () => {
    const res = await fetch('/api/admin/bills/archive-period', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ period: archivePeriodInput }),
    });
    const json = await res.json();
    if (res.ok) {
      onNotify(`Archived ${json.archivedCount} bill(s) for ${archivePeriodInput}`, 'success');
      await loadOverview();
      onDataChanged();
    }
  };

  const handleRecordManual = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/transactions/manual', {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        billId: manualBillId,
        memberId: manualMemberId,
        amountPaid: Number(manualAmount),
        paymentMethod: manualMethod,
        remarks: manualRemarks,
        autoVerify: manualAutoVerify,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || t.errorGeneric, 'error');
      return;
    }
    setManualAmount('');
    setManualRemarks('');
    onNotify(`Recorded ${json.transaction.id}`, 'success');
    await loadOverview();
    onDataChanged();
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...settingsDraft,
        newAccessCode: newAccessCode.trim() || undefined,
        newAdminPassword: newAdminPassword.trim() || undefined,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      onNotify(json.error || t.errorGeneric, 'error');
      return;
    }
    setNewAccessCode('');
    setNewAdminPassword('');
    onNotify('Settings saved.', 'success');
    await loadOverview();
    onDataChanged();
  };

  const handleUploadQr = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 1000, 0.92);
      const res = await fetch('/api/admin/settings/qr', {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ qrImageBase64: compressed.dataUrl }),
      });
      const json = await res.json();
      if (!res.ok) {
        onNotify(json.error || t.errorGeneric, 'error');
        return;
      }
      onNotify('Official payment QR code uploaded.', 'success');
      await loadOverview();
      onDataChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.errorGeneric, 'error');
    }
  };

  const handleRemoveQr = async () => {
    const res = await fetch('/api/admin/settings/qr', {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (res.ok) {
      onNotify('QR code removed.', 'success');
      await loadOverview();
      onDataChanged();
    }
  };

  const handleDownloadCsv = async (type: 'transactions' | 'summary') => {
    const res = await fetch(`/api/admin/export/csv?type=${type}`, { headers: authHeaders() });
    if (!res.ok) {
      onNotify(t.errorGeneric, 'error');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ts-fld-${type}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredTxns = useMemo(() => {
    if (!overview) return [];
    const q = txnSearch.trim().toLowerCase();
    return overview.transactions.filter((txn) => {
      if (txnStatusFilter !== 'all' && txn.verificationStatus !== txnStatusFilter) return false;
      if (txnBillFilter !== 'all' && txn.billId !== txnBillFilter) return false;
      if (
        q &&
        !txn.id.toLowerCase().includes(q) &&
        !txn.memberNickname.toLowerCase().includes(q) &&
        !txn.billType.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [overview, txnSearch, txnStatusFilter, txnBillFilter]);

  const pendingBadgeCount = overview
    ? overview.transactions.filter((x) => x.verificationStatus === 'pending_verification').length
    : 0;

  if (authChecking) {
    return (
      <div className="soft-card mx-auto max-w-md rounded-2xl p-10 text-center text-sm text-[#646B84]">
        {t.loadingText}
      </div>
    );
  }

  // First-Run Setup or Login Gate
  if (!adminToken) {
    return (
      <div className="animate-gentle-in mx-auto max-w-md py-6">
        <div className="soft-card rounded-3xl p-6 sm:p-8">
          <div className="mb-6 flex flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8DFFF] text-[#7564C8]">
              {needsSetup ? <ShieldCheck className="h-7 w-7" /> : <Lock className="h-7 w-7" />}
            </span>
            <h1 className="mt-4 text-xl font-bold text-[#30354B]">
              {needsSetup ? t.adminSetupTitle : t.adminLoginTitle}
            </h1>
            <p className="mt-1 text-sm text-[#646B84]">
              {needsSetup ? t.adminSetupDesc : t.adminLoginDesc}
            </p>
          </div>

          {needsSetup ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <label className="block text-xs font-medium text-[#646B84]">
                <span>{t.adminLabelField}</span>
                <input
                  type="text"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  className="touch-target mt-1 w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-4 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
                />
              </label>
              <label className="block text-xs font-medium text-[#646B84]">
                <span>{t.adminPasswordLabel}</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  className="touch-target mt-1 w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-4 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
                />
              </label>
              <label className="block text-xs font-medium text-[#646B84]">
                <span>{t.adminConfirmPasswordLabel}</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  className="touch-target mt-1 w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-4 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
                />
              </label>
              {authError && (
                <p className="rounded-xl bg-[#FCE1EA] px-3.5 py-2.5 text-xs font-medium text-[#96244A]">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authSubmitting}
                className="touch-target w-full cursor-pointer rounded-xl bg-[#7564C8] text-sm font-bold text-white hover:bg-[#6251B6] disabled:opacity-50"
              >
                {authSubmitting ? t.loadingText : t.createAdminBtn}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block text-xs font-medium text-[#646B84]">
                <span>{t.adminPasswordLabel}</span>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="touch-target mt-1 w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-4 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
                />
              </label>
              {authError && (
                <p className="rounded-xl bg-[#FCE1EA] px-3.5 py-2.5 text-xs font-medium text-[#96244A]">
                  {authError}
                </p>
              )}
              <button
                type="submit"
                disabled={authSubmitting}
                className="touch-target w-full cursor-pointer rounded-xl bg-[#7564C8] text-sm font-bold text-white hover:bg-[#6251B6] disabled:opacity-50"
              >
                {authSubmitting ? t.loadingText : t.signInBtn}
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={onExit}
            className="touch-target mt-4 w-full cursor-pointer rounded-xl bg-[#F2F4FA] text-sm font-semibold text-[#30354B] hover:bg-[#E7EAF3]"
          >
            {t.backToDashboard}
          </button>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'verify', label: `${t.tabVerify}${pendingBadgeCount > 0 ? ` (${pendingBadgeCount})` : ''}` },
    { id: 'workspace', label: lang === 'th' ? 'Google Drive & Sheets' : 'Drive & Sheets' },
    { id: 'overview', label: t.tabOverview },
    { id: 'bills', label: t.tabBills },
    { id: 'members', label: t.tabMembers },
    { id: 'manual', label: t.tabManual },
    { id: 'bank', label: t.tabBank },
    { id: 'logs', label: t.tabLogs },
    { id: 'gas', label: t.tabAppsScript },
  ];

  const totalVerified = overview
    ? overview.assignments.reduce((s, a) => s + a.verifiedAmountPaid, 0)
    : 0;
  const totalExpected = overview
    ? overview.assignments.reduce((s, a) => s + a.requiredAmount, 0)
    : 0;
  const totalOutstanding = overview
    ? overview.assignments.reduce((s, a) => s + a.outstandingBalance, 0)
    : 0;

  return (
    <div className="animate-gentle-in space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#30354B]">{t.adminTitle}</h1>
          <p className="text-xs text-[#646B84]">{adminLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleDownloadCsv('transactions')}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-[#30354B] border border-[#DCE1EE] hover:bg-[#F3F0FF]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-[#30354B] border border-[#DCE1EE] hover:bg-[#F3F0FF]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#FCE1EA] px-4 text-xs font-semibold text-[#96244A] hover:bg-[#F8CAD9]"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.signOutBtn}</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl bg-white p-1.5 border border-[#E7EAF3]">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[44px] shrink-0 cursor-pointer whitespace-nowrap rounded-xl px-4 text-xs font-semibold transition-colors ${
              tab === item.id
                ? 'bg-[#7564C8] text-white'
                : 'text-[#646B84] hover:bg-[#F3F0FF] hover:text-[#30354B]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loadingData && !overview ? (
        <div className="soft-card rounded-2xl p-10 text-center text-sm text-[#646B84]">
          {t.loadingText}
        </div>
      ) : null}

      {/* TAB: Verify Payments */}
      {overview && tab === 'verify' && (
        <div className="space-y-4">
          <div className="soft-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#646B84]" />
              <input
                type="search"
                value={txnSearch}
                onChange={(e) => setTxnSearch(e.target.value)}
                placeholder="Search ID, nickname, bill..."
                className="touch-target w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] pr-3 pl-10 text-sm focus:border-[#7564C8] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={txnStatusFilter}
              onChange={(e) => setTxnStatusFilter(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm font-medium"
            >
              <option value="all">{t.filterAllStatuses}</option>
              <option value="pending_verification">{t.statusPending}</option>
              <option value="verified">{t.statusVerified}</option>
              <option value="rejected">{t.statusRejected}</option>
            </select>
            <select
              value={txnBillFilter}
              onChange={(e) => setTxnBillFilter(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm font-medium"
            >
              <option value="all">{t.filterAllBills}</option>
              {overview.bills.map((b) => (
                <option key={b.id} value={b.id}>
                  {lang === 'th' ? b.nameTh : b.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="soft-card divide-y divide-[#EEF0F7] overflow-hidden rounded-2xl">
            {filteredTxns.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#646B84]">{t.noDataYet}</p>
            ) : (
              filteredTxns.map((txn) => (
                <div key={txn.id} className="space-y-3 p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-nums text-sm font-bold text-[#7564C8]">{txn.id}</span>
                        <StatusLabel status={txn.verificationStatus} t={t} />
                      </div>
                      <p className="mt-1 text-base font-semibold text-[#30354B]">
                        {txn.memberNickname} · {lang === 'th' ? txn.billNameTh : txn.billType} ({txn.billingPeriod})
                      </p>
                      <p className="tabular-nums text-xs text-[#646B84]">
                        {txn.date} {txn.time} · {getMethodLabel(txn.paymentMethod, t)}
                        {txn.remarks ? ` · ${txn.remarks}` : ''}
                      </p>
                      {txn.rejectionReason && (
                        <p className="mt-1 text-xs font-medium text-[#96244A]">
                          {t.rejectionReason}: {txn.rejectionReason}
                        </p>
                      )}
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="tabular-nums text-xl font-bold text-[#30354B]">
                        {formatBaht(txn.amountPaid)}
                      </p>
                      <p className="tabular-nums text-xs text-[#646B84]">
                        {t.colRequired}: {formatBaht(txn.requiredAmount)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {txn.proofFileId && (
                      <button
                        type="button"
                        onClick={() => openReceiptPreview(txn)}
                        className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#DCEEFF] px-4 text-xs font-semibold text-[#1B538F] hover:bg-[#C6E1FF]"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span>{t.viewReceiptBtn}</span>
                      </button>
                    )}
                    {txn.verificationStatus !== 'verified' && (
                      <button
                        type="button"
                        onClick={() => handleVerifyApprove(txn)}
                        className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#D9F4E5] px-4 text-xs font-semibold text-[#1A6340] hover:bg-[#BDEBD2]"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>{t.approveBtn}</span>
                      </button>
                    )}
                    {txn.verificationStatus !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => {
                          setRejectTarget(txn);
                          setRejectReason('');
                        }}
                        className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#FCE1EA] px-4 text-xs font-semibold text-[#96244A] hover:bg-[#F8CAD9]"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>{t.rejectBtn}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCorrectTarget(txn);
                        setCorrectAmount(String(txn.amountPaid));
                        setCorrectMethod(txn.paymentMethod);
                        setCorrectRemarks(txn.remarks);
                        setCorrectAuditNote('');
                      }}
                      className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#F2F4FA] px-4 text-xs font-semibold text-[#30354B] hover:bg-[#E7EAF3]"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                      <span>{t.correctBtn}</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: Overview & Reports */}
      {overview && tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div className="soft-card rounded-2xl p-5">
              <p className="text-xs text-[#646B84]">{t.totalExpected}</p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-[#30354B]">{formatBaht(totalExpected)}</p>
            </div>
            <div className="soft-card rounded-2xl p-5">
              <p className="text-xs text-[#646B84]">{t.totalVerified}</p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-[#1A6340]">{formatBaht(totalVerified)}</p>
            </div>
            <div className="soft-card rounded-2xl p-5">
              <p className="text-xs text-[#646B84]">{t.totalOutstanding}</p>
              <p className="tabular-nums mt-1 text-2xl font-bold text-[#96244A]">{formatBaht(totalOutstanding)}</p>
            </div>
          </div>

          <div className="soft-card rounded-2xl p-5">
            <h3 className="mb-4 text-base font-semibold text-[#30354B]">Collection by Bill Type</h3>
            <CollectionChart bills={overview.bills} assignments={overview.assignments} lang={lang} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => handleDownloadCsv('transactions')}
              className="touch-target flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#E8DFFF] px-5 text-sm font-semibold text-[#4E3EA2] hover:bg-[#DDD1FF]"
            >
              <Download className="h-4 w-4" />
              <span>{t.exportTransactionsCsv}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCsv('summary')}
              className="touch-target flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#DCEEFF] px-5 text-sm font-semibold text-[#1B538F] hover:bg-[#C6E1FF]"
            >
              <Download className="h-4 w-4" />
              <span>{t.exportSummaryCsv}</span>
            </button>
            {overview.settings.googleSheetUrl && (
              <a
                href={overview.settings.googleSheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-target flex items-center justify-center gap-2 rounded-2xl bg-[#D9F4E5] px-5 text-sm font-semibold text-[#1A6340]"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{t.openSheetBtn}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {overview.settings.googleDriveFolderUrl && (
              <a
                href={overview.settings.googleDriveFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-target flex items-center justify-center gap-2 rounded-2xl bg-[#FFF2CC] px-5 text-sm font-semibold text-[#7F5800]"
              >
                <FolderOpen className="h-4 w-4" />
                <span>{t.openDriveBtn}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* TAB: Bills */}
      {overview && tab === 'bills' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateBill} className="soft-card rounded-2xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#30354B]">{t.createBillBtn}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Bill Name (English)"
                value={billNameEn}
                onChange={(e) => setBillNameEn(e.target.value)}
                className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder="ชื่อรายการบิล (ภาษาไทย)"
                value={billNameTh}
                onChange={(e) => setBillNameTh(e.target.value)}
                className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm"
              />
              <select
                value={billCategory}
                onChange={(e) => setBillCategory(e.target.value)}
                className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm"
              >
                <option value="Electricity">Electricity Bill</option>
                <option value="Water">Water Bill</option>
                <option value="Internet">Internet Bill</option>
                <option value="Department Fund">Department Fund</option>
                <option value="Monthly Contribution">Monthly Contribution</option>
                <option value="Food and Snacks">Food and Snacks</option>
                <option value="Special Events">Special Events</option>
                <option value="Other Expenses">Other Expenses</option>
              </select>
              <input
                type="month"
                required
                value={billPeriod}
                onChange={(e) => setBillPeriod(e.target.value)}
                className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm"
              />
              <input
                type="number"
                required
                min="1"
                step="0.01"
                placeholder="Amount (฿)"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                className="touch-target tabular-nums rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm"
              />
              <input
                type="date"
                required
                value={billDue}
                onChange={(e) => setBillDue(e.target.value)}
                className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm"
              />
            </div>
            <input
              type="text"
              placeholder="Description"
              value={billDesc}
              onChange={(e) => setBillDesc(e.target.value)}
              className="touch-target w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm"
            />
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#30354B]">
                <input
                  type="checkbox"
                  checked={assignAll}
                  onChange={(e) => setAssignAll(e.target.checked)}
                  className="h-5 w-5 accent-[#7564C8]"
                />
                <span>Assign to all active members</span>
              </label>
              {!assignAll && (
                <div className="flex flex-wrap gap-2">
                  {overview.members
                    .filter((m) => m.status === 'active')
                    .map((m) => {
                      const picked = selectedBillMembers.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setSelectedBillMembers((prev) =>
                              picked ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                            )
                          }
                          className={`min-h-[38px] cursor-pointer rounded-xl px-3.5 text-xs font-semibold ${
                            picked ? 'bg-[#7564C8] text-white' : 'bg-[#F2F4FA] text-[#30354B]'
                          }`}
                        >
                          {m.nickname}
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
            <button
              type="submit"
              className="touch-target inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#7564C8] px-6 text-sm font-semibold text-white hover:bg-[#6251B6]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.createBillBtn}</span>
            </button>
          </form>

          <div className="soft-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <div className="flex items-center gap-2">
              <Archive className="h-4 w-4 text-[#646B84]" />
              <span className="text-sm font-semibold text-[#30354B]">{t.archivePeriodBtn}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={archivePeriodInput}
                onChange={(e) => setArchivePeriodInput(e.target.value)}
                className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm"
              />
              <button
                type="button"
                onClick={handleArchivePeriod}
                className="touch-target cursor-pointer rounded-xl bg-[#FFF2CC] px-4 text-xs font-semibold text-[#7F5800] hover:bg-[#FDE6A4]"
              >
                {t.archivePeriodBtn}
              </button>
            </div>
          </div>

          <div className="soft-card divide-y divide-[#EEF0F7] rounded-2xl">
            {overview.bills.map((bill) => (
              <div key={bill.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-[#30354B]">
                    {bill.nameEn} · {bill.nameTh}
                  </p>
                  <p className="tabular-nums text-xs text-[#646B84]">
                    {bill.id} · {bill.billingPeriod} · {formatBaht(bill.requiredAmount)} · Due {bill.dueDate}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={bill.status}
                    onChange={(e) => handleToggleBillStatus(bill, e.target.value as BillRecord['status'])}
                    className="min-h-[40px] rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-xs font-semibold"
                  >
                    <option value="active">{t.activeLabel}</option>
                    <option value="inactive">{t.inactiveLabel}</option>
                    <option value="archived">{t.archivedLabel}</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Members */}
      {overview && tab === 'members' && (
        <div className="space-y-4">
          <form onSubmit={handleAddMember} className="soft-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row">
            <input
              type="text"
              required
              placeholder="New member nickname"
              value={newNickname}
              onChange={(e) => setNewNickname(e.target.value)}
              className="touch-target flex-1 rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-4 text-sm"
            />
            <button
              type="submit"
              className="touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7564C8] px-6 text-sm font-semibold text-white hover:bg-[#6251B6]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.addMemberBtn}</span>
            </button>
          </form>

          <div className="soft-card divide-y divide-[#EEF0F7] rounded-2xl">
            {overview.members.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-3">
                  <span className="tabular-nums text-xs font-semibold text-[#646B84]">{m.id}</span>
                  {editingMemberId === m.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingMemberName}
                        onChange={(e) => setEditingMemberName(e.target.value)}
                        className="min-h-[40px] rounded-xl border border-[#7564C8] px-3 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveMemberName(m.id)}
                        className="min-h-[40px] cursor-pointer rounded-xl bg-[#7564C8] px-3 text-xs font-semibold text-white"
                      >
                        Save
                      </button>
                    </div>
                  ) : (
                    <span className="font-semibold text-[#30354B]">{m.nickname}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMemberId(m.id);
                      setEditingMemberName(m.nickname);
                    }}
                    className="min-h-[38px] cursor-pointer rounded-xl bg-[#F2F4FA] px-3 text-xs font-semibold text-[#30354B]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleMemberStatus(m)}
                    className={`min-h-[38px] cursor-pointer rounded-xl px-3 text-xs font-semibold ${
                      m.status === 'active'
                        ? 'bg-[#D9F4E5] text-[#1A6340]'
                        : 'bg-[#FCE1EA] text-[#96244A]'
                    }`}
                  >
                    {m.status === 'active' ? t.activeLabel : t.inactiveLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Manual Entry */}
      {overview && tab === 'manual' && (
        <form onSubmit={handleRecordManual} className="soft-card mx-auto max-w-2xl space-y-4 rounded-2xl p-6">
          <h3 className="text-base font-semibold text-[#30354B]">{t.recordManualBtn}</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
              <span>{t.billType}</span>
              <select
                value={manualBillId}
                onChange={(e) => setManualBillId(e.target.value)}
                className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
              >
                {overview.bills.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nameEn} ({b.billingPeriod})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
              <span>{t.colNickname}</span>
              <select
                value={manualMemberId}
                onChange={(e) => setManualMemberId(e.target.value)}
                className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
              >
                {overview.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nickname}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
              <span>{t.actualAmountPaid}</span>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value)}
                className="touch-target tabular-nums rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
              <span>{t.step4Label}</span>
              <select
                value={manualMethod}
                onChange={(e) => setManualMethod(e.target.value as PaymentMethod)}
                className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
              >
                <option value="cash">{t.methodCash}</option>
                <option value="bank_transfer">{t.methodBank}</option>
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
            <span>{t.remarksOptional}</span>
            <input
              type="text"
              value={manualRemarks}
              onChange={(e) => setManualRemarks(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
            />
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#30354B]">
            <input
              type="checkbox"
              checked={manualAutoVerify}
              onChange={(e) => setManualAutoVerify(e.target.checked)}
              className="h-5 w-5 accent-[#7564C8]"
            />
            <span>Mark immediately as Verified</span>
          </label>
          <button
            type="submit"
            className="touch-target w-full cursor-pointer rounded-xl bg-[#7564C8] text-sm font-bold text-white hover:bg-[#6251B6]"
          >
            {t.recordManualBtn}
          </button>
        </form>
      )}

      {/* TAB: Bank & Settings */}
      {overview && settingsDraft && tab === 'bank' && (
        <div className="space-y-5">
          {/* Official QR Upload */}
          <div className="soft-card rounded-2xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-[#30354B]">{t.uploadQrBtn}</h3>
            <input
              ref={qrInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleUploadQr(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              {overview.settings.hasQrCode ? (
                <img
                  src={`/api/public/qr-code?v=${encodeURIComponent(overview.settings.qrCodeUpdatedAt || '1')}`}
                  alt="Uploaded official QR"
                  className="h-36 w-36 rounded-2xl border border-[#DCE1EE] bg-white p-2 object-contain"
                />
              ) : (
                <div className="flex h-36 w-36 items-center justify-center rounded-2xl border border-dashed border-[#C5D4EC] bg-[#F8F9FD] text-[#646B84]">
                  <QrCode className="h-10 w-10" />
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => qrInputRef.current?.click()}
                  className="touch-target inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#7564C8] px-5 text-sm font-semibold text-white hover:bg-[#6251B6]"
                >
                  <Upload className="h-4 w-4" />
                  <span>{t.uploadQrBtn}</span>
                </button>
                {overview.settings.hasQrCode && (
                  <button
                    type="button"
                    onClick={handleRemoveQr}
                    className="touch-target inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FCE1EA] px-5 text-sm font-semibold text-[#96244A]"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{t.removeQrBtn}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveSettings} className="soft-card space-y-4 rounded-2xl p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
                <span>Department Name</span>
                <input
                  type="text"
                  value={settingsDraft.departmentName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, departmentName: e.target.value })}
                  className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
                <span>Bank Name</span>
                <input
                  type="text"
                  value={settingsDraft.bankName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, bankName: e.target.value })}
                  className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
                <span>Bank Short Code</span>
                <input
                  type="text"
                  value={settingsDraft.bankCode}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, bankCode: e.target.value })}
                  className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
                <span>Account Holder</span>
                <input
                  type="text"
                  value={settingsDraft.accountHolder}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, accountHolder: e.target.value })}
                  className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
                <span>Account Number</span>
                <input
                  type="text"
                  value={settingsDraft.bankAccountNumber}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, bankAccountNumber: e.target.value })}
                  className="touch-target tabular-nums rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
                <span>Central Google Account Email</span>
                <input
                  type="email"
                  value={settingsDraft.adminEmail}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, adminEmail: e.target.value })}
                  className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
                <span>Google Sheet URL (optional)</span>
                <input
                  type="url"
                  placeholder="https://docs.google.com/spreadsheets/..."
                  value={settingsDraft.googleSheetUrl}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, googleSheetUrl: e.target.value })}
                  className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
                <span>Google Drive Folder URL (optional)</span>
                <input
                  type="url"
                  placeholder="https://drive.google.com/drive/folders/..."
                  value={settingsDraft.googleDriveFolderUrl}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, googleDriveFolderUrl: e.target.value })}
                  className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
                />
              </label>
            </div>

            <div className="border-t border-[#EEF0F7] pt-4 space-y-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#30354B]">
                <input
                  type="checkbox"
                  checked={settingsDraft.accessCodeEnabled}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, accessCodeEnabled: e.target.checked })}
                  className="h-5 w-5 accent-[#7564C8]"
                />
                <span>Require department access code for members</span>
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="password"
                  placeholder="Set/change department access code (min 4 chars)"
                  value={newAccessCode}
                  onChange={(e) => setNewAccessCode(e.target.value)}
                  className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm"
                />
                {!overview.hasEnvAdminPasscode && (
                  <input
                    type="password"
                    placeholder="Change admin password (min 8 chars)"
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm"
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              className="touch-target cursor-pointer rounded-xl bg-[#7564C8] px-6 text-sm font-semibold text-white hover:bg-[#6251B6]"
            >
              {t.saveSettingsBtn}
            </button>
          </form>
        </div>
      )}

      {/* TAB: Audit Logs */}
      {overview && tab === 'logs' && (
        <div className="soft-card overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EEF0F7] bg-[#F8F9FD] font-semibold text-[#646B84]">
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F9]">
              {overview.activityLogs.map((log) => (
                <tr key={log.id}>
                  <td className="tabular-nums whitespace-nowrap px-4 py-3 text-[#646B84]">{log.timestamp}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#30354B]">{log.action}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-[#646B84]">{log.authorizedUser}</td>
                  <td className="tabular-nums whitespace-nowrap px-4 py-3 font-medium text-[#7564C8]">{log.referenceId}</td>
                  <td className="px-4 py-3 text-[#30354B]">{log.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: Live Google Drive & Sheets */}
      {overview && tab === 'workspace' && (
        <GoogleWorkspacePanel
          lang={lang}
          adminToken={adminToken}
          snapshot={{
            members: overview.members,
            bills: overview.bills,
            assignments: overview.assignments,
            transactions: overview.transactions,
            settings: overview.settings,
            activityLogs: overview.activityLogs,
          }}
          onUrlsUpdated={async (sheetUrl, driveUrl) => {
            const nextSettings = {
              ...overview.settings,
              googleSheetUrl: sheetUrl,
              googleDriveFolderUrl: driveUrl,
            };
            const res = await fetch('/api/admin/settings', {
              method: 'PUT',
              headers: { ...authHeaders(), 'Content-Type': 'application/json' },
              body: JSON.stringify(nextSettings),
            });
            if (res.ok) {
              await loadOverview();
              onDataChanged();
            }
          }}
          onNotify={onNotify}
        />
      )}

      {/* TAB: Apps Script Package */}
      {tab === 'gas' && (
        <AppsScriptPanel adminToken={adminToken} t={t} onNotify={onNotify} />
      )}

      {/* Receipt Preview Modal */}
      {(receiptLoading || receiptUrl) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#30354B]/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (receiptUrl) URL.revokeObjectURL(receiptUrl);
            setReceiptUrl(null);
            setReceiptLoading(false);
          }}
        >
          <div
            className="relative w-full max-w-xl rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#30354B]">{receiptTitle}</h3>
              <button
                type="button"
                onClick={() => {
                  if (receiptUrl) URL.revokeObjectURL(receiptUrl);
                  setReceiptUrl(null);
                  setReceiptLoading(false);
                }}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl hover:bg-[#F2F4FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {receiptLoading ? (
              <div className="py-16 text-center text-sm text-[#646B84]">{t.loadingText}</div>
            ) : (
              receiptUrl && (
                <img
                  src={receiptUrl}
                  alt="Private payment proof"
                  className="mx-auto max-h-[70vh] w-auto rounded-2xl border border-[#E6E9F2] object-contain"
                />
              )
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#30354B]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={handleConfirmReject} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#30354B]">{t.rejectBtn}: {rejectTarget.id}</h3>
            <label className="block text-xs font-medium text-[#646B84]">
              <span>{t.rejectReasonLabel}</span>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={t.rejectReasonPlaceholder}
                className="mt-1.5 w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] p-3 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="touch-target flex-1 cursor-pointer rounded-xl bg-[#F2F4FA] text-sm font-semibold text-[#30354B]"
              >
                {t.cancelBtn}
              </button>
              <button
                type="submit"
                className="touch-target flex-1 cursor-pointer rounded-xl bg-[#C23B66] text-sm font-semibold text-white hover:bg-[#A62E55]"
              >
                {t.confirmRejectBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Correct Transaction Modal */}
      {correctTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#30354B]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <form onSubmit={handleSaveCorrection} className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#30354B]">{t.correctBtn}: {correctTarget.id}</h3>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={correctAmount}
              onChange={(e) => setCorrectAmount(e.target.value)}
              className="touch-target tabular-nums w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm"
            />
            <select
              value={correctMethod}
              onChange={(e) => setCorrectMethod(e.target.value as PaymentMethod)}
              className="touch-target w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm"
            >
              <option value="cash">{t.methodCash}</option>
              <option value="bank_transfer">{t.methodBank}</option>
            </select>
            <input
              type="text"
              placeholder="Remarks"
              value={correctRemarks}
              onChange={(e) => setCorrectRemarks(e.target.value)}
              className="touch-target w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm"
            />
            <label className="block text-xs font-medium text-[#646B84]">
              <span>{t.auditNoteLabel}</span>
              <input
                type="text"
                required
                minLength={3}
                value={correctAuditNote}
                onChange={(e) => setCorrectAuditNote(e.target.value)}
                className="touch-target mt-1 w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3 text-sm text-[#30354B]"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCorrectTarget(null)}
                className="touch-target flex-1 cursor-pointer rounded-xl bg-[#F2F4FA] text-sm font-semibold text-[#30354B]"
              >
                {t.cancelBtn}
              </button>
              <button
                type="submit"
                className="touch-target flex-1 cursor-pointer rounded-xl bg-[#7564C8] text-sm font-semibold text-white"
              >
                {t.saveCorrectionBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
