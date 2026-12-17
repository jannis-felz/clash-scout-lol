import { RawSpectatorGame } from './clashLiveTracker';
import { getEffectiveApiKey } from './db';
import { RawRiotTimelineDto } from './timelineAnalyzer';
import { ApiKeyHealthStatus, ClashTournamentInfo, PlatformRegion } from './types';

export type RegionalRouting = 'europe' | 'americas' | 'asia' | 'sea';

export function getRegionalRouting(platform: PlatformRegion): RegionalRouting {
  switch (platform) {
    case 'euw1':
    case 'eun1':
    case 'tr1':
    case 'ru':
      return 'europe';
    case 'na1':
    case 'br1':
    case 'la1':
    case 'la2':
      return 'americas';
    case 'kr':
    case 'jp1':
      return 'asia';
    case 'oc1':
      return 'sea';
    default:
      return 'europe';
  }
}

export class RiotApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const MAX_PER_SECOND = 18;
const MAX_PER_TWO_MINUTES = 92;

class RiotRateLimiter {
  private timestamps: number[] = [];
  private queue: Promise<void> = Promise.resolve();

  async acquire(): Promise<void> {
    let release!: () => void;
    const prev = this.queue;
    this.queue = new Promise<void>((res) => {
      release = res;
    });
    await prev;

    try {
      while (true) {
        const now = Date.now();
        this.timestamps = this.timestamps.filter((t) => now - t < 120_000);

        const lastSecondCount = this.timestamps.filter((t) => now - t < 1000).length;
        const twoMinCount = this.timestamps.length;

        if (lastSecondCount < MAX_PER_SECOND && twoMinCount < MAX_PER_TWO_MINUTES) {
          this.timestamps.push(now);
          return;
        }

        let waitMs = 150;
        if (lastSecondCount >= MAX_PER_SECOND) {
          const oldestInSec = this.timestamps.find((t) => now - t < 1000) ?? now;
          waitMs = Math.max(waitMs, 1020 - (now - oldestInSec));
        }
        if (twoMinCount >= MAX_PER_TWO_MINUTES) {
          const oldest = this.timestamps[0] ?? now;
          waitMs = Math.max(waitMs, 120_100 - (now - oldest));
        }
        await sleep(Math.min(waitMs, 5000));
      }
    } finally {
      release();
    }
  }
}

const limiter = new RiotRateLimiter();

let apiKeyHealthStatus: ApiKeyHealthStatus = 'ok';
let apiKeyErrorMessage: string | undefined;
let apiKeyStatusListener: ((status: { status: ApiKeyHealthStatus; errorMessage?: string }) => void) | null =
  null;

export function setApiKeyStatusListener(
  listener: ((status: { status: ApiKeyHealthStatus; errorMessage?: string }) => void) | null
): void {
  apiKeyStatusListener = listener;
}

export function getApiKeyHealth(): { status: ApiKeyHealthStatus; errorMessage?: string } {
  const { key } = getEffectiveApiKey();
  if (!key) {
    return { status: 'missing' };
  }
  return {
    status: apiKeyHealthStatus,
    errorMessage: apiKeyErrorMessage,
  };
}

export function markApiKeyStatusReset(): void {
  const changed = apiKeyHealthStatus !== 'ok' || apiKeyErrorMessage !== undefined;
  apiKeyHealthStatus = 'ok';
  apiKeyErrorMessage = undefined;
  if (changed) {
    apiKeyStatusListener?.(getApiKeyHealth());
  }
}

