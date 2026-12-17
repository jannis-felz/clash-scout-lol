import { FastifyInstance, FastifyReply } from 'fastify';
import fs from 'fs';
import path from 'path';
import {
  getCachedClashTournaments,
  getLiveBracketGames,
} from './clashLiveTracker';
import {
  clearPlayerAndMatchCache,
  getCachedPlayer,
  getDiscordWebhookUrl,
  getEffectiveApiKey,
  getSettings,
  getTeamDraft,
  loadBracketState,
  saveBracketState,
  saveTeamDraft,
  updateSettings,
} from './db';
import { ensureDDragonLoaded, getAllChampions, getChampionById, getDDragonVersion } from './ddragon';
import { buildDiscordScoutingEmbed, sendDiscordWebhook } from './discordWebhook';
import {
  getAccountByRiotId,
  getActiveGameByPuuid,
  getApiKeyHealth,
  getClashTournaments,
  markApiKeyStatusReset,
  setApiKeyStatusListener,
  testApiKey,
} from './riotClient';
import { buildTestBracket, resolveManualTeam, scoutTeam } from './scoutingService';
import {
  BracketState,
  BracketTeam,
  ChampSelectState,
  LcuStatus,
  PlatformRegion,
  TeamDraftState,
  TeamScoutingResult,
} from './types';

let lcuStatus: LcuStatus = {
  connected: false,
  inClash: false,
  lastSeenAt: 0,
};

let champSelectState: ChampSelectState = {
  active: false,
  phase: 'NONE',
  timeLeftMs: 0,
  myTeamBans: [],
  theirTeamBans: [],
  myTeamPicks: [],
  theirTeamPicks: [],
  updatedAt: 0,
};

const sseClients = new Set<FastifyReply>();

function broadcastSse(event: string, data: unknown): void {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const reply of sseClients) {
    try {
      reply.raw.write(payload);
    } catch {
      sseClients.delete(reply);
    }
  }
}

export function getLcuStatus(): LcuStatus {
  const isFresh = Date.now() - lcuStatus.lastSeenAt < 35_000;
  return {
    ...lcuStatus,
    connected: lcuStatus.connected && isFresh,
  };
}

export function handleLcuHeartbeat(body: Partial<LcuStatus>): LcuStatus {
  lcuStatus = {
    connected: Boolean(body.connected),
    currentSummoner: body.currentSummoner,
    region: body.region,
    inClash: Boolean(body.inClash),
    lastSeenAt: Date.now(),
  };
  broadcastSse('lcu_status', lcuStatus);
  return lcuStatus;
}

export function handleLcuSync(payload: BracketState): LcuStatus {
  const normalized: BracketState = {
    ...payload,
    updatedAt: Date.now(),
  };
  saveBracketState('live', normalized);

  lcuStatus = {
    connected: true,
    currentSummoner: normalized.currentSummoner,
    region: normalized.region,
    inClash: true,
    lastSeenAt: Date.now(),
  };
  broadcastSse('lcu_status', lcuStatus);
  broadcastSse('bracket_updated', normalized);

  const { key } = getEffectiveApiKey();
  if (key && normalized.nextOpponentTeamId) {
    const opp = normalized.teams.find((t) => t.teamId === normalized.nextOpponentTeamId);
    if (opp) {
      void scoutTeam(opp, normalized.region, false).catch(() => {});
    }
  }

  return lcuStatus;
}

export function getChampSelectState(): ChampSelectState {
  return champSelectState;
}

export function handleChampSelectUpdate(state: ChampSelectState): ChampSelectState {
  champSelectState = state;
  broadcastSse('champ_select_updated', champSelectState);
  return champSelectState;
}

