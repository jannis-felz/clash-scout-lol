import {
  CachedTimelineSummary,
  ClashPosition,
  PlayerScoutingData,
  TeamEarlyTendencies,
  WarnBadge,
} from './types';

export interface RawRiotTimelineDto {
  metadata: {
    matchId: string;
    participants: string[];
  };
  info: {
    frameInterval: number;
    frames: Array<{
      timestamp: number;
      participantFrames: Record<
        string,
        {
          participantId: number;
          position?: { x: number; y: number };
        }
      >;
      events: Array<{
        type: string;
        timestamp: number;
        killerId?: number;
        victimId?: number;
        assistingParticipantIds?: number[];
        creatorId?: number;
        position?: { x: number; y: number };
      }>;
    }>;
  };
}

const EARLY_CUTOFF_MS = 610_000;
const JUNGLE_START_MIN_MS = 90_000;
const JUNGLE_START_MAX_MS = 150_000;
const INVADE_CUTOFF_MS = 95_000;
const GANK_MIN_MS = 120_000;
const GANK_MAX_MS = 600_000;

export function parseTimelineDtoToCached(
  matchId: string,
  dto: RawRiotTimelineDto
): CachedTimelineSummary {
  const participants = (dto.metadata?.participants || []).map((puuid, idx) => ({
    participantId: idx + 1,
    puuid,
  }));

  const frames = dto.info?.frames || [];
  const earlyFrames: CachedTimelineSummary['earlyFrames'] = [];
  const earlyEvents: CachedTimelineSummary['earlyEvents'] = [];

  for (const frame of frames) {
    if (frame.timestamp <= EARLY_CUTOFF_MS) {
      const positions: Record<number, { x: number; y: number }> = {};
      for (const pf of Object.values(frame.participantFrames || {})) {
        if (
          pf &&
          typeof pf.participantId === 'number' &&
          pf.position &&
          typeof pf.position.x === 'number' &&
          typeof pf.position.y === 'number'
        ) {
          positions[pf.participantId] = { x: pf.position.x, y: pf.position.y };
        }
      }
      earlyFrames.push({
        timestamp: frame.timestamp,
        positions,
      });
    }

    for (const ev of frame.events || []) {
      if (ev.timestamp > EARLY_CUTOFF_MS) continue;
      if (ev.type !== 'CHAMPION_KILL' && ev.type !== 'WARD_PLACED') continue;

      const parsedEvent: CachedTimelineSummary['earlyEvents'][number] = {
        type: ev.type,
        timestamp: ev.timestamp,
      };
      if (typeof ev.killerId === 'number') parsedEvent.killerId = ev.killerId;
      if (typeof ev.victimId === 'number') parsedEvent.victimId = ev.victimId;
      if (Array.isArray(ev.assistingParticipantIds)) {
        parsedEvent.assistingParticipantIds = ev.assistingParticipantIds;
      }
      if (typeof ev.creatorId === 'number') parsedEvent.creatorId = ev.creatorId;
      if (
        ev.position &&
        typeof ev.position.x === 'number' &&
        typeof ev.position.y === 'number'
      ) {
        parsedEvent.position = { x: ev.position.x, y: ev.position.y };
      }
      earlyEvents.push(parsedEvent);
    }
  }

  return {
    schemaVersion: 1,
    matchId: matchId || dto.metadata?.matchId || '',
    frameInterval: dto.info?.frameInterval ?? 60_000,
    participants,
    earlyFrames,
    earlyEvents,
  };
}

function isDeepInEnemyJungle(
  participantId: number,
  pos?: { x: number; y: number }
): boolean {
  if (!pos) return false;
  if (participantId <= 5) {
    return pos.x + pos.y > 16_500;
  }
  return pos.x + pos.y < 13_000;
}

