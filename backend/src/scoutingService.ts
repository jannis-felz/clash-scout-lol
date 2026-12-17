import {
  getCachedMatch,
  getCachedPlayer,
  getCachedTimeline,
  getEffectiveApiKey,
  getSettings,
  loadBracketState,
  saveBracketState,
  setCachedMatch,
  setCachedPlayer,
  setCachedTimeline,
} from './db';
import {
  ensureDDragonLoaded,
  getChampionById,
  getRuneById,
  getSpellById,
} from './ddragon';
import { getDemoTeamScouting, getOfflineTestBracket } from './demoData';
import {
  getAccountByPuuid,
  getAccountByRiotId,
  getClashPlayersByPuuid,
  getClashTeamById,
  getLeagueEntriesByPuuid,
  getLeagueEntriesByTier,
  getMatchById,
  getMatchIdsByPuuid,
  getMatchTimelineById,
  getSummonerById,
  getSummonerByPuuid,
  getTopMasteriesByPuuid,
  RiotMatchDto,
} from './riotClient';
import { buildSelfScoutTargets, detectTeamSynergies } from './teamAnalysis';
import { analyzeTeamTimelines, parseTimelineDtoToCached } from './timelineAnalyzer';
import {
  BanSuggestion,
  BracketState,
  BracketTeam,
  CachedMatchSummary,
  CachedTimelineSummary,
  ChampionMasterySummary,
  ClashMatchDetail,
  ClashPosition,
  LcuStatus,
  MatchParticipantDetail,
  MatchTeamSummary,
  PlatformRegion,
  PlayerScoutingData,
  RankInfo,
  RecentChampionStat,
  TeamMemberInput,
  TeamScoutingResult,
  WarnBadge,
} from './types';

const POSITION_ORDER: Record<ClashPosition, number> = {
  TOP: 0,
  JUNGLE: 1,
  MIDDLE: 2,
  BOTTOM: 3,
  UTILITY: 4,
  FILL: 5,
  UNSELECTED: 6,
};

const STANDARD_ROLES: ClashPosition[] = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];

function normalizePosition(pos?: string): ClashPosition {
  const p = (pos || '').toUpperCase().trim();
  if (p === 'TOP' || p === 'JUNGLE' || p === 'MIDDLE' || p === 'BOTTOM' || p === 'UTILITY' || p === 'FILL') {
    return p;
  }
  if (p === 'MID') return 'MIDDLE';
  if (p === 'ADC' || p === 'BOT') return 'BOTTOM';
  if (p === 'SUPPORT' || p === 'SUP') return 'UTILITY';
  return 'UNSELECTED';
}

function buildRankInfo(
  entries: Array<{
    queueType: string;
    tier: string;
    rank: string;
    leaguePoints: number;
    wins: number;
    losses: number;
    hotStreak: boolean;
  }>,
  queueType: 'RANKED_SOLO_5x5' | 'RANKED_FLEX_SR'
): RankInfo | null {
  const entry = entries.find((e) => e.queueType === queueType);
  if (!entry) return null;
  const total = entry.wins + entry.losses;
  return {
    queueType,
    tier: entry.tier,
    rank: entry.rank,
    leaguePoints: entry.leaguePoints,
    wins: entry.wins,
    losses: entry.losses,
    winrate: total > 0 ? Math.round((entry.wins / total) * 100) : 0,
    hotStreak: Boolean(entry.hotStreak),
  };
}

function parseMatchDtoToCached(dto: RiotMatchDto): CachedMatchSummary {
  const durationMin = Math.max(1, (dto.info.gameDuration || 1) / 60);
  const teamKillsMap = new Map<number, number>();
  const teamGoldMap = new Map<number, number>();

  for (const p of dto.info.participants) {
    teamKillsMap.set(p.teamId, (teamKillsMap.get(p.teamId) || 0) + p.kills);
    teamGoldMap.set(p.teamId, (teamGoldMap.get(p.teamId) || 0) + p.goldEarned);
  }

  const participants: MatchParticipantDetail[] = dto.info.participants.map((p) => {
    const champMeta = getChampionById(p.championId);
    const s1 = getSpellById(p.summoner1Id);
    const s2 = getSpellById(p.summoner2Id);

    const primaryStyle = p.perks?.styles?.find((s) => s.description === 'primaryStyle') || p.perks?.styles?.[0];
    const subStyle = p.perks?.styles?.find((s) => s.description === 'subStyle') || p.perks?.styles?.[1];
    const keystoneId = primaryStyle?.selections?.[0]?.perk || 8010;
    const secondaryStyleId = subStyle?.style || 8300;
    const keystoneMeta = getRuneById(keystoneId);
    const secMeta = getRuneById(secondaryStyleId);

    const cs = (p.totalMinionsKilled || 0) + (p.neutralMinionsKilled || 0);
    const teamKills = Math.max(1, teamKillsMap.get(p.teamId) || 1);
    const kp = Math.round(((p.kills + p.assists) / teamKills) * 100);

    return {
      puuid: p.puuid,
      riotIdGameName: p.riotIdGameName || p.summonerName || 'Player',
      riotIdTagline: p.riotIdTagline || 'EUW',
      teamId: p.teamId === 200 ? 200 : 100,
      teamPosition: normalizePosition(p.teamPosition),
      championId: p.championId,
      championName: champMeta.name || p.championName,
      championKey: champMeta.key || p.championName,
      champLevel: p.champLevel || 1,
      win: Boolean(p.win),
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      cs,
      csPerMin: Number((cs / durationMin).toFixed(1)),
      goldEarned: p.goldEarned || 0,
      totalDamageDealtToChampions: p.totalDamageDealtToChampions || 0,
      visionScore: p.visionScore || 0,
      wardsPlaced: p.wardsPlaced || 0,
      controlWards: p.visionWardsBoughtInGame || 0,
      items: [p.item0 || 0, p.item1 || 0, p.item2 || 0, p.item3 || 0, p.item4 || 0, p.item5 || 0, p.item6 || 0],
      summoner1Id: p.summoner1Id,
      summoner2Id: p.summoner2Id,
      summoner1Image: s1.image,
      summoner2Image: s2.image,
      keystoneId,
      keystoneIcon: keystoneMeta.icon,
      keystoneName: keystoneMeta.name,
      secondaryStyleId,
      secondaryStyleIcon: secMeta.icon,
      secondaryStyleName: secMeta.name,
      killParticipation: kp,
    };
  });

  const teams: Array<Omit<MatchTeamSummary, 'participants'>> = ([100, 200] as const).map((tid) => {
    const rawTeam = dto.info.teams?.find((t) => t.teamId === tid);
    const teamParts = participants.filter((p) => p.teamId === tid);
    return {
      teamId: tid,
      win: rawTeam?.win ?? Boolean(teamParts[0]?.win),
      kills: teamKillsMap.get(tid) || 0,
      gold: teamGoldMap.get(tid) || 0,
      baronKills: rawTeam?.objectives?.baron?.kills || 0,
      dragonKills: rawTeam?.objectives?.dragon?.kills || 0,
      towerKills: rawTeam?.objectives?.tower?.kills || 0,
      heraldKills: rawTeam?.objectives?.riftHerald?.kills || 0,
    };
  });

  return {
    schemaVersion: 2,
    matchId: dto.metadata.matchId,
    queueId: dto.info.queueId,
    gameCreation: dto.info.gameCreation,
    gameDuration: dto.info.gameDuration,
    teams,
    participants,
  };
}

