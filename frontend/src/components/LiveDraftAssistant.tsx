import { AlertTriangle, ChevronDown, ChevronUp, Plus, ShieldAlert, Sparkles, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { getChampionIconUrl } from '../api';
import { useI18n } from '../i18n';
import { ChampionMeta, ChampSelectState, TeamScoutingResult } from '../types';
import { computeLiveDraftInsights } from '../utils/liveDraftInsights';

interface LiveDraftAssistantProps {
  champSelect: ChampSelectState;
  scouting: TeamScoutingResult;
  allChampions: ChampionMeta[];
  ddragonVersion: string;
  isSimulated?: boolean;
  onAddBan: (championName: string, championKey: string, targetPlayer: string) => void;
  onStopSimulation?: () => void;
}

const ROLE_SHORT: Record<string, string> = {
  TOP: 'TOP',
  JUNGLE: 'JGL',
  MIDDLE: 'MID',
  BOTTOM: 'BOT',
  UTILITY: 'SUP',
};

export const LiveDraftAssistant: React.FC<LiveDraftAssistantProps> = ({
  champSelect,
  scouting,
  allChampions,
  ddragonVersion,
  isSimulated = false,
  onAddBan,
  onStopSimulation,
}) => {
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(true);

  const insights = useMemo(
    () => computeLiveDraftInsights(champSelect, scouting, allChampions),
    [champSelect, scouting, allChampions]
  );

  return (
    <div className="rounded-xl border border-[#0AC8B9]/50 bg-[#0A1428]/95 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#0AC8B9]" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0AC8B9]">
            {t('liveDraftTitle')}
          </h3>
          {isSimulated && (
            <span className="rounded bg-[#F39C12]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#F39C12]">
              {t('liveDraftSimBadge')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isSimulated && onStopSimulation && (
            <button
              type="button"
              onClick={onStopSimulation}
              className="inline-flex items-center gap-1 rounded border border-[#1E3554] bg-[#091428] px-2 py-0.5 text-[11px] font-semibold text-[#A09B8C] hover:border-[#E84057]/50 hover:text-[#E84057]"
            >
              <X className="h-3 w-3" />
              {t('liveDraftStopSimBtn')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            className="rounded border border-[#1E3554] bg-[#091428] p-1 text-[#A09B8C] hover:text-[#F0E6D2]"
          >
            {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="mt-3 space-y-3">
          {/* Open Enemy Roles */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-bold uppercase tracking-wider text-[#A09B8C]">
              {t('liveDraftRemainingRoles')}:
            </span>
            {insights.remainingRoles.map((role) => (
              <span
                key={role}
                className="rounded border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-2 py-0.5 font-bold text-[#0AC8B9]"
              >
                {ROLE_SHORT[role] || role}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {/* Phase-2 Ban Recommendations */}
            <div className="rounded-lg border border-[#1E3554] bg-[#091428]/80 p-2.5">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#C8AA6E]">
                {t('liveDraftPhase2Bans')}
              </div>
              {insights.phase2BanRecommendations.length === 0 ? (
                <p className="text-[11px] text-[#A09B8C]">{t('liveDraftNoPhase2Bans')}</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {insights.phase2BanRecommendations.map((s) => (
                    <button
                      key={`${s.championId}-${s.targetPlayer}`}
                      type="button"
                      onClick={() => onAddBan(s.championName, s.championKey, s.targetPlayer)}
                      title={`${s.targetPlayer} · ${s.detail}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#C8AA6E]/40 bg-[#0A1428] px-2 py-1 text-[11px] text-[#F0E6D2] transition hover:border-[#E84057] hover:bg-[#E84057]/15"
                    >
                      <img
                        src={getChampionIconUrl(ddragonVersion, s.championKey)}
                        alt={s.championName}
                        className="h-4 w-4 rounded"
                      />
                      <span className="font-bold">{s.championName}</span>
                      {s.targetRole && (
                        <span className="text-[10px] text-[#0AC8B9]">
                          {ROLE_SHORT[s.targetRole] || s.targetRole}
                        </span>
                      )}
                      <Plus className="h-3 w-3 text-[#C8AA6E]" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Enemy Picks & Comfort/Flex Warnings */}
            <div className="rounded-lg border border-[#1E3554] bg-[#091428]/80 p-2.5">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#C8AA6E]">
                {t('liveDraftEnemyPicks')}
              </div>
              {insights.pickedEnemyChampions.length === 0 ? (
                <p className="text-[11px] text-[#A09B8C]">—</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {insights.pickedEnemyChampions.map((pick) => (
                    <div
                      key={pick.championId}
                      title={pick.matchedPlayers.join(', ')}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] ${
                        pick.completed
                          ? 'border-[#1E3554] bg-[#0A1428] text-[#F0E6D2]'
                          : 'border-dashed border-[#1E3554] bg-[#0A1428]/60 text-[#A09B8C]'
                      }`}
                    >
                      <img
                        src={getChampionIconUrl(ddragonVersion, pick.championKey)}
                        alt={pick.championName}
                        className="h-4 w-4 rounded"
                      />
                      <span className="font-semibold">{pick.championName}</span>
                      {pick.detail && (
                        <span className="text-[10px] text-[#A09B8C]">· {pick.detail}</span>
                      )}
                      {pick.isFlexWarning && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[#A855F7]/20 px-1 py-0.5 text-[9px] font-bold text-[#C084FC]">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          {t('liveDraftFlexWarn')}
                        </span>
                      )}
                      {pick.isComfortPick && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[#E84057]/20 px-1 py-0.5 text-[9px] font-bold text-[#E84057]">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          {t('liveDraftComfortWarn')}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
