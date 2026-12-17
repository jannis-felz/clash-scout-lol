import { exec } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import https from 'https';
import path from 'path';
import { promisify } from 'util';
import { handleLcuHeartbeat, handleLcuSync } from './routes';
import {
  BracketMatch,
  BracketState,
  BracketTeam,
  ClashPosition,
  LcuStatus,
  PlatformRegion,
  TeamMemberInput,
} from './types';

const execAsync = promisify(exec);
const lcuAgent = new https.Agent({
  rejectUnauthorized: false,
  keepAlive: true,
  maxSockets: 8,
});

interface LcuCredentials {
  port: number;
  token: string;
}

interface LcuSummoner {
  puuid?: string;
  summonerId?: number;
  gameName?: string;
  tagLine?: string;
  displayName?: string;
}

interface LcuClashPlayer {
  bracketId?: number;
  rosterId?: number;
  teamId?: number;
}

interface LcuBracket {
  id: number;
  tournamentId: number;
  matches: Array<{
    id: number;
    round: number;
    rosterId1: number;
    rosterId2: number;
    winnerId?: number;
    status: string;
    loserBracket?: boolean;
  }>;
}

interface LcuRoster {
  id: number;
  name: string;
  shortName: string;
  iconId: number;
  tier: number;
  members: Array<{
    puuid?: string;
    summonerId?: number;
    position?: string;
    role?: string;
  }>;
}

function readLockfile(filePath: string): LcuCredentials | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8').trim();
    const parts = raw.split(':');
    if (parts.length < 5) return null;
    const port = parseInt(parts[2], 10);
    if (Number.isNaN(port) || port <= 0) return null;
    return { port, token: parts[3] };
  } catch {
    return null;
  }
}

let lastWmicCheckAt = 0;

async function findLcuCredentials(): Promise<LcuCredentials | null> {
  const candidates = [
    'C:\\Riot Games\\League of Legends\\lockfile',
    'D:\\Riot Games\\League of Legends\\lockfile',
    'E:\\Riot Games\\League of Legends\\lockfile',
    'F:\\Riot Games\\League of Legends\\lockfile',
  ];
  if (process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, 'Riot Games', 'League of Legends', 'lockfile'));
  }
  if (process.env.ProgramFiles) {
    candidates.push(path.join(process.env.ProgramFiles, 'Riot Games', 'League of Legends', 'lockfile'));
  }

  for (const p of candidates) {
    const creds = readLockfile(p);
    if (creds) return creds;
  }

  // Only check Windows process list at most once every 20s when lockfile is absent
  if (process.platform === 'win32' && Date.now() - lastWmicCheckAt >= 20_000) {
    lastWmicCheckAt = Date.now();
    try {
      const { stdout: taskOut } = await execAsync(
        'tasklist /FI "IMAGENAME eq LeagueClientUx.exe" /NH',
        { timeout: 1500 }
      );
      if (!taskOut.includes('LeagueClientUx.exe')) {
        return null;
      }
      const { stdout } = await execAsync(
        'powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \\"name=\'LeagueClientUx.exe\'\\" | Select-Object -ExpandProperty CommandLine"',
        { timeout: 3500 }
      );
      const portMatch = stdout.match(/--app-port=(\d+)/);
      const tokenMatch = stdout.match(/--remoting-auth-token=([A-Za-z0-9_\-]+)/);
      if (portMatch && tokenMatch) {
        const port = parseInt(portMatch[1], 10);
        if (!Number.isNaN(port) && port > 0) {
          return { port, token: tokenMatch[1] };
        }
      }
    } catch {
      // LeagueClientUx.exe not running
    }
  }

  return null;
}