function buildClashMatchDetails(matches: CachedMatchSummary[], puuid: string): ClashMatchDetail[] {
  const clashOnly = matches
    .filter((m) => m.queueId === 700)
    .sort((a, b) => b.gameCreation - a.gameCreation)
    .slice(0, 5);

  const results: ClashMatchDetail[] = [];
  for (const m of clashOnly) {
    const player = m.participants.find((p) => p.puuid === puuid);
    if (!player) continue;

    const sortByPos = (list: MatchParticipantDetail[]) =>
      [...list].sort(
        (a, b) => (POSITION_ORDER[a.teamPosition] ?? 6) - (POSITION_ORDER[b.teamPosition] ?? 6)
      );

    const blueMeta = m.teams.find((t) => t.teamId === 100) || {
      teamId: 100 as const,
      win: false,
      kills: 0,
      gold: 0,
      baronKills: 0,
      dragonKills: 0,
      towerKills: 0,
      heraldKills: 0,
    };
    const redMeta = m.teams.find((t) => t.teamId === 200) || {
      teamId: 200 as const,
      win: false,
      kills: 0,
      gold: 0,
      baronKills: 0,
      dragonKills: 0,
      towerKills: 0,
      heraldKills: 0,
    };

    const maxDamage = Math.max(
      ...m.participants.map((p) => p.totalDamageDealtToChampions),
      1
    );

    results.push({
      matchId: m.matchId,
      queueId: m.queueId,
      gameCreation: m.gameCreation,
      gameDuration: m.gameDuration,
      player,
      blueTeam: {
        ...blueMeta,
        participants: sortByPos(m.participants.filter((p) => p.teamId === 100)),
      },
      redTeam: {
        ...redMeta,
        participants: sortByPos(m.participants.filter((p) => p.teamId === 200)),
      },
      maxDamage,
    });
  }

  return results;
}

function aggregateChampionStats(
  matches: CachedMatchSummary[],
  puuid: string,
  filterFn: (queueId: number) => boolean
): { stats: RecentChampionStat[]; gamesCount: number; mainRole: ClashPosition | null } {
  const byChamp = new Map<
    number,
    {
      championId: number;
      championName: string;
      championKey: string;
      games: number;
      wins: number;
      kills: number;
      deaths: number;
      assists: number;
      roles: Partial<Record<ClashPosition, number>>;
    }
  >();
  const roleCounts = new Map<ClashPosition, number>();
  let gamesCount = 0;

  for (const m of matches) {
    if (!filterFn(m.queueId)) continue;
    const part = m.participants.find((p) => p.puuid === puuid);
    if (!part) continue;

    gamesCount++;
    const pos = normalizePosition(part.teamPosition);
    if (pos !== 'UNSELECTED' && pos !== 'FILL') {
      roleCounts.set(pos, (roleCounts.get(pos) || 0) + 1);
    }

    const meta = getChampionById(part.championId);
    const prev = byChamp.get(part.championId) || {
      championId: part.championId,
      championName: meta.name || part.championName,
      championKey: meta.key || part.championName,
      games: 0,
      wins: 0,
      kills: 0,
      deaths: 0,
      assists: 0,
      roles: {},
    };

    prev.games += 1;
    if (part.win) prev.wins += 1;
    prev.kills += part.kills;
    prev.deaths += part.deaths;
    prev.assists += part.assists;
    if (pos !== 'UNSELECTED' && pos !== 'FILL') {
      prev.roles[pos] = (prev.roles[pos] || 0) + 1;
    }
    byChamp.set(part.championId, prev);
  }

  const stats: RecentChampionStat[] = Array.from(byChamp.values())
    .map((c) => {
      const avgKills = Number((c.kills / c.games).toFixed(1));
      const avgDeaths = Number((c.deaths / c.games).toFixed(1));
      const avgAssists = Number((c.assists / c.games).toFixed(1));
      const kda =
        c.deaths > 0
          ? Number(((c.kills + c.assists) / c.deaths).toFixed(2))
          : Number((c.kills + c.assists).toFixed(2));
      let primaryRole: ClashPosition | null = null;
      let bestRoleCount = 0;
      for (const [r, cnt] of Object.entries(c.roles) as Array<[ClashPosition, number]>) {
        if (cnt > bestRoleCount) {
          bestRoleCount = cnt;
          primaryRole = r;
        }
      }
      return {
        championId: c.championId,
        championName: c.championName,
        championKey: c.championKey,
        games: c.games,
        wins: c.wins,
        winrate: Math.round((c.wins / c.games) * 100),
        avgKills,
        avgDeaths,
        avgAssists,
        kda,
        primaryRole,
        roles: c.roles,
      };
    })
    .sort((a, b) => b.games - a.games || b.winrate - a.winrate);

  let mainRole: ClashPosition | null = null;
  let bestCount = 0;
  for (const [role, count] of roleCounts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      mainRole = role;
    }
  }

  return { stats, gamesCount, mainRole };
}