export async function registerRoutes(
  app: FastifyInstance,
  options?: { isDesktop?: boolean; appVersion?: string }
): Promise<void> {
  const isDesktop = Boolean(options?.isDesktop);
  let fallbackVersion = '1.1.0';
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const pkg = require('../package.json') as { version?: string };
    if (pkg?.version) fallbackVersion = pkg.version;
  } catch {
    // Use fallback version
  }
  const appVersion = options?.appVersion || fallbackVersion;

  setApiKeyStatusListener((health) => {
    broadcastSse('api_key_status', health);
  });

  app.get('/api/health', async () => {
    await ensureDDragonLoaded();
    const keyHealth = getApiKeyHealth();
    return {
      ok: true,
      isDesktop,
      appVersion,
      ddragonVersion: getDDragonVersion(),
      lcu: getLcuStatus(),
      apiKeyStatus: keyHealth.status,
      apiKeyErrorMessage: keyHealth.errorMessage,
    };
  });

  app.get('/api/events', async (request, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    reply.raw.write(`event: lcu_status\ndata: ${JSON.stringify(getLcuStatus())}\n\n`);
    reply.raw.write(`event: api_key_status\ndata: ${JSON.stringify(getApiKeyHealth())}\n\n`);
    reply.raw.write(`event: champ_select_updated\ndata: ${JSON.stringify(getChampSelectState())}\n\n`);
    sseClients.add(reply);

    const keepAlive = setInterval(() => {
      try {
        reply.raw.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(reply);
      }
    }, 60_000);

    request.raw.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(reply);
    });
  });

  app.post('/api/lcu/heartbeat', async (request) => {
    const body = (request.body || {}) as Partial<LcuStatus>;
    handleLcuHeartbeat(body);
    return { ok: true };
  });

  app.post('/api/lcu/sync', async (request) => {
    const payload = request.body as BracketState;
    if (!payload || !Array.isArray(payload.teams)) {
      return { ok: false, error: 'Invalid bracket payload' };
    }
    handleLcuSync(payload);
    return { ok: true };
  });

  app.get('/api/bracket', async (request) => {
    const query = (request.query || {}) as { mode?: string; refresh?: string };
    if (query.mode === 'demo') {
      const bracket = await buildTestBracket(lcuStatus, query.refresh === '1');
      return { bracket, mode: 'demo' };
    }
    const live = loadBracketState('live');
    return { bracket: live, mode: 'live' };
  });

  app.post('/api/scout/team', async (request, reply) => {
    const body = (request.body || {}) as {
      team?: BracketTeam;
      region?: PlatformRegion;
      forceRefresh?: boolean;
    };
    if (!body.team || !Array.isArray(body.team.members)) {
      return reply.code(400).send({ error: 'Team payload required' });
    }
    try {
      const result = await scoutTeam(body.team, body.region, Boolean(body.forceRefresh));
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Scouting failed';
      return reply.code(500).send({ error: msg });
    }
  });

  app.post('/api/scout/manual', async (request, reply) => {
    const body = (request.body || {}) as {
      players?: string[];
      region?: PlatformRegion;
      expandClashTeam?: boolean;
    };
    const settings = getSettings();
    const region = body.region || settings.defaultRegion;
    if (!Array.isArray(body.players) || body.players.length === 0) {
      return reply.code(400).send({ error: 'At least one Riot ID (Name#Tag) is required' });
    }
    try {
      const team = await resolveManualTeam(
        body.players,
        region,
        body.expandClashTeam !== false
      );
      const scouting = await scoutTeam(team, region, false);
      return { team, scouting };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Manual lookup failed';
      return reply.code(400).send({ error: msg });
    }
  });

  app.get('/api/draft/:teamId', async (request) => {
    const { teamId } = request.params as { teamId: string };
    return getTeamDraft(teamId);
  });

  app.put('/api/draft/:teamId', async (request) => {
    const { teamId } = request.params as { teamId: string };
    const body = (request.body || {}) as {
      bans?: Array<{
        priority: number;
        championName: string;
        championKey: string;
        targetPlayer?: string;
        reason?: string;
      }>;
      teamNote?: string;
      playerNotes?: Record<string, string>;
    };
    return saveTeamDraft(teamId, {
      bans: body.bans || [],
      teamNote: body.teamNote || '',
      playerNotes: body.playerNotes || {},
    });
  });

  app.get('/api/settings', async () => {
    return getSettings();
  });

  app.put('/api/settings', async (request, reply) => {
    const body = (request.body || {}) as {
      riotApiKey?: string;
      defaultRegion?: PlatformRegion;
      cacheTtlMinutes?: number;
      discordWebhookUrl?: string;
    };
    try {
      const updated = updateSettings(body);
      if (typeof body.riotApiKey === 'string') {
        markApiKeyStatusReset();
      }
      return updated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid settings';
      return reply.code(400).send({ error: msg });
    }
  });

  app.post('/api/discord/webhook', async (request, reply) => {
    const webhookUrl = getDiscordWebhookUrl();
    if (!webhookUrl) {
      return reply.code(400).send({ error: 'No Discord webhook URL configured' });
    }

    const body = (request.body || {}) as {
      team?: BracketTeam;
      scouting?: TeamScoutingResult | null;
      draft?: TeamDraftState | null;
      region?: PlatformRegion;
      lang?: 'en' | 'de';
    };
    if (!body.team || !Array.isArray(body.team.members)) {
      return reply.code(400).send({ error: 'Team payload required' });
    }

    const settings = getSettings();
    const embedPayload = buildDiscordScoutingEmbed({
      team: body.team,
      scouting: body.scouting || null,
      draft: body.draft || null,
      region: body.region || settings.defaultRegion,
      lang: body.lang === 'de' ? 'de' : 'en',
    });

    const result = await sendDiscordWebhook(webhookUrl, embedPayload);
    if (!result.ok) {
      return reply.code(502).send({ error: result.error || 'Failed to send Discord webhook' });
    }
    return { ok: true };
  });

  app.get('/api/clash/tournaments', async (request) => {
    const query = (request.query || {}) as { region?: PlatformRegion };
    const settings = getSettings();
    const region = query.region || settings.defaultRegion;
    const { key } = getEffectiveApiKey();
    if (!key) {
      return { tournaments: [], hasApiKey: false };
    }
    try {
      const tournaments = await getCachedClashTournaments(region, getClashTournaments);
      return { tournaments, hasApiKey: true };
    } catch {
      return { tournaments: [], hasApiKey: true };
    }
  });

  app.get('/api/bracket/live-games', async () => {
    const { key } = getEffectiveApiKey();
    const liveBracket = loadBracketState('live');
    if (!key || !liveBracket) {
      return { liveGames: [] };
    }
    await ensureDDragonLoaded();
    try {
      const liveGames = await getLiveBracketGames(
        liveBracket,
        getActiveGameByPuuid,
        async (region, gameName, tagLine) => {
          const cached = getCachedPlayer(region, gameName, tagLine, 60);
          if (cached?.puuid) return cached.puuid;
          const acc = await getAccountByRiotId(region, gameName, tagLine).catch(() => null);
          return acc?.puuid || null;
        },
        (id) => getChampionById(id)
      );
      return { liveGames };
    } catch {
      return { liveGames: [] };
    }
  });

  app.get('/api/lcu/champ-select', async () => {
    return getChampSelectState();
  });

  app.post('/api/settings/test-key', async (request) => {
    const body = (request.body || {}) as {
      riotApiKey?: string;
      region?: PlatformRegion;
    };
    const settings = getSettings();
    const key = body.riotApiKey?.trim() || getEffectiveApiKey().key;
    const region = body.region || settings.defaultRegion;
    return testApiKey(key, region);
  });

  app.post('/api/cache/clear', async () => {
    clearPlayerAndMatchCache();
    return { ok: true };
  });

  app.get('/api/ddragon/champions', async () => {
    await ensureDDragonLoaded();
    return {
      version: getDDragonVersion(),
      champions: getAllChampions(),
    };
  });

  app.get('/api/connector/download', async (_request, reply) => {
    const primaryPath = path.join(process.cwd(), 'downloads', 'ClashScout.exe');
    const fallbackPath = path.join(process.cwd(), 'downloads', 'clash-connector.exe');
    const filePath = fs.existsSync(primaryPath) ? primaryPath : fallbackPath;
    if (!fs.existsSync(filePath)) {
      return reply.code(404).send({
        error: 'ClashScout.exe is built as a standalone desktop app via build-desktop.bat.',
      });
    }
    reply.header('Content-Type', 'application/octet-stream');
    reply.header('Content-Disposition', 'attachment; filename="ClashScout.exe"');
    return reply.send(fs.createReadStream(filePath));
  });
}
