import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  Flame,
  Sparkles,
  Swords,
  Target,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';
import {
  buildOpGgProfileUrl,
  buildUGgProfileUrl,
  getChampionIconUrl,
} from '../api';
import { useI18n } from '../i18n';
import {
  ClashMatchDetail,
  ClashPosition,
  PlatformRegion,
  PlayerScoutingData,
  RankInfo,
  WarnBadge,
} from '../types';

interface PlayerCardProps {
  player: PlayerScoutingData;
  region: PlatformRegion;
  ddragonVersion: string;
  queueFilter: 'all' | 'ranked' | 'clash';
  note: string;
  expandedMatchId: string | null;
  duoPartners?: string[];
  onToggleMatch: (match: ClashMatchDetail, playerLabel: string) => void;
  onChangeNote: (note: string) => void;
  onAddBan: (championName: string, championKey: string, targetPlayer: string) => void;
}

const ROLE_LABELS: Record<ClashPosition, string> = {
  TOP: 'TOP',
  JUNGLE: 'JGL',
  MIDDLE: 'MID',
  BOTTOM: 'BOT',
  UTILITY: 'SUP',
  FILL: 'FILL',
  UNSELECTED: 'FLEX',
};

function formatRank(rank: RankInfo | null | undefined, unrankedLabel: string): string {
  if (!rank) return unrankedLabel;
  const tierShort = rank.tier.charAt(0) + rank.tier.slice(1).toLowerCase();
  return `${tierShort} ${rank.rank} · ${rank.leaguePoints} LP (${rank.winrate}%)`;
}

function getTierColor(tier?: string): string {
  switch (tier) {
    case 'CHALLENGER':
    case 'GRANDMASTER':
    case 'MASTER':
      return 'text-[#E84057] border-[#E84057]/40 bg-[#E84057]/10';
    case 'DIAMOND':
      return 'text-[#60A5FA] border-[#60A5FA]/40 bg-[#60A5FA]/10';
    case 'EMERALD':
      return 'text-[#2ECC71] border-[#2ECC71]/40 bg-[#2ECC71]/10';
    case 'PLATINUM':
      return 'text-[#0AC8B9] border-[#0AC8B9]/40 bg-[#0AC8B9]/10';
    case 'GOLD':
      return 'text-[#C8AA6E] border-[#C8AA6E]/40 bg-[#C8AA6E]/10';
    default:
      return 'text-[#A09B8C] border-[#1E3554] bg-[#091428]';
  }
}