function computeBadges(
  assignedPosition: ClashPosition,
  soloRank: RankInfo | null,
  topMastery: ChampionMasterySummary[],
  recentRanked: RecentChampionStat[],
  rankedGamesCount: number,
  recentClash: RecentChampionStat[],
  mainSoloRole: ClashPosition | null,
  orderedRankedMatches: Array<{ win: boolean }>
): WarnBadge[] {
  const badges: WarnBadge[] = [];

  const topRecent = recentRanked[0];
  const topM = topMastery[0];
  const secondM = topMastery[1];
  if (topRecent && rankedGamesCount >= 5 && topRecent.games / rankedGamesCount >= 0.45) {
    const pct = Math.round((topRecent.games / rankedGamesCount) * 100);
    const roleTag = topRecent.primaryRole ? ` ${topRecent.primaryRole}` : '';
    badges.push({
      type: 'OTP',
      detail: `${topRecent.championName}${roleTag} (${pct}% of last ${rankedGamesCount} ranked games)`,
    });
  } else if (
    topM &&
    topM.championPoints >= 250_000 &&
    (!secondM || topM.championPoints >= secondM.championPoints * 3)
  ) {
    badges.push({
      type: 'OTP',
      detail: `${topM.championName} (${Math.round(topM.championPoints / 1000)}k mastery)`,
    });
  }

  let consecutiveWins = 0;
  for (const m of orderedRankedMatches) {
    if (m.win) consecutiveWins++;
    else break;
  }
  if (soloRank?.hotStreak || consecutiveWins >= 4) {
    badges.push({
      type: 'HOTSTREAK',
      detail:
        consecutiveWins >= 4
          ? `${consecutiveWins}-game ranked win streak`
          : `SoloQ hot streak (${soloRank?.winrate ?? 0}% WR)`,
    });
  }

  if (
    assignedPosition !== 'UNSELECTED' &&
    assignedPosition !== 'FILL' &&
    mainSoloRole &&
    rankedGamesCount >= 6 &&
    mainSoloRole !== assignedPosition
  ) {
    badges.push({
      type: 'OFF_ROLE',
      detail: `Usually plays ${mainSoloRole} in SoloQ (assigned ${assignedPosition})`,
    });
  }

  const topRankedIds = new Set(recentRanked.slice(0, 2).map((c) => c.championId));
  const pocket = recentClash.find(
    (c) => c.games >= 2 && (c.winrate >= 60 || !topRankedIds.has(c.championId))
  );
  if (pocket) {
    badges.push({
      type: 'CLASH_POCKET_PICK',
      detail: `${pocket.championName} (${pocket.games} Clash games, ${pocket.winrate}% WR)`,
    });
  }

  return badges;
}

function hasConcretePosition(pos: ClashPosition): boolean {
  return (
    pos === 'TOP' ||
    pos === 'JUNGLE' ||
    pos === 'MIDDLE' ||
    pos === 'BOTTOM' ||
    pos === 'UTILITY'
  );
}

function gamesInAssignedRole(stat: RecentChampionStat, assigned: ClashPosition): number {
  if (!hasConcretePosition(assigned)) return stat.games;
  if (stat.roles && typeof stat.roles[assigned] === 'number') {
    return stat.roles[assigned] || 0;
  }
  if (stat.primaryRole && stat.primaryRole !== assigned) {
    return 0;
  }
  return stat.games;
}

