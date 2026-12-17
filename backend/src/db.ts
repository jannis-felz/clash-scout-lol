import fs from 'fs';
import path from 'path';
import {
  AppSettings,
  BracketState,
  CachedMatchSummary,
  CachedTimelineSummary,
  PlatformRegion,
  PlayerScoutingData,
  TeamDraftState,
} from './types';
import { isValidDiscordWebhookUrl, maskWebhookUrl } from './discordWebhook';

interface StoreSchema {
  settings: Record<string, string>;
  brackets: Record<string, { payload: BracketState; updatedAt: number }>;
  playerCache: Record<string, { payload: PlayerScoutingData; updatedAt: number }>;
  matchCache: Record<string, { payload: CachedMatchSummary; updatedAt: number }>;
  timelineCache: Record<string, { payload: CachedTimelineSummary; updatedAt: number }>;
  draftNotes: Record<string, { payload: TeamDraftState; updatedAt: number }>;
}

const MAX_PLAYER_CACHE = 150;
const MAX_MATCH_CACHE = 400;
const MAX_TIMELINE_CACHE = 150;

let activeDataDir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
let loadedPath = '';
let store: StoreSchema = createEmptyStore();
let persistTimer: NodeJS.Timeout | null = null;
let writeInFlight = false;
let dirtyAfterWrite = false;
let isDirty = false;

function createEmptyStore(): StoreSchema {
  return {
    settings: {},
    brackets: {},
    playerCache: {},
    matchCache: {},
    timelineCache: {},
    draftNotes: {},
  };
}

function getStorePath(): string {
  return path.join(activeDataDir, 'clashscout-store.json');
}

export function initDb(dataDir?: string): void {
  if (dataDir) {
    activeDataDir = dataDir;
  }
  const targetPath = getStorePath();
  if (loadedPath === targetPath) return;

  fs.mkdirSync(activeDataDir, { recursive: true });
  loadedPath = targetPath;
  isDirty = false;

  if (fs.existsSync(targetPath)) {
    try {
      const raw = fs.readFileSync(targetPath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreSchema>;
      store = {
        settings: parsed.settings || {},
        brackets: parsed.brackets || {},
        playerCache: parsed.playerCache || {},
        matchCache: parsed.matchCache || {},
        timelineCache: parsed.timelineCache || {},
        draftNotes: parsed.draftNotes || {},
      };
      return;
    } catch {
      // Corrupt store file: reset safely
    }
  }
  store = createEmptyStore();
}

function ensureInit(): void {
  if (!loadedPath) {
    initDb();
  }
}

function pruneMap<T extends { updatedAt: number }>(
  map: Record<string, T>,
  maxEntries: number
): void {
  const keys = Object.keys(map);
  if (keys.length <= maxEntries) return;
  keys.sort((a, b) => map[a].updatedAt - map[b].updatedAt);
  const toDelete = keys.length - maxEntries;
  for (let i = 0; i < toDelete; i++) {
    delete map[keys[i]];
  }
}

async function flushAsync(): Promise<void> {
  if (!loadedPath || !isDirty) return;
  if (writeInFlight) {
    dirtyAfterWrite = true;
    return;
  }
  writeInFlight = true;
  isDirty = false;
  try {
    const targetPath = getStorePath();
    const tmpPath = `${targetPath}.tmp`;
    const serialized = JSON.stringify(store);
    await fs.promises.writeFile(tmpPath, serialized, 'utf-8');
    await fs.promises.rename(tmpPath, targetPath);
  } catch {
    isDirty = true;
  } finally {
    writeInFlight = false;
    if (dirtyAfterWrite) {
      dirtyAfterWrite = false;
      void flushAsync();
    }
  }
}

function schedulePersist(): void {
  ensureInit();
  isDirty = true;
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void flushAsync();
  }, 800);
}