function lcuGet<T>(creds: LcuCredentials, apiPath: string): Promise<{ status: number; data: T | null }> {
  return new Promise((resolve) => {
    const auth = Buffer.from(`riot:${creds.token}`).toString('base64');
    const req = https.request(
      {
        hostname: '127.0.0.1',
        port: creds.port,
        path: apiPath,
        method: 'GET',
        agent: lcuAgent,
        timeout: 4000,
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: 'application/json',
        },
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          const status = res.statusCode || 0;
          if (status >= 200 && status < 300 && body) {
            try {
              resolve({ status, data: JSON.parse(body) as T });
              return;
            } catch {
              resolve({ status, data: null });
              return;
            }
          }
          resolve({ status, data: null });
        });
      }
    );

    req.on('error', () => resolve({ status: 0, data: null }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 0, data: null });
    });
    req.end();
  });
}

function normalizeRegion(raw?: string): PlatformRegion {
  const r = (raw || '').toLowerCase().trim();
  switch (r) {
    case 'euw':
    case 'euw1':
      return 'euw1';
    case 'eune':
    case 'eun1':
      return 'eun1';
    case 'na':
    case 'na1':
      return 'na1';
    case 'kr':
      return 'kr';
    case 'tr':
    case 'tr1':
      return 'tr1';
    case 'br':
    case 'br1':
      return 'br1';
    case 'lan':
    case 'la1':
      return 'la1';
    case 'las':
    case 'la2':
      return 'la2';
    case 'oce':
    case 'oc1':
      return 'oc1';
    case 'jp':
    case 'jp1':
      return 'jp1';
    case 'ru':
      return 'ru';
    default:
      return 'euw1';
  }
}

function normalizePosition(pos?: string): ClashPosition {
  const p = (pos || '').toUpperCase().trim();
  if (
    p === 'TOP' ||
    p === 'JUNGLE' ||
    p === 'MIDDLE' ||
    p === 'BOTTOM' ||
    p === 'UTILITY' ||
    p === 'FILL' ||
    p === 'UNSELECTED'
  ) {
    return p;
  }
  if (p === 'MID') return 'MIDDLE';
  if (p === 'ADC' || p === 'BOT') return 'BOTTOM';
  if (p === 'SUPPORT' || p === 'SUP') return 'UTILITY';
  return 'UNSELECTED';
}

function formatRiotId(s: LcuSummoner): string {
  if (s.gameName && s.tagLine) return `${s.gameName}#${s.tagLine}`;
  return s.gameName || s.displayName || '';
}

const summonerMemo = new Map<string, LcuSummoner>();

async function resolveMemberSummoner(
  creds: LcuCredentials,
  puuid?: string,
  summonerId?: number
): Promise<LcuSummoner | null> {
  const cacheKey = puuid ? `p:${puuid}` : summonerId ? `s:${summonerId}` : '';
  if (cacheKey) {
    const hit = summonerMemo.get(cacheKey);
    if (hit) return hit;
  }

  if (puuid) {
    const res = await lcuGet<LcuSummoner>(creds, `/lol-summoner/v2/summoners/puuid/${puuid}`);
    if (res.data) {
      summonerMemo.set(`p:${puuid}`, res.data);
      return res.data;
    }
  }
  if (summonerId && summonerId > 0) {
    const res = await lcuGet<LcuSummoner>(creds, `/lol-summoner/v1/summoners/${summonerId}`);
    if (res.data) {
      summonerMemo.set(`s:${summonerId}`, res.data);
      return res.data;
    }
  }
  return null;
}