function buildBanSuggestions(players: PlayerScoutingData[]): BanSuggestion[] {
  const byChampId = new Map<number, BanSuggestion>();

  const upsertSuggestion = (candidate: BanSuggestion) => {
    const existing = byChampId.get(candidate.championId);
    if (!existing) {
      byChampId.set(candidate.championId, candidate);
      return;
    }
    // Same champion played in-role by multiple teammates -> Flex Pick boost
    if (existing.targetPlayer !== candidate.targetPlayer) {
      const winner = candidate.score > existing.score ? candidate : existing;
      const other = winner === candidate ? existing : candidate;
      byChampId.set(candidate.championId, {
        ...winner,
        score: winner.score + 12,
        targetPlayer: `${winner.targetPlayer} / ${other.targetPlayer}`,
        detail: `Flex (${winner.targetRole || 'FLEX'}/${other.targetRole || 'FLEX'}): ${winner.detail}`,
      });
    } else if (candidate.score > existing.score) {
      byChampId.set(candidate.championId, candidate);
    }
  };

  const allExtraCandidates: BanSuggestion[] = [];

  for (const p of players) {
    const label = `${p.gameName}#${p.tagLine}`;
    const isOtp = p.badges.some((b) => b.type === 'OTP');
    const concreteRole = hasConcretePosition(p.position);
    const playerCandidates: BanSuggestion[] = [];

    // 1. Clash games in assigned role (highest signal)
    for (const clashPick of p.recentChampions.clash) {
      const roleGames = gamesInAssignedRole(clashPick, p.position);
      if (concreteRole && roleGames < 1) continue;
      if (clashPick.games >= 1) {
        playerCandidates.push({
          championId: clashPick.championId,
          championName: clashPick.championName,
          championKey: clashPick.championKey,
          targetPlayer: label,
          targetRole: p.position,
          reason: 'CLASH_PICK',
          score: 90 + roleGames * 5 + (clashPick.winrate >= 60 ? 10 : 0),
          detail: `${clashPick.games} Clash G (${clashPick.winrate}% WR)`,
        });
      }
    }

    // 2. Recent Ranked champions strictly matching assigned Clash role
    for (const c of p.recentChampions.ranked) {
      const roleGames = gamesInAssignedRole(c, p.position);
      if (concreteRole && roleGames < 1) continue;
      if (!concreteRole && c.games < 1) continue;

      const isRoleOtp =
        isOtp &&
        c === p.recentChampions.ranked[0] &&
        (!concreteRole || c.primaryRole === p.position || roleGames >= 3);
      const reason: BanSuggestion['reason'] = isRoleOtp ? 'OTP' : 'HIGH_WR';
      const score =
        (isRoleOtp ? 95 : 65) +
        roleGames * 3 +
        (c.winrate >= 55 ? c.winrate * 0.2 : 0);

      playerCandidates.push({
        championId: c.championId,
        championName: c.championName,
        championKey: c.championKey,
        targetPlayer: label,
        targetRole: p.position,
        reason,
        score,
        detail: `${roleGames || c.games}G ${c.winrate}% WR (${c.kda} KDA)`,
      });
    }

    // 3. All-Queues in-role fallback so every lane with >=1 in-role game gets a recommendation
    if (playerCandidates.length === 0) {
      for (const c of p.recentChampions.all) {
        const roleGames = gamesInAssignedRole(c, p.position);
        if (concreteRole && roleGames < 1) continue;
        playerCandidates.push({
          championId: c.championId,
          championName: c.championName,
          championKey: c.championKey,
          targetPlayer: label,
          targetRole: p.position,
          reason: 'HIGH_WR',
          score: 55 + roleGames * 2 + (c.winrate >= 55 ? 5 : 0),
          detail: `${roleGames || c.games}G ${c.winrate}% WR (${c.kda} KDA)`,
        });
        break;
      }
    }

    // 4. Top Mastery only if actually played recently in assigned role
    const topM = p.topMastery[0];
    if (topM && topM.championPoints >= 200_000) {
      const playedAll = p.recentChampions.all.find((c) => c.championId === topM.championId);
      const playedClash = p.recentChampions.clash.find((c) => c.championId === topM.championId);
      const playedInRole =
        !concreteRole ||
        (playedAll && gamesInAssignedRole(playedAll, p.position) >= 1) ||
        (playedClash && gamesInAssignedRole(playedClash, p.position) >= 1);

      if (playedInRole) {
        playerCandidates.push({
          championId: topM.championId,
          championName: topM.championName,
          championKey: topM.championKey,
          targetPlayer: label,
          targetRole: p.position,
          reason: 'HIGH_MASTERY',
          score: 58 + Math.min(28, topM.championPoints / 20_000),
          detail: `${Math.round(topM.championPoints / 1000)}k Mastery`,
        });
      }
    }

    // Deduplicate within this player and reserve their #1 in-role threat
    const perPlayerMap = new Map<number, BanSuggestion>();
    for (const cand of playerCandidates) {
      const prev = perPlayerMap.get(cand.championId);
      if (!prev || cand.score > prev.score) {
        perPlayerMap.set(cand.championId, cand);
      }
    }
    const sortedPlayer = Array.from(perPlayerMap.values()).sort((a, b) => b.score - a.score);
    if (sortedPlayer.length > 0) {
      upsertSuggestion(sortedPlayer[0]);
      for (const extra of sortedPlayer.slice(1)) {
        allExtraCandidates.push(extra);
      }
    }
  }

  // Fill remaining slots up to 6 with highest-scoring secondary threats
  allExtraCandidates.sort((a, b) => b.score - a.score);
  for (const extra of allExtraCandidates) {
    if (byChampId.size >= 6) break;
    if (!byChampId.has(extra.championId)) {
      upsertSuggestion(extra);
    }
  }

  return Array.from(byChampId.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

const inFlightTeamScouts = new Map<string, Promise<TeamScoutingResult>>();

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  let nextIdx = 0;
  const workerCount = Math.min(limit, items.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIdx < items.length) {
        const idx = nextIdx++;
        await worker(items[idx]);
      }
    })
  );
}