export function flushDbSync(): void {
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (!loadedPath || !isDirty) return;
  try {
    const targetPath = getStorePath();
    const tmpPath = `${targetPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store), 'utf-8');
    fs.renameSync(tmpPath, targetPath);
    isDirty = false;
  } catch {
    // Ignore flush error on shutdown
  }
}

function getSettingValue(key: string): string | undefined {
  ensureInit();
  return store.settings[key];
}

function setSettingValue(key: string, value: string): void {
  ensureInit();
  store.settings[key] = value;
  schedulePersist();
}

export function getEffectiveApiKey(): { key: string; source: 'ui' | 'env' | 'none' } {
  const uiKey = (getSettingValue('riot_api_key') || '').trim();
  if (uiKey) {
    return { key: uiKey, source: 'ui' };
  }
  const envKey = (process.env.RIOT_API_KEY || '').trim();
  if (envKey) {
    return { key: envKey, source: 'env' };
  }
  return { key: '', source: 'none' };
}

function maskApiKey(key: string): string {
  if (!key) return '';
  if (key.length <= 10) return '****';
  return `${key.slice(0, 8)}...${key.slice(-4)}`;
}

export function getDiscordWebhookUrl(): string {
  return (getSettingValue('discord_webhook_url') || '').trim();
}

export function getSettings(): AppSettings {
  const { key, source } = getEffectiveApiKey();
  const region =
    (getSettingValue('default_region') as PlatformRegion | undefined) ||
    (process.env.DEFAULT_REGION as PlatformRegion | undefined) ||
    'euw1';
  const ttlRaw = getSettingValue('cache_ttl_minutes');
  const ttl = ttlRaw ? Math.max(1, parseInt(ttlRaw, 10) || 15) : 15;
  const webhook = getDiscordWebhookUrl();

  return {
    defaultRegion: region,
    cacheTtlMinutes: ttl,
    hasApiKey: Boolean(key),
    apiKeyMasked: maskApiKey(key),
    apiKeySource: source,
    hasDiscordWebhook: Boolean(webhook),
    discordWebhookMasked: maskWebhookUrl(webhook),
  };
}

export function updateSettings(input: {
  riotApiKey?: string;
  defaultRegion?: PlatformRegion;
  cacheTtlMinutes?: number;
  discordWebhookUrl?: string;
}): AppSettings {
  if (typeof input.riotApiKey === 'string') {
    setSettingValue('riot_api_key', input.riotApiKey.trim());
  }
  if (typeof input.discordWebhookUrl === 'string') {
    const trimmed = input.discordWebhookUrl.trim();
    if (trimmed && !isValidDiscordWebhookUrl(trimmed)) {
      throw new Error('Invalid Discord webhook URL');
    }
    setSettingValue('discord_webhook_url', trimmed);
  }
  if (input.defaultRegion) {
    setSettingValue('default_region', input.defaultRegion);
  }
  if (typeof input.cacheTtlMinutes === 'number' && !Number.isNaN(input.cacheTtlMinutes)) {
    setSettingValue(
      'cache_ttl_minutes',
      String(Math.max(1, Math.min(1440, Math.round(input.cacheTtlMinutes))))
    );
  }
  return getSettings();
}

export function saveBracketState(id: 'live' | 'manual' | 'test_live', state: BracketState): void {
  ensureInit();
  store.brackets[id] = { payload: state, updatedAt: Date.now() };
  schedulePersist();
}

export function loadBracketState(id: 'live' | 'manual' | 'test_live'): BracketState | null {
  ensureInit();
  return store.brackets[id]?.payload || null;
}

export function makePlayerCacheKey(region: PlatformRegion, gameName: string, tagLine: string): string {
  return `${region}:${gameName.trim().toLowerCase()}#${tagLine.trim().toLowerCase()}`;
}

export function getCachedPlayer(
  region: PlatformRegion,
  gameName: string,
  tagLine: string,
  ttlMinutes: number
): PlayerScoutingData | null {
  ensureInit();
  const key = makePlayerCacheKey(region, gameName, tagLine);
  const entry = store.playerCache[key];
  if (!entry) return null;
  if (Date.now() - entry.updatedAt > ttlMinutes * 60 * 1000) {
    return null;
  }
  const parsed = entry.payload;
  if (!parsed || parsed.schemaVersion !== 3 || !Array.isArray(parsed.clashMatches)) {
    return null;
  }
  return parsed;
}

export function setCachedPlayer(
  region: PlatformRegion,
  gameName: string,
  tagLine: string,
  data: PlayerScoutingData
): void {
  ensureInit();
  const key = makePlayerCacheKey(region, gameName, tagLine);
  store.playerCache[key] = { payload: data, updatedAt: Date.now() };
  pruneMap(store.playerCache, MAX_PLAYER_CACHE);
  schedulePersist();
}

export function clearPlayerAndMatchCache(): void {
  ensureInit();
  store.playerCache = {};
  store.matchCache = {};
  store.timelineCache = {};
  schedulePersist();
}

export function getCachedMatch(matchId: string): CachedMatchSummary | null {
  ensureInit();
  const entry = store.matchCache[matchId];
  if (!entry) return null;
  const parsed = entry.payload;
  if (!parsed || parsed.schemaVersion !== 2 || !Array.isArray(parsed.teams)) {
    return null;
  }
  return parsed;
}

export function setCachedMatch(summary: CachedMatchSummary): void {
  ensureInit();
  store.matchCache[summary.matchId] = { payload: summary, updatedAt: Date.now() };
  pruneMap(store.matchCache, MAX_MATCH_CACHE);
  schedulePersist();
}

export function getCachedTimeline(matchId: string): CachedTimelineSummary | null {
  ensureInit();
  const entry = store.timelineCache[matchId];
  if (!entry) return null;
  const parsed = entry.payload;
  if (!parsed || parsed.schemaVersion !== 2 || !Array.isArray(parsed.earlyFrames)) {
    return null;
  }
  return parsed;
}

export function setCachedTimeline(summary: CachedTimelineSummary): void {
  ensureInit();
  store.timelineCache[summary.matchId] = { payload: summary, updatedAt: Date.now() };
  pruneMap(store.timelineCache, MAX_TIMELINE_CACHE);
  schedulePersist();
}

export function getTeamDraft(teamId: string): TeamDraftState {
  ensureInit();
  const entry = store.draftNotes[teamId];
  if (entry?.payload) {
    return entry.payload;
  }
  return {
    teamId,
    bans: [],
    teamNote: '',
    playerNotes: {},
    updatedAt: 0,
  };
}

export function saveTeamDraft(
  teamId: string,
  draft: Omit<TeamDraftState, 'teamId' | 'updatedAt'>
): TeamDraftState {
  ensureInit();
  const full: TeamDraftState = {
    teamId,
    bans: (draft.bans || []).slice(0, 5),
    teamNote: draft.teamNote || '',
    playerNotes: draft.playerNotes || {},
    updatedAt: Date.now(),
  };
  store.draftNotes[teamId] = { payload: full, updatedAt: full.updatedAt };
  schedulePersist();
  return full;
}
