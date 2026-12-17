import { ExternalLink, Info, RefreshCw, X } from 'lucide-react';
import React, { useState } from 'react';
import { useI18n } from '../i18n';

interface AboutModalProps {
  appVersion: string;
  ddragonVersion: string;
  isDesktop: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  appVersion,
  ddragonVersion,
  isDesktop,
  onClose,
}) => {
  const { t } = useI18n();
  const [checking, setChecking] = useState(false);

  const handleCheckUpdates = async () => {
    const w = window as unknown as {
      clashScoutDesktop?: { checkForUpdates?: () => Promise<{ ok: boolean }> };
    };
    if (!w.clashScoutDesktop?.checkForUpdates || checking) return;
    setChecking(true);
    try {
      await w.clashScoutDesktop.checkForUpdates();
    } finally {
      setTimeout(() => setChecking(false), 1200);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="hextech-panel-gold w-full max-w-md rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between border-b border-[#1E3554] pb-3">
          <div className="flex items-center gap-2">
            <Info className="h-5 w-5 text-[#C8AA6E]" />
            <h2 className="text-base font-extrabold text-[#F0E6D2]">{t('aboutTitle')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#A09B8C] hover:bg-[#1E3554]/50 hover:text-[#F0E6D2]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-[#1E3554] bg-[#0A1428] p-3.5">
          <img
            src="/logo.png"
            alt="ClashScout"
            className="h-12 w-12 rounded-xl border border-[#C8AA6E]/60 object-cover"
          />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold text-[#F0E6D2]">{t('appName')}</span>
              <span className="rounded border border-[#C8AA6E]/50 bg-[#C8AA6E]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#C8AA6E]">
                v{appVersion}
              </span>
            </div>
            <p className="text-xs text-[#A09B8C]">{t('appSubtitle')}</p>
          </div>
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-[#1E3554] bg-[#091428] p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#A09B8C]">{t('aboutVersionLabel')}</span>
            <span className="font-mono font-bold text-[#F0E6D2]">v{appVersion}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#A09B8C]">{t('aboutPatchLabel')}</span>
            <span className="font-mono font-semibold text-[#0AC8B9]">{ddragonVersion}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#A09B8C]">{t('aboutModeLabel')}</span>
            <span className="font-semibold text-[#F0E6D2]">
              {isDesktop ? t('aboutModeDesktop') : t('aboutModeWeb')}
            </span>
          </div>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-[#A09B8C]">
          {t('aboutAutoUpdateInfo')}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isDesktop && (
              <button
                type="button"
                onClick={handleCheckUpdates}
                disabled={checking}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#0AC8B9]/50 bg-[#0AC8B9]/15 px-3 py-1.5 text-xs font-bold text-[#0AC8B9] transition hover:bg-[#0AC8B9]/25 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
                {checking ? t('aboutCheckingUpdates') : t('aboutCheckUpdatesBtn')}
              </button>
            )}
            <a
              href="https://github.com/jannis-felz/clash-scout-lol/releases"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3554] bg-[#0A1428] px-3 py-1.5 text-xs font-semibold text-[#F0E6D2] transition hover:border-[#C8AA6E]/60"
            >
              {t('aboutOpenReleases')}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#C8AA6E] px-4 py-1.5 text-xs font-extrabold text-[#091428] hover:bg-[#F0E6D2]"
          >
            {t('closeBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
