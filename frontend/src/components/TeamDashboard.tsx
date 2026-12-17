import { Check, Compass, Copy, ExternalLink, Loader2, RefreshCw, Send, Shield, Sparkles, Swords } from 'lucide-react';
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildOpGgMultiUrl,
  buildUGgMultiUrl,
  fetchTeamDraft,
  formatDiscordExport,
  postDiscordWebhookApi,
  saveTeamDraftApi,
} from '../api';
import { useI18n } from '../i18n';
import {
  BanPlanEntry,
  BracketTeam,
  ChampionMeta,
  ChampSelectState,
  ClashMatchDetail,
  PlatformRegion,
  TeamDraftState,
  TeamScoutingResult,
} from '../types';
import { BanPlanner } from './BanPlanner';
import { PlayerCard } from './PlayerCard';
import { SynergyBar } from './SynergyBar';

const ClashMatchDetails = lazy(() =>
  import('./ClashMatchDetails').then((m) => ({ default: m.ClashMatchDetails }))
);
const SelfScoutPanel = lazy(() =>
  import('./SelfScoutPanel').then((m) => ({ default: m.SelfScoutPanel }))
);
const LiveDraftAssistant = lazy(() =>
  import('./LiveDraftAssistant').then((m) => ({ default: m.LiveDraftAssistant }))
);

interface TeamDashboardProps {
  team: BracketTeam;
  scouting: TeamScoutingResult | null;
  loading: boolean;
  error: string | null;
  region: PlatformRegion;
  ddragonVersion: string;
  allChampions: ChampionMeta[];
  champSelect?: ChampSelectState | null;
  hasDiscordWebhook?: boolean;
  onRefresh: () => void;
}

