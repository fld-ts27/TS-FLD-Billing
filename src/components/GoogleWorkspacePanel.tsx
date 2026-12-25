import type { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Database,
  ExternalLink,
  FileImage,
  FileSpreadsheet,
  Folder,
  FolderPlus,
  LogOut,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  backupSnapshotToFirestore,
  fetchFirestoreCounts,
  subscribeFirestoreTransactionCount,
  type FirestoreCollectionCounts,
} from '../services/firestoreService';
import {
  clearGoogleAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
} from '../services/googleAuth';
import {
  findExistingWorkspaceResources,
  initializeWorkspaceResources,
  listDriveFolderItems,
  readSpreadsheetSummary,
  syncAllToGoogleSheets,
  TAB_NAMES,
  uploadProofBlobToDrive,
  WorkspaceAuthError,
  type BillingSyncSnapshot,
  type DriveFileSummary,
  type SheetTabSummary,
  type WorkspaceResources,
} from '../services/googleWorkspace';
import type { Language } from '../types';

interface GoogleWorkspacePanelProps {
  lang: Language;
  adminToken: string;
  snapshot: BillingSyncSnapshot;
  onUrlsUpdated: (sheetUrl: string, driveUrl: string) => Promise<void>;
  onNotify: (msg: string, type: 'success' | 'error') => void;
}

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function GoogleWorkspacePanel({
  lang,
  adminToken,
  snapshot,
  onUrlsUpdated,
  onNotify,
}: GoogleWorkspacePanelProps) {
  const isTh = lang === 'th';

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [resources, setResources] = useState<Partial<WorkspaceResources>>({});
  const [sheetTabs, setSheetTabs] = useState<SheetTabSummary[]>([]);
  const [driveItems, setDriveItems] = useState<DriveFileSummary[]>([]);
  const [browseStack, setBrowseStack] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<PendingConfirm | null>(null);
  const [firestoreCounts, setFirestoreCounts] = useState<FirestoreCollectionCounts | null>(null);
  const [liveTxnCount, setLiveTxnCount] = useState<number | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  const proofsWithFiles = snapshot.transactions.filter((t) => Boolean(t.proofFileId));

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleWorkspaceError = useCallback((err: unknown) => {
    if (err instanceof WorkspaceAuthError && err.status === 401) {
      clearGoogleAccessToken();
      setToken(null);
      setNeedsAuth(true);
      setAuthNotice(
        isTh
          ? 'เซสชัน Google หมดอายุ กรุณาลงชื่อเข้าใช้อีกครั้ง'
          : 'Your Google session expired. Please sign in again to continue.'
      );
      return;
    }
    setWorkspaceError(err instanceof Error ? err.message : 'Unable to reach Google Workspace.');
  }, [isTh]);

  const loadWorkspaceData = useCallback(
    async (accessToken: string, overrideFolder?: { id: string; name: string }) => {
      setLoadingWorkspace(true);
      setWorkspaceError(null);
      try {
        const found = await findExistingWorkspaceResources(accessToken, snapshot.settings);
        setResources(found);

        if (found.spreadsheetId) {
          const tabs = await readSpreadsheetSummary(accessToken, found.spreadsheetId);
          setSheetTabs(tabs);
        } else {
          setSheetTabs([]);
        }

        const targetFolderId = overrideFolder?.id || found.proofsFolderId || found.rootFolderId;
        if (targetFolderId) {
          const items = await listDriveFolderItems(accessToken, targetFolderId);
          setDriveItems(items);
          if (!overrideFolder && found.proofsFolderId) {
            setBrowseStack([{ id: found.proofsFolderId, name: 'Payment Proofs' }]);
          } else if (!overrideFolder && found.rootFolderId) {
            setBrowseStack([{ id: found.rootFolderId, name: 'TS-FLD Billing System' }]);
          }
        } else {
          setDriveItems([]);
          setBrowseStack([]);
        }
      } catch (err) {
        handleWorkspaceError(err);
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [snapshot.settings, handleWorkspaceError]
  );

  useEffect(() => {
    if (token && !needsAuth) {
      loadWorkspaceData(token);
      fetchFirestoreCounts()
        .then((counts) => {
          setFirestoreCounts(counts);
          setFirestoreError(null);
        })
        .catch((err) => {
          setFirestoreError(err instanceof Error ? err.message : 'Unable to read Firestore counts.');
        });
      const unsubscribe = subscribeFirestoreTransactionCount(
        (count) => setLiveTxnCount(count),
        (err) => setFirestoreError(err.message)
      );
      return unsubscribe;
    }
    return undefined;
  }, [token, needsAuth, loadWorkspaceData]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setWorkspaceError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch {
      setAuthNotice(
        isTh
          ? 'ไม่สามารถลงชื่อเข้าใช้ได้ กรุณาอนุญาตป๊อปอัปและลองใหม่อีกครั้ง'
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await googleSignOut();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setResources({});
    setSheetTabs([]);
    setDriveItems([]);
    setBrowseStack([]);
    setLastSyncMessage(null);
  };

  const requestInitialize = () => {
    if (!token) return;
    setConfirmModal({
      title: isTh ? 'สร้าง/เชื่อมต่อ Google Sheet และโฟลเดอร์ Drive' : 'Initialize Google Sheet & Drive Folders',
      description: isTh
        ? 'ระบบจะสร้างหรือเชื่อมต่อสเปรดชีต "TS-FLD Billing System Database" (พร้อม 6 แท็บ) และโฟลเดอร์ "TS-FLD Billing System / Payment Proofs" ใน Google Drive ของบัญชีนี้ และบันทึกลิงก์ลงในการตั้งค่าผู้ดูแล'
        : 'This will create or connect the "TS-FLD Billing System Database" spreadsheet (with all 6 tabs) and private "TS-FLD Billing System / Payment Proofs" folders in your Google Drive, then save those links in Admin Settings.',
      confirmLabel: isTh ? 'ยืนยันและเริ่มต้นระบบ' : 'Confirm & Initialize',
      onConfirm: async () => {
        setBusyAction('init');
        setWorkspaceError(null);
        try {
          const created = await initializeWorkspaceResources(token);
          setResources(created);
          await onUrlsUpdated(created.spreadsheetUrl, created.proofsFolderUrl);
          const tabs = await readSpreadsheetSummary(token, created.spreadsheetId);
          setSheetTabs(tabs);
          const items = await listDriveFolderItems(token, created.proofsFolderId);
          setDriveItems(items);
          setBrowseStack([{ id: created.proofsFolderId, name: 'Payment Proofs' }]);
          onNotify(
            isTh ? 'เชื่อมต่อ Google Sheets และ Drive เรียบร้อยแล้ว' : 'Google Sheet and Drive folders initialized.',
            'success'
          );
        } catch (err) {
          handleWorkspaceError(err);
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestSyncSheets = () => {
    if (!token || !resources.spreadsheetId) return;
    const tabList = Object.values(TAB_NAMES).join(', ');
    setConfirmModal({
      title: isTh ? 'ซิงก์ข้อมูลทั้งหมดไปยัง Google Sheets' : 'Sync All Billing Data to Google Sheets',
      description: isTh
        ? `ระบบจะอัปเดตข้อมูลทั้ง 6 แท็บ (${tabList}) ใน Google Sheet ของคุณด้วยข้อมูลล่าสุด (${snapshot.members.length} สมาชิก, ${snapshot.bills.length} บิล, ${snapshot.transactions.length} รายการชำระ)`
        : `This will replace the rows in all 6 Google Sheets tabs (${tabList}) with the latest live records (${snapshot.members.length} members, ${snapshot.bills.length} bills, ${snapshot.transactions.length} transactions).`,
      confirmLabel: isTh ? 'ยืนยันการซิงก์' : 'Confirm Sync',
      onConfirm: async () => {
        setBusyAction('sync');
        setWorkspaceError(null);
        try {
          const result = await syncAllToGoogleSheets(token, resources.spreadsheetId!, snapshot);
          setSheetTabs(result.tabs);
          const msg = isTh
            ? `ซิงก์สำเร็จ (${result.updatedCells} เซลล์)`
            : `Synced successfully (${result.updatedCells} cells updated)`;
          setLastSyncMessage(msg);
          onNotify(msg, 'success');
        } catch (err) {
          handleWorkspaceError(err);
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestUploadProofs = () => {
    if (!token || !resources.proofsFolderId || proofsWithFiles.length === 0) return;
    setConfirmModal({
      title: isTh ? 'อัปโหลดหลักฐานการชำระเงินไปยัง Google Drive' : 'Upload Payment Receipts to Google Drive',
      description: isTh
        ? `ระบบจะอัปโหลดรูปหลักฐานทั้งหมด ${proofsWithFiles.length} ไฟล์เข้าโฟลเดอร์ Payment Proofs / Year / Month / Bill Type ใน Google Drive ของคุณ`
        : `This will upload ${proofsWithFiles.length} receipt image(s) into organized Payment Proofs / Year / Month / Bill Type subfolders in your Google Drive.`,
      confirmLabel: isTh ? 'ยืนยันการอัปโหลด' : 'Confirm Upload',
      onConfirm: async () => {
        setBusyAction('upload');
        setWorkspaceError(null);
        let uploaded = 0;
        try {
          for (const txn of proofsWithFiles) {
            const imgRes = await fetch(`/api/admin/proofs/${encodeURIComponent(txn.proofFileId)}`, {
              headers: { Authorization: `Bearer ${adminToken}` },
            });
            if (!imgRes.ok) continue;
            const blob = await imgRes.blob();
            const [year, month] = (txn.date || '2026-12').split('-');
            await uploadProofBlobToDrive(
              token,
              resources.proofsFolderId!,
              blob,
              txn.proofFileName || `${txn.date}_${txn.id}.jpg`,
              year || '2026',
              month || '12',
              txn.billType || 'General'
            );
            uploaded += 1;
          }
          const items = await listDriveFolderItems(token, resources.proofsFolderId!);
          setDriveItems(items);
          setBrowseStack([{ id: resources.proofsFolderId!, name: 'Payment Proofs' }]);
          onNotify(
            isTh ? `อัปโหลดหลักฐาน ${uploaded} ไฟล์ไปยัง Drive แล้ว` : `Uploaded ${uploaded} receipt(s) to Google Drive.`,
            'success'
          );
        } catch (err) {
          handleWorkspaceError(err);
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const requestFirestoreBackup = () => {
    if (!user) return;
    setConfirmModal({
      title: isTh ? 'สำรองข้อมูลไปยัง Cloud Firestore' : 'Sync Billing Records to Cloud Firestore',
      description: isTh
        ? `ระบบจะซิงก์ข้อมูลทั้งหมด (${snapshot.members.length} สมาชิก, ${snapshot.bills.length} บิล, ${snapshot.assignments.length} ยอดผูกบิล, ${snapshot.transactions.length} รายการชำระ) ไปยังฐานข้อมูล Firebase Firestore แบบปลอดภัยในครั้งเดียว`
        : `This will atomically sync ${snapshot.members.length} members, ${snapshot.bills.length} bills, ${snapshot.assignments.length} assignments, and ${snapshot.transactions.length} transactions to your secured Firebase Firestore database.`,
      confirmLabel: isTh ? 'ยืนยันซิงก์ Firestore' : 'Confirm Firestore Sync',
      onConfirm: async () => {
        setBusyAction('firestore');
        setFirestoreError(null);
        try {
          const result = await backupSnapshotToFirestore(snapshot);
          const refreshed = await fetchFirestoreCounts();
          setFirestoreCounts(refreshed);
          const msg = isTh
            ? `ซิงก์ Firestore สำเร็จ (${result.writtenDocs} เอกสาร)`
            : `Synced to Cloud Firestore (${result.writtenDocs} documents)`;
          setLastSyncMessage(msg);
          onNotify(msg, 'success');
        } catch (err) {
          setFirestoreError(err instanceof Error ? err.message : 'Firestore sync failed.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const handleOpenFolder = async (folder: DriveFileSummary) => {
    if (!token) return;
    setLoadingWorkspace(true);
    try {
      const items = await listDriveFolderItems(token, folder.id);
      setDriveItems(items);
      setBrowseStack((prev) => [...prev, { id: folder.id, name: folder.name }]);
    } catch (err) {
      handleWorkspaceError(err);
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const handleJumpBreadcrumb = async (idx: number) => {
    if (!token) return;
    const target = browseStack[idx];
    if (!target) return;
    setLoadingWorkspace(true);
    try {
      const items = await listDriveFolderItems(token, target.id);
      setDriveItems(items);
      setBrowseStack((prev) => prev.slice(0, idx + 1));
    } catch (err) {
      handleWorkspaceError(err);
    } finally {
      setLoadingWorkspace(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="soft-card rounded-2xl p-10 text-center text-sm text-[#646B84]">
        {isTh ? 'กำลังตรวจสอบการเชื่อมต่อ Google...' : 'Checking Google Workspace connection...'}
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="soft-card mx-auto max-w-xl rounded-3xl p-7 text-center sm:p-9">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#E8DFFF] text-[#7564C8]">
          <FileSpreadsheet className="h-8 w-8" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-[#30354B]">
          {isTh ? 'เชื่อมต่อ Google Drive และ Google Sheets' : 'Connect Google Drive & Google Sheets'}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#646B84]">
          {isTh
            ? 'ลงชื่อเข้าใช้ด้วยบัญชี Google หลักของแผนก (เช่น fld.ts27@gmail.com) เพื่อสร้างสเปรดชีต 6 แท็บ ซิงก์ข้อมูลบิล และจัดเก็บหลักฐานการชำระเงินใน Google Drive อย่างปลอดภัย สมาชิกทั่วไปไม่ต้องลงชื่อเข้าใช้'
            : 'Sign in with your designated central Google account (e.g. fld.ts27@gmail.com) to initialize the 6-tab Google Sheet, sync live billing records, and manage payment receipt folders in Google Drive. Regular members never need to sign in.'}
        </p>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            className="gsi-material-button"
            onClick={handleLogin}
            disabled={isLoggingIn}
          >
            <GoogleIcon />
            <span>{isLoggingIn ? (isTh ? 'กำลังเชื่อมต่อ...' : 'Connecting...') : 'Sign in with Google'}</span>
          </button>
        </div>

        {authNotice && (
          <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#FCE1EA] px-4 py-2.5 text-xs font-medium text-[#96244A]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{authNotice}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Connected Account Header */}
      <div className="soft-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#D9F4E5] text-[#1A6340]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#30354B]">
              {user?.displayName || 'Google Account'}
            </p>
            <p className="truncate text-xs text-[#646B84]">{user?.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => token && loadWorkspaceData(token)}
            disabled={loadingWorkspace}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#F2F4FA] px-4 text-xs font-semibold text-[#30354B] hover:bg-[#E7EAF3] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loadingWorkspace ? 'animate-spin' : ''}`} />
            <span>{isTh ? 'รีเฟรช' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#FCE1EA] px-4 text-xs font-semibold text-[#96244A] hover:bg-[#F8CAD9]"
          >
            <LogOut className="h-4 w-4" />
            <span>{isTh ? 'ออกจากระบบ Google' : 'Disconnect'}</span>
          </button>
        </div>
      </div>

      {workspaceError && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FCE1EA] px-4 py-3 text-sm text-[#96244A]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{workspaceError}</span>
          </div>
          <button
            type="button"
            onClick={() => token && loadWorkspaceData(token)}
            className="cursor-pointer whitespace-nowrap rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#96244A]"
          >
            {isTh ? 'ลองใหม่' : 'Retry'}
          </button>
        </div>
      )}

      {lastSyncMessage && (
        <div className="flex items-center gap-2 rounded-2xl bg-[#D9F4E5] px-4 py-3 text-sm font-medium text-[#1A6340]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{lastSyncMessage}</span>
        </div>
      )}

      {/* Primary Action Controls */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={requestInitialize}
          disabled={Boolean(busyAction)}
          className="touch-target flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#7564C8] px-4 text-sm font-semibold text-white hover:bg-[#6251B6] disabled:opacity-50"
        >
          <FolderPlus className="h-4.5 w-4.5 shrink-0" />
          <span>
            {busyAction === 'init'
              ? isTh ? 'กำลังสร้าง...' : 'Initializing...'
              : resources.spreadsheetId
              ? isTh ? 'ตรวจสอบ/อัปเดตโครงสร้าง' : 'Verify Sheet & Folders'
              : isTh ? 'สร้าง Sheet และ Drive' : 'Create Sheet & Folders'}
          </span>
        </button>

        <button
          type="button"
          onClick={requestSyncSheets}
          disabled={!resources.spreadsheetId || Boolean(busyAction)}
          className="touch-target flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#D9F4E5] px-4 text-sm font-semibold text-[#1A6340] hover:bg-[#C2EBD5] disabled:opacity-45"
        >
          <FileSpreadsheet className="h-4.5 w-4.5 shrink-0" />
          <span>
            {busyAction === 'sync'
              ? isTh ? 'กำลังซิงก์...' : 'Syncing...'
              : isTh ? 'ซิงก์ข้อมูลไป Sheets' : 'Sync All to Sheets'}
          </span>
        </button>

        <button
          type="button"
          onClick={requestUploadProofs}
          disabled={!resources.proofsFolderId || proofsWithFiles.length === 0 || Boolean(busyAction)}
          className="touch-target flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#DCEEFF] px-4 text-sm font-semibold text-[#1B538F] hover:bg-[#C4E0FF] disabled:opacity-45"
        >
          <Upload className="h-4.5 w-4.5 shrink-0" />
          <span>
            {busyAction === 'upload'
              ? isTh ? 'กำลังอัปโหลด...' : 'Uploading...'
              : isTh
              ? `อัปโหลดหลักฐาน (${proofsWithFiles.length})`
              : `Upload Receipts (${proofsWithFiles.length})`}
          </span>
        </button>
      </div>

      {/* Cloud Firestore Database Sync Card */}
      <div className="soft-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8DFFF] text-[#7564C8]">
              <Database className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-[#30354B]">
                {isTh ? 'Firebase Cloud Firestore' : 'Firebase Cloud Firestore'}
              </h3>
              <p className="text-xs text-[#646B84]">
                {isTh
                  ? `จัดเก็บและซิงก์ข้อมูลอย่างปลอดภัย (สิทธิ์ผู้ดูแลเท่านั้น)${liveTxnCount !== null ? ` · รายการชำระสด: ${liveTxnCount}` : ''}`
                  : `Admin-secured cloud database backup${liveTxnCount !== null ? ` · Live transactions: ${liveTxnCount}` : ''}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={requestFirestoreBackup}
            disabled={Boolean(busyAction)}
            className="touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7564C8] px-5 text-sm font-semibold text-white hover:bg-[#6251B6] disabled:opacity-50"
          >
            <Database className="h-4 w-4" aria-hidden="true" />
            <span>
              {busyAction === 'firestore'
                ? isTh ? 'กำลังซิงก์...' : 'Syncing...'
                : isTh ? 'ซิงก์ไปยัง Firestore' : 'Sync to Firestore'}
            </span>
          </button>
        </div>

        {firestoreError && (
          <div className="flex items-center gap-2 rounded-xl bg-[#FCE1EA] px-4 py-2.5 text-xs font-medium text-[#96244A]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="break-words">{firestoreError}</span>
          </div>
        )}

        {firestoreCounts && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {([
              ['Members', firestoreCounts.members],
              ['Bills', firestoreCounts.bills],
              ['Assignments', firestoreCounts.assignments],
              ['Transactions', firestoreCounts.transactions],
              ['Settings', firestoreCounts.settings],
              ['Logs', firestoreCounts.activityLogs],
            ] as Array<[string, number]>).map(([label, count]) => (
              <div key={label} className="rounded-xl border border-[#EEF0F7] bg-[#F8F9FD] p-3">
                <p className="text-[11px] font-medium text-[#646B84]">{label}</p>
                <p className="tabular-nums mt-0.5 text-lg font-bold text-[#30354B]">{count}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Google Sheets Summary */}
      <div className="soft-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#30354B]">
              {isTh ? 'Google Sheets (ฐานข้อมูล 6 แท็บ)' : 'Google Sheets Database'}
            </h3>
            <p className="text-xs text-[#646B84]">
              {resources.spreadsheetId
                ? isTh
                  ? 'เชื่อมต่อกับสเปรดชีตจริงแล้ว'
                  : 'Connected to live spreadsheet in your Google account'
                : isTh
                ? 'ยังไม่ได้สร้างสเปรดชีต กด "สร้าง Sheet และ Drive" ด้านบนเพื่อเริ่มต้น'
                : 'No spreadsheet connected yet. Click "Create Sheet & Folders" above to initialize.'}
            </p>
          </div>
          {resources.spreadsheetUrl && (
            <a
              href={resources.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D9F4E5] px-4 text-xs font-semibold text-[#1A6340]"
            >
              <span>{isTh ? 'เปิด Google Sheet' : 'Open Sheet'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {loadingWorkspace && sheetTabs.length === 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="h-16 animate-pulse rounded-xl bg-[#ECEFF8]" />
            <div className="h-16 animate-pulse rounded-xl bg-[#ECEFF8]" />
            <div className="h-16 animate-pulse rounded-xl bg-[#ECEFF8]" />
          </div>
        ) : sheetTabs.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {sheetTabs.map((tab) => (
              <div key={tab.title} className="rounded-xl border border-[#EEF0F7] bg-[#F8F9FD] p-3.5">
                <p className="truncate text-xs font-medium text-[#646B84]">{tab.title}</p>
                <p className="tabular-nums mt-1 text-lg font-bold text-[#30354B]">
                  {tab.rowCount} <span className="text-xs font-normal text-[#646B84]">{isTh ? 'แถว' : 'rows'}</span>
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Live Google Drive Folder Browser */}
      <div className="soft-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#30354B]">
              {isTh ? 'Google Drive (โฟลเดอร์หลักฐานการชำระเงิน)' : 'Google Drive Payment Proofs'}
            </h3>
            {browseStack.length > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-1 text-xs text-[#646B84]">
                {browseStack.map((crumb, idx) => (
                  <span key={crumb.id} className="inline-flex items-center gap-1">
                    {idx > 0 && <ChevronRight className="h-3.5 w-3.5" />}
                    <button
                      type="button"
                      onClick={() => handleJumpBreadcrumb(idx)}
                      className="cursor-pointer font-semibold text-[#7564C8] hover:underline"
                    >
                      {crumb.name}
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
          {resources.proofsFolderUrl && (
            <a
              href={resources.proofsFolderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#FFF2CC] px-4 text-xs font-semibold text-[#7F5800]"
            >
              <span>{isTh ? 'เปิดโฟลเดอร์ Drive' : 'Open Drive Folder'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {loadingWorkspace ? (
          <div className="space-y-2">
            <div className="h-12 animate-pulse rounded-xl bg-[#ECEFF8]" />
            <div className="h-12 animate-pulse rounded-xl bg-[#ECEFF8]" />
          </div>
        ) : driveItems.length === 0 ? (
          <p className="rounded-xl bg-[#F8F9FD] px-4 py-8 text-center text-sm text-[#646B84]">
            {resources.proofsFolderId
              ? isTh
                ? 'ยังไม่มีไฟล์หรือโฟลเดอร์ย่อยในตำแหน่งนี้'
                : 'This Google Drive folder is currently empty.'
              : isTh
              ? 'ยังไม่ได้สร้างโฟลเดอร์ Payment Proofs ใน Google Drive'
              : 'No Google Drive folder initialized yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[#EEF0F7] rounded-xl border border-[#EEF0F7]">
            {driveItems.map((item) => {
              const isFolder = item.mimeType === 'application/vnd.google-apps.folder';
              return (
                <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    {isFolder ? (
                      <Folder className="h-5 w-5 shrink-0 text-[#7564C8]" />
                    ) : (
                      <FileImage className="h-5 w-5 shrink-0 text-[#1B538F]" />
                    )}
                    <div className="min-w-0">
                      {isFolder ? (
                        <button
                          type="button"
                          onClick={() => handleOpenFolder(item)}
                          className="cursor-pointer truncate font-semibold text-[#30354B] hover:text-[#7564C8]"
                        >
                          {item.name}
                        </button>
                      ) : (
                        <span className="block truncate font-medium text-[#30354B]">{item.name}</span>
                      )}
                      {item.modifiedTime && (
                        <span className="block text-xs text-[#646B84] tabular-nums">
                          {new Date(item.modifiedTime).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                  {item.webViewLink && (
                    <a
                      href={item.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-[#F2F4FA] px-3 text-xs font-semibold text-[#30354B] hover:bg-[#E8DFFF]"
                    >
                      <span>{isTh ? 'เปิด' : 'Open'}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Explicit Confirmation Dialog for Mutating Workspace Operations */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#30354B]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-gentle-in w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#30354B]">{confirmModal.title}</h3>
            <p className="text-sm leading-relaxed text-[#646B84]">{confirmModal.description}</p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="touch-target flex-1 cursor-pointer rounded-xl bg-[#F2F4FA] text-sm font-semibold text-[#30354B] hover:bg-[#E7EAF3]"
              >
                {isTh ? 'ยกเลิก' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmModal.onConfirm;
                  setConfirmModal(null);
                  await action();
                }}
                className="touch-target flex-1 cursor-pointer rounded-xl bg-[#7564C8] text-sm font-semibold text-white hover:bg-[#6251B6]"
              >
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
