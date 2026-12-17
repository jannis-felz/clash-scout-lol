import fs from 'fs';
import path from 'path';
import {
  AppSettings,
  BracketState,
  CachedMatchSummary,
  PlatformRegion,
  PlayerScoutingData,
  TeamDraftState,
} from './types';

interface StoreSchema {
  settings: Record<string, string>;
  brackets: Record<string, { payload: BracketState; updatedAt: number }>;
  playerCache: Record<string, { payload: PlayerScoutingData; updatedAt: number }>;
  matchCache: Record<string, { payload: CachedMatchSummary; updatedAt: number }>;
  draftNotes: Record<string, { payload: TeamDraftState; updatedAt: number }>;
}

let activeDataDir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
let loadedPath = '';
let store: StoreSchema = createEmptyStore();

function createEmptyStore(): StoreSchema {
  return {
    settings: {},
    brackets: {},
    playerCache: {},
    matchCache: {},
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

  if (fs.existsSync(targetPath)) {
    try {
      const raw = fs.readFileSync(targetPath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreSchema>;
      store = {
        settings: parsed.settings || {},
        brackets: parsed.brackets || {},
        playerCache: parsed.playerCache || {},
        matchCache: parsed.matchCache || {},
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

function persistStore(): void {
  ensureInit();
  const targetPath = getStorePath();
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store), 'utf-8');
  fs.renameSync(tmpPath, targetPath);
}

function getSettingValue(key: string): string | undefined {
  ensureInit();
  return store.settings[key];
}

function setSettingValue(key: string, value: string): void {
  ensureInit();
  store.settings[key] = value;
  persistStore();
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

export function getSettings(): AppSettings {
  const { key, source } = getEffectiveApiKey();
  const region =
    (getSettingValue('default_region') as PlatformRegion | undefined) ||
    (process.env.DEFAULT_REGION as PlatformRegion | undefined) ||
    'euw1';
  const ttlRaw = getSettingValue('cache_ttl_minutes');
  const ttl = ttlRaw ? Math.max(1, parseInt(ttlRaw, 10) || 15) : 15;

  return {
    defaultRegion: region,
    cacheTtlMinutes: ttl,
    hasApiKey: Boolean(key),
    apiKeyMasked: maskApiKey(key),
    apiKeySource: source,
  };
}

export function updateSettings(input: {
  riotApiKey?: string;
  defaultRegion?: PlatformRegion;
  cacheTtlMinutes?: number;
}): AppSettings {
  if (typeof input.riotApiKey === 'string') {
    setSettingValue('riot_api_key', input.riotApiKey.trim());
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
  persistStore();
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
  persistStore();
}

export function clearPlayerAndMatchCache(): void {
  ensureInit();
  store.playerCache = {};
  store.matchCache = {};
  persistStore();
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
  persistStore();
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
  persistStore();
  return full;
}
