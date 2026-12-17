import { FastifyInstance, FastifyReply } from 'fastify';
import fs from 'fs';
import path from 'path';
import {
  clearPlayerAndMatchCache,
  getEffectiveApiKey,
  getSettings,
  getTeamDraft,
  loadBracketState,
  saveBracketState,
  saveTeamDraft,
  updateSettings,
} from './db';
import { ensureDDragonLoaded, getAllChampions, getDDragonVersion } from './ddragon';
import { testApiKey } from './riotClient';
import { buildTestBracket, resolveManualTeam, scoutTeam } from './scoutingService';
import { BracketState, BracketTeam, LcuStatus, PlatformRegion } from './types';

let lcuStatus: LcuStatus = {
  connected: false,
  inClash: false,
  lastSeenAt: 0,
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

export async function registerRoutes(
  app: FastifyInstance,
  options?: { isDesktop?: boolean }
): Promise<void> {
  const isDesktop = Boolean(options?.isDesktop);

  app.get('/api/health', async () => {
    await ensureDDragonLoaded();
    return {
      ok: true,
      isDesktop,
      ddragonVersion: getDDragonVersion(),
      lcu: getLcuStatus(),
    };
  });

  app.get('/api/events', async (request, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    reply.raw.write(`event: lcu_status\ndata: ${JSON.stringify(getLcuStatus())}\n\n`);
    sseClients.add(reply);

    const keepAlive = setInterval(() => {
      try {
        reply.raw.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(reply);
      }
    }, 20_000);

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

  app.put('/api/settings', async (request) => {
    const body = (request.body || {}) as {
      riotApiKey?: string;
      defaultRegion?: PlatformRegion;
      cacheTtlMinutes?: number;
    };
    return updateSettings(body);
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
