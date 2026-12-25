import { Lock, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { getMethodLabel, type Translations } from '../i18n';
import type { Language, PublicDashboardPayload, PublicTransactionLookup } from '../types';
import { formatBaht } from '../utils';
import { StatusLabel } from './StatusLabel';

interface HistoryViewProps {
  data: PublicDashboardPayload;
  lang: Language;
  t: Translations;
  memberToken: string | null;
}

export function HistoryView({ data, lang, t, memberToken }: HistoryViewProps) {
  const [referenceId, setReferenceId] = useState('');
  const [nickname, setNickname] = useState('');
  const [billId, setBillId] = useState('all');
  const [period, setPeriod] = useState('all');
  const [method, setMethod] = useState('all');
  const [status, setStatus] = useState('all');
  const [records, setRecords] = useState<PublicTransactionLookup[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!referenceId.trim() && !nickname.trim()) {
      setError(t.lookupHint);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (memberToken) headers.Authorization = `Bearer ${memberToken}`;
      const res = await fetch('/api/public/lookup', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          referenceId: referenceId.trim(),
          nickname: nickname.trim(),
          billId,
          period,
          method,
          status,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || t.errorGeneric);
        return;
      }
      setRecords(json.records || []);
      setSearched(true);
    } catch {
      setError(t.errorGeneric);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-gentle-in space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#30354B] sm:text-3xl">
          {t.historyTitle}
        </h1>
        <p className="mt-1 text-sm text-[#646B84]">{t.historySubtitle}</p>
      </div>

      <form onSubmit={handleSearch} className="soft-card rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
            <span>{t.referenceNumber}</span>
            <input
              type="text"
              value={referenceId}
              onChange={(e) => setReferenceId(e.target.value)}
              placeholder={t.referencePlaceholder}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
            <span>{t.colNickname}</span>
            <select
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            >
              <option value="">{t.chooseNickname}</option>
              {data.members.map((m) => (
                <option key={m.id} value={m.nickname}>
                  {m.nickname}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
            <span>{t.billType}</span>
            <select
              value={billId}
              onChange={(e) => setBillId(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            >
              <option value="all">{t.filterAllBills}</option>
              {data.bills.map((b) => (
                <option key={b.id} value={b.id}>
                  {lang === 'th' ? b.nameTh : b.nameEn}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
            <span>{t.billingPeriod}</span>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            >
              <option value="all">{t.filterAllPeriods}</option>
              {data.periods.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
            <span>{t.step4Label}</span>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            >
              <option value="all">{t.filterAllMethods}</option>
              <option value="cash">{t.methodCash}</option>
              <option value="bank_transfer">{t.methodBank}</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
            <span>{t.colStatus}</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-3.5 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            >
              <option value="all">{t.filterAllStatuses}</option>
              <option value="verified">{t.statusVerified}</option>
              <option value="pending_verification">{t.statusPending}</option>
              <option value="rejected">{t.statusRejected}</option>
            </select>
          </label>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-[#646B84]">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t.privacyNotice}</span>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="touch-target inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7564C8] px-6 text-sm font-semibold text-white hover:bg-[#6251B6] disabled:opacity-50"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>{loading ? t.loadingText : t.searchBtn}</span>
          </button>
        </div>

        {error && (
          <p className="rounded-xl bg-[#FCE1EA] px-4 py-2.5 text-xs font-medium text-[#96244A]">
            {error}
          </p>
        )}
      </form>

      {searched && (
        <div className="soft-card overflow-hidden rounded-2xl">
          {records.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#646B84]">
              {t.noLookupResults}
            </div>
          ) : (
            <div className="divide-y divide-[#EEF0F7]">
              {records.map((rec) => (
                <div key={rec.id} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="tabular-nums text-sm font-bold text-[#7564C8]">{rec.id}</p>
                      <p className="mt-0.5 text-base font-semibold text-[#30354B]">
                        {rec.memberNickname} · {lang === 'th' ? rec.billNameTh : rec.billType}
                      </p>
                      <p className="tabular-nums text-xs text-[#646B84]">
                        {t.submittedAt}: {rec.date} {rec.time} · {getMethodLabel(rec.paymentMethod, t)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <StatusLabel status={rec.verificationStatus} t={t} />
                      <span className="tabular-nums text-lg font-bold text-[#30354B]">
                        {formatBaht(rec.amountPaid)}
                      </span>
                    </div>
                  </div>
                  {rec.verificationDate && (
                    <p className="tabular-nums text-xs text-[#646B84]">
                      {t.verifiedAt}: {rec.verificationDate}
                    </p>
                  )}
                  {rec.rejectionReason && (
                    <div className="rounded-xl bg-[#FCE1EA]/80 px-3.5 py-2.5 text-xs text-[#96244A]">
                      <span className="font-semibold">{t.rejectionReason}: </span>
                      <span>{rec.rejectionReason}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
