import {
  ApiKeyHealthStatus,
  AppSettings,
  BracketState,
  BracketTeam,
  ChampionMeta,
  ChampSelectState,
  ClashTournamentInfo,
  LcuStatus,
  LiveBracketGame,
  PlatformRegion,
  TeamDraftState,
  TeamScoutingResult,
} from './types';

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${resp.status})`);
  }
  return data as T;
}

export function fetchHealth(): Promise<{
  ok: boolean;
  isDesktop?: boolean;
  appVersion?: string;
  ddragonVersion: string;
  lcu: LcuStatus;
  apiKeyStatus?: ApiKeyHealthStatus;
  apiKeyErrorMessage?: string;
}> {
  return apiFetch('/api/health');
}

export function fetchBracket(
  mode: 'live' | 'demo',
  refresh = false
): Promise<{ bracket: BracketState | null; mode: string }> {
  return apiFetch(`/api/bracket?mode=${mode}${refresh ? '&refresh=1' : ''}`);
}

export function scoutTeamApi(
  team: BracketTeam,
  region?: PlatformRegion,
  forceRefresh = false
): Promise<TeamScoutingResult> {
  return apiFetch('/api/scout/team', {
    method: 'POST',
    body: JSON.stringify({ team, region, forceRefresh }),
  });
}

export function scoutManualApi(
  players: string[],
  region?: PlatformRegion,
  expandClashTeam = true
): Promise<{ team: BracketTeam; scouting: TeamScoutingResult }> {
  return apiFetch('/api/scout/manual', {
    method: 'POST',
    body: JSON.stringify({ players, region, expandClashTeam }),
  });
}

export function fetchTeamDraft(teamId: string): Promise<TeamDraftState> {
  return apiFetch(`/api/draft/${encodeURIComponent(teamId)}`);
}

export function saveTeamDraftApi(
  teamId: string,
  draft: Omit<TeamDraftState, 'teamId' | 'updatedAt'>
): Promise<TeamDraftState> {
  return apiFetch(`/api/draft/${encodeURIComponent(teamId)}`, {
    method: 'PUT',
    body: JSON.stringify(draft),
  });
}

export function fetchSettings(): Promise<AppSettings> {
  return apiFetch('/api/settings');
}

export function updateSettingsApi(input: {
  riotApiKey?: string;
  defaultRegion?: PlatformRegion;
  cacheTtlMinutes?: number;
  discordWebhookUrl?: string;
}): Promise<AppSettings> {
  return apiFetch('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function postDiscordWebhookApi(input: {
  team: BracketTeam;
  scouting: TeamScoutingResult | null;
  draft: TeamDraftState | null;
  region: PlatformRegion;
  lang: 'en' | 'de';
}): Promise<{ ok: boolean }> {
  return apiFetch('/api/discord/webhook', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function fetchClashTournaments(
  region?: PlatformRegion
): Promise<{ tournaments: ClashTournamentInfo[]; hasApiKey: boolean }> {
  const qs = region ? `?region=${encodeURIComponent(region)}` : '';
  return apiFetch(`/api/clash/tournaments${qs}`);
}

export function fetchLiveBracketGames(): Promise<{ liveGames: LiveBracketGame[] }> {
  return apiFetch('/api/bracket/live-games');
}

export function fetchChampSelect(): Promise<ChampSelectState> {
  return apiFetch('/api/lcu/champ-select');
}

export function testApiKeyApi(
  riotApiKey?: string,
  region?: PlatformRegion
): Promise<{ valid: boolean; status: number; message: string }> {
  return apiFetch('/api/settings/test-key', {
    method: 'POST',
    body: JSON.stringify({ riotApiKey, region }),
  });
}

export function clearCacheApi(): Promise<{ ok: boolean }> {
  return apiFetch('/api/cache/clear', { method: 'POST' });
}

export function fetchDDragonChampions(): Promise<{ version: string; champions: ChampionMeta[] }> {
  return apiFetch('/api/ddragon/champions');
}

export function getChampionIconUrl(version: string, championKey: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${championKey}.png`;
}

export function getItemIconUrl(version: string, itemId: number): string {
  return `https://ddragon.leagueoflegends.com/cdn/${version}/img/item/${itemId}.png`;
}

export function getSpellIconUrl(version: string, spellImage: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/${version}/img/spell/${spellImage}`;
}

export function getRuneIconUrl(iconPath: string): string {
  return `https://ddragon.leagueoflegends.com/cdn/img/${iconPath}`;
}