export async function scoutTeam(
  team: BracketTeam,
  regionOverride?: PlatformRegion,
  forceRefresh = false
): Promise<TeamScoutingResult> {
  const { key: apiKey } = getEffectiveApiKey();

  // Offline fallback for test teams when no Riot API key is configured
  if (team.teamId.startsWith('test-team-') && !apiKey) {
    const offline = getDemoTeamScouting(team.teamId, team);
    if (offline) return offline;
  }

  const settings = getSettings();
  const region = regionOverride || settings.defaultRegion;
  const flightKey = `${region}:${team.teamId}:${forceRefresh ? '1' : '0'}`;
  const existingFlight = inFlightTeamScouts.get(flightKey);
  if (existingFlight) {
    return existingFlight;
  }

  const promise = scoutTeamInternal(team, region, settings.cacheTtlMinutes, forceRefresh).finally(
    () => {
      inFlightTeamScouts.delete(flightKey);
    }
  );
  inFlightTeamScouts.set(flightKey, promise);
  return promise;
}

async function scoutTeamInternal(
  team: BracketTeam,
  region: PlatformRegion,
  cacheTtlMinutes: number,
  forceRefresh: boolean
): Promise<TeamScoutingResult> {
  await ensureDDragonLoaded();

  const sortedMembers = [...team.members].sort(
    (a, b) =>
      (POSITION_ORDER[normalizePosition(a.position)] ?? 6) -
      (POSITION_ORDER[normalizePosition(b.position)] ?? 6)
  );

  const cachedResults = new Map<number, PlayerScoutingData>();
  const uncachedMembers: Array<{ index: number; member: TeamMemberInput }> = [];

  for (let i = 0; i < sortedMembers.length; i++) {
    const m = sortedMembers[i];
    if (!forceRefresh && m.gameName && m.tagLine) {
      const cached = getCachedPlayer(region, m.gameName, m.tagLine, cacheTtlMinutes);
      if (cached && !cached.error) {
        cached.position = normalizePosition(m.position);
        cached.role = m.role;
        cachedResults.set(i, cached);
        continue;
      }
    }
    uncachedMembers.push({ index: i, member: m });
  }

  interface PendingPlayer {
    index: number;
    member: TeamMemberInput;
    puuid: string;
    gameName: string;
    tagLine: string;
    profileIconId?: number;
    summonerLevel?: number;
    soloRank: RankInfo | null;
    flexRank: RankInfo | null;
    topMastery: ChampionMasterySummary[];
    matchIds: string[];
  }

  const pendingPlayers: PendingPlayer[] = [];
  const clashMatchIdsToFetch = new Set<string>();
  const otherMatchIdsToFetch = new Set<string>();

  await runWithConcurrency(uncachedMembers, 5, async ({ index, member }) => {
    if (!member.gameName || !member.tagLine) {
      cachedResults.set(index, {
        schemaVersion: 3,
        gameName: member.gameName || 'Unknown',
        tagLine: member.tagLine || '???',
        position: normalizePosition(member.position),
        role: member.role,
        topMastery: [],
        recentChampions: { all: [], ranked: [], clash: [] },
        clashMatches: [],
        gamesAnalyzed: { all: 0, ranked: 0, clash: 0 },
        badges: [],
        error: 'Missing Riot ID tag',
        fetchedAt: Date.now(),
      });
      return;
    }

    try {
      const account = await getAccountByRiotId(region, member.gameName, member.tagLine);
      const [summoner, entries, masteries, clashIds, recentIds] = await Promise.all([
        getSummonerByPuuid(region, account.puuid).catch(() => null),
        getLeagueEntriesByPuuid(region, account.puuid).catch(() => []),
        getTopMasteriesByPuuid(region, account.puuid, 5).catch(() => []),
        getMatchIdsByPuuid(region, account.puuid, 5, 700).catch(() => []),
        getMatchIdsByPuuid(region, account.puuid, 12).catch(() => []),
      ]);

      for (const id of clashIds) clashMatchIdsToFetch.add(id);
      for (const id of recentIds) {
        if (!clashMatchIdsToFetch.has(id)) otherMatchIdsToFetch.add(id);
      }

      const mergedIds = Array.from(new Set([...clashIds, ...recentIds]));

      const topMastery: ChampionMasterySummary[] = masteries.map((m) => {
        const meta = getChampionById(m.championId);
        return {
          championId: m.championId,
          championName: meta.name,
          championKey: meta.key,
          championLevel: m.championLevel,
          championPoints: m.championPoints,
        };
      });

      pendingPlayers.push({
        index,
        member,
        puuid: account.puuid,
        gameName: account.gameName,
        tagLine: account.tagLine,
        profileIconId: summoner?.profileIconId,
        summonerLevel: summoner?.summonerLevel,
        soloRank: buildRankInfo(entries, 'RANKED_SOLO_5x5'),
        flexRank: buildRankInfo(entries, 'RANKED_FLEX_SR'),
        topMastery,
        matchIds: mergedIds,
      });
    } catch (err) {
      cachedResults.set(index, {
        schemaVersion: 3,
        gameName: member.gameName,
        tagLine: member.tagLine,
        position: normalizePosition(member.position),
        role: member.role,
        topMastery: [],
        recentChampions: { all: [], ranked: [], clash: [] },
        clashMatches: [],
        gamesAnalyzed: { all: 0, ranked: 0, clash: 0 },
        badges: [],
        error: err instanceof Error ? err.message : 'Failed to fetch player',
        fetchedAt: Date.now(),
      });
    }
  });

  // Fetch Clash matches first so exact last 5 Clash games are always populated
  const orderedFetchIds = [
    ...Array.from(clashMatchIdsToFetch),
    ...Array.from(otherMatchIdsToFetch),
  ];

  const matchMap = new Map<string, CachedMatchSummary>();
  const missingMatchIds: string[] = [];
  for (const matchId of orderedFetchIds) {
    const cached = getCachedMatch(matchId);
    if (cached) {
      matchMap.set(matchId, cached);
    } else {
      missingMatchIds.push(matchId);
    }
  }

  await runWithConcurrency(missingMatchIds, 6, async (matchId) => {
    try {
      const dto = await getMatchById(region, matchId);
      const summary = parseMatchDtoToCached(dto);
      setCachedMatch(summary);
      matchMap.set(matchId, summary);
    } catch {
      // Skip individual match failure
    }
  });

  for (const p of pendingPlayers) {
    const playerMatches = p.matchIds
      .map((id) => matchMap.get(id))
      .filter((m): m is CachedMatchSummary => Boolean(m))
      .sort((a, b) => b.gameCreation - a.gameCreation);

    const allAgg = aggregateChampionStats(playerMatches, p.puuid, () => true);
    const rankedAgg = aggregateChampionStats(
      playerMatches,
      p.puuid,
      (q) => q === 420 || q === 440
    );
    const clashAgg = aggregateChampionStats(playerMatches, p.puuid, (q) => q === 700);
    const clashMatches = buildClashMatchDetails(playerMatches, p.puuid);

    const orderedRankedOutcomes = playerMatches
      .filter((m) => m.queueId === 420)
      .map((m) => m.participants.find((part) => part.puuid === p.puuid))
      .filter((part): part is NonNullable<typeof part> => Boolean(part))
      .map((part) => ({ win: part.win }));

    const pos = normalizePosition(p.member.position);
    const badges = computeBadges(
      pos,
      p.soloRank,
      p.topMastery,
      rankedAgg.stats,
      rankedAgg.gamesCount,
      clashAgg.stats,
      rankedAgg.mainRole,
      orderedRankedOutcomes
    );

    const result: PlayerScoutingData = {
      schemaVersion: 3,
      gameName: p.gameName,
      tagLine: p.tagLine,
      position: pos,
      role: p.member.role,
      puuid: p.puuid,
      profileIconId: p.profileIconId,
      summonerLevel: p.summonerLevel,
      soloRank: p.soloRank,
      flexRank: p.flexRank,
      mainSoloRole: rankedAgg.mainRole,
      topMastery: p.topMastery,
      recentChampions: {
        all: allAgg.stats,
        ranked: rankedAgg.stats,
        clash: clashAgg.stats,
      },
      clashMatches,
      gamesAnalyzed: {
        all: allAgg.gamesCount,
        ranked: rankedAgg.gamesCount,
        clash: clashMatches.length,
      },
      badges,
      recentMatchIds: p.matchIds,
      fetchedAt: Date.now(),
    };

    setCachedPlayer(region, p.gameName, p.tagLine, result);
    cachedResults.set(p.index, result);
  }

  const players: PlayerScoutingData[] = [];
  for (let i = 0; i < sortedMembers.length; i++) {
    const p = cachedResults.get(i);
    if (p) players.push(p);
  }

  // Gather all cached matches for synergy detection (0 extra API calls)
  const allTeamMatchesMap = new Map<string, CachedMatchSummary>(matchMap);
  for (const player of players) {
    for (const mId of player.recentMatchIds || []) {
      if (!allTeamMatchesMap.has(mId)) {
        const cached = getCachedMatch(mId);
        if (cached) allTeamMatchesMap.set(mId, cached);
      }
    }
    for (const cm of player.clashMatches || []) {
      if (!allTeamMatchesMap.has(cm.matchId)) {
        const cached = getCachedMatch(cm.matchId);
        if (cached) allTeamMatchesMap.set(cm.matchId, cached);
      }
    }
  }

  const banSuggestions = buildBanSuggestions(players);
  const synergyPairs = detectTeamSynergies(players, Array.from(allTeamMatchesMap.values()), 3);
  const selfScoutTargets = team.isOwnTeam
    ? buildSelfScoutTargets(players, banSuggestions)
    : undefined;

  // Bounded timeline analysis (max 5 uncached timelines per team scout)
  const timelineCandidateIds: string[] = [];
  const seenTimelineIds = new Set<string>();
  const jungler = players.find(
    (pl) => pl.position === 'JUNGLE' || pl.mainSoloRole === 'JUNGLE'
  );
  const orderedPlayersForTimeline = jungler
    ? [jungler, ...players.filter((pl) => pl !== jungler)]
    : players;

  for (const pl of orderedPlayersForTimeline) {
    for (const cm of pl.clashMatches || []) {
      if (!seenTimelineIds.has(cm.matchId)) {
        seenTimelineIds.add(cm.matchId);
        timelineCandidateIds.push(cm.matchId);
      }
    }
    for (const mId of pl.recentMatchIds || []) {
      if (!seenTimelineIds.has(mId)) {
        seenTimelineIds.add(mId);
        timelineCandidateIds.push(mId);
      }
    }
    if (timelineCandidateIds.length >= 5) break;
  }

  const selectedTimelineIds = timelineCandidateIds.slice(0, 5);
  const timelines: CachedTimelineSummary[] = [];
  const missingTimelineIds: string[] = [];
  for (const mId of selectedTimelineIds) {
    const cachedTl = getCachedTimeline(mId);
    if (cachedTl) {
      timelines.push(cachedTl);
    } else {
      missingTimelineIds.push(mId);
    }
  }

  await runWithConcurrency(missingTimelineIds, 3, async (mId) => {
    try {
      const rawTl = await getMatchTimelineById(region, mId);
      const parsed = parseTimelineDtoToCached(mId, rawTl);
      setCachedTimeline(parsed);
      timelines.push(parsed);
    } catch {
      // Skip individual timeline failure
    }
  });

  let earlyTendencies = undefined;
  if (timelines.length > 0) {
    const tlAnalysis = analyzeTeamTimelines(players, timelines, allTeamMatchesMap);
    earlyTendencies = tlAnalysis.earlyTendencies;
    for (const pl of players) {
      if (!pl.puuid) continue;
      const laningStats = tlAnalysis.laningStatsByPuuid[pl.puuid];
      if (laningStats) {
        pl.laningStats = laningStats;
      }
      const extraBadges = tlAnalysis.badgesByPuuid[pl.puuid];
      if (!extraBadges || extraBadges.length === 0) continue;
      for (const b of extraBadges) {
        if (!pl.badges.some((existing) => existing.type === b.type)) {
          pl.badges.push(b);
        }
      }
    }
  }

  return {
    teamId: team.teamId,
    teamName: team.name,
    shortName: team.shortName,
    region,
    players,
    banSuggestions,
    selfScoutTargets,
    synergyPairs,
    earlyTendencies,
    fetchedAt: Date.now(),
  };
}

