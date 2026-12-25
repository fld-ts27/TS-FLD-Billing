import { CheckCircle2, Clock, Hourglass, PieChart, XCircle } from 'lucide-react';
import { getStatusLabel, type Translations } from '../i18n';
import type { PaymentStatus, VerificationStatus } from '../types';

interface StatusBadgeProps {
  status: PaymentStatus | VerificationStatus;
  t: Translations;
}

const STYLE_MAP: Record<PaymentStatus | VerificationStatus, { bg: string; text: string }> = {
  paid: { bg: 'bg-[#D9F4E5]', text: 'text-[#1A6340]' },
  verified: { bg: 'bg-[#D9F4E5]', text: 'text-[#1A6340]' },
  unpaid: { bg: 'bg-[#FCE1EA]', text: 'text-[#96244A]' },
  rejected: { bg: 'bg-[#FCE1EA]', text: 'text-[#96244A]' },
  pending_verification: { bg: 'bg-[#FFF2CC]', text: 'text-[#7F5800]' },
  partially_paid: { bg: 'bg-[#DCEEFF]', text: 'text-[#1B538F]' },
};

export function StatusLabel({ status, t }: StatusBadgeProps) {
  const style = STYLE_MAP[status] || STYLE_MAP.unpaid;
  const label = getStatusLabel(status, t);

  const Icon =
    status === 'paid' || status === 'verified'
      ? CheckCircle2
      : status === 'pending_verification'
      ? Hourglass
      : status === 'partially_paid'
      ? PieChart
      : status === 'rejected'
      ? XCircle
      : Clock;

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold ${style.bg} ${style.text}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