export const TeamDashboard: React.FC<TeamDashboardProps> = ({
  team,
  scouting,
  loading,
  error,
  region,
  ddragonVersion,
  allChampions,
  champSelect,
  hasDiscordWebhook = false,
  onRefresh,
}) => {
  const { lang, t } = useI18n();
  const [queueFilter, setQueueFilter] = useState<'clash' | 'ranked' | 'all'>('clash');
  const [expandedMatch, setExpandedMatch] = useState<{
    match: ClashMatchDetail;
    playerLabel: string;
  } | null>(null);
  const [draft, setDraft] = useState<TeamDraftState>({
    teamId: team.teamId,
    bans: [],
    teamNote: '',
    playerNotes: {},
    updatedAt: 0,
  });
  const [copiedDiscord, setCopiedDiscord] = useState(false);
  const [postingDiscord, setPostingDiscord] = useState(false);
  const [discordPostState, setDiscordPostState] = useState<'idle' | 'sent' | 'error'>('idle');
  const [simulatingDraft, setSimulatingDraft] = useState(false);
  const saveTimerRef = useRef<number | null>(null);
  const detailsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setExpandedMatch(null);
    setSimulatingDraft(false);
    let active = true;
    fetchTeamDraft(team.teamId)
      .then((loaded) => {
        if (active) setDraft(loaded);
      })
      .catch(() => {
        if (active) {
          setDraft({
            teamId: team.teamId,
            bans: [],
            teamNote: '',
            playerNotes: {},
            updatedAt: 0,
          });
        }
      });
    return () => {
      active = false;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [team.teamId]);

  const scheduleSave = useCallback((next: TeamDraftState) => {
    setDraft(next);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      void saveTeamDraftApi(team.teamId, {
        bans: next.bans,
        teamNote: next.teamNote,
        playerNotes: next.playerNotes,
      }).catch(() => {});
    }, 350);
  }, [team.teamId]);

  const handleChangeBans = useCallback((bans: BanPlanEntry[]) => {
    setDraft((prev) => {
      const next = { ...prev, bans };
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void saveTeamDraftApi(team.teamId, {
          bans: next.bans,
          teamNote: next.teamNote,
          playerNotes: next.playerNotes,
        }).catch(() => {});
      }, 350);
      return next;
    });
  }, [team.teamId]);

  const handleAddBan = useCallback((championName: string, championKey: string, targetPlayer: string) => {
    setDraft((prev) => {
      if (prev.bans.some((b) => b.championName.toLowerCase() === championName.toLowerCase())) {
        return prev;
      }
      if (prev.bans.length >= 5) return prev;
      const next: TeamDraftState = {
        ...prev,
        bans: [
          ...prev.bans,
          {
            priority: prev.bans.length + 1,
            championName,
            championKey,
            targetPlayer,
          },
        ],
      };
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void saveTeamDraftApi(team.teamId, {
          bans: next.bans,
          teamNote: next.teamNote,
          playerNotes: next.playerNotes,
        }).catch(() => {});
      }, 350);
      return next;
    });
  }, [team.teamId]);

  const handlePlayerNoteChange = useCallback((playerId: string, val: string) => {
    setDraft((prev) => {
      const next: TeamDraftState = {
        ...prev,
        playerNotes: { ...prev.playerNotes, [playerId]: val },
      };
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void saveTeamDraftApi(team.teamId, {
          bans: next.bans,
          teamNote: next.teamNote,
          playerNotes: next.playerNotes,
        }).catch(() => {});
      }, 350);
      return next;
    });
  }, [team.teamId]);

  const handleToggleMatch = useCallback((match: ClashMatchDetail, playerLabel: string) => {
    setExpandedMatch((prev) => {
      if (prev && prev.match.matchId === match.matchId && prev.playerLabel === playerLabel) {
        return null;
      }
      window.setTimeout(() => {
        detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
      return { match, playerLabel };
    });
  }, []);

  const handleCopyDiscord = () => {
    const text = formatDiscordExport(team, scouting, draft, region, lang);
    void navigator.clipboard.writeText(text);
    setCopiedDiscord(true);
    setTimeout(() => setCopiedDiscord(false), 1800);
  };

  const handlePostDiscord = async () => {
    if (!hasDiscordWebhook || postingDiscord) return;
    setPostingDiscord(true);
    setDiscordPostState('idle');
    try {
      await postDiscordWebhookApi({
        team,
        scouting,
        draft,
        region,
        lang,
      });
      setDiscordPostState('sent');
      setTimeout(() => setDiscordPostState('idle'), 2200);
    } catch {
      setDiscordPostState('error');
      setTimeout(() => setDiscordPostState('idle'), 2500);
    } finally {
      setPostingDiscord(false);
    }
  };

  const duoPartnersByPlayer = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const pair of scouting?.synergyPairs || []) {
      const aList = map.get(pair.playerA) || [];
      aList.push(`${pair.playerB} (${pair.sharedGames}G, ${pair.winrate}%)`);
      map.set(pair.playerA, aList);

      const bList = map.get(pair.playerB) || [];
      bList.push(`${pair.playerA} (${pair.sharedGames}G, ${pair.winrate}%)`);
      map.set(pair.playerB, bList);
    }
    return map;
  }, [scouting?.synergyPairs]);

  const simulatedChampSelect = useMemo<ChampSelectState | null>(() => {
    if (!simulatingDraft || !scouting || team.isOwnTeam) return null;
    const pickedRoles = new Set(['TOP', 'JUNGLE', 'BOTTOM']);
    const enemyPicks = scouting.players
      .filter((p) => pickedRoles.has(p.position))
      .map((p, idx) => {
        const champ = p.recentChampions.clash[0] || p.recentChampions.ranked[0];
        return {
          cellId: 6 + idx,
          championId: champ?.championId || 0,
          championPickIntent: 0,
          assignedPosition: p.position,
          completed: Boolean(champ?.championId),
        };
      })
      .filter((slot) => slot.championId > 0);
    const enemyPickIds = new Set(enemyPicks.map((s) => s.championId));
    const simBans = scouting.banSuggestions
      .filter((s) => !enemyPickIds.has(s.championId))
      .slice(0, 2)
      .map((s) => s.championId);

    return {
      active: true,
      phase: 'BAN_PICK',
      timeLeftMs: 24_000,
      myTeamBans: simBans.slice(0, 1),
      theirTeamBans: simBans.slice(1, 2),
      myTeamPicks: [],
      theirTeamPicks: enemyPicks,
      updatedAt: Date.now(),
    };
  }, [simulatingDraft, scouting, team.isOwnTeam]);

  const effectiveChampSelect = champSelect?.active ? champSelect : simulatedChampSelect;

  const playersToRender =
    scouting?.players ||
    team.members.map((m) => ({
      gameName: m.gameName,
      tagLine: m.tagLine,
      position: m.position,
      role: m.role,
      topMastery: [],
      recentChampions: { all: [], ranked: [], clash: [] },
      clashMatches: [],
      gamesAnalyzed: { all: 0, ranked: 0, clash: 0 },
      badges: [],
      fetchedAt: 0,
    }));

  return (
    <section className="space-y-4">
      {/* Team Banner */}
      <div
        className={`rounded-xl p-4 ${
          team.isNextOpponent ? 'hextech-panel-gold' : 'hextech-panel'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-lg border font-mono text-sm font-extrabold ${
                team.isOwnTeam
                  ? 'border-[#0AC8B9] bg-[#0AC8B9]/15 text-[#0AC8B9]'
                  : team.isNextOpponent
                  ? 'border-[#C8AA6E] bg-[#C8AA6E]/20 text-[#C8AA6E]'
                  : 'border-[#1E3554] bg-[#091428] text-[#F0E6D2]'
              }`}
            >
              {team.shortName || 'CLSH'}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-wide text-[#F0E6D2]">
                  {team.name}
                </h2>
                {team.tier > 0 && (
                  <span className="rounded border border-[#1E3554] bg-[#091428] px-2 py-0.5 text-[11px] font-semibold text-[#A09B8C]">
                    {t('tierLabel')} {team.tier}
                  </span>
                )}
                {team.isOwnTeam && (
                  <span className="inline-flex items-center gap-1 rounded bg-[#0AC8B9]/20 px-2 py-0.5 text-[11px] font-bold text-[#0AC8B9]">
                    <Shield className="h-3 w-3" />
                    {t('yourTeam')}
                  </span>
                )}
                {team.isNextOpponent && (
                  <span className="inline-flex items-center gap-1 rounded bg-[#C8AA6E] px-2 py-0.5 text-[11px] font-bold text-[#091428]">
                    <Swords className="h-3 w-3" />
                    {t('nextOpponent')}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#A09B8C]">
                {team.members.map((m) => `${m.gameName}#${m.tagLine}`).join(' · ')}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildOpGgMultiUrl(region, team.members)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#60A5FA]/50 bg-[#60A5FA]/10 px-3 py-1.5 text-xs font-bold text-[#60A5FA] transition hover:bg-[#60A5FA]/20"
            >
              {t('opggMulti')}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href={buildUGgMultiUrl(region, team.members)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#0AC8B9]/50 bg-[#0AC8B9]/10 px-3 py-1.5 text-xs font-bold text-[#0AC8B9] transition hover:bg-[#0AC8B9]/20"
            >
              {t('uggMulti')}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E3554] bg-[#091428] px-3 py-1.5 text-xs font-semibold text-[#F0E6D2] transition hover:border-[#C8AA6E]/60 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {t('refreshStats')}
            </button>
            <button
              type="button"
              onClick={handleCopyDiscord}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8AA6E] bg-[#C8AA6E] px-3 py-1.5 text-xs font-bold text-[#091428] transition hover:bg-[#F0E6D2]"
            >
              {copiedDiscord ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  {t('copiedToast')}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {t('copyDiscord')}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handlePostDiscord}
              disabled={!hasDiscordWebhook || postingDiscord}
              title={!hasDiscordWebhook ? t('configureWebhookHint') : undefined}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                discordPostState === 'error'
                  ? 'border-[#E84057] bg-[#E84057]/20 text-[#E84057]'
                  : discordPostState === 'sent'
                  ? 'border-[#2ECC71] bg-[#2ECC71]/20 text-[#2ECC71]'
                  : 'border-[#5865F2]/60 bg-[#5865F2]/20 text-[#C7D2FE] hover:bg-[#5865F2]/35'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              {postingDiscord ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {t('postingDiscord')}
                </>
              ) : discordPostState === 'sent' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  {t('postedDiscordToast')}
                </>
              ) : discordPostState === 'error' ? (
                t('discordPostError')
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  {t('postDiscordBtn')}
                </>
              )}
            </button>
            {!team.isOwnTeam && !champSelect?.active && scouting && (
              <button
                type="button"
                onClick={() => setSimulatingDraft((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  simulatingDraft
                    ? 'border-[#0AC8B9] bg-[#0AC8B9]/20 text-[#0AC8B9]'
                    : 'border-[#1E3554] bg-[#091428] text-[#A09B8C] hover:border-[#0AC8B9]/60 hover:text-[#0AC8B9]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {simulatingDraft ? t('liveDraftStopSimBtn') : t('liveDraftSimulateBtn')}
              </button>
            )}
          </div>
        </div>

        {/* Live Draft Phase-2 Assistant (Ticket 08) */}
        {!team.isOwnTeam && scouting && effectiveChampSelect?.active && (
          <div className="mt-4">
            <Suspense fallback={null}>
              <LiveDraftAssistant
                champSelect={effectiveChampSelect}
                scouting={scouting}
                allChampions={allChampions}
                ddragonVersion={ddragonVersion}
                isSimulated={!champSelect?.active && simulatingDraft}
                onAddBan={handleAddBan}
                onStopSimulation={() => setSimulatingDraft(false)}
              />
            </Suspense>
          </div>
        )}

        {/* Ban Planner or Self-Scout + Team Note */}
        <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-3">
          <div className="xl:col-span-2">
            {team.isOwnTeam && scouting?.selfScoutTargets ? (
              <Suspense fallback={null}>
                <SelfScoutPanel
                  targets={scouting.selfScoutTargets}
                  ddragonVersion={ddragonVersion}
                />
              </Suspense>
            ) : (
              <BanPlanner
                bans={draft.bans}
                suggestions={scouting?.banSuggestions || []}
                allChampions={allChampions}
                ddragonVersion={ddragonVersion}
                champSelect={effectiveChampSelect}
                onChangeBans={handleChangeBans}
              />
            )}
          </div>
          <div className="flex flex-col rounded-xl border border-[#1E3554] bg-[#0A1428]/90 p-3.5">
            <label className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#C8AA6E]">
              {t('teamNotesLabel')}
            </label>
            <textarea
              value={draft.teamNote}
              onChange={(e) => scheduleSave({ ...draft, teamNote: e.target.value })}
              placeholder={t('teamNotesPlaceholder')}
              rows={3}
              className="flex-1 resize-none rounded-lg border border-[#1E3554] bg-[#091428] p-2.5 text-xs text-[#F0E6D2] placeholder-[#5B5A56] focus:border-[#C8AA6E] focus:outline-none"
            />
          </div>
        </div>

        {/* Premade Synergies & Early-Game Timeline Tendencies */}
        {(Boolean(scouting?.synergyPairs?.length) ||
          (scouting?.earlyTendencies && scouting.earlyTendencies.analyzedMatches > 0)) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {scouting?.synergyPairs && scouting.synergyPairs.length > 0 && (
              <SynergyBar synergyPairs={scouting.synergyPairs} />
            )}
            {scouting?.earlyTendencies && scouting.earlyTendencies.analyzedMatches > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#1E3554] bg-[#091428]/80 px-2.5 py-1.5 text-[11px] text-[#CDFAFA]">
                <span className="inline-flex items-center gap-1 font-bold text-[#C8AA6E]">
                  <Compass className="h-3.5 w-3.5" />
                  {t('earlyTendenciesTitle')}:
                </span>
                <span className="rounded bg-[#0A1428] px-1.5 py-0.5">
                  {scouting.earlyTendencies.jungleStartTopPct >= scouting.earlyTendencies.jungleStartBotPct
                    ? `${t('earlyJglStartTop')} ${scouting.earlyTendencies.jungleStartTopPct}%`
                    : `${t('earlyJglStartBot')} ${scouting.earlyTendencies.jungleStartBotPct}%`}
                </span>
                <span className="rounded bg-[#0A1428] px-1.5 py-0.5">
                  {t('earlyInvadeRate')}: {scouting.earlyTendencies.invadeRatePct}%
                </span>
                {scouting.earlyTendencies.preferredGankLane && (
                  <span className="rounded bg-[#0A1428] px-1.5 py-0.5 text-[#0AC8B9]">
                    {t('earlyGankFocus')}: {scouting.earlyTendencies.preferredGankLane} (
                    {scouting.earlyTendencies.preferredGankSharePct}%)
                  </span>
                )}
                {scouting.earlyTendencies.objectiveFocus && (
                  <span className="rounded bg-[#0A1428] px-1.5 py-0.5 text-[#C8AA6E]">
                    {scouting.earlyTendencies.objectiveFocus === 'GRUBS_HERALD'
                      ? t('objectiveFocusGrubs')
                      : scouting.earlyTendencies.objectiveFocus === 'DRAGON'
                      ? t('objectiveFocusDragon')
                      : t('objectiveFocusBalanced')}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Queue Filter + Loading/Error Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-[#1E3554] bg-[#0A1428] p-1">
          {(['clash', 'ranked', 'all'] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQueueFilter(q);
                if (q !== 'clash') setExpandedMatch(null);
              }}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                queueFilter === q
                  ? 'bg-[#C8AA6E] text-[#091428]'
                  : 'text-[#A09B8C] hover:text-[#F0E6D2]'
              }`}
            >
              {q === 'clash'
                ? t('queueFilterClash')
                : q === 'ranked'
                ? t('queueFilterRanked')
                : t('queueFilterAll')}
            </button>
          ))}
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0AC8B9]">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t('scoutingLoading')}
          </div>
        )}
        {error && (
          <div className="rounded-md border border-[#E84057]/50 bg-[#E84057]/10 px-3 py-1 text-xs text-[#E84057]">
            {error}
          </div>
        )}
      </div>

      {/* 5 Player Cards Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        {playersToRender.map((player) => {
          const id = `${player.gameName}#${player.tagLine}`;
          return (
            <PlayerCard
              key={id}
              player={player}
              region={region}
              ddragonVersion={ddragonVersion}
              queueFilter={queueFilter}
              note={draft.playerNotes[id] || ''}
              expandedMatchId={
                expandedMatch?.playerLabel === id ? expandedMatch.match.matchId : null
              }
              onToggleMatch={handleToggleMatch}
              onChangeNote={(val) => handlePlayerNoteChange(id, val)}
              onAddBan={handleAddBan}
              duoPartners={duoPartnersByPlayer.get(id)}
            />
          );
        })}
      </div>

      {/* Full-Width Expanded u.gg-style Clash Match Details */}
      {expandedMatch && (
        <div ref={detailsRef}>
          <Suspense fallback={null}>
            <ClashMatchDetails
              match={expandedMatch.match}
              playerLabel={expandedMatch.playerLabel}
              region={region}
              ddragonVersion={ddragonVersion}
              onClose={() => setExpandedMatch(null)}
            />
          </Suspense>
        </div>
      )}
    </section>
  );
};
