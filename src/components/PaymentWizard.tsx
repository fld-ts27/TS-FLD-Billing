import {
  AlertTriangle,
  Banknote,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ImagePlus,
  Landmark,
  Maximize2,
  QrCode,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getMethodLabel, type Translations } from '../i18n';
import type { Language, PaymentMethod, PublicDashboardPayload } from '../types';
import { compressImageFile, formatBaht, generateClientUuid } from '../utils';

interface PaymentWizardProps {
  data: PublicDashboardPayload;
  lang: Language;
  t: Translations;
  memberToken: string | null;
  initialBillId?: string;
  initialMemberId?: string;
  onPaymentSuccess: () => void;
  onGoHome: () => void;
  onNotify: (msg: string, type: 'success' | 'error') => void;
}

interface DuplicateCheckState {
  requiredAmount: number;
  verifiedAmountPaid: number;
  outstandingBalance: number;
  paymentStatus: string;
  pendingCount: number;
  hasDuplicateRisk: boolean;
}

interface SubmittedResult {
  id: string;
  date: string;
  time: string;
  memberNickname: string;
  billType: string;
  billNameTh: string;
  amountPaid: number;
  paymentMethod: PaymentMethod;
}

export function PaymentWizard({
  data,
  lang,
  t,
  memberToken,
  initialBillId,
  initialMemberId,
  onPaymentSuccess,
  onGoHome,
  onNotify,
}: PaymentWizardProps) {
  const activeBills = useMemo(() => data.bills.filter((b) => b.status === 'active'), [data.bills]);

  const [step, setStep] = useState<number>(initialBillId && initialMemberId ? 3 : initialBillId ? 2 : 1);
  const [selectedBillId, setSelectedBillId] = useState<string>(initialBillId || activeBills[0]?.id || '');
  const [selectedMemberId, setSelectedMemberId] = useState<string>(initialMemberId || '');
  const [memberSearch, setMemberSearch] = useState<string>('');
  const [duplicateInfo, setDuplicateInfo] = useState<DuplicateCheckState | null>(null);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);

  const [amountInput, setAmountInput] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');

  const [proofDataUrl, setProofDataUrl] = useState<string>('');
  const [proofSizeKb, setProofSizeKb] = useState<number>(0);
  const [proofFileName, setProofFileName] = useState<string>('');
  const [isCompressing, setIsCompressing] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>('');
  const [clientSubmissionId, setClientSubmissionId] = useState<string>(() => generateClientUuid());
  const [submittedResult, setSubmittedResult] = useState<SubmittedResult | null>(null);

  const [copiedAccount, setCopiedAccount] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedBill = activeBills.find((b) => b.id === selectedBillId) || null;
  const selectedMember = data.members.find((m) => m.id === selectedMemberId) || null;

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return data.members;
    return data.members.filter((m) => m.nickname.toLowerCase().includes(q));
  }, [data.members, memberSearch]);

  useEffect(() => {
    if (!selectedBillId || !selectedMemberId) {
      setDuplicateInfo(null);
      return;
    }
    let cancelled = false;
    const headers: Record<string, string> = {};
    if (memberToken) headers.Authorization = `Bearer ${memberToken}`;
    fetch(
      `/api/public/check-duplicate?billId=${encodeURIComponent(selectedBillId)}&memberId=${encodeURIComponent(selectedMemberId)}`,
      { headers }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((json: DuplicateCheckState | null) => {
        if (!cancelled && json) {
          setDuplicateInfo(json);
          setConfirmDuplicate(false);
          const suggested = json.outstandingBalance > 0 ? json.outstandingBalance : json.requiredAmount;
          if (suggested > 0) {
            setAmountInput(String(suggested));
          }
        }
      })
      .catch(() => {
        // Leave fallback bill amount
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBillId, selectedMemberId, memberToken]);

  useEffect(() => {
    if (selectedBill && !amountInput) {
      setAmountInput(String(selectedBill.requiredAmount));
    }
  }, [selectedBill, amountInput]);

  const numericAmount = Number(amountInput) || 0;
  const requiredAmount = duplicateInfo?.requiredAmount ?? selectedBill?.requiredAmount ?? 0;
  const verifiedSoFar = duplicateInfo?.verifiedAmountPaid ?? 0;
  const remainingBefore = duplicateInfo?.outstandingBalance ?? requiredAmount;
  const remainingAfter = Math.max(0, Math.round((requiredAmount - (verifiedSoFar + numericAmount)) * 100) / 100);

  const stepLabels = [
    t.step1Label,
    t.step2Label,
    t.step3Label,
    t.step4Label,
    t.step5Label,
    t.step6Label,
    t.step7Label,
  ];

  const handleImagePick = async (file: File | undefined) => {
    if (!file) return;
    setIsCompressing(true);
    setSubmitError('');
    try {
      const compressed = await compressImageFile(file);
      setProofDataUrl(compressed.dataUrl);
      setProofSizeKb(compressed.sizeKb);
      setProofFileName(file.name);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : t.errorGeneric, 'error');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(data.settings.bankAccountNumber.replace(/\s+/g, ''));
      setCopiedAccount(true);
      onNotify(t.copiedAccount, 'success');
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      onNotify(data.settings.bankAccountNumber, 'success');
    }
  };

  const handleCopyRef = async (ref: string) => {
    try {
      await navigator.clipboard.writeText(ref);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveQr = () => {
    const link = document.createElement('a');
    link.href = `/api/public/qr-code?v=${encodeURIComponent(data.settings.qrCodeUpdatedAt || '1')}`;
    link.download = `TS-FLD-Payment-QR.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const canAdvance = (): boolean => {
    if (step === 1) return Boolean(selectedBill);
    if (step === 2) {
      if (!selectedMember) return false;
      if (duplicateInfo?.hasDuplicateRisk && !confirmDuplicate) return false;
      return true;
    }
    if (step === 3) return numericAmount > 0 && numericAmount <= 1_000_000;
    if (step === 4) return paymentMethod === 'cash' || paymentMethod === 'bank_transfer';
    if (step === 5) return Boolean(proofDataUrl);
    return true;
  };

  const handleSubmitPayment = async () => {
    if (isSubmitting) return;
    if (!proofDataUrl) {
      setSubmitError(t.proofRequiredError);
      return;
    }
    setIsSubmitting(true);
    setSubmitError('');

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (memberToken) headers.Authorization = `Bearer ${memberToken}`;

      const res = await fetch('/api/public/payments', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          billId: selectedBillId,
          memberId: selectedMemberId,
          amountPaid: numericAmount,
          paymentMethod,
          proofImageBase64: proofDataUrl,
          remarks,
          clientSubmissionId,
          confirmDuplicate,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.error || t.errorGeneric);
        return;
      }

      setSubmittedResult(json.transaction);
      setStep(7);
      onPaymentSuccess();
      onNotify(t.successMessage, 'success');
    } catch {
      setSubmitError(t.errorGeneric);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetWizard = () => {
    setStep(1);
    setSelectedMemberId('');
    setMemberSearch('');
    setDuplicateInfo(null);
    setConfirmDuplicate(false);
    setRemarks('');
    setProofDataUrl('');
    setProofSizeKb(0);
    setProofFileName('');
    setSubmitError('');
    setSubmittedResult(null);
    setClientSubmissionId(generateClientUuid());
  };

  const qrUrl = `/api/public/qr-code?v=${encodeURIComponent(data.settings.qrCodeUpdatedAt || '1')}`;

  return (
    <div className="animate-gentle-in mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#30354B] sm:text-3xl">
          {t.payWizardTitle}
        </h1>
        <p className="mt-1 text-sm text-[#646B84]">{t.payWizardSubtitle}</p>
      </div>

      {/* Step Progress Indicator */}
      <div className="soft-card rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between text-xs font-semibold text-[#646B84]">
          <span>
            {t.stepOf} {step} / 7 · {stepLabels[step - 1]}
          </span>
          <span className="tabular-nums text-[#7564C8]">{Math.round((step / 7) * 100)}%</span>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {stepLabels.map((label, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step;
            return (
              <div key={label} className="flex flex-col items-center gap-1.5">
                <div
                  className={`h-2 w-full rounded-full transition-colors ${
                    done ? 'bg-[#7564C8]' : active ? 'bg-[#A697E8]' : 'bg-[#ECEFF8]'
                  }`}
                />
                <span
                  className={`hidden truncate text-[11px] sm:block ${
                    active ? 'font-semibold text-[#30354B]' : 'text-[#8B92AB]'
                  }`}
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Wizard Card */}
      <div className="soft-card rounded-2xl p-5 sm:p-7">
        {/* Step 1: Select Bill */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[#30354B]">{t.selectBillPrompt}</h2>
            {activeBills.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#646B84]">{t.noActiveBills}</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeBills.map((bill) => {
                  const selected = bill.id === selectedBillId;
                  return (
                    <button
                      key={bill.id}
                      type="button"
                      onClick={() => {
                        setSelectedBillId(bill.id);
                        setAmountInput(String(bill.requiredAmount));
                      }}
                      className={`touch-target cursor-pointer rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? 'border-[#7564C8] bg-[#E8DFFF]/50 ring-2 ring-[#7564C8]'
                          : 'border-[#E6E9F2] bg-white hover:border-[#CFC4F5] hover:bg-[#FAF9FE]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#30354B]">
                            {lang === 'th' ? bill.nameTh : bill.nameEn}
                          </p>
                          <p className="text-xs text-[#646B84]">
                            {lang === 'th' ? bill.nameEn : bill.nameTh}
                          </p>
                        </div>
                        {selected && (
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#7564C8] text-white">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs text-[#646B84]">{bill.description}</p>
                      <div className="mt-3 flex items-center justify-between border-t border-[#EEF0F7] pt-2.5 text-xs">
                        <span className="text-[#646B84] tabular-nums">
                          {t.dueDate}: {bill.dueDate}
                        </span>
                        <span className="tabular-nums text-sm font-bold text-[#7564C8]">
                          {formatBaht(bill.requiredAmount)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Select Member Nickname */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-[#30354B]">{t.selectMemberPrompt}</h2>

            <input
              type="search"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder={t.chooseNickname}
              className="touch-target w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-4 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            />

            <div className="grid max-h-64 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
              {filteredMembers.map((member) => {
                const active = member.id === selectedMemberId;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setSelectedMemberId(member.id)}
                    className={`touch-target cursor-pointer rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-all ${
                      active
                        ? 'border-[#7564C8] bg-[#E8DFFF] text-[#4E3EA2] ring-2 ring-[#7564C8]'
                        : 'border-[#E6E9F2] bg-white text-[#30354B] hover:bg-[#F8F9FD]'
                    }`}
                  >
                    <span className="block truncate">{member.nickname}</span>
                  </button>
                );
              })}
            </div>

            {selectedMember && duplicateInfo && (
              <div className="rounded-xl bg-[#F8F9FD] p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#646B84]">{t.requiredAmount}</span>
                  <span className="tabular-nums font-bold text-[#30354B]">{formatBaht(requiredAmount)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#646B84]">{t.colPaid}</span>
                  <span className="tabular-nums font-semibold text-[#1A6340]">{formatBaht(verifiedSoFar)}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#646B84]">{t.colRemaining}</span>
                  <span className="tabular-nums font-semibold text-[#96244A]">{formatBaht(remainingBefore)}</span>
                </div>
              </div>
            )}

            {duplicateInfo?.hasDuplicateRisk && (
              <div className="rounded-xl border border-[#F2D27A] bg-[#FFF2CC] p-4 text-sm text-[#7F5800]">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <div className="space-y-2">
                    <p className="font-semibold">{t.duplicateWarningTitle}</p>
                    <p className="text-xs leading-relaxed">{t.duplicateWarningBody}</p>
                    <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={confirmDuplicate}
                        onChange={(e) => setConfirmDuplicate(e.target.checked)}
                        className="h-5 w-5 rounded border-[#C69C2E] accent-[#7564C8]"
                      />
                      <span>{t.confirmDuplicateCheckbox}</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 3: Confirm Payment Amount */}
        {step === 3 && (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold text-[#30354B]">{t.confirmAmountTitle}</h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#E8DFFF]/50 p-4">
                <span className="text-xs font-medium text-[#4E3EA2]">{t.amountToPay}</span>
                <p className="tabular-nums mt-1 text-2xl font-bold text-[#30354B]">
                  {formatBaht(requiredAmount)}
                </p>
              </div>
              <div className="rounded-xl bg-[#DCEEFF]/60 p-4">
                <span className="text-xs font-medium text-[#1B538F]">{t.colRemaining}</span>
                <p className="tabular-nums mt-1 text-2xl font-bold text-[#1B538F]">
                  {formatBaht(remainingBefore)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-[#30354B]">
                {t.actualAmountPaid}
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="touch-target tabular-nums w-full rounded-xl border border-[#DCE1EE] bg-white px-4 py-3 text-xl font-bold text-[#30354B] focus:border-[#7564C8] focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setAmountInput(String(requiredAmount))}
                  className="touch-target cursor-pointer rounded-xl bg-[#F3F0FF] px-4 text-xs font-semibold text-[#4E3EA2] hover:bg-[#E8DFFF]"
                >
                  {t.fullAmountBtn}: {formatBaht(requiredAmount)}
                </button>
                {remainingBefore > 0 && remainingBefore !== requiredAmount && (
                  <button
                    type="button"
                    onClick={() => setAmountInput(String(remainingBefore))}
                    className="touch-target cursor-pointer rounded-xl bg-[#DCEEFF] px-4 text-xs font-semibold text-[#1B538F] hover:bg-[#C6E1FF]"
                  >
                    {t.remainingAmountBtn}: {formatBaht(remainingBefore)}
                  </button>
                )}
              </div>
              <p className="text-xs text-[#646B84] tabular-nums">
                {t.remainingAfterThis}: {formatBaht(remainingAfter)}
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-[#30354B]">
                {t.remarksOptional}
              </label>
              <input
                type="text"
                maxLength={400}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={t.remarksPlaceholder}
                className="touch-target w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-4 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
              />
            </div>
          </div>
        )}

        {/* Step 4: Payment Method + Bank Card */}
        {step === 4 && (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold text-[#30354B]">{t.choosePaymentMethod}</h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`flex min-h-[108px] cursor-pointer flex-col items-start justify-between rounded-2xl border p-5 text-left transition-all ${
                  paymentMethod === 'cash'
                    ? 'border-[#1A6340] bg-[#D9F4E5]/70 ring-2 ring-[#1A6340]'
                    : 'border-[#E6E9F2] bg-white hover:bg-[#F8F9FD]'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#D9F4E5] text-[#1A6340]">
                    <Banknote className="h-6 w-6" aria-hidden="true" />
                  </span>
                  {paymentMethod === 'cash' && <CheckCircle2 className="h-5 w-5 text-[#1A6340]" />}
                </div>
                <div className="mt-3">
                  <p className="text-base font-bold text-[#30354B]">{t.methodCash}</p>
                  <p className="mt-0.5 text-xs text-[#646B84]">{t.cashDesc}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('bank_transfer')}
                className={`flex min-h-[108px] cursor-pointer flex-col items-start justify-between rounded-2xl border p-5 text-left transition-all ${
                  paymentMethod === 'bank_transfer'
                    ? 'border-[#7564C8] bg-[#E8DFFF]/70 ring-2 ring-[#7564C8]'
                    : 'border-[#E6E9F2] bg-white hover:bg-[#F8F9FD]'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#DCEEFF] text-[#1B538F]">
                    <Landmark className="h-6 w-6" aria-hidden="true" />
                  </span>
                  {paymentMethod === 'bank_transfer' && <CheckCircle2 className="h-5 w-5 text-[#7564C8]" />}
                </div>
                <div className="mt-3">
                  <p className="text-base font-bold text-[#30354B]">{t.methodBank}</p>
                  <p className="mt-0.5 text-xs text-[#646B84]">{t.bankDesc}</p>
                </div>
              </button>
            </div>

            {paymentMethod === 'bank_transfer' && (
              <div className="rounded-2xl border border-[#D8E5F8] bg-[#F4F8FF] p-5 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#DCEEFF] font-bold text-[#1B538F]">
                      {(data.settings.bankCode || 'BK').slice(0, 4)}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-[#646B84]">{t.bankDetailsTitle}</p>
                      <p className="text-base font-bold text-[#30354B]">{data.settings.bankName}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#646B84]">{t.amountToPay}</p>
                    <p className="tabular-nums text-lg font-bold text-[#7564C8]">
                      {formatBaht(numericAmount)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-[#646B84]">{t.accountHolder}</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#30354B]">
                      {data.settings.accountHolder}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#646B84]">{t.accountNumber}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="tabular-nums text-base font-bold text-[#30354B]">
                        {data.settings.bankAccountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-semibold text-[#4E3EA2] border border-[#DCE1EE] hover:bg-[#E8DFFF]"
                      >
                        {copiedAccount ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedAccount ? t.copiedAccount : t.copyAccount}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#DCE5F5] pt-4">
                  {data.settings.hasQrCode ? (
                    <div className="flex flex-col items-center gap-4 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => setQrModalOpen(true)}
                        className="group relative h-44 w-44 shrink-0 cursor-pointer overflow-hidden rounded-2xl border border-[#DCE1EE] bg-white p-2"
                        aria-label={t.enlargeQr}
                      >
                        <img
                          src={qrUrl}
                          alt="Official department payment QR code"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                        <span className="absolute right-2 bottom-2 flex h-8 w-8 items-center justify-center rounded-lg bg-[#30354B]/75 text-white">
                          <Maximize2 className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </button>
                      <div className="flex flex-col gap-2.5">
                        <button
                          type="button"
                          onClick={handleSaveQr}
                          className="touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7564C8] px-5 text-sm font-semibold text-white hover:bg-[#6251B6]"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                          <span>{t.saveQr}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setQrModalOpen(true)}
                          className="touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-[#30354B] border border-[#DCE1EE] hover:bg-[#E8DFFF]/50"
                        >
                          <Maximize2 className="h-4 w-4" aria-hidden="true" />
                          <span>{t.enlargeQr}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-[#C5D4EC] bg-white/80 p-5 text-center">
                      <QrCode className="h-8 w-8 text-[#646B84]" aria-hidden="true" />
                      <p className="text-sm font-semibold text-[#30354B]">{t.noQrTitle}</p>
                      <p className="max-w-md text-xs text-[#646B84]">{t.noQrDesc}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 5: Proof of Payment Upload */}
        {step === 5 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-[#30354B]">{t.uploadProofTitle}</h2>
              <p className="mt-1 text-sm text-[#646B84]">
                {paymentMethod === 'cash' ? t.cashProofNote : t.bankProofNote}
              </p>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                handleImagePick(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleImagePick(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            {!proofDataUrl ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    disabled={isCompressing}
                    className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#7564C8]/50 bg-[#E8DFFF]/40 p-5 text-[#4E3EA2] transition-colors hover:bg-[#E8DFFF]"
                  >
                    <Camera className="h-7 w-7" aria-hidden="true" />
                    <span className="text-sm font-semibold">{t.takePhotoBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isCompressing}
                    className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#9DBAE6] bg-[#DCEEFF]/40 p-5 text-[#1B538F] transition-colors hover:bg-[#DCEEFF]"
                  >
                    <ImagePlus className="h-7 w-7" aria-hidden="true" />
                    <span className="text-sm font-semibold">{t.uploadFileBtn}</span>
                  </button>
                </div>
                <p className="text-center text-xs text-[#646B84]">
                  {isCompressing ? t.compressingImage : t.supportedFormats}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="overflow-hidden rounded-2xl border border-[#DCE1EE] bg-[#F8F9FD] p-3">
                  <img
                    src={proofDataUrl}
                    alt="Uploaded proof of payment preview"
                    className="mx-auto max-h-80 w-auto rounded-xl object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="truncate text-xs text-[#646B84]">
                    {proofFileName} · {proofSizeKb} KB
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#E8DFFF] px-4 text-xs font-semibold text-[#4E3EA2] hover:bg-[#DDD1FF]"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>{t.replacePhoto}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProofDataUrl('');
                        setProofSizeKb(0);
                        setProofFileName('');
                      }}
                      className="touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FCE1EA] px-4 text-xs font-semibold text-[#96244A] hover:bg-[#F8CAD9]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span>{t.removePhoto}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 6: Review & Confirm */}
        {step === 6 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-[#30354B]">{t.reviewTitle}</h2>
              <p className="mt-1 text-sm text-[#646B84]">{t.reviewHint}</p>
            </div>

            <div className="divide-y divide-[#EEF0F7] rounded-2xl border border-[#E6E9F2] bg-[#F8F9FD]">
              <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
                <span className="text-[#646B84]">{t.billType}</span>
                <span className="font-semibold text-[#30354B] text-right">
                  {selectedBill ? (lang === 'th' ? selectedBill.nameTh : selectedBill.nameEn) : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
                <span className="text-[#646B84]">{t.colNickname}</span>
                <span className="font-semibold text-[#30354B]">{selectedMember?.nickname || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
                <span className="text-[#646B84]">{t.actualAmountPaid}</span>
                <span className="tabular-nums text-lg font-bold text-[#7564C8]">
                  {formatBaht(numericAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
                <span className="text-[#646B84]">{t.step4Label}</span>
                <span className="font-semibold text-[#30354B]">{getMethodLabel(paymentMethod, t)}</span>
              </div>
              {remarks && (
                <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
                  <span className="text-[#646B84]">{t.remarksOptional}</span>
                  <span className="max-w-xs truncate font-medium text-[#30354B]">{remarks}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm">
                <span className="text-[#646B84]">{t.uploadProofTitle}</span>
                <img
                  src={proofDataUrl}
                  alt="Receipt thumbnail"
                  className="h-14 w-14 rounded-lg border border-[#DCE1EE] object-cover"
                />
              </div>
            </div>

            {submitError && (
              <div className="rounded-xl bg-[#FCE1EA] px-4 py-3 text-sm font-medium text-[#96244A]">
                {submitError}
              </div>
            )}

            <button
              type="button"
              onClick={handleSubmitPayment}
              disabled={isSubmitting}
              className="touch-target flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#7564C8] px-6 text-base font-bold text-white shadow-sm transition-colors hover:bg-[#6251B6] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? t.savingPayment : t.savePaymentBtn}
            </button>
          </div>
        )}

        {/* Step 7: Success Confirmation */}
        {step === 7 && submittedResult && (
          <div className="animate-success-pop flex flex-col items-center space-y-5 py-4 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#D9F4E5] text-[#1A6340]">
              <CheckCircle2 className="h-11 w-11" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-2xl font-bold text-[#30354B]">{t.successTitle}</h2>
              <p className="max-w-md text-sm text-[#646B84]">{t.successMessage}</p>
            </div>

            <div className="w-full max-w-sm rounded-2xl border border-[#E6E9F2] bg-[#F8F9FD] p-5">
              <p className="text-xs font-medium text-[#646B84]">{t.referenceNumber}</p>
              <div className="mt-1.5 flex items-center justify-center gap-2">
                <span className="tabular-nums text-xl font-bold text-[#7564C8]">
                  {submittedResult.id}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyRef(submittedResult.id)}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-white text-[#4E3EA2] border border-[#DCE1EE] hover:bg-[#E8DFFF]"
                  aria-label="Copy reference number"
                >
                  {copiedRef ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-4 space-y-1 border-t border-[#E6E9F2] pt-3 text-xs text-[#646B84]">
                <p>
                  {submittedResult.memberNickname} ·{' '}
                  {lang === 'th' ? submittedResult.billNameTh : submittedResult.billType}
                </p>
                <p className="tabular-nums font-semibold text-[#30354B]">
                  {formatBaht(submittedResult.amountPaid)} · {getMethodLabel(submittedResult.paymentMethod, t)}
                </p>
                <p className="tabular-nums">
                  {submittedResult.date} {submittedResult.time}
                </p>
              </div>
            </div>

            <div className="flex w-full max-w-sm flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={resetWizard}
                className="touch-target flex-1 cursor-pointer rounded-xl bg-[#E8DFFF] px-4 text-sm font-semibold text-[#4E3EA2] hover:bg-[#DDD1FF]"
              >
                {t.makeAnotherPayment}
              </button>
              <button
                type="button"
                onClick={onGoHome}
                className="touch-target flex-1 cursor-pointer rounded-xl bg-[#7564C8] px-4 text-sm font-semibold text-white hover:bg-[#6251B6]"
              >
                {t.backToDashboard}
              </button>
            </div>
          </div>
        )}

        {/* Step Navigation Buttons */}
        {step < 7 && (
          <div className="mt-7 flex items-center justify-between gap-3 border-t border-[#EEF0F7] pt-5">
            <button
              type="button"
              onClick={() => (step === 1 ? onGoHome() : setStep(step - 1))}
              disabled={isSubmitting}
              className="touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F2F4FA] px-5 text-sm font-semibold text-[#30354B] hover:bg-[#E7EAF3] disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>{step === 1 ? t.cancelBtn : t.backBtn}</span>
            </button>

            {step < 6 && (
              <button
                type="button"
                onClick={() => {
                  if (!canAdvance()) {
                    if (step === 5 && !proofDataUrl) {
                      onNotify(t.proofRequiredError, 'error');
                    }
                    return;
                  }
                  setStep(step + 1);
                }}
                disabled={!canAdvance()}
                className="touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#7564C8] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#6251B6] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span>{t.nextBtn}</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Enlarged QR Code Modal */}
      {qrModalOpen && data.settings.hasQrCode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#30354B]/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="animate-gentle-in relative w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setQrModalOpen(false)}
              aria-label={t.closeBtn}
              className="touch-target absolute top-3 right-3 flex cursor-pointer items-center justify-center rounded-xl text-[#646B84] hover:bg-[#F3F4F9]"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-lg font-bold text-[#30354B]">{data.settings.bankName}</h3>
            <p className="mt-1 text-sm text-[#646B84]">{data.settings.accountHolder}</p>
            <div className="my-5 rounded-2xl border border-[#DCE1EE] bg-white p-3">
              <img
                src={qrUrl}
                alt="Enlarged payment QR code"
                referrerPolicy="no-referrer"
                className="mx-auto max-h-80 w-full object-contain"
              />
            </div>
            <p className="tabular-nums text-xl font-bold text-[#7564C8]">
              {formatBaht(numericAmount)}
            </p>
            <button
              type="button"
              onClick={handleSaveQr}
              className="touch-target mt-4 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7564C8] text-sm font-semibold text-white hover:bg-[#6251B6]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{t.saveQr}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
