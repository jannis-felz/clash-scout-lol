import { Ban, Plus, Sparkles, Trash2, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { getChampionIconUrl } from '../api';
import { useI18n } from '../i18n';
import { BanPlanEntry, BanSuggestion, ChampionMeta, ChampSelectState } from '../types';

interface BanPlannerProps {
  bans: BanPlanEntry[];
  suggestions: BanSuggestion[];
  allChampions: ChampionMeta[];
  ddragonVersion: string;
  champSelect?: ChampSelectState | null;
  onChangeBans: (next: BanPlanEntry[]) => void;
}

const SHORT_ROLE: Record<string, string> = {
  TOP: 'TOP',
  JUNGLE: 'JGL',
  MIDDLE: 'MID',
  BOTTOM: 'BOT',
  UTILITY: 'SUP',
};

export const BanPlanner: React.FC<BanPlannerProps> = React.memo(({
  bans,
  suggestions,
  allChampions,
  ddragonVersion,
  champSelect,
  onChangeBans,
}) => {
  const { t } = useI18n();
  const [search, setSearch] = useState('');

  const bannedIdSet = useMemo(() => {
    if (!champSelect?.active) return new Set<number>();
    return new Set<number>([...champSelect.myTeamBans, ...champSelect.theirTeamBans]);
  }, [champSelect]);

  const championIdByNameOrKey = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of allChampions) {
      map.set(c.name.toLowerCase(), c.id);
      map.set(c.key.toLowerCase(), c.id);
    }
    return map;
  }, [allChampions]);

  const isChampBanned = (championName: string, championKey: string, championId?: number): boolean => {
    if (bannedIdSet.size === 0) return false;
    if (typeof championId === 'number' && championId > 0 && bannedIdSet.has(championId)) {
      return true;
    }
    const byName = championIdByNameOrKey.get(championName.toLowerCase());
    if (byName !== undefined && bannedIdSet.has(byName)) return true;
    const byKey = championIdByNameOrKey.get(championKey.toLowerCase());
    return byKey !== undefined && bannedIdSet.has(byKey);
  };

  const phaseLabel =
    champSelect?.phase === 'PLANNING'
      ? t('champSelectPhasePlanning')
      : champSelect?.phase === 'FINALIZATION'
        ? t('champSelectPhaseFinal')
        : t('champSelectPhaseBanPick');

  const filteredChampions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return allChampions
      .filter((c) => c.name.toLowerCase().includes(q) || c.key.toLowerCase().includes(q))
      .slice(0, 6);
  }, [search, allChampions]);

  const addBan = (entry: Omit<BanPlanEntry, 'priority'>) => {
    if (bans.some((b) => b.championName.toLowerCase() === entry.championName.toLowerCase())) {
      return;
    }
    if (bans.length >= 5) return;
    const next = [...bans, { ...entry, priority: bans.length + 1 }];
    onChangeBans(next);
    setSearch('');
  };

  const removeBan = (idx: number) => {
    const next = bans
      .filter((_, i) => i !== idx)
      .map((b, i) => ({ ...b, priority: i + 1 }));
    onChangeBans(next);
  };

  const applyTopSuggestions = () => {
    const next: BanPlanEntry[] = [];
    for (const s of suggestions) {
      if (next.length >= 5) break;
      if (next.some((b) => b.championName === s.championName)) continue;
      next.push({
        priority: next.length + 1,
        championName: s.championName,
        championKey: s.championKey,
        targetPlayer: s.targetPlayer,
        reason: `${s.reason}: ${s.detail}`,
      });
    }
    onChangeBans(next);
  };

  return (
    <div className="rounded-xl border border-[#C8AA6E]/30 bg-[#0A1428]/90 p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Ban className="h-4 w-4 text-[#E84057]" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#F0E6D2]">
            {t('banPlannerTitle')}
          </h3>
          {champSelect?.active && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0AC8B9]/40 bg-[#0AC8B9]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0AC8B9]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#0AC8B9]" />
              <span>{t('champSelectLiveLabel')}</span>
              <span className="text-[#F0E6D2]/80">·</span>
              <span>{phaseLabel}</span>
              <span className="text-[#F0E6D2]/80">·</span>
              <span>{Math.ceil(champSelect.timeLeftMs / 1000)}s</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {suggestions.length > 0 && (
            <button
              type="button"
              onClick={applyTopSuggestions}
              className="flex items-center gap-1 rounded border border-[#C8AA6E]/40 bg-[#C8AA6E]/10 px-2 py-1 text-[11px] font-semibold text-[#C8AA6E] transition hover:bg-[#C8AA6E]/20"
            >
              <Sparkles className="h-3 w-3" />
              {t('applyTopBans')}
            </button>
          )}
          {bans.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeBans([])}
              className="flex items-center gap-1 rounded border border-[#1E3554] px-2 py-1 text-[11px] text-[#A09B8C] hover:border-[#E84057]/50 hover:text-[#E84057]"
            >
              <Trash2 className="h-3 w-3" />
              {t('clearBans')}
            </button>
          )}
        </div>
      </div>

      {/* 5 Ban Slots */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
        {[0, 1, 2, 3, 4].map((slotIdx) => {
          const ban = bans[slotIdx];
          if (!ban) {
            return (
              <div
                key={slotIdx}
                className="flex h-12 items-center justify-center rounded-lg border border-dashed border-[#1E3554] bg-[#091428]/50 px-2 text-[11px] text-[#5B5A56]"
              >
                P{slotIdx + 1}
              </div>
            );
          }
          const isLiveBanned = isChampBanned(ban.championName, ban.championKey);
          return (
            <div
              key={ban.championName}
              className={`flex h-12 items-center justify-between gap-2 rounded-lg border px-2 ${
                isLiveBanned
                  ? 'border-[#5B5A56]/50 bg-[#091428]/70'
                  : 'border-[#E84057]/50 bg-[#E84057]/10'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-[10px] font-bold text-[#E84057]">P{slotIdx + 1}</span>
                <img
                    loading="lazy"
                    decoding="async"
                  src={getChampionIconUrl(ddragonVersion, ban.championKey)}
                  alt={ban.championName}
                  className={`h-7 w-7 rounded border border-[#C8AA6E]/40 object-cover ${
                    isLiveBanned ? 'opacity-50 grayscale' : ''
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span
                      className={`truncate text-xs font-bold text-[#F0E6D2] ${
                        isLiveBanned ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {ban.championName}
                    </span>
                    {isLiveBanned && (
                      <span className="shrink-0 rounded bg-[#E84057]/20 px-1 text-[9px] font-bold uppercase text-[#E84057]">
                        {t('champSelectBannedTag')}
                      </span>
                    )}
                  </div>
                  {ban.targetPlayer && (
                    <div className="truncate text-[10px] text-[#A09B8C]">{ban.targetPlayer}</div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeBan(slotIdx)}
                className="shrink-0 rounded p-0.5 text-[#A09B8C] hover:text-[#E84057]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {bans.length === 0 && (
        <p className="mt-2 text-[11px] text-[#A09B8C]">{t('noBansYet')}</p>
      )}

      {/* Search Champion + Auto-Suggested Chips */}
      <div className="mt-3 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:w-64">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('addBanPlaceholder')}
            className="w-full rounded-md border border-[#1E3554] bg-[#091428] px-2.5 py-1.5 text-xs text-[#F0E6D2] placeholder-[#5B5A56] focus:border-[#C8AA6E] focus:outline-none"
          />
          {filteredChampions.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-md border border-[#C8AA6E]/40 bg-[#0F1B2E] py-1 shadow-xl">
              {filteredChampions.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => addBan({ championName: c.name, championKey: c.key })}
                  className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-[#F0E6D2] hover:bg-[#C8AA6E]/20"
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    src={getChampionIconUrl(ddragonVersion, c.key)}
                    alt={c.name}
                    className="h-5 w-5 rounded object-cover"
                  />
                  <span>{c.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[#A09B8C]">
              {t('suggestedBansTitle')}:
            </span>
            {suggestions.slice(0, 6).map((s) => {
              const alreadyBanned = bans.some((b) => b.championName === s.championName);
              const isLiveBanned = isChampBanned(s.championName, s.championKey, s.championId);
              return (
                <button
                  key={`${s.championName}-${s.targetPlayer}`}
                  type="button"
                  disabled={alreadyBanned || bans.length >= 5}
                  onClick={() =>
                    addBan({
                      championName: s.championName,
                      championKey: s.championKey,
                      targetPlayer: s.targetPlayer,
                      reason: `${s.reason}: ${s.detail}`,
                    })
                  }
                  className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition ${
                    alreadyBanned
                      ? 'border-[#1E3554] bg-[#091428] text-[#5B5A56] line-through'
                      : 'border-[#C8AA6E]/40 bg-[#0F1B2E] text-[#F0E6D2] hover:border-[#C8AA6E] hover:bg-[#C8AA6E]/15'
                  }`}
                  title={`${s.targetPlayer}${s.targetRole ? ` (${SHORT_ROLE[s.targetRole] || s.targetRole})` : ''} — ${s.detail}`}
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    src={getChampionIconUrl(ddragonVersion, s.championKey)}
                    alt={s.championName}
                    className={`h-4 w-4 rounded-full object-cover ${
                      isLiveBanned ? 'opacity-50 grayscale' : ''
                    }`}
                  />
                  <span className={`font-semibold ${isLiveBanned ? 'line-through opacity-60' : ''}`}>
                    {s.championName}
                  </span>
                  {isLiveBanned && (
                    <span className="rounded bg-[#E84057]/20 px-1 text-[9px] font-bold uppercase text-[#E84057]">
                      {t('champSelectBannedTag')}
                    </span>
                  )}
                  {s.targetRole && SHORT_ROLE[s.targetRole] && (
                    <span className="rounded bg-[#091428] px-1 text-[9px] font-bold text-[#0AC8B9]">
                      {SHORT_ROLE[s.targetRole]}
                    </span>
                  )}
                  <span className="text-[10px] text-[#C8AA6E]">{s.reason}</span>
                  {!alreadyBanned && <Plus className="h-3 w-3 text-[#0AC8B9]" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
