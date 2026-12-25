import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface ToastBannerProps {
  message: string;
  type: 'success' | 'error';
  onClose: () => void;
}

export function ToastBanner({ message, type, onClose }: ToastBannerProps) {
  const isSuccess = type === 'success';
  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-gentle-in fixed right-4 bottom-24 z-50 flex max-w-sm items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg md:bottom-6 ${
        isSuccess
          ? 'bg-[#D9F4E5] text-[#1A6340] border border-[#B8E6CD]'
          : 'bg-[#FCE1EA] text-[#96244A] border border-[#F5C1D2]'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
      ) : (
        <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      )}
      <span className="flex-1">{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/5 transition-colors cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
