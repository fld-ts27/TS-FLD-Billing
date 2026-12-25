import { Globe, Landmark, ShieldCheck, Smartphone } from 'lucide-react';
import type { Translations } from '../i18n';
import type { Language, PublicSettings } from '../types';

interface SettingsViewProps {
  settings: PublicSettings;
  lang: Language;
  t: Translations;
  onLanguageChange: (lang: Language) => void;
  onOpenAdmin: () => void;
}

export function SettingsView({ settings, lang, t, onLanguageChange, onOpenAdmin }: SettingsViewProps) {
  return (
    <div className="animate-gentle-in mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#30354B] sm:text-3xl">
          {t.settingsTitle}
        </h1>
        <p className="mt-1 text-sm text-[#646B84]">{t.settingsSubtitle}</p>
      </div>

      {/* Language Selection */}
      <div className="soft-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8DFFF] text-[#7564C8]">
              <Globe className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#30354B]">{t.languageLabel}</h2>
              <p className="mt-0.5 text-xs text-[#646B84]">{t.languageDesc}</p>
            </div>
          </div>

          <div className="flex rounded-xl bg-[#F2F4FA] p-1">
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`min-h-[44px] flex-1 cursor-pointer whitespace-nowrap rounded-lg px-5 text-sm font-semibold transition-colors ${
                lang === 'en' ? 'bg-white text-[#7564C8] shadow-sm' : 'text-[#646B84] hover:text-[#30354B]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('th')}
              className={`min-h-[44px] flex-1 cursor-pointer whitespace-nowrap rounded-lg px-5 text-sm font-semibold transition-colors ${
                lang === 'th' ? 'bg-white text-[#7564C8] shadow-sm' : 'text-[#646B84] hover:text-[#30354B]'
              }`}
            >
              ภาษาไทย
            </button>
          </div>
        </div>
      </div>

      {/* Department & Bank Info */}
      <div className="soft-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCEEFF] text-[#1B538F]">
            <Landmark className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-semibold text-[#30354B]">{t.bankPreviewTitle}</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 rounded-xl bg-[#F8F9FD] p-4 text-sm sm:grid-cols-2">
          <div>
            <span className="text-xs text-[#646B84]">{t.departmentLabel}</span>
            <p className="mt-0.5 font-semibold text-[#30354B]">{settings.departmentName}</p>
          </div>
          <div>
            <span className="text-xs text-[#646B84]">{t.bankName}</span>
            <p className="mt-0.5 font-semibold text-[#30354B]">{settings.bankName}</p>
          </div>
          <div>
            <span className="text-xs text-[#646B84]">{t.accountHolder}</span>
            <p className="mt-0.5 font-semibold text-[#30354B]">{settings.accountHolder}</p>
          </div>
          <div>
            <span className="text-xs text-[#646B84]">{t.accountNumber}</span>
            <p className="tabular-nums mt-0.5 font-bold text-[#30354B]">{settings.bankAccountNumber}</p>
          </div>
          <div>
            <span className="text-xs text-[#646B84]">{t.currencyLabel}</span>
            <p className="mt-0.5 font-semibold text-[#30354B]">Thai Baht (฿ / {settings.currency})</p>
          </div>
          <div>
            <span className="text-xs text-[#646B84]">{t.timezoneLabel}</span>
            <p className="mt-0.5 font-semibold text-[#30354B]">{settings.timezone}</p>
          </div>
        </div>
      </div>

      {/* Add to Home Screen Guide */}
      <div className="soft-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D9F4E5] text-[#1A6340]">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#30354B]">{t.homeScreenTitle}</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#646B84]">{t.homeScreenDesc}</p>
          </div>
        </div>
      </div>

      {/* Separate Admin Portal Entry */}
      <div className="soft-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF2CC] text-[#7F5800]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#30354B]">{t.adminAccessTitle}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#646B84]">{t.adminAccessDesc}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="touch-target shrink-0 cursor-pointer whitespace-nowrap rounded-xl bg-[#30354B] px-5 text-sm font-semibold text-white hover:bg-[#434A66]"
          >
            {t.openAdminBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
