import {
  BracketState,
  BracketTeam,
  ClashTournamentInfo,
  LiveBracketGame,
  LiveBracketParticipant,
  PlatformRegion,
  TeamMemberInput,
} from './types';

export interface RawSpectatorGame {
  gameId: number;
  gameStartTime: number;
  gameLength: number;
  bannedChampions?: Array<{ championId: number; teamId: number; pickTurn?: number }>;
  participants?: Array<{
    puuid?: string;
    riotId?: string;
    summonerName?: string;
    championId: number;
    teamId: number;
  }>;
}

const TOURNAMENTS_CACHE_TTL_MS = 30 * 60 * 1000;
const LIVE_GAMES_CACHE_TTL_MS = 45 * 1000;

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const tournamentsCache = new Map<PlatformRegion, CacheEntry<ClashTournamentInfo[]>>();
const liveGamesCache = new Map<string, CacheEntry<LiveBracketGame[]>>();

export function clearClashLiveCaches(): void {
  tournamentsCache.clear();
  liveGamesCache.clear();
}

function getEarliestUpcomingStart(tournament: ClashTournamentInfo, nowMs: number): number {
  const upcoming = tournament.schedule.find((s) => !s.cancelled && s.startTime >= nowMs);
  return upcoming ? upcoming.startTime : Number.MAX_SAFE_INTEGER;
}

export async function getCachedClashTournaments(
  region: PlatformRegion,
  fetcher: (region: PlatformRegion) => Promise<ClashTournamentInfo[]>,
  nowMs = Date.now()
): Promise<ClashTournamentInfo[]> {
  const cached = tournamentsCache.get(region);
  if (cached && nowMs - cached.fetchedAt < TOURNAMENTS_CACHE_TTL_MS) {
    return cached.data;
  }

  const raw = await fetcher(region);
  const normalized = raw.map((tournament) => ({
    ...tournament,
    schedule: [...(tournament.schedule || [])].sort((a, b) => a.startTime - b.startTime),
  }));

  normalized.sort((a, b) => {
    const aStart = getEarliestUpcomingStart(a, nowMs);
    const bStart = getEarliestUpcomingStart(b, nowMs);
    if (aStart !== bStart) return aStart - bStart;

    const aFirst = a.schedule[0]?.startTime ?? Number.MAX_SAFE_INTEGER;
    const bFirst = b.schedule[0]?.startTime ?? Number.MAX_SAFE_INTEGER;
    return aFirst - bFirst;
  });

  tournamentsCache.set(region, { data: normalized, fetchedAt: nowMs });
  return normalized;
}

export function normalizeActiveGameToLiveBracket(
  raw: RawSpectatorGame,
  bracketMatchId: string,
  team1Id: string,
  team2Id: string,
  getChamp: (id: number) => { name: string; key: string }
): LiveBracketGame {
  const bannedChampionIds = (raw.bannedChampions || [])
    .map((b) => b.championId)
    .filter((id) => typeof id === 'number' && id > 0);

  const participants: LiveBracketParticipant[] = (raw.participants || []).map((p) => {
    const champ = getChamp(p.championId);
    return {
      puuid: p.puuid || '',
      riotId: p.riotId || p.summonerName || '',
      championId: p.championId,
      championName: champ.name,
      championKey: champ.key,
      teamId: p.teamId === 200 ? 200 : 100,
    };
  });

  return {
    gameId: raw.gameId,
    bracketMatchId,
    team1Id,
    team2Id,
    gameLengthSec: Math.max(0, Math.floor(raw.gameLength ?? 0)),
    gameStartTime: raw.gameStartTime ?? 0,
    bannedChampionIds,
    participants,
  };
}

function pickLookupMember(
  team1: BracketTeam | undefined,
  team2: BracketTeam | undefined
): TeamMemberInput | null {
  const candidates = [...(team1?.members ?? []), ...(team2?.members ?? [])].filter(
    (m) => Boolean(m.gameName?.trim()) && Boolean(m.tagLine?.trim())
  );
  if (candidates.length === 0) return null;

  return candidates.find((m) => m.role?.toUpperCase() === 'CAPTAIN') ?? candidates[0];
}

export async function getLiveBracketGames(
  bracket: BracketState,
  fetchActiveGame: (region: PlatformRegion, puuid: string) => Promise<RawSpectatorGame | null>,
  resolvePuuid: (region: PlatformRegion, gameName: string, tagLine: string) => Promise<string | null>,
  getChamp: (id: number) => { name: string; key: string },
  nowMs = Date.now()
): Promise<LiveBracketGame[]> {
  const cached = liveGamesCache.get(bracket.bracketId);
  if (cached && nowMs - cached.fetchedAt < LIVE_GAMES_CACHE_TTL_MS) {
    return cached.data;
  }

  const teamMap = new Map<string, BracketTeam>();
  for (const team of bracket.teams) {
    teamMap.set(team.teamId, team);
  }

  const results: LiveBracketGame[] = [];
  const openMatches = bracket.matches.filter((m) => !m.winnerId);

  for (const match of openMatches) {
    const team1 = teamMap.get(match.team1Id);
    const team2 = teamMap.get(match.team2Id);
    const member = pickLookupMember(team1, team2);
    if (!member) continue;

    const puuid = await resolvePuuid(
      bracket.region,
      member.gameName.trim(),
      member.tagLine.trim()
    );
    if (!puuid) continue;

    const activeGame = await fetchActiveGame(bracket.region, puuid);
    if (!activeGame) continue;

    results.push(
      normalizeActiveGameToLiveBracket(
        activeGame,
        match.matchId,
        match.team1Id,
        match.team2Id,
        getChamp
      )
    );
  }

  liveGamesCache.set(bracket.bracketId, { data: results, fetchedAt: nowMs });
  return results;
}
