import {
  CachedMatchSummary,
  CachedTimelineSummary,
  ClashPosition,
  ObjectiveFocus,
  PlayerLaningStats,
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
          totalGold?: number;
          minionsKilled?: number;
          jungleMinionsKilled?: number;
          position?: { x: number; y: number };
        }
      >;
      events: Array<{
        type: string;
        timestamp: number;
        killerId?: number;
        killerTeamId?: number;
        victimId?: number;
        assistingParticipantIds?: number[];
        creatorId?: number;
        monsterType?: string;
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
const MIN15_MIN_MS = 880_000;
const MIN15_MAX_MS = 930_000;
const MIN15_TARGET_MS = 900_000;
const OBJECTIVE_CUTOFF_MS = 960_000;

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
  const earlyObjectives: NonNullable<CachedTimelineSummary['earlyObjectives']> = [];
  let min15Frame: CachedTimelineSummary['min15Frame'] | undefined;
  let bestMin15Delta = Infinity;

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

    if (frame.timestamp >= MIN15_MIN_MS && frame.timestamp <= MIN15_MAX_MS) {
      const delta = Math.abs(frame.timestamp - MIN15_TARGET_MS);
      if (delta < bestMin15Delta) {
        const snapshot: Record<number, { totalGold: number; cs: number }> = {};
        for (const pf of Object.values(frame.participantFrames || {})) {
          if (pf && typeof pf.participantId === 'number' && typeof pf.totalGold === 'number') {
            snapshot[pf.participantId] = {
              totalGold: pf.totalGold,
              cs: (pf.minionsKilled || 0) + (pf.jungleMinionsKilled || 0),
            };
          }
        }
        if (Object.keys(snapshot).length > 0) {
          bestMin15Delta = delta;
          min15Frame = snapshot;
        }
      }
    }

    for (const ev of frame.events || []) {
      if (
        ev.type === 'ELITE_MONSTER_KILL' &&
        ev.timestamp <= OBJECTIVE_CUTOFF_MS &&
        (ev.monsterType === 'HORDE' ||
          ev.monsterType === 'RIFTHERALD' ||
          ev.monsterType === 'DRAGON')
      ) {
        const killerTeamId: 100 | 200 =
          ev.killerTeamId === 200
            ? 200
            : ev.killerTeamId === 100
            ? 100
            : ev.killerId && ev.killerId >= 6
            ? 200
            : 100;
        earlyObjectives.push({
          timestamp: ev.timestamp,
          monsterType: ev.monsterType,
          killerTeamId,
          killerId: typeof ev.killerId === 'number' ? ev.killerId : undefined,
        });
      }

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
    schemaVersion: 2,
    matchId: matchId || dto.metadata?.matchId || '',
    frameInterval: dto.info?.frameInterval ?? 60_000,
    participants,
    earlyFrames,
    earlyEvents,
    min15Frame,
    earlyObjectives,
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
  timelines: CachedTimelineSummary[],
  matchesById?: Map<string, CachedMatchSummary>
): {
  earlyTendencies: TeamEarlyTendencies;
  badgesByPuuid: Record<string, WarnBadge[]>;
  laningStatsByPuuid: Record<string, PlayerLaningStats>;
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
  let voidgrubTotal = 0;
  let heraldTotal = 0;
  let dragonTotal = 0;
  const gankCounts: Record<'TOP' | 'MIDDLE' | 'BOTTOM', number> = {
    TOP: 0,
    MIDDLE: 0,
    BOTTOM: 0,
  };
  const laningTotals = new Map<string, { games: number; sumGd: number; sumCsd: number }>();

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

    // 4. GD@15 & CSD@15 vs direct lane opponent
    if (tl.min15Frame) {
      const pidByPuuid = new Map<string, number>();
      for (const pt of tl.participants) {
        pidByPuuid.set(pt.puuid, pt.participantId);
      }
      const matchSummary = matchesById?.get(tl.matchId);

      for (const tp of teamParticipants) {
        const myFrame = tl.min15Frame[tp.participantId];
        if (!myFrame) continue;

        let oppPid: number | undefined;
        if (matchSummary) {
          const myPart = matchSummary.participants.find((p) => p.puuid === tp.puuid);
          if (myPart && myPart.teamPosition !== 'UNSELECTED' && myPart.teamPosition !== 'FILL') {
            const oppPart = matchSummary.participants.find(
              (p) => p.teamId !== myPart.teamId && p.teamPosition === myPart.teamPosition
            );
            if (oppPart) {
              oppPid = pidByPuuid.get(oppPart.puuid);
            }
          }
        }
        if (oppPid === undefined) {
          oppPid = tp.participantId <= 5 ? tp.participantId + 5 : tp.participantId - 5;
        }

        const oppFrame = tl.min15Frame[oppPid];
        if (!oppFrame) continue;

        const prev = laningTotals.get(tp.puuid) || { games: 0, sumGd: 0, sumCsd: 0 };
        prev.games += 1;
        prev.sumGd += myFrame.totalGold - oppFrame.totalGold;
        prev.sumCsd += myFrame.cs - oppFrame.cs;
        laningTotals.set(tp.puuid, prev);
      }
    }

    // 5. Early Objective Priority (Voidgrubs/Herald vs Dragons <= 16m)
    if (tl.earlyObjectives && tl.earlyObjectives.length > 0) {
      const teamSide: 100 | 200 = teamParticipants[0].participantId <= 5 ? 100 : 200;
      for (const obj of tl.earlyObjectives) {
        if (obj.killerTeamId !== teamSide) continue;
        if (obj.monsterType === 'HORDE') voidgrubTotal += 1;
        else if (obj.monsterType === 'RIFTHERALD') heraldTotal += 1;
        else if (obj.monsterType === 'DRAGON') dragonTotal += 1;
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

  const laningStatsByPuuid: Record<string, PlayerLaningStats> = {};
  for (const [puuid, agg] of laningTotals.entries()) {
    if (agg.games <= 0) continue;
    laningStatsByPuuid[puuid] = {
      gamesAnalyzed: agg.games,
      avgGd15: Math.round(agg.sumGd / agg.games),
      avgCsd15: Math.round(agg.sumCsd / agg.games),
    };
  }

  const grubsHeraldTotal = voidgrubTotal + heraldTotal;
  let objectiveFocus: ObjectiveFocus = 'BALANCED';
  if (
    grubsHeraldTotal >= 2 &&
    (grubsHeraldTotal >= dragonTotal + 1 || grubsHeraldTotal >= dragonTotal * 1.5)
  ) {
    objectiveFocus = 'GRUBS_HERALD';
  } else if (dragonTotal >= 2 && dragonTotal > grubsHeraldTotal) {
    objectiveFocus = 'DRAGON';
  }

  const avgVoidgrubs =
    analyzedMatches > 0 ? Number((voidgrubTotal / analyzedMatches).toFixed(1)) : 0;
  const avgEarlyDragons =
    analyzedMatches > 0 ? Number((dragonTotal / analyzedMatches).toFixed(1)) : 0;

  return {
    earlyTendencies: {
      analyzedMatches,
      jungleStartTopPct,
      jungleStartBotPct,
      invadeRatePct,
      preferredGankLane,
      preferredGankSharePct,
      avgVoidgrubs,
      avgEarlyDragons,
      objectiveFocus,
    },
    badgesByPuuid,
    laningStatsByPuuid,
  };
}
