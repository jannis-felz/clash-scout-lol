import { Download, Gamepad2, Info, Power, Search, Settings, Swords } from 'lucide-react';
import React from 'react';
import { useI18n } from '../i18n';
import { LcuStatus } from '../types';

export type AppMode = 'live' | 'manual' | 'demo';

interface HeaderProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  lcuStatus: LcuStatus;
  isDesktop?: boolean;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  mode,
  onModeChange,
  lcuStatus,
  isDesktop,
  onOpenSettings,
  onOpenAbout,
}) => {
  const { lang, setLang, t } = useI18n();

  return (
    <header
      className={`sticky top-0 z-30 border-b border-[#C8AA6E]/30 ${
        isDesktop ? 'bg-[#091428] app-drag-region' : 'bg-[#091428]/95 backdrop-blur'
      }`}
    >
      <div
        className={`mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 ${
          isDesktop ? 'pr-[148px]' : ''
        }`}
      >
        {/* Brand */}
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="ClashScout"
            className="h-9 w-9 rounded-lg border border-[#C8AA6E]/60 object-cover shadow-md"
          />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-wide text-[#F0E6D2]">
                {t('appName')}
              </span>
              <span className="rounded border border-[#C8AA6E]/40 bg-[#C8AA6E]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#C8AA6E]">
                Hextech
              </span>
            </div>
            <p className="text-[11px] text-[#A09B8C]">{t('appSubtitle')}</p>
          </div>
        </div>

        {/* Mode Switcher */}
        <nav className="app-no-drag flex items-center rounded-lg border border-[#1E3554] bg-[#0A1428] p-1">
          <button
            type="button"
            onClick={() => onModeChange('live')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'live'
                ? 'bg-[#C8AA6E] text-[#091428]'
                : 'text-[#A09B8C] hover:text-[#F0E6D2]'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            {t('tabLive')}
          </button>
          <button
            type="button"
            onClick={() => onModeChange('manual')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'manual'
                ? 'bg-[#C8AA6E] text-[#091428]'
                : 'text-[#A09B8C] hover:text-[#F0E6D2]'
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            {t('tabManual')}
          </button>
          <button
            type="button"
            onClick={() => onModeChange('demo')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              mode === 'demo'
                ? 'bg-[#0AC8B9] text-[#091428]'
                : 'text-[#A09B8C] hover:text-[#F0E6D2]'
            }`}
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            {t('tabDemo')}
          </button>
        </nav>

        {/* Right Controls */}
        <div className="app-no-drag flex items-center gap-2">
          {/* LCU Status Pill */}
          <div
            className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium ${
              lcuStatus.connected
                ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#2ECC71]'
                : 'border-[#F39C12]/30 bg-[#F39C12]/10 text-[#F39C12]'
            }`}
            title={lcuStatus.currentSummoner || ''}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                lcuStatus.connected ? 'bg-[#2ECC71] animate-pulse' : 'bg-[#F39C12]'
              }`}
            />
            <span className="hidden sm:inline">
              {lcuStatus.connected
                ? lcuStatus.inClash
                  ? `${t('lcuInClash')}${lcuStatus.currentSummoner ? ` (${lcuStatus.currentSummoner})` : ''}`
                  : `${t('lcuConnected')}${lcuStatus.currentSummoner ? ` (${lcuStatus.currentSummoner})` : ''}`
                : t('lcuWaiting')}
            </span>
          </div>

          {/* Language Toggle */}
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'de' : 'en')}
            className="rounded-md border border-[#1E3554] bg-[#0F1B2E] px-2.5 py-1.5 text-xs font-bold text-[#F0E6D2] transition hover:border-[#C8AA6E]/60"
            title={t('language')}
          >
            {lang.toUpperCase()}
          </button>

          {/* Download Connector (hidden when already running in Desktop app) */}
          {!isDesktop && (
            <a
              href="/api/connector/download"
              className="hidden items-center gap-1.5 rounded-md border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-2.5 py-1.5 text-xs font-semibold text-[#0AC8B9] transition hover:bg-[#0AC8B9]/20 md:flex"
            >
              <Download className="h-3.5 w-3.5" />
              {t('downloadConnector')}
            </a>
          )}

          {/* Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 rounded-md border border-[#C8AA6E]/40 bg-[#0F1B2E] px-2.5 py-1.5 text-xs font-semibold text-[#C8AA6E] transition hover:bg-[#C8AA6E]/15"
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('settings')}</span>
          </button>

          {/* About */}
          <button
            type="button"
            onClick={onOpenAbout}
            title={t('about')}
            className="flex items-center gap-1.5 rounded-md border border-[#1E3554] bg-[#0F1B2E] px-2.5 py-1.5 text-xs font-semibold text-[#A09B8C] transition hover:border-[#C8AA6E]/50 hover:text-[#F0E6D2]"
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('about')}</span>
          </button>

          {/* Quit Desktop App Completely */}
          {isDesktop && (
            <button
              type="button"
              onClick={() => {
                const w = window as unknown as {
                  clashScoutDesktop?: { quitApp?: () => Promise<void> };
                };
                void w.clashScoutDesktop?.quitApp?.();
              }}
              title={t('quitAppTooltip')}
              aria-label={t('quitApp')}
              className="flex items-center justify-center rounded-md border border-[#1E3554] bg-[#0F1B2E] p-1.5 text-[#A09B8C] transition hover:border-[#E84057]/60 hover:bg-[#E84057]/15 hover:text-[#E84057]"
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