// External URL Builders
const OPGG_REGION_MAP: Record<PlatformRegion, string> = {
  euw1: 'euw',
  eun1: 'eune',
  na1: 'na',
  kr: 'kr',
  tr1: 'tr',
  br1: 'br',
  la1: 'lan',
  la2: 'las',
  oc1: 'oce',
  jp1: 'jp',
  ru: 'ru',
};

export function buildOpGgProfileUrl(
  region: PlatformRegion,
  gameName: string,
  tagLine: string
): string {
  const slug = OPGG_REGION_MAP[region] || 'euw';
  return `https://op.gg/summoners/${slug}/${encodeURIComponent(gameName)}-${encodeURIComponent(
    tagLine
  )}`;
}

export function buildOpGgMultiUrl(
  region: PlatformRegion,
  players: Array<{ gameName: string; tagLine: string }>
): string {
  const slug = OPGG_REGION_MAP[region] || 'euw';
  const list = players
    .filter((p) => p.gameName && p.tagLine)
    .map((p) => `${p.gameName}#${p.tagLine}`)
    .join(',');
  return `https://op.gg/multisearch/${slug}?summoners=${encodeURIComponent(list)}`;
}

export function buildUGgProfileUrl(
  region: PlatformRegion,
  gameName: string,
  tagLine: string
): string {
  return `https://u.gg/lol/profile/${region}/${encodeURIComponent(
    gameName.toLowerCase()
  )}-${encodeURIComponent(tagLine.toLowerCase())}/overview`;
}

export function buildUGgMultiUrl(
  region: PlatformRegion,
  players: Array<{ gameName: string; tagLine: string }>
): string {
  const list = players
    .filter((p) => p.gameName && p.tagLine)
    .map((p) => `${p.gameName}#${p.tagLine}`)
    .join(',');
  return `https://u.gg/lol/multisearch?region=${region}&summoners=${encodeURIComponent(list)}`;
}

export function formatDiscordExport(
  team: BracketTeam,
  scouting: TeamScoutingResult | null,
  draft: TeamDraftState | null,
  region: PlatformRegion,
  lang: 'en' | 'de'
): string {
  const lines: string[] = [];
  const header =
    lang === 'de'
      ? `⚔️ **CLASH SCOUTING: ${team.name} [${team.shortName}]**`
      : `⚔️ **CLASH SCOUTING: ${team.name} [${team.shortName}]**`;
  lines.push(header);

  if (draft && draft.bans.length > 0) {
    lines.push('');
    lines.push(lang === 'de' ? '🚫 **Ban-Prioritäten:**' : '🚫 **Ban Priorities:**');
    draft.bans
      .slice()
      .sort((a, b) => a.priority - b.priority)
      .forEach((b, idx) => {
        const extra = [b.targetPlayer, b.reason].filter(Boolean).join(' — ');
        lines.push(`${idx + 1}. **${b.championName}**${extra ? ` (${extra})` : ''}`);
      });
  }

  if (draft?.teamNote?.trim()) {
    lines.push('');
    lines.push(`📝 **${lang === 'de' ? 'Team-Notiz' : 'Team Note'}:** ${draft.teamNote.trim()}`);
  }

  lines.push('');
  lines.push(lang === 'de' ? '👥 **Spieler:**' : '👥 **Roster:**');

  const players = scouting?.players || team.members.map((m) => ({
    gameName: m.gameName,
    tagLine: m.tagLine,
    position: m.position,
    soloRank: null,
    badges: [],
    recentChampions: { all: [], ranked: [], clash: [] },
  }));

  for (const p of players) {
    const id = `${p.gameName}#${p.tagLine}`;
    const rankStr = p.soloRank
      ? `${p.soloRank.tier} ${p.soloRank.rank} (${p.soloRank.winrate}% WR)`
      : 'Unranked';
    const topChamps = p.recentChampions.ranked
      .slice(0, 2)
      .map((c) => `${c.championName} ${c.games}G ${c.winrate}%`)
      .join(', ');
    const badgeStr =
      p.badges.length > 0 ? ` [${p.badges.map((b) => b.type).join(', ')}]` : '';
    const note = draft?.playerNotes?.[id]?.trim();
    lines.push(
      `• **${p.position}**: \`${id}\` — ${rankStr}${topChamps ? ` | ${topChamps}` : ''}${badgeStr}${
        note ? ` | 📝 ${note}` : ''
      }`
    );
  }

  lines.push('');
  lines.push(`🔗 **op.gg Multi:** ${buildOpGgMultiUrl(region, team.members)}`);
  lines.push(`🔗 **u.gg Multi:** ${buildUGgMultiUrl(region, team.members)}`);

  return lines.join('\n');
}