export async function buildTestBracket(
  lcuStatus: LcuStatus,
  forceRegenerate = false
): Promise<BracketState> {
  const settings = getSettings();
  const region = lcuStatus.region || settings.defaultRegion;
  const { key } = getEffectiveApiKey();

  if (!key) {
    return getOfflineTestBracket(lcuStatus.currentSummoner, region);
  }

  if (!forceRegenerate) {
    const cached = loadBracketState('test_live');
    if (
      cached &&
      cached.region === region &&
      (!lcuStatus.currentSummoner || cached.currentSummoner === lcuStatus.currentSummoner)
    ) {
      return cached;
    }
  }

  try {
    await ensureDDragonLoaded();
    let userMember: TeamMemberInput | null = null;
    let userPuuid: string | null = null;
    let userTier = 'PLATINUM';
    let userDivision = 'II';

    const rawSummoner = lcuStatus.currentSummoner?.trim();
    if (rawSummoner && rawSummoner.includes('#')) {
      const hashIdx = rawSummoner.lastIndexOf('#');
      const gName = rawSummoner.slice(0, hashIdx).trim();
      const tLine = rawSummoner.slice(hashIdx + 1).trim();
      if (gName && tLine) {
        const acc = await getAccountByRiotId(region, gName, tLine).catch(() => null);
        if (acc) {
          userPuuid = acc.puuid;
          userMember = {
            gameName: acc.gameName,
            tagLine: acc.tagLine,
            position: 'UNSELECTED',
            role: 'CAPTAIN',
          };
          const entries = await getLeagueEntriesByPuuid(region, acc.puuid).catch(() => []);
          const solo = entries.find((e) => e.queueType === 'RANKED_SOLO_5x5');
          if (solo && solo.tier && solo.rank) {
            userTier = solo.tier;
            userDivision = solo.rank;
          }
        }
      }
    }

    const collected = new Map<string, TeamMemberInput>();
    let testSource: BracketState['testSource'] = 'live_ladder';

    // Tier 1: Extract real players from user's own recent Clash / Ranked matches
    if (userPuuid) {
      const [clashIds, rankedIds] = await Promise.all([
        getMatchIdsByPuuid(region, userPuuid, 3, 700).catch(() => []),
        getMatchIdsByPuuid(region, userPuuid, 3, 420).catch(() => []),
      ]);
      const candidateIds = Array.from(new Set([...clashIds, ...rankedIds])).slice(0, 3);

      for (const mId of candidateIds) {
        if (collected.size >= 9) break;
        const dto = await getMatchById(region, mId).catch(() => null);
        if (!dto) continue;
        const summary = parseMatchDtoToCached(dto);
        setCachedMatch(summary);

        for (const part of summary.participants) {
          if (part.puuid === userPuuid) {
            if (userMember && !hasConcretePosition(userMember.position) && hasConcretePosition(part.teamPosition)) {
              userMember.position = part.teamPosition;
            }
            continue;
          }
          if (!part.riotIdGameName || !part.riotIdTagline) continue;
          const k = `${part.riotIdGameName.toLowerCase()}#${part.riotIdTagline.toLowerCase()}`;
          if (collected.has(k)) continue;
          collected.set(k, {
            gameName: part.riotIdGameName,
            tagLine: part.riotIdTagline,
            position: part.teamPosition,
            role: 'MEMBER',
          });
          if (collected.size >= 9) break;
        }
      }

      if (collected.size >= 9) {
        testSource = 'lcu_matches';
      }
    }

    // Tier 2: Fill remaining slots up to 9 (or 10 if no LCU user) from live SoloQ ladder in user's Elo
    const needed = userMember ? 9 : 10;
    if (collected.size < needed) {
      const page = forceRegenerate ? Math.floor(Math.random() * 5) + 1 : 1;
      const entries = await getLeagueEntriesByTier(region, userTier, userDivision, page).catch(
        () => []
      );
      for (const entry of entries) {
        if (collected.size >= needed) break;
        let puuid = entry.puuid;
        if (!puuid && entry.summonerId) {
          const sum = await getSummonerById(region, entry.summonerId).catch(() => null);
          puuid = sum?.puuid;
        }
        if (!puuid || puuid === userPuuid) continue;
        const acc = await getAccountByPuuid(region, puuid).catch(() => null);
        if (!acc || !acc.gameName || !acc.tagLine) continue;
        const k = `${acc.gameName.toLowerCase()}#${acc.tagLine.toLowerCase()}`;
        if (collected.has(k)) continue;
        collected.set(k, {
          gameName: acc.gameName,
          tagLine: acc.tagLine,
          position: 'UNSELECTED',
          role: 'MEMBER',
        });
      }
    }

    const realOthers = Array.from(collected.values());
    if (realOthers.length < needed) {
      return getOfflineTestBracket(lcuStatus.currentSummoner, region);
    }

    const team1Raw = userMember ? [userMember, ...realOthers.slice(0, 4)] : realOthers.slice(0, 5);
    const team2Raw = userMember ? realOthers.slice(4, 9) : realOthers.slice(5, 10);

    const assignRoles = (list: TeamMemberInput[]): TeamMemberInput[] => {
      const assigned = new Map<ClashPosition, TeamMemberInput>();
      const leftovers: TeamMemberInput[] = [];

      for (const m of list) {
        if (hasConcretePosition(m.position) && !assigned.has(m.position)) {
          assigned.set(m.position, m);
        } else {
          leftovers.push(m);
        }
      }

      const result: TeamMemberInput[] = [];
      for (const role of STANDARD_ROLES) {
        const match = assigned.get(role) || leftovers.shift();
        if (match) {
          result.push({
            ...match,
            position: role,
            role: result.length === 0 ? 'CAPTAIN' : 'MEMBER',
          });
        }
      }
      return result;
    };

    const bracket: BracketState = {
      bracketId: 'test-bracket-10p',
      tournamentId: 'test-clash-5v5',
      tournamentName: `Test Match (10 Players · ${userTier} ${userDivision})`,
      region,
      myTeamId: 'test-team-1',
      nextOpponentTeamId: 'test-team-2',
      currentSummoner: lcuStatus.currentSummoner,
      testSource,
      teams: [
        {
          teamId: 'test-team-1',
          name: userMember ? `${userMember.gameName}'s Squad` : 'Blue Test Squad',
          shortName: 'YOU',
          iconId: 23,
          tier: 2,
          isOwnTeam: true,
          isNextOpponent: false,
          members: assignRoles(team1Raw),
        },
        {
          teamId: 'test-team-2',
          name: 'Bracket Rivals (Real Players)',
          shortName: 'OPP',
          iconId: 45,
          tier: 2,
          isOwnTeam: false,
          isNextOpponent: true,
          members: assignRoles(team2Raw),
        },
      ],
      matches: [
        {
          matchId: 'test-match-1',
          round: 1,
          team1Id: 'test-team-1',
          team2Id: 'test-team-2',
          status: 'UPCOMING',
        },
      ],
      updatedAt: Date.now(),
    };

    saveBracketState('test_live', bracket);
    return bracket;
  } catch {
    return getOfflineTestBracket(lcuStatus.currentSummoner, region);
  }
}