export function analyzeTeamTimelines(
  players: PlayerScoutingData[],
  timelines: CachedTimelineSummary[]
): {
  earlyTendencies: TeamEarlyTendencies;
  badgesByPuuid: Record<string, WarnBadge[]>;
} {
  const playerByPuuid = new Map<string, PlayerScoutingData>();
  for (const player of players) {
    if (player.puuid) {
      playerByPuuid.set(player.puuid, player);
    }
  }

  const jungler =
    players.find((p) => p.position === 'JUNGLE') ||
    players.find((p) => p.mainSoloRole === 'JUNGLE') ||
    null;

  let analyzedMatches = 0;
  let startSamples = 0;
  let topStartCount = 0;
  let botStartCount = 0;
  let invadeMatches = 0;
  let gankKills = 0;
  const gankCounts: Record<'TOP' | 'MIDDLE' | 'BOTTOM', number> = {
    TOP: 0,
    MIDDLE: 0,
    BOTTOM: 0,
  };

  for (const tl of timelines) {
    const teamParticipants = tl.participants.filter((pt) =>
      playerByPuuid.has(pt.puuid)
    );
    if (teamParticipants.length === 0) continue;

    analyzedMatches += 1;
    const teamParticipantIds = new Set(
      teamParticipants.map((pt) => pt.participantId)
    );
    const junglerPid = jungler?.puuid
      ? tl.participants.find((pt) => pt.puuid === jungler.puuid)?.participantId
      : undefined;

    // 1. Jungler Start Quadrant (90s - 150s)
    if (junglerPid !== undefined) {
      for (const frame of tl.earlyFrames) {
        if (
          frame.timestamp < JUNGLE_START_MIN_MS ||
          frame.timestamp > JUNGLE_START_MAX_MS
        ) {
          continue;
        }
        const pos = frame.positions[junglerPid];
        if (!pos) continue;

        if (pos.y - pos.x > 1500) {
          topStartCount += 1;
          startSamples += 1;
          break;
        }
        if (pos.x - pos.y > 1500) {
          botStartCount += 1;
          startSamples += 1;
          break;
        }
      }
    }

    // 2. Level-1 Invade (<= 95s)
    let invaded = false;
    for (const ev of tl.earlyEvents) {
      if (ev.timestamp > INVADE_CUTOFF_MS) continue;

      if (ev.type === 'CHAMPION_KILL') {
        const killerOnTeam =
          ev.killerId !== undefined && teamParticipantIds.has(ev.killerId);
        const assistOnTeam =
          ev.assistingParticipantIds?.some((id) =>
            teamParticipantIds.has(id)
          ) ?? false;
        if (killerOnTeam || assistOnTeam) {
          invaded = true;
          break;
        }
      } else if (ev.type === 'WARD_PLACED') {
        if (
          ev.creatorId !== undefined &&
          teamParticipantIds.has(ev.creatorId) &&
          isDeepInEnemyJungle(ev.creatorId, ev.position)
        ) {
          invaded = true;
          break;
        }
      }
    }

    if (!invaded) {
      for (const frame of tl.earlyFrames) {
        if (frame.timestamp > INVADE_CUTOFF_MS) continue;
        for (const pid of teamParticipantIds) {
          if (isDeepInEnemyJungle(pid, frame.positions[pid])) {
            invaded = true;
            break;
          }
        }
        if (invaded) break;
      }
    }

    if (invaded) {
      invadeMatches += 1;
    }

    // 3. Early Gank Focus (120s - 600s)
    if (junglerPid !== undefined) {
      for (const ev of tl.earlyEvents) {
        if (ev.type !== 'CHAMPION_KILL') continue;
        if (ev.timestamp < GANK_MIN_MS || ev.timestamp > GANK_MAX_MS) continue;

        const isJunglerInvolved =
          ev.killerId === junglerPid ||
          (ev.assistingParticipantIds?.includes(junglerPid) ?? false);
        if (!isJunglerInvolved || !ev.position) continue;

        const { x, y } = ev.position;
        if (y - x > 2000) {
          gankCounts.TOP += 1;
        } else if (x - y > 2000) {
          gankCounts.BOTTOM += 1;
        } else {
          gankCounts.MIDDLE += 1;
        }
        gankKills += 1;
      }
    }
  }

  const jungleStartTopPct =
    startSamples > 0 ? Math.round((topStartCount / startSamples) * 100) : 0;
  const jungleStartBotPct =
    startSamples > 0 ? Math.round((botStartCount / startSamples) * 100) : 0;
  const invadeRatePct =
    analyzedMatches > 0 ? Math.round((invadeMatches / analyzedMatches) * 100) : 0;

  let preferredGankLane: ClashPosition | null = null;
  let preferredGankSharePct = 0;
  let bestGankCount = 0;

  if (gankKills > 0) {
    const lanes: Array<'TOP' | 'MIDDLE' | 'BOTTOM'> = ['TOP', 'MIDDLE', 'BOTTOM'];
    for (const lane of lanes) {
      if (gankCounts[lane] > bestGankCount) {
        bestGankCount = gankCounts[lane];
        preferredGankLane = lane;
      }
    }
    preferredGankSharePct = Math.round((bestGankCount / gankKills) * 100);
  }

  const badgesByPuuid: Record<string, WarnBadge[]> = {};
  const pushBadge = (puuid: string | undefined, badge: WarnBadge) => {
    if (!puuid) return;
    if (!badgesByPuuid[puuid]) {
      badgesByPuuid[puuid] = [];
    }
    badgesByPuuid[puuid].push(badge);
  };

  const invadeTargetPuuid = jungler?.puuid || players[0]?.puuid;
  if (analyzedMatches >= 2 && invadeRatePct >= 30) {
    pushBadge(invadeTargetPuuid, {
      type: 'EARLY_INVADE',
      detail: `${invadeRatePct}% lvl-1 invade rate (${invadeMatches}/${analyzedMatches} games)`,
    });
  }

  if (jungler?.puuid && startSamples >= 2) {
    if (jungleStartTopPct >= 65) {
      pushBadge(jungler.puuid, {
        type: 'JGL_PATH_TOP',
        detail: `${jungleStartTopPct}% Top-side start (${topStartCount}/${startSamples} games)`,
      });
    } else if (jungleStartBotPct >= 65) {
      pushBadge(jungler.puuid, {
        type: 'JGL_PATH_BOT',
        detail: `${jungleStartBotPct}% Bot-side start (${botStartCount}/${startSamples} games)`,
      });
    }
  }

  if (
    jungler?.puuid &&
    gankKills >= 2 &&
    preferredGankSharePct >= 50 &&
    preferredGankLane
  ) {
    pushBadge(jungler.puuid, {
      type: 'CAMPS_LANE',
      detail: `${preferredGankLane} ${preferredGankSharePct}% early gank share (${bestGankCount}/${gankKills} ganks)`,
    });
  }

  return {
    earlyTendencies: {
      analyzedMatches,
      jungleStartTopPct,
      jungleStartBotPct,
      invadeRatePct,
      preferredGankLane,
      preferredGankSharePct,
    },
    badgesByPuuid,
  };
}