export const PlayerCard: React.FC<PlayerCardProps> = React.memo(({
  player,
  region,
  ddragonVersion,
  queueFilter,
  note,
  expandedMatchId,
  duoPartners,
  onToggleMatch,
  onChangeNote,
  onAddBan,
}) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const riotId = `${player.gameName}#${player.tagLine}`;
  const recentList = player.recentChampions[queueFilter] || [];
  const clashMatches = (player.clashMatches || []).slice(0, 5);

  const handleCopy = () => {
    void navigator.clipboard.writeText(riotId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const renderBadge = (b: WarnBadge, idx: number) => {
    let label = b.type as string;
    let cls = 'border-[#C8AA6E]/50 bg-[#C8AA6E]/15 text-[#C8AA6E]';
    let icon = <Target className="h-3 w-3" />;

    if (b.type === 'OTP') {
      label = t('badgeOtp');
      cls = 'border-[#E84057]/50 bg-[#E84057]/15 text-[#E84057]';
      icon = <Target className="h-3 w-3" />;
    } else if (b.type === 'HOTSTREAK') {
      label = t('badgeHotstreak');
      cls = 'border-[#F39C12]/50 bg-[#F39C12]/15 text-[#F39C12]';
      icon = <Flame className="h-3 w-3" />;
    } else if (b.type === 'OFF_ROLE') {
      label = t('badgeOffRole');
      cls = 'border-[#A855F7]/50 bg-[#A855F7]/15 text-[#C084FC]';
      icon = <AlertTriangle className="h-3 w-3" />;
    } else if (b.type === 'CLASH_POCKET_PICK') {
      label = t('badgeClashPick');
      cls = 'border-[#0AC8B9]/50 bg-[#0AC8B9]/15 text-[#0AC8B9]';
      icon = <Sparkles className="h-3 w-3" />;
    } else if (b.type === 'EARLY_INVADE') {
      label = t('badgeEarlyInvade');
      cls = 'border-[#E84057]/50 bg-[#E84057]/15 text-[#E84057]';
      icon = <Swords className="h-3 w-3" />;
    } else if (b.type === 'JGL_PATH_TOP') {
      label = t('badgeJglPathTop');
      cls = 'border-[#60A5FA]/50 bg-[#60A5FA]/15 text-[#60A5FA]';
      icon = <Compass className="h-3 w-3" />;
    } else if (b.type === 'JGL_PATH_BOT') {
      label = t('badgeJglPathBot');
      cls = 'border-[#2ECC71]/50 bg-[#2ECC71]/15 text-[#2ECC71]';
      icon = <Compass className="h-3 w-3" />;
    } else if (b.type === 'CAMPS_LANE') {
      label = t('badgeCampsLane');
      cls = 'border-[#F39C12]/50 bg-[#F39C12]/15 text-[#F39C12]';
      icon = <Crosshair className="h-3 w-3" />;
    }

    return (
      <span
        key={`${b.type}-${idx}`}
        title={b.detail}
        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${cls}`}
      >
        {icon}
        {label}
      </span>
    );
  };

  return (
    <div className="hextech-panel flex flex-col justify-between rounded-xl p-3.5 transition hover:border-[#C8AA6E]/50">
      <div>
        {/* Top Row: Role + Riot ID + Copy */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="rounded bg-[#C8AA6E]/20 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#C8AA6E]">
                {ROLE_LABELS[player.position] || 'FLEX'}
              </span>
              {player.role === 'CAPTAIN' && (
                <span className="rounded bg-[#0AC8B9]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#0AC8B9]">
                  CPT
                </span>
              )}
              {duoPartners && duoPartners.length > 0 && (
                <span
                  title={duoPartners.join(', ')}
                  className="inline-flex items-center gap-1 rounded border border-[#60A5FA]/40 bg-[#60A5FA]/10 px-1.5 py-0.5 text-[9px] font-bold text-[#60A5FA]"
                >
                  <Users className="h-2.5 w-2.5" />
                  {t('badgeDuo')}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className="truncate text-sm font-bold text-[#F0E6D2]" title={riotId}>
                {player.gameName}
                <span className="text-[#C8AA6E]">#{player.tagLine}</span>
              </span>
              <button
                type="button"
                onClick={handleCopy}
                title={t('copyRiotId')}
                className="shrink-0 rounded p-1 text-[#A09B8C] hover:bg-[#1E3554]/50 hover:text-[#F0E6D2]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#2ECC71]" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* External 1-Click Links */}
          <div className="flex shrink-0 items-center gap-1">
            <a
              href={buildOpGgProfileUrl(region, player.gameName, player.tagLine)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 rounded border border-[#1E3554] bg-[#091428] px-1.5 py-1 text-[10px] font-bold text-[#60A5FA] hover:border-[#60A5FA]/60"
            >
              op.gg
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
            <a
              href={buildUGgProfileUrl(region, player.gameName, player.tagLine)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 rounded border border-[#1E3554] bg-[#091428] px-1.5 py-1 text-[10px] font-bold text-[#0AC8B9] hover:border-[#0AC8B9]/60"
            >
              u.gg
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>

        {/* Ranks */}
        <div className="mt-2.5 space-y-1">
          <div
            className={`flex items-center justify-between rounded border px-2 py-1 text-[11px] font-semibold ${getTierColor(
              player.soloRank?.tier
            )}`}
          >
            <span>{t('soloQ')}</span>
            <span>{formatRank(player.soloRank, t('unranked'))}</span>
          </div>
          <div
            className={`flex items-center justify-between rounded border px-2 py-1 text-[11px] ${getTierColor(
              player.flexRank?.tier
            )}`}
          >
            <span>{t('flexQ')}</span>
            <span>{formatRank(player.flexRank, t('unranked'))}</span>
          </div>
        </div>

        {/* Warn Badges */}
        {player.badges.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {player.badges.map((b, i) => renderBadge(b, i))}
          </div>
        )}

        {/* Laning @15 Stats (Ticket 10) */}
        {player.laningStats && player.laningStats.gamesAnalyzed > 0 && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded border border-[#1E3554] bg-[#091428]/90 px-2 py-1 text-[10px] font-semibold">
            <span
              className={
                player.laningStats.avgGd15 >= 0 ? 'text-[#2ECC71]' : 'text-[#E84057]'
              }
            >
              {t('laningGd15')}: {player.laningStats.avgGd15 >= 0 ? '+' : ''}
              {player.laningStats.avgGd15}
            </span>
            <span
              className={
                player.laningStats.avgCsd15 >= 0 ? 'text-[#2ECC71]' : 'text-[#E84057]'
              }
            >
              {t('laningCsd15')}: {player.laningStats.avgCsd15 >= 0 ? '+' : ''}
              {player.laningStats.avgCsd15}
            </span>
          </div>
        )}

        {player.error && (
          <div className="mt-2 rounded border border-[#E84057]/40 bg-[#E84057]/10 px-2 py-1 text-[11px] text-[#E84057]">
            {player.error}
          </div>
        )}

        {/* Top Mastery */}
        {player.topMastery.length > 0 && (
          <div className="mt-3">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#A09B8C]">
              {t('topMastery')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {player.topMastery.slice(0, 3).map((m) => (
                <div
                  key={m.championId}
                  className="flex items-center gap-1 rounded border border-[#1E3554] bg-[#091428] px-1.5 py-0.5 text-[10px]"
                  title={`${m.championName} — ${m.championPoints.toLocaleString()} pts`}
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    src={getChampionIconUrl(ddragonVersion, m.championKey)}
                    alt={m.championName}
                    className="h-4 w-4 rounded-sm object-cover"
                  />
                  <span className="font-semibold text-[#F0E6D2]">{m.championName}</span>
                  <span className="text-[#C8AA6E]">{Math.round(m.championPoints / 1000)}k</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Clash Mode: Exact Last 5 Clash Games (Expandable) OR Ranked/All Champion Pool */}
        {queueFilter === 'clash' ? (
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#A09B8C]">
              <span>{t('last5ClashGames')}</span>
              <span>
                {clashMatches.length}/5
              </span>
            </div>

            {clashMatches.length === 0 ? (
              <div className="rounded border border-[#1E3554]/60 bg-[#091428]/50 px-2 py-2 text-[11px] text-[#5B5A56]">
                {t('noClashGamesFound')}
              </div>
            ) : (
              <div className="space-y-1">
                {clashMatches.map((cm) => {
                  const p = cm.player;
                  const isExpanded = expandedMatchId === cm.matchId;
                  const kda =
                    p.deaths > 0
                      ? ((p.kills + p.assists) / p.deaths).toFixed(1)
                      : (p.kills + p.assists).toFixed(1);
                  return (
                    <div
                      key={cm.matchId}
                      onClick={() => onToggleMatch(cm, riotId)}
                      title={t('expandMatchHint')}
                      className={`flex cursor-pointer items-center justify-between rounded border px-2 py-1 text-[11px] transition ${
                        isExpanded
                          ? 'border-[#C8AA6E] bg-[#C8AA6E]/20'
                          : p.win
                          ? 'border-[#2ECC71]/35 bg-[#2ECC71]/5 hover:border-[#2ECC71]/70'
                          : 'border-[#E84057]/35 bg-[#E84057]/5 hover:border-[#E84057]/70'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`w-4 shrink-0 text-center text-[10px] font-extrabold ${
                            p.win ? 'text-[#2ECC71]' : 'text-[#E84057]'
                          }`}
                        >
                          {p.win ? t('winShort') : t('lossShort')}
                        </span>
                        <img
                    loading="lazy"
                    decoding="async"
                          src={getChampionIconUrl(ddragonVersion, p.championKey)}
                          alt={p.championName}
                          className="h-5 w-5 shrink-0 rounded object-cover"
                        />
                        <span className="truncate font-semibold text-[#F0E6D2]">
                          {p.championName}
                        </span>
                      </div>

                      <div className="ml-1 flex shrink-0 items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[#F0E6D2]">
                          {p.kills}/{p.deaths}/{p.assists}
                        </span>
                        <span className="hidden text-[10px] text-[#A09B8C] xl:inline">
                          ({kda})
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddBan(p.championName, p.championKey, riotId);
                          }}
                          className="rounded border border-[#E84057]/40 bg-[#E84057]/10 px-1 py-0.5 text-[9px] font-bold text-[#E84057] hover:bg-[#E84057]/25"
                        >
                          {t('addBanBtn')}
                        </button>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5 text-[#C8AA6E]" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 text-[#A09B8C]" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3">
            <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#A09B8C]">
              <span>{t('recentPool')}</span>
              <span>
                {player.gamesAnalyzed[queueFilter]} {t('gamesShort')}
              </span>
            </div>
            {recentList.length === 0 ? (
              <div className="rounded border border-[#1E3554]/60 bg-[#091428]/50 px-2 py-2 text-[11px] text-[#5B5A56]">
                {t('noGamesInQueue')}
              </div>
            ) : (
              <div className="space-y-1">
                {recentList.slice(0, 4).map((c) => (
                  <div
                    key={c.championId}
                    className="flex items-center justify-between rounded border border-[#1E3554]/70 bg-[#091428]/80 px-2 py-1 text-[11px]"
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <img
                    loading="lazy"
                    decoding="async"
                        src={getChampionIconUrl(ddragonVersion, c.championKey)}
                        alt={c.championName}
                        className="h-5 w-5 rounded object-cover"
                      />
                      <span className="truncate font-semibold text-[#F0E6D2]">{c.championName}</span>
                    </div>
                    <div className="ml-1 flex shrink-0 items-center gap-2">
                      <span className="text-[#A09B8C]">
                        {c.games}
                        {t('gamesShort')}
                      </span>
                      <span
                        className={`font-bold ${
                          c.winrate >= 60
                            ? 'text-[#2ECC71]'
                            : c.winrate < 45
                            ? 'text-[#E84057]'
                            : 'text-[#F0E6D2]'
                        }`}
                      >
                        {c.winrate}%
                      </span>
                      <span className="hidden text-[10px] text-[#A09B8C] xl:inline">
                        {c.kda} {t('kdaShort')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAddBan(c.championName, c.championKey, riotId)}
                        className="rounded border border-[#E84057]/40 bg-[#E84057]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#E84057] hover:bg-[#E84057]/25"
                      >
                        {t('addBanBtn')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Player Note */}
      <div className="mt-3 border-t border-[#1E3554]/60 pt-2">
        <input
          type="text"
          value={note}
          onChange={(e) => onChangeNote(e.target.value)}
          placeholder={t('playerNotePlaceholder')}
          className="w-full rounded border border-[#1E3554] bg-[#091428] px-2 py-1 text-[11px] text-[#F0E6D2] placeholder-[#5B5A56] focus:border-[#C8AA6E] focus:outline-none"
        />
      </div>
    </div>
  );
});