export function startLcuWatcher(onStatusChange?: (status: LcuStatus) => void): () => void {
  let stopped = false;
  let lastSyncHash = '';
  let lastHeartbeatAt = 0;
  let lastStateSig = '';

  const emitHeartbeat = (status: Partial<LcuStatus>) => {
    const sig = `${Boolean(status.connected)}|${status.currentSummoner || ''}|${status.region || ''}|${Boolean(
      status.inClash
    )}`;
    const now = Date.now();
    if (sig !== lastStateSig || now - lastHeartbeatAt >= 15_000) {
      lastStateSig = sig;
      lastHeartbeatAt = now;
      const next = handleLcuHeartbeat(status);
      onStatusChange?.(next);
    }
  };

  const tick = async () => {
    if (stopped) return;

    const creds = await findLcuCredentials();
    if (!creds) {
      emitHeartbeat({ connected: false, inClash: false });
      return;
    }

    const [sumRes, regRes, clashPlayerRes] = await Promise.all([
      lcuGet<LcuSummoner>(creds, '/lol-summoner/v1/current-summoner'),
      lcuGet<{ region?: string }>(creds, '/riotclient/region-locale'),
      lcuGet<LcuClashPlayer>(creds, '/lol-clash/v1/player'),
    ]);

    if (!sumRes.data) return;

    const region = normalizeRegion(regRes.data?.region);
    const fullName = formatRiotId(sumRes.data);
    const bracketId = clashPlayerRes.data?.bracketId || 0;
    const inClash = bracketId > 0;

    emitHeartbeat({
      connected: true,
      currentSummoner: fullName,
      region,
      inClash,
    });

    if (!inClash) return;

    const bracketRes = await lcuGet<LcuBracket>(creds, `/lol-clash/v1/bracket/${bracketId}`);
    const bracket = bracketRes.data;
    if (!bracket) return;

    const myRosterId = clashPlayerRes.data?.rosterId || clashPlayerRes.data?.teamId || 0;
    const rosterIds = new Set<number>();
    if (myRosterId > 0) rosterIds.add(myRosterId);
    for (const m of bracket.matches || []) {
      if (m.rosterId1 > 0) rosterIds.add(m.rosterId1);
      if (m.rosterId2 > 0) rosterIds.add(m.rosterId2);
    }

    let nextOpponentId = 0;
    for (const m of bracket.matches || []) {
      if (m.winnerId) continue;
      if (m.rosterId1 === myRosterId && m.rosterId2 > 0) {
        nextOpponentId = m.rosterId2;
        break;
      }
      if (m.rosterId2 === myRosterId && m.rosterId1 > 0) {
        nextOpponentId = m.rosterId1;
        break;
      }
    }

    const teamsRaw = await Promise.all(
      Array.from(rosterIds).map(async (rId) => {
        const rosterRes = await lcuGet<LcuRoster>(creds, `/lol-clash/v1/roster/${rId}`);
        const roster = rosterRes.data;
        if (!roster) return null;

        const members: TeamMemberInput[] = await Promise.all(
          (roster.members || []).map(async (mem) => {
            const s = await resolveMemberSummoner(creds, mem.puuid, mem.summonerId);
            return {
              gameName: s?.gameName || s?.displayName || '',
              tagLine: s?.tagLine || '',
              position: normalizePosition(mem.position),
              role: mem.role || 'MEMBER',
              summonerId: mem.summonerId ? String(mem.summonerId) : undefined,
            };
          })
        );

        return {
          teamId: String(roster.id),
          name: roster.name,
          shortName: roster.shortName,
          iconId: roster.iconId,
          tier: roster.tier,
          isOwnTeam: rId === myRosterId,
          isNextOpponent: rId === nextOpponentId,
          members,
        } satisfies BracketTeam;
      })
    );

    const teams = teamsRaw.filter((t): t is BracketTeam => Boolean(t));

    const matches: BracketMatch[] = (bracket.matches || []).map((m) => ({
      matchId: String(m.id),
      round: m.round,
      team1Id: String(m.rosterId1),
      team2Id: String(m.rosterId2),
      winnerId: m.winnerId ? String(m.winnerId) : undefined,
      status: m.status,
      loserBracket: m.loserBracket,
    }));

    const payload: BracketState = {
      bracketId: String(bracket.id),
      tournamentId: String(bracket.tournamentId),
      tournamentName: `Clash Bracket #${bracket.id}`,
      region,
      myTeamId: myRosterId > 0 ? String(myRosterId) : undefined,
      nextOpponentTeamId: nextOpponentId > 0 ? String(nextOpponentId) : undefined,
      currentSummoner: fullName,
      teams,
      matches,
      updatedAt: 0,
    };

    const hash = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    if (hash !== lastSyncHash) {
      lastSyncHash = hash;
      const status = handleLcuSync(payload);
      onStatusChange?.(status);
    }
  };

  void tick();
  const timer = setInterval(() => {
    void tick();
  }, 5000);

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