export async function resolveManualTeam(
  rawLines: string[],
  region: PlatformRegion,
  expandClashTeam: boolean
): Promise<BracketTeam> {
  const parsed: TeamMemberInput[] = [];
  for (const line of rawLines) {
    const cleaned = line
      .replace(/joined the lobby.*$/i, '')
      .replace(/ist der Lobby beigetreten.*$/i, '')
      .trim();
    if (!cleaned) continue;
    const hashIdx = cleaned.lastIndexOf('#');
    if (hashIdx <= 0 || hashIdx === cleaned.length - 1) continue;
    const gameName = cleaned.slice(0, hashIdx).trim();
    const tagLine = cleaned.slice(hashIdx + 1).trim();
    if (gameName && tagLine) {
      parsed.push({
        gameName,
        tagLine,
        position: 'UNSELECTED',
        role: parsed.length === 0 ? 'CAPTAIN' : 'MEMBER',
      });
    }
  }

  if (parsed.length === 0) {
    throw new Error('Please enter at least one valid Riot ID (Name#Tag)');
  }

  if (expandClashTeam && parsed.length === 1) {
    try {
      const acc = await getAccountByRiotId(region, parsed[0].gameName, parsed[0].tagLine);
      const clashEntries = await getClashPlayersByPuuid(region, acc.puuid).catch(() => []);
      if (clashEntries.length > 0 && clashEntries[0].teamId) {
        const clashTeam = await getClashTeamById(region, clashEntries[0].teamId);
        const resolved = await Promise.all(
          clashTeam.players.map(async (cp): Promise<TeamMemberInput | null> => {
            let puuid = cp.puuid;
            if (!puuid && cp.summonerId) {
              const sum = await getSummonerById(region, cp.summonerId).catch(() => null);
              puuid = sum?.puuid;
            }
            if (!puuid) return null;
            const memberAcc = await getAccountByPuuid(region, puuid).catch(() => null);
            if (!memberAcc) return null;
            return {
              gameName: memberAcc.gameName,
              tagLine: memberAcc.tagLine,
              position: normalizePosition(cp.position),
              role: cp.role || 'MEMBER',
            };
          })
        );
        const members = resolved.filter((m): m is TeamMemberInput => Boolean(m));
        if (members.length > 0) {
          return {
            teamId: `manual-${clashTeam.id}`,
            name: clashTeam.name,
            shortName: clashTeam.abbreviation || 'CLSH',
            iconId: clashTeam.iconId || 1,
            tier: clashTeam.tier || 2,
            isOwnTeam: false,
            isNextOpponent: false,
            members,
          };
        }
      }
    } catch {
      // Fall back to single player team
    }
  }

  return {
    teamId: `manual-${Date.now()}`,
    name: parsed.length === 1 ? `${parsed[0].gameName}'s Squad` : 'Custom Scouted Team',
    shortName: 'MAN',
    iconId: 1,
    tier: 0,
    isOwnTeam: false,
    isNextOpponent: false,
    members: parsed.slice(0, 5),
  };
}
