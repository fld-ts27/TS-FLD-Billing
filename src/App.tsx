import {
  Clock,
  CreditCard,
  Home,
  Lock,
  RefreshCw,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AdminPortal } from './components/AdminPortal';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { PaymentWizard } from './components/PaymentWizard';
import { SettingsView } from './components/SettingsView';
import { ToastBanner } from './components/ToastBanner';
import { dictionaries } from './i18n';
import type { Language, PublicDashboardPayload } from './types';

type ActiveRoute = 'home' | 'pay' | 'history' | 'settings' | 'admin';

const LOGO_SRC = '/assets/aistudio/TS-FLD_Billing_System_Logo_196dcdd4.png';

function readSavedLanguage(): Language {
  try {
    const saved = window.localStorage.getItem('tsfld_lang');
    return saved === 'th' ? 'th' : 'en';
  } catch {
    return 'en';
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>(readSavedLanguage);
  const [route, setRoute] = useState<ActiveRoute>('home');
  const [billFilter, setBillFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [prefillBillId, setPrefillBillId] = useState<string | undefined>(undefined);
  const [prefillMemberId, setPrefillMemberId] = useState<string | undefined>(undefined);

  // Session tokens live strictly in memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [memberToken, setMemberToken] = useState<string | null>(null);

  const [accessRequired, setAccessRequired] = useState(false);
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [accessError, setAccessError] = useState('');
  const [checkingAccess, setCheckingAccess] = useState(true);

  const [dashboard, setDashboard] = useState<PublicDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const t = dictionaries[lang];

  const notify = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleLanguageChange = (next: Language) => {
    setLang(next);
    try {
      window.localStorage.setItem('tsfld_lang', next);
    } catch {
      // ignore storage quota errors
    }
  };

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const headers: Record<string, string> = {};
      if (memberToken) headers.Authorization = `Bearer ${memberToken}`;
      const params = new URLSearchParams({ billId: billFilter, period: periodFilter });
      const res = await fetch(`/api/public/dashboard?${params.toString()}`, { headers });
      if (res.status === 403) {
        setAccessRequired(true);
        setLoading(false);
        return;
      }
      if (!res.ok) {
        throw new Error('Failed to load dashboard data.');
      }
      const json: PublicDashboardPayload = await res.json();
      setDashboard(json);
      setAccessRequired(false);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [billFilter, periodFilter, memberToken, t.errorGeneric]);

  useEffect(() => {
    let cancelled = false;
    const headers: Record<string, string> = {};
    if (memberToken) headers.Authorization = `Bearer ${memberToken}`;
    fetch('/api/public/access-status', { headers })
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        const needsCode = Boolean(json.accessCodeRequired && !json.unlocked);
        setAccessRequired(needsCode);
        setCheckingAccess(false);
        if (!needsCode) {
          fetchDashboard();
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCheckingAccess(false);
          fetchDashboard();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [memberToken, fetchDashboard]);

  const handleUnlockDepartment = async (e: FormEvent) => {
    e.preventDefault();
    setAccessError('');
    try {
      const res = await fetch('/api/public/unlock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessCode: accessCodeInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAccessError(json.error || t.errorGeneric);
        return;
      }
      setAccessCodeInput('');
      setMemberToken(json.token);
      setAccessRequired(false);
    } catch {
      setAccessError(t.errorGeneric);
    }
  };

  const handleQuickPay = (billId?: string, memberId?: string) => {
    setPrefillBillId(billId);
    setPrefillMemberId(memberId);
    setRoute('pay');
  };

  const navItems: Array<{ id: ActiveRoute; label: string; mobileLabel: string; icon: typeof Home }> = [
    { id: 'home', label: t.navHome, mobileLabel: t.navHome, icon: Home },
    { id: 'pay', label: t.navPayBill, mobileLabel: t.navPayBill, icon: CreditCard },
    { id: 'history', label: t.navHistory, mobileLabel: t.navStatusShort, icon: Clock },
    { id: 'settings', label: t.navSettings, mobileLabel: t.navSettings, icon: Settings },
  ];

  // Access code gate (only when enabled by admin)
  if (!checkingAccess && accessRequired && route !== 'admin') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8F9FD] px-4 py-10">
        <div className="soft-card w-full max-w-md rounded-3xl p-7 text-center">
          <img
            src={LOGO_SRC}
            alt="TS-FLD Billing System Logo"
            className="mx-auto h-20 w-20 rounded-full object-contain"
          />
          <h1 className="mt-4 text-xl font-bold text-[#30354B]">{t.accessGateTitle}</h1>
          <p className="mt-1 text-sm text-[#646B84]">{t.accessGateDesc}</p>

          <form onSubmit={handleUnlockDepartment} className="mt-6 space-y-3 text-left">
            <label className="block text-xs font-medium text-[#646B84]">
              <span>{t.accessCodeLabel}</span>
              <input
                type="password"
                required
                value={accessCodeInput}
                onChange={(e) => setAccessCodeInput(e.target.value)}
                className="touch-target mt-1 w-full rounded-xl border border-[#DCE1EE] bg-[#F8F9FD] px-4 text-sm text-[#30354B] focus:border-[#7564C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#E8DFFF]"
              />
            </label>
            {accessError && (
              <p className="rounded-xl bg-[#FCE1EA] px-3 py-2 text-xs font-medium text-[#96244A]">
                {accessError}
              </p>
            )}
            <button
              type="submit"
              className="touch-target w-full cursor-pointer rounded-xl bg-[#7564C8] text-sm font-bold text-white hover:bg-[#6251B6]"
            >
              {t.unlockBtn}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between border-t border-[#EEF0F7] pt-4">
            <div className="flex rounded-lg bg-[#F2F4FA] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`cursor-pointer rounded-md px-2.5 py-1 ${lang === 'en' ? 'bg-white text-[#7564C8]' : 'text-[#646B84]'}`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('th')}
                className={`cursor-pointer rounded-md px-2.5 py-1 ${lang === 'th' ? 'bg-white text-[#7564C8]' : 'text-[#646B84]'}`}
              >
                TH
              </button>
            </div>
            <button
              type="button"
              onClick={() => setRoute('admin')}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#646B84] hover:text-[#7564C8]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>{t.navAdmin}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F8F9FD] text-[#30354B]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[#E7EAF3] bg-white lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <img
            src={LOGO_SRC}
            alt="TS-FLD Billing System Logo"
            className="h-11 w-11 shrink-0 rounded-full object-contain"
          />
          <span className="truncate text-base font-bold tracking-tight text-[#30354B]">
            TS-FLD Billing
          </span>
        </div>

        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={() => handleQuickPay()}
            className="touch-target flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#7564C8] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#6251B6]"
          >
            <CreditCard className="h-4.5 w-4.5" aria-hidden="true" />
            <span>{t.quickPay}</span>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#E8DFFF] font-semibold text-[#4E3EA2]'
                    : 'text-[#646B84] hover:bg-[#F4F5FA] hover:text-[#30354B]'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#EEF0F7] p-3">
          <button
            type="button"
            onClick={() => setRoute('admin')}
            className={`flex min-h-[48px] w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${
              route === 'admin'
                ? 'bg-[#30354B] text-white'
                : 'text-[#646B84] hover:bg-[#F4F5FA] hover:text-[#30354B]'
            }`}
          >
            <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="truncate whitespace-nowrap">{t.navAdmin}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E7EAF3] bg-white/95 px-4 backdrop-blur-md lg:h-16 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={LOGO_SRC}
              alt="TS-FLD Billing System Logo"
              className="h-8 w-8 shrink-0 rounded-full object-contain lg:hidden"
            />
            <span className="truncate whitespace-nowrap text-base font-bold text-[#30354B]">
              {route === 'admin'
                ? t.navAdmin
                : route === 'pay'
                ? t.navPayBill
                : route === 'history'
                ? t.navHistory
                : route === 'settings'
                ? t.navSettings
                : t.appName}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Bilingual EN | TH Toggle */}
            <div
              className="flex items-center rounded-xl bg-[#F2F4FA] p-0.5"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`min-h-[36px] min-w-[40px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 text-xs font-bold transition-colors ${
                  lang === 'en' ? 'bg-white text-[#7564C8] shadow-xs' : 'text-[#646B84] hover:text-[#30354B]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('th')}
                className={`min-h-[36px] min-w-[40px] cursor-pointer whitespace-nowrap rounded-lg px-2.5 text-xs font-bold transition-colors ${
                  lang === 'th' ? 'bg-white text-[#7564C8] shadow-xs' : 'text-[#646B84] hover:text-[#30354B]'
                }`}
              >
                TH
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 lg:px-8 lg:pt-8 lg:pb-10">
          {route === 'admin' ? (
            <AdminPortal
              lang={lang}
              t={t}
              adminToken={adminToken}
              onTokenChange={setAdminToken}
              onDataChanged={fetchDashboard}
              onExit={() => setRoute('home')}
              onNotify={notify}
            />
          ) : loading && !dashboard ? (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-2xl bg-[#ECEFF8]" />
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="h-28 animate-pulse rounded-2xl bg-[#ECEFF8]" />
                <div className="h-28 animate-pulse rounded-2xl bg-[#ECEFF8]" />
                <div className="h-28 animate-pulse rounded-2xl bg-[#ECEFF8]" />
                <div className="h-28 animate-pulse rounded-2xl bg-[#ECEFF8]" />
              </div>
              <div className="h-64 animate-pulse rounded-2xl bg-[#ECEFF8]" />
            </div>
          ) : loadError && !dashboard ? (
            <div className="soft-card mx-auto max-w-md space-y-4 rounded-2xl p-8 text-center">
              <p className="text-sm font-medium text-[#96244A]">{loadError}</p>
              <button
                type="button"
                onClick={fetchDashboard}
                className="touch-target inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#7564C8] px-5 text-sm font-semibold text-white"
              >
                <RefreshCw className="h-4 w-4" />
                <span>{t.retryBtn}</span>
              </button>
            </div>
          ) : dashboard ? (
            <>
              {route === 'home' && (
                <DashboardView
                  data={dashboard}
                  lang={lang}
                  t={t}
                  billFilter={billFilter}
                  periodFilter={periodFilter}
                  onBillFilterChange={setBillFilter}
                  onPeriodFilterChange={setPeriodFilter}
                  onQuickPay={handleQuickPay}
                />
              )}
              {route === 'pay' && (
                <PaymentWizard
                  key={`${prefillBillId || ''}-${prefillMemberId || ''}`}
                  data={dashboard}
                  lang={lang}
                  t={t}
                  memberToken={memberToken}
                  initialBillId={prefillBillId}
                  initialMemberId={prefillMemberId}
                  onPaymentSuccess={fetchDashboard}
                  onGoHome={() => {
                    setPrefillBillId(undefined);
                    setPrefillMemberId(undefined);
                    setRoute('home');
                  }}
                  onNotify={notify}
                />
              )}
              {route === 'history' && (
                <HistoryView
                  data={dashboard}
                  lang={lang}
                  t={t}
                  memberToken={memberToken}
                />
              )}
              {route === 'settings' && (
                <SettingsView
                  settings={dashboard.settings}
                  lang={lang}
                  t={t}
                  onLanguageChange={handleLanguageChange}
                  onOpenAdmin={() => setRoute('admin')}
                />
              )}
            </>
          ) : null}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (4 main tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 grid grid-cols-4 border-t border-[#E7EAF3] bg-white/95 backdrop-blur-md lg:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setRoute(item.id)}
              className={`flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                active ? 'text-[#7564C8]' : 'text-[#646B84]'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="max-w-full truncate text-[11px] font-semibold">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {toast && (
        <ToastBanner
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
