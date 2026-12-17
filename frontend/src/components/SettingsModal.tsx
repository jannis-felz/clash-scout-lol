import { CheckCircle2, Download, Eye, EyeOff, KeyRound, Trash2, X, XCircle } from 'lucide-react';
import React, { useState } from 'react';
import { clearCacheApi, testApiKeyApi, updateSettingsApi } from '../api';
import { useI18n } from '../i18n';
import { AppSettings, PlatformRegion } from '../types';

const REGIONS: PlatformRegion[] = [
  'euw1',
  'eun1',
  'na1',
  'kr',
  'tr1',
  'br1',
  'la1',
  'la2',
  'oc1',
  'jp1',
  'ru',
];

interface SettingsModalProps {
  settings: AppSettings;
  isDesktop?: boolean;
  onClose: () => void;
  onSaved: (next: AppSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  isDesktop,
  onClose,
  onSaved,
}) => {
  const { t } = useI18n();
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [discordWebhook, setDiscordWebhook] = useState('');
  const [showWebhook, setShowWebhook] = useState(false);
  const [clearWebhook, setClearWebhook] = useState(false);
  const [region, setRegion] = useState<PlatformRegion>(settings.defaultRegion);
  const [cacheTtl, setCacheTtl] = useState<number>(settings.cacheTtlMinutes);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ valid: boolean; message: string } | null>(null);
  const [cacheMsg, setCacheMsg] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload: {
        riotApiKey?: string;
        defaultRegion: PlatformRegion;
        cacheTtlMinutes: number;
        discordWebhookUrl?: string;
      } = {
        defaultRegion: region,
        cacheTtlMinutes: cacheTtl,
      };
      if (apiKey.trim() !== '') {
        payload.riotApiKey = apiKey.trim();
      }
      if (clearWebhook) {
        payload.discordWebhookUrl = '';
      } else if (discordWebhook.trim() !== '') {
        payload.discordWebhookUrl = discordWebhook.trim();
      }
      const next = await updateSettingsApi(payload);
      onSaved(next);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleTestKey = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testApiKeyApi(apiKey.trim() || undefined, region);
      setTestResult({ valid: res.valid, message: res.message });
    } catch (err) {
      setTestResult({
        valid: false,
        message: err instanceof Error ? err.message : 'Test failed',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleClearCache = async () => {
    await clearCacheApi();
    setCacheMsg(t('cacheCleared'));
    setTimeout(() => setCacheMsg(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="hextech-panel-gold max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6">
        <div className="mb-5 flex items-center justify-between border-b border-[#1E3554] pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#C8AA6E]" />
            <h2 className="text-base font-extrabold text-[#F0E6D2]">{t('settingsTitle')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#A09B8C] hover:bg-[#1E3554]/50 hover:text-[#F0E6D2]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Riot API Key */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#C8AA6E]">
                {t('riotApiKeyLabel')}
              </label>
              <span className="text-[11px] text-[#A09B8C]">
                {settings.apiKeySource === 'ui'
                  ? `${t('apiKeySourceUi')} (${settings.apiKeyMasked})`
                  : settings.apiKeySource === 'env'
                  ? `${t('apiKeySourceEnv')} (${settings.apiKeyMasked})`
                  : t('apiKeySourceNone')}
              </span>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={settings.hasApiKey ? settings.apiKeyMasked : 'RGAPI-...'}
                  className="w-full rounded-lg border border-[#1E3554] bg-[#091428] py-2 pl-3 pr-9 font-mono text-xs text-[#F0E6D2] placeholder-[#5B5A56] focus:border-[#C8AA6E] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2.5 top-2 text-[#A09B8C] hover:text-[#F0E6D2]"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleTestKey}
                disabled={testing}
                className="rounded-lg border border-[#0AC8B9]/50 bg-[#0AC8B9]/10 px-3 py-2 text-xs font-bold text-[#0AC8B9] hover:bg-[#0AC8B9]/20 disabled:opacity-50"
              >
                {testing ? t('testingKey') : t('testKeyBtn')}
              </button>
            </div>
            <p className="text-[11px] text-[#A09B8C]">{t('riotApiKeyHint')}</p>

            {testResult && (
              <div
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                  testResult.valid
                    ? 'border-[#2ECC71]/40 bg-[#2ECC71]/10 text-[#2ECC71]'
                    : 'border-[#E84057]/40 bg-[#E84057]/10 text-[#E84057]'
                }`}
              >
                {testResult.valid ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>

          {/* Discord Webhook URL */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#C8AA6E]">
                {t('discordWebhookLabel')}
              </label>
              <span className="text-[11px] text-[#A09B8C]">
                {settings.hasDiscordWebhook && !clearWebhook
                  ? `${t('discordWebhookConfigured')} (${settings.discordWebhookMasked})`
                  : t('discordWebhookNotSet')}
              </span>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showWebhook ? 'text' : 'password'}
                  value={discordWebhook}
                  onChange={(e) => {
                    setDiscordWebhook(e.target.value);
                    if (clearWebhook) setClearWebhook(false);
                  }}
                  placeholder={
                    settings.hasDiscordWebhook && !clearWebhook
                      ? settings.discordWebhookMasked
                      : t('discordWebhookPlaceholder')
                  }
                  className="w-full rounded-lg border border-[#1E3554] bg-[#091428] py-2 pl-3 pr-9 font-mono text-xs text-[#F0E6D2] placeholder-[#5B5A56] focus:border-[#C8AA6E] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowWebhook((s) => !s)}
                  className="absolute right-2.5 top-2 text-[#A09B8C] hover:text-[#F0E6D2]"
                >
                  {showWebhook ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {settings.hasDiscordWebhook && (
                <button
                  type="button"
                  onClick={() => {
                    setClearWebhook((c) => !c);
                    setDiscordWebhook('');
                  }}
                  title={t('clearCacheBtn')}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
                    clearWebhook
                      ? 'border-[#E84057] bg-[#E84057]/20 text-[#E84057]'
                      : 'border-[#1E3554] bg-[#091428] text-[#A09B8C] hover:border-[#E84057]/50 hover:text-[#E84057]'
                  }`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#A09B8C]">{t('discordWebhookHint')}</p>
          </div>

          {/* Region & Cache */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#C8AA6E]">
                {t('defaultRegionLabel')}
              </label>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value as PlatformRegion)}
                className="w-full rounded-lg border border-[#1E3554] bg-[#091428] px-3 py-2 text-xs uppercase text-[#F0E6D2] focus:border-[#C8AA6E] focus:outline-none"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#C8AA6E]">
                {t('cacheTtlLabel')}
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={cacheTtl}
                onChange={(e) => setCacheTtl(Math.max(1, parseInt(e.target.value, 10) || 15))}
                className="w-full rounded-lg border border-[#1E3554] bg-[#091428] px-3 py-2 text-xs text-[#F0E6D2] focus:border-[#C8AA6E] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3554] bg-[#091428] px-3 py-1.5 text-xs font-semibold text-[#A09B8C] hover:border-[#E84057]/50 hover:text-[#E84057]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t('clearCacheBtn')}
            </button>
            {cacheMsg && <span className="text-xs text-[#2ECC71]">{cacheMsg}</span>}
          </div>

          {/* Desktop Mode Status OR Windows Launcher Download */}
          {isDesktop ? (
            <div className="rounded-xl border border-[#2ECC71]/35 bg-[#0A1428] p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#2ECC71]">
                {t('desktopModeTitle')}
              </h3>
              <p className="mt-1 text-xs text-[#F0E6D2]">{t('desktopModeDesc')}</p>
              <p className="mt-1.5 text-[11px] text-[#A09B8C]">{t('desktopModeTrayHint')}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#0AC8B9]/30 bg-[#0A1428] p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0AC8B9]">
                {t('connectorSectionTitle')}
              </h3>
              <p className="mt-1 text-xs text-[#A09B8C]">{t('connectorSectionDesc')}</p>
              <ul className="mt-2.5 space-y-1 text-xs text-[#F0E6D2]">
                <li>{t('connectorStep1')}</li>
                <li>{t('connectorStep2')}</li>
                <li>{t('connectorStep3')}</li>
              </ul>
              <a
                href="/api/connector/download"
                className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[#0AC8B9] bg-[#0AC8B9]/15 px-3.5 py-2 text-xs font-bold text-[#0AC8B9] transition hover:bg-[#0AC8B9]/25"
              >
                <Download className="h-4 w-4" />
                {t('downloadExeBtn')}
              </a>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t border-[#1E3554] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#1E3554] px-4 py-2 text-xs font-semibold text-[#A09B8C] hover:text-[#F0E6D2]"
          >
            {t('closeBtn')}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-[#C8AA6E] px-5 py-2 text-xs font-extrabold text-[#091428] hover:bg-[#F0E6D2] disabled:opacity-50"
          >
            {t('saveSettingsBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
