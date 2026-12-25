import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Hourglass,
  PieChart,
  Search,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Translations } from '../i18n';
import type { Language, PaymentStatus, PublicDashboardPayload } from '../types';
import { formatBaht, formatBahtShort } from '../utils';
import { StatusLabel } from './StatusLabel';

interface DashboardViewProps {
  data: PublicDashboardPayload;
  lang: Language;
  t: Translations;
  billFilter: string;
  periodFilter: string;
  onBillFilterChange: (billId: string) => void;
  onPeriodFilterChange: (period: string) => void;
  onQuickPay: (billId?: string, memberId?: string) => void;
}

export function DashboardView({
  data,
  lang,
  t,
  billFilter,
  periodFilter,
  onBillFilterChange,
  onPeriodFilterChange,
  onQuickPay,
}: DashboardViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.rows.filter((row) => {
      if (statusFilter !== 'all' && row.paymentStatus !== statusFilter) return false;
      if (q && !row.nickname.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.rows, statusFilter, searchQuery]);

  const { summary } = data;

  const toggleStatusCard = (status: PaymentStatus) => {
    setStatusFilter((prev) => (prev === status ? 'all' : status));
  };

  return (
    <div className="animate-gentle-in space-y-6">
      {/* Top Heading + Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#30354B] sm:text-3xl">
            {t.dashboardTitle}
          </h1>
          <p className="mt-1 text-sm text-[#646B84]">{t.dashboardSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-center">
          <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
            <span>{t.billType}</span>
            <select
              value={billFilter}
              onChange={(e) => onBillFilterChange(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-white px-3.5 text-sm font-medium text-[#30354B] focus:border-[#7564C8] focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            >
              <option value="all">{t.filterAllBills}</option>
              {data.bills.map((bill) => (
                <option key={bill.id} value={bill.id}>
                  {lang === 'th' ? bill.nameTh : bill.nameEn} ({bill.billingPeriod})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-[#646B84]">
            <span>{t.billingPeriod}</span>
            <select
              value={periodFilter}
              onChange={(e) => onPeriodFilterChange(e.target.value)}
              className="touch-target rounded-xl border border-[#DCE1EE] bg-white px-3.5 text-sm font-medium text-[#30354B] focus:border-[#7564C8] focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            >
              <option value="all">{t.filterAllPeriods}</option>
              {data.periods.map((period) => (
                <option key={period} value={period}>
                  {period}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="soft-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#646B84] sm:text-sm">{t.totalMembers}</span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8DFFF] text-[#7564C8]">
              <Users className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-bold text-[#30354B] sm:text-3xl">
            {summary.totalMembers}
          </p>
        </div>

        <div className="soft-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#646B84] sm:text-sm">{t.totalExpected}</span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCEEFF] text-[#1B538F]">
              <Wallet className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-xl font-bold text-[#30354B] sm:text-2xl">
            {formatBahtShort(summary.totalExpected)}
          </p>
        </div>

        <div className="soft-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#646B84] sm:text-sm">{t.totalVerified}</span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D9F4E5] text-[#1A6340]">
              <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-xl font-bold text-[#1A6340] sm:text-2xl">
            {formatBahtShort(summary.totalVerified)}
          </p>
        </div>

        <div className="soft-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#646B84] sm:text-sm">{t.totalOutstanding}</span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FCE1EA] text-[#96244A]">
              <Clock className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-xl font-bold text-[#96244A] sm:text-2xl">
            {formatBahtShort(summary.totalOutstanding)}
          </p>
        </div>
      </div>

      {/* Collection Progress Bar */}
      <div className="soft-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#30354B]">{t.collectionProgress}</h2>
            <p className="text-xs text-[#646B84]">{t.verifiedOnlyNote}</p>
          </div>
          <div className="tabular-nums text-2xl font-bold text-[#7564C8]">
            {summary.collectionPercent.toFixed(1)}%
          </div>
        </div>
        <div className="mt-4 h-4 w-full overflow-hidden rounded-full bg-[#ECEFF8]">
          <div
            className="h-full rounded-full bg-[#7564C8] transition-all duration-500 ease-out"
            style={{ width: `${Math.max(0, Math.min(100, summary.collectionPercent))}%` }}
            role="progressbar"
            aria-valuenow={summary.collectionPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t.collectionProgress}
          />
        </div>
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#646B84]">
          <span className="tabular-nums">
            {formatBaht(summary.totalVerified)} / {formatBaht(summary.totalExpected)}
          </span>
          <span className="tabular-nums">
            {t.totalOutstanding}: {formatBaht(summary.totalOutstanding)}
          </span>
        </div>
      </div>

      {/* Clickable Status Filter Cards */}
      <div>
        <p className="mb-3 text-xs font-medium text-[#646B84]">{t.clickToFilter}</p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => toggleStatusCard('paid')}
            className={`touch-target cursor-pointer rounded-2xl p-4 text-left transition-all ${
              statusFilter === 'paid'
                ? 'bg-[#D9F4E5] ring-2 ring-[#1A6340]'
                : 'bg-[#D9F4E5]/70 hover:bg-[#D9F4E5]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1A6340] sm:text-sm">{t.paidMembers}</span>
              <CheckCircle2 className="h-4.5 w-4.5 text-[#1A6340]" aria-hidden="true" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-[#1A6340]">{summary.paidCount}</p>
          </button>

          <button
            type="button"
            onClick={() => toggleStatusCard('unpaid')}
            className={`touch-target cursor-pointer rounded-2xl p-4 text-left transition-all ${
              statusFilter === 'unpaid'
                ? 'bg-[#FCE1EA] ring-2 ring-[#96244A]'
                : 'bg-[#FCE1EA]/70 hover:bg-[#FCE1EA]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#96244A] sm:text-sm">{t.unpaidMembers}</span>
              <Clock className="h-4.5 w-4.5 text-[#96244A]" aria-hidden="true" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-[#96244A]">{summary.unpaidCount}</p>
          </button>

          <button
            type="button"
            onClick={() => toggleStatusCard('pending_verification')}
            className={`touch-target cursor-pointer rounded-2xl p-4 text-left transition-all ${
              statusFilter === 'pending_verification'
                ? 'bg-[#FFF2CC] ring-2 ring-[#7F5800]'
                : 'bg-[#FFF2CC]/80 hover:bg-[#FFF2CC]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#7F5800] sm:text-sm">{t.pendingVerification}</span>
              <Hourglass className="h-4.5 w-4.5 text-[#7F5800]" aria-hidden="true" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-[#7F5800]">{summary.pendingCount}</p>
          </button>

          <button
            type="button"
            onClick={() => toggleStatusCard('partially_paid')}
            className={`touch-target cursor-pointer rounded-2xl p-4 text-left transition-all ${
              statusFilter === 'partially_paid'
                ? 'bg-[#DCEEFF] ring-2 ring-[#1B538F]'
                : 'bg-[#DCEEFF]/75 hover:bg-[#DCEEFF]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1B538F] sm:text-sm">{t.partiallyPaid}</span>
              <PieChart className="h-4.5 w-4.5 text-[#1B538F]" aria-hidden="true" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-[#1B538F]">{summary.partialCount}</p>
          </button>
        </div>
      </div>

      {/* Member Payment Status Table / List */}
      <div className="soft-card overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-[#EEF0F7] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-base font-semibold text-[#30354B]">{t.memberListTitle}</h2>
            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#E8DFFF] px-3 text-xs font-semibold text-[#4E3EA2] hover:bg-[#DDD1FF] transition-colors"
              >
                <span>{t.clearFilter}</span>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#646B84]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchNickname}
              className="touch-target w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] pr-3 pl-10 text-sm text-[#30354B] placeholder:text-[#8B92AB] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
            />
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-[#646B84]">
            {t.noMatchingMembers}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EEF0F7] bg-[#F8F9FD] text-xs font-semibold text-[#646B84]">
                    <th className="px-5 py-3.5">{t.colNickname}</th>
                    <th className="px-5 py-3.5">{t.colBill}</th>
                    <th className="px-5 py-3.5 text-right">{t.colRequired}</th>
                    <th className="px-5 py-3.5 text-right">{t.colPaid}</th>
                    <th className="px-5 py-3.5 text-right">{t.colRemaining}</th>
                    <th className="px-5 py-3.5">{t.colStatus}</th>
                    <th className="px-5 py-3.5 text-right">{t.colAction}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F9]">
                  {filteredRows.map((row) => (
                    <tr key={row.assignmentId} className="transition-colors hover:bg-[#FAF9FE]">
                      <td className="px-5 py-3.5 font-semibold text-[#30354B]">{row.nickname}</td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-[#30354B]">
                          {lang === 'th' ? row.billNameTh : row.billNameEn}
                        </div>
                        <div className="text-xs text-[#646B84] tabular-nums">{row.billingPeriod}</div>
                      </td>
                      <td className="tabular-nums px-5 py-3.5 text-right font-medium text-[#30354B]">
                        {formatBaht(row.requiredAmount)}
                      </td>
                      <td className="tabular-nums px-5 py-3.5 text-right font-medium text-[#1A6340]">
                        {formatBaht(row.verifiedAmountPaid)}
                      </td>
                      <td className="tabular-nums px-5 py-3.5 text-right font-semibold text-[#96244A]">
                        {formatBaht(row.outstandingBalance)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusLabel status={row.paymentStatus} t={t} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {row.outstandingBalance > 0 ? (
                          <button
                            type="button"
                            onClick={() => onQuickPay(row.billId, row.memberId)}
                            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-xl bg-[#E8DFFF] px-3.5 text-xs font-semibold text-[#4E3EA2] transition-colors hover:bg-[#7564C8] hover:text-white"
                          >
                            <span>{t.payNow}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="text-xs text-[#8B92AB]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Rows */}
            <div className="divide-y divide-[#EEF0F7] md:hidden">
              {filteredRows.map((row) => (
                <div key={row.assignmentId} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-semibold text-[#30354B]">{row.nickname}</p>
                      <p className="text-xs text-[#646B84]">
                        {lang === 'th' ? row.billNameTh : row.billNameEn} · {row.billingPeriod}
                      </p>
                    </div>
                    <StatusLabel status={row.paymentStatus} t={t} />
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F8F9FD] p-3 text-xs">
                    <div>
                      <span className="block text-[#646B84]">{t.colRequired}</span>
                      <span className="tabular-nums mt-0.5 block font-semibold text-[#30354B]">
                        {formatBahtShort(row.requiredAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#646B84]">{t.colPaid}</span>
                      <span className="tabular-nums mt-0.5 block font-semibold text-[#1A6340]">
                        {formatBahtShort(row.verifiedAmountPaid)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#646B84]">{t.colRemaining}</span>
                      <span className="tabular-nums mt-0.5 block font-semibold text-[#96244A]">
                        {formatBahtShort(row.outstandingBalance)}
                      </span>
                    </div>
                  </div>

                  {row.outstandingBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => onQuickPay(row.billId, row.memberId)}
                      className="touch-target flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#E8DFFF] text-sm font-semibold text-[#4E3EA2] transition-colors active:scale-[0.99] hover:bg-[#7564C8] hover:text-white"
                    >
                      <span>{t.payNow}</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