function markApiKeyExpired(message: string): void {
  const changed = apiKeyHealthStatus !== 'expired' || apiKeyErrorMessage !== message;
  apiKeyHealthStatus = 'expired';
  apiKeyErrorMessage = message;
  if (changed) {
    apiKeyStatusListener?.(getApiKeyHealth());
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function riotFetch<T>(url: string, overrideKey?: string): Promise<T> {
  const apiKey = overrideKey ?? getEffectiveApiKey().key;
  if (!apiKey) {
    throw new RiotApiError(401, 'No Riot API key configured');
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    await limiter.acquire();
    const resp = await fetch(url, {
      headers: {
        'X-Riot-Token': apiKey,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (resp.status === 429) {
      const retryAfterSec = parseInt(resp.headers.get('Retry-After') || '2', 10);
      await sleep((Number.isNaN(retryAfterSec) ? 2 : retryAfterSec) * 1000 + 150);
      continue;
    }

    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      const msg = text || `Riot API HTTP ${resp.status}`;
      if (!overrideKey && (resp.status === 401 || resp.status === 403)) {
        markApiKeyExpired(msg);
      }
      throw new RiotApiError(resp.status, msg);
    }

    if (!overrideKey) {
      markApiKeyStatusReset();
    }
    return (await resp.json()) as T;
  }

  throw new RiotApiError(429, 'Riot API rate limit exceeded after retries');
}

export interface RiotAccountDto {
  puuid: string;
  gameName: string;
  tagLine: string;
}

export interface RiotSummonerDto {
  id?: string;
  puuid: string;
  profileIconId: number;
  summonerLevel: number;
}

export interface RiotLeagueEntryDto {
  queueType: string;
  tier: string;
  rank: string;
  leaguePoints: number;
  wins: number;
  losses: number;
  hotStreak: boolean;
  puuid?: string;
  summonerId?: string;
}

export interface RiotMasteryDto {
  championId: number;
  championLevel: number;
  championPoints: number;
}

export interface RiotClashPlayerDto {
  summonerId?: string;
  puuid?: string;
  teamId: string;
  position: string;
  role: string;
}

export interface RiotClashTeamDto {
  id: string;
  tournamentId: number;
  name: string;
  iconId: number;
  tier: number;
  captain: string;
  abbreviation: string;
  players: RiotClashPlayerDto[];
}

export interface RiotMatchDto {
  metadata: {
    matchId: string;
  };
  info: {
    queueId: number;
    gameCreation: number;
    gameDuration: number;
    teams?: Array<{
      teamId: number;
      win: boolean;
      objectives?: {
        baron?: { kills: number };
        dragon?: { kills: number };
        tower?: { kills: number };
        riftHerald?: { kills: number };
      };
    }>;
    participants: Array<{
      puuid: string;
      riotIdGameName?: string;
      riotIdTagline?: string;
      summonerName?: string;
      teamId: number;
      teamPosition: string;
      championId: number;
      championName: string;
      champLevel: number;
      win: boolean;
      kills: number;
      deaths: number;
      assists: number;
      totalMinionsKilled: number;
      neutralMinionsKilled: number;
      goldEarned: number;
      totalDamageDealtToChampions: number;
      visionScore: number;
      wardsPlaced?: number;
      visionWardsBoughtInGame?: number;
      item0: number;
      item1: number;
      item2: number;
      item3: number;
      item4: number;
      item5: number;
      item6: number;
      summoner1Id: number;
      summoner2Id: number;
      perks?: {
        styles?: Array<{
          description: string;
          style: number;
          selections: Array<{ perk: number }>;
        }>;
      };
    }>;
  };
}

export async function getAccountByRiotId(
  region: PlatformRegion,
  gameName: string,
  tagLine: string
): Promise<RiotAccountDto> {
  const routing = getRegionalRouting(region);
  return riotFetch<RiotAccountDto>(
    `https://${routing}.api.riotgames.com/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(
      gameName
    )}/${encodeURIComponent(tagLine)}`
  );
}

export async function getAccountByPuuid(
  region: PlatformRegion,
  puuid: string
): Promise<RiotAccountDto> {
  const routing = getRegionalRouting(region);
  return riotFetch<RiotAccountDto>(
    `https://${routing}.api.riotgames.com/riot/account/v1/accounts/by-puuid/${encodeURIComponent(puuid)}`
  );
}

export async function getSummonerByPuuid(
  region: PlatformRegion,
  puuid: string
): Promise<RiotSummonerDto> {
  return riotFetch<RiotSummonerDto>(
    `https://${region}.api.riotgames.com/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`
  );
}

export async function getSummonerById(
  region: PlatformRegion,
  summonerId: string
): Promise<RiotSummonerDto> {
  return riotFetch<RiotSummonerDto>(
    `https://${region}.api.riotgames.com/lol/summoner/v4/summoners/${encodeURIComponent(summonerId)}`
  );
}

export async function getLeagueEntriesByPuuid(
  region: PlatformRegion,
  puuid: string
): Promise<RiotLeagueEntryDto[]> {
  return riotFetch<RiotLeagueEntryDto[]>(
    `https://${region}.api.riotgames.com/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`
  );
}

export async function getLeagueEntriesByTier(
  region: PlatformRegion,
  tier: string,
  division: string,
  page = 1
): Promise<RiotLeagueEntryDto[]> {
  return riotFetch<RiotLeagueEntryDto[]>(
    `https://${region}.api.riotgames.com/lol/league/v4/entries/RANKED_SOLO_5x5/${encodeURIComponent(
      tier
    )}/${encodeURIComponent(division)}?page=${page}`
  );
}

export async function getTopMasteriesByPuuid(
  region: PlatformRegion,
  puuid: string,
  count = 5
): Promise<RiotMasteryDto[]> {
  return riotFetch<RiotMasteryDto[]>(
    `https://${region}.api.riotgames.com/lol/champion-mastery/v4/champion-masteries/by-puuid/${encodeURIComponent(
      puuid
    )}/top?count=${count}`
  );
}

export async function getClashPlayersByPuuid(
  region: PlatformRegion,
  puuid: string
): Promise<RiotClashPlayerDto[]> {
  return riotFetch<RiotClashPlayerDto[]>(
    `https://${region}.api.riotgames.com/lol/clash/v1/players/by-puuid/${encodeURIComponent(puuid)}`
  );
}

export async function getClashTeamById(
  region: PlatformRegion,
  teamId: string
): Promise<RiotClashTeamDto> {
  return riotFetch<RiotClashTeamDto>(
    `https://${region}.api.riotgames.com/lol/clash/v1/teams/${encodeURIComponent(teamId)}`
  );
}

export async function getMatchIdsByPuuid(
  region: PlatformRegion,
  puuid: string,
  count = 18,
  queue?: number
): Promise<string[]> {
  const routing = getRegionalRouting(region);
  const params = new URLSearchParams({ count: String(count) });
  if (typeof queue === 'number') {
    params.set('queue', String(queue));
  }
  return riotFetch<string[]>(
    `https://${routing}.api.riotgames.com/lol/match/v5/matches/by-puuid/${encodeURIComponent(
      puuid
    )}/ids?${params.toString()}`
  );
}

export async function getMatchById(
  region: PlatformRegion,
  matchId: string
): Promise<RiotMatchDto> {
  const routing = getRegionalRouting(region);
  return riotFetch<RiotMatchDto>(
    `https://${routing}.api.riotgames.com/lol/match/v5/matches/${encodeURIComponent(matchId)}`
  );
}

export async function getMatchTimelineById(
  region: PlatformRegion,
  matchId: string
): Promise<RawRiotTimelineDto> {
  const routing = getRegionalRouting(region);
  return riotFetch<RawRiotTimelineDto>(
    `https://${routing}.api.riotgames.com/lol/match/v5/matches/${encodeURIComponent(matchId)}/timeline`
  );
}

export async function getClashTournaments(
  region: PlatformRegion
): Promise<ClashTournamentInfo[]> {
  return riotFetch<ClashTournamentInfo[]>(
    `https://${region}.api.riotgames.com/lol/clash/v1/tournaments`
  );
}

export async function getActiveGameByPuuid(
  region: PlatformRegion,
  puuid: string
): Promise<RawSpectatorGame | null> {
  try {
    return await riotFetch<RawSpectatorGame>(
      `https://${region}.api.riotgames.com/lol/spectator/v5/active-games/by-summoner/${encodeURIComponent(
        puuid
      )}`
    );
  } catch (err) {
    if (err instanceof RiotApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function testApiKey(
  apiKey: string,
  region: PlatformRegion
): Promise<{ valid: boolean; status: number; message: string }> {
  if (!apiKey.trim()) {
    return { valid: false, status: 400, message: 'API key is empty' };
  }
  try {
    await riotFetch<unknown[]>(
      `https://${region}.api.riotgames.com/lol/clash/v1/tournaments`,
      apiKey.trim()
    );
    markApiKeyStatusReset();
    return { valid: true, status: 200, message: 'Riot API key is valid' };
  } catch (err) {
    if (err instanceof RiotApiError) {
      return { valid: false, status: err.status, message: err.message };
    }
    return {
      valid: false,
      status: 500,
      message: err instanceof Error ? err.message : 'Unknown error',
    };
  }
}
