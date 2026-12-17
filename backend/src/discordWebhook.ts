import {
  BracketTeam,
  PlatformRegion,
  TeamDraftState,
  TeamScoutingResult,
} from './types';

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

function buildOpGgMultiUrl(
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

function buildUGgMultiUrl(
  region: PlatformRegion,
  players: Array<{ gameName: string; tagLine: string }>
): string {
  const list = players
    .filter((p) => p.gameName && p.tagLine)
    .map((p) => `${p.gameName}#${p.tagLine}`)
    .join(',');
  return `https://u.gg/lol/multisearch?region=${region}&summoners=${encodeURIComponent(list)}`;
}

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  if (maxLen <= 3) return text.slice(0, maxLen);
  return `${text.slice(0, maxLen - 3)}...`;
}

export function isValidDiscordWebhookUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname !== 'discord.com' && parsed.hostname !== 'discordapp.com') {
      return false;
    }
    if (!parsed.pathname.startsWith('/api/webhooks/')) return false;
    const rest = parsed.pathname.slice('/api/webhooks/'.length).replace(/\/+$/, '');
    return rest.length > 0;
  } catch {
    return false;
  }
}

export function maskWebhookUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  const last6 = trimmed.slice(-6);
  try {
    const parsed = new URL(trimmed);
    return `${parsed.origin}/api/webhooks/...${last6}`;
  } catch {
    return `...${last6}`;
  }
}

export interface DiscordEmbedPayload {
  username: string;
  embeds: Array<{
    title: string;
    color: number;
    fields: Array<{ name: string; value: string; inline?: boolean }>;
    footer: { text: string };
    timestamp: string;
  }>;
}

export function buildDiscordScoutingEmbed(input: {
  team: BracketTeam;
  scouting: TeamScoutingResult | null;
  draft: TeamDraftState | null;
  region: PlatformRegion;
  lang: 'en' | 'de';
}): DiscordEmbedPayload {
  const { team, scouting, draft, region, lang } = input;
  const fields: Array<{ name: string; value: string; inline?: boolean }> = [];

  if (draft && Array.isArray(draft.bans) && draft.bans.length > 0) {
    const banLines = draft.bans
      .slice()
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 5)
      .map((b, idx) => {
        const extra = [b.targetPlayer, b.reason].filter(Boolean).join(' — ');
        return `**P${idx + 1}:** ${b.championName}${extra ? ` (${extra})` : ''}`;
      })
      .join('\n');

    fields.push({
      name: lang === 'de' ? '🚫 Ban-Prioritäten' : '🚫 Ban Priorities',
      value: truncate(banLines || '-', 1024),
      inline: false,
    });
  }

  if (draft?.teamNote?.trim()) {
    fields.push({
      name: lang === 'de' ? '📝 Team-Notiz' : '📝 Team Note',
      value: truncate(draft.teamNote.trim(), 1024),
      inline: false,
    });
  }

  const players =
    scouting?.players ||
    team.members.map((m) => ({
      gameName: m.gameName,
      tagLine: m.tagLine,
      position: m.position,
      soloRank: null,
      badges: [],
      recentChampions: { all: [], ranked: [], clash: [] },
    }));

  for (const p of players.slice(0, 5)) {
    const id = `${p.gameName}#${p.tagLine}`;
    const rankStr = p.soloRank
      ? `${p.soloRank.tier} ${p.soloRank.rank} (${p.soloRank.winrate}% WR)`
      : 'Unranked';
    const topChamps = (p.recentChampions?.ranked || [])
      .slice(0, 2)
      .map((c) => `${c.championName} ${c.games}G ${c.winrate}%`)
      .join(', ');
    const badgeStr =
      p.badges && p.badges.length > 0
        ? ` [${p.badges.map((b) => b.type).join(', ')}]`
        : '';
    const note = draft?.playerNotes?.[id]?.trim();

    const valueParts = [rankStr];
    if (topChamps) valueParts.push(topChamps);
    const line = `${valueParts.join(' | ')}${badgeStr}${note ? ` | 📝 ${note}` : ''}`;

    fields.push({
      name: truncate(`${p.position} — ${id}`, 256),
      value: truncate(line || '-', 1024),
      inline: false,
    });
  }

  const opggUrl = buildOpGgMultiUrl(region, team.members);
  const uggUrl = buildUGgMultiUrl(region, team.members);
  fields.push({
    name: '🔗 Multi-Search',
    value: truncate(`[op.gg Multi-Search](${opggUrl}) • [u.gg Multi-Search](${uggUrl})`, 1024),
    inline: false,
  });

  return {
    username: 'Clash Scout',
    embeds: [
      {
        title: truncate(`⚔️ CLASH SCOUTING: ${team.name} [${team.shortName}]`, 256),
        color: 0xc8aa6e,
        fields: fields.slice(0, 25),
        footer: {
          text: `Clash Scout • ${region.toUpperCase()}`,
        },
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

export async function sendDiscordWebhook(
  webhookUrl: string,
  payload: unknown
): Promise<{ ok: boolean; status: number; error?: string }> {
  if (!isValidDiscordWebhookUrl(webhookUrl)) {
    return { ok: false, status: 400, error: 'Invalid Discord webhook URL' };
  }

  try {
    const res = await fetch(webhookUrl.trim(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        status: res.status,
        error: errText || `HTTP ${res.status}`,
      };
    }

    return { ok: true, status: res.status };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Discord webhook request failed',
    };
  }
}
