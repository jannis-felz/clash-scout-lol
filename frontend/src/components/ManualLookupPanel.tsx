import { Loader2, Search } from 'lucide-react';
import React, { useState } from 'react';
import { scoutManualApi } from '../api';
import { useI18n } from '../i18n';
import {
  BracketTeam,
  ChampionMeta,
  PlatformRegion,
  TeamScoutingResult,
} from '../types';
import { TeamDashboard } from './TeamDashboard';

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

interface ManualLookupPanelProps {
  defaultRegion: PlatformRegion;
  ddragonVersion: string;
  allChampions: ChampionMeta[];
}

export const ManualLookupPanel: React.FC<ManualLookupPanelProps> = ({
  defaultRegion,
  ddragonVersion,
  allChampions,
}) => {
  const { t } = useI18n();
  const [inputText, setInputText] = useState('');
  const [region, setRegion] = useState<PlatformRegion>(defaultRegion);
  const [expandClash, setExpandClash] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultTeam, setResultTeam] = useState<BracketTeam | null>(null);
  const [resultScouting, setResultScouting] = useState<TeamScoutingResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = inputText
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    setLoading(true);
    setError(null);
    try {
      const res = await scoutManualApi(lines, region, expandClash);
      setResultTeam(res.team);
      setResultScouting(res.scouting);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lookup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    if (!resultTeam) return;
    setLoading(true);
    setError(null);
    try {
      const lines = resultTeam.members.map((m) => `${m.gameName}#${m.tagLine}`);
      const res = await scoutManualApi(lines, region, false);
      setResultTeam(res.team);
      setResultScouting(res.scouting);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refresh failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="hextech-panel rounded-xl p-5">
        <div className="mb-3">
          <h2 className="text-base font-bold text-[#F0E6D2]">{t('manualTitle')}</h2>
          <p className="mt-0.5 text-xs text-[#A09B8C]">{t('manualDesc')}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={t('manualPlaceholder')}
            rows={5}
            className="lg:col-span-2 rounded-lg border border-[#1E3554] bg-[#091428] p-3 font-mono text-xs text-[#F0E6D2] placeholder-[#5B5A56] focus:border-[#C8AA6E] focus:outline-none"
          />

          <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#1E3554] bg-[#0A1428] p-3.5">
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#C8AA6E]">
                  {t('regionLabel')}
                </label>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value as PlatformRegion)}
                  className="w-full rounded-md border border-[#1E3554] bg-[#091428] px-2.5 py-1.5 text-xs uppercase text-[#F0E6D2] focus:border-[#C8AA6E] focus:outline-none"
                >
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex cursor-pointer items-start gap-2 text-xs text-[#CDFAFA]">
                <input
                  type="checkbox"
                  checked={expandClash}
                  onChange={(e) => setExpandClash(e.target.checked)}
                  className="mt-0.5 rounded border-[#1E3554] bg-[#091428] accent-[#C8AA6E]"
                />
                <span>{t('expandClashToggle')}</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || !inputText.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#C8AA6E] px-4 py-2 text-xs font-extrabold text-[#091428] transition hover:bg-[#F0E6D2] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t('manualScouting')}
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  {t('scoutManualBtn')}
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-[#E84057]/50 bg-[#E84057]/10 px-3 py-2 text-xs text-[#E84057]">
            {error}
          </div>
        )}
      </form>

      {resultTeam && (
        <TeamDashboard
          team={resultTeam}
          scouting={resultScouting}
          loading={loading}
          error={error}
          region={region}
          ddragonVersion={ddragonVersion}
          allChampions={allChampions}
          onRefresh={handleRefresh}
        />
      )}
    </div>
  );
};
