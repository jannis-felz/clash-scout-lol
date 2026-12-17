'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  parseTimelineDtoToCached,
  analyzeTeamTimelines,
} = require('../dist/timelineAnalyzer');

function makePlayer(puuid, position, mainSoloRole = null) {
  return {
    gameName: `Player_${puuid}`,
    tagLine: 'EUW',
    position,
    role: position === 'TOP' ? 'CAPTAIN' : 'MEMBER',
    puuid,
    mainSoloRole,
    topMastery: [],
    recentChampions: { all: [], ranked: [], clash: [] },
    clashMatches: [],
    gamesAnalyzed: { all: 0, ranked: 0, clash: 0 },
    badges: [],
    fetchedAt: Date.now(),
  };
}

describe('Timeline analyzer', () => {
  it('parseTimelineDtoToCached prunes frames and events beyond 610_000 ms', () => {
    const dto = {
      metadata: {
        matchId: 'EUW1_999',
        participants: ['p-top', 'p-jgl', 'p-mid', 'p-bot', 'p-sup'],
      },
      info: {
        frameInterval: 60000,
        frames: [
          {
            timestamp: 60000,
            participantFrames: {
              '2': { participantId: 2, position: { x: 4000, y: 11000 } },
            },
            events: [
              {
                type: 'WARD_PLACED',
                timestamp: 55000,
                creatorId: 2,
                position: { x: 10000, y: 8000 },
              },
              {
                type: 'ITEM_PURCHASED',
                timestamp: 10000,
                creatorId: 1,
              },
            ],
          },
          {
            timestamp: 610000,
            participantFrames: {
              '2': { participantId: 2, position: { x: 3000, y: 12000 } },
            },
            events: [
              {
                type: 'CHAMPION_KILL',
                timestamp: 610000,
                killerId: 2,
                victimId: 6,
                assistingParticipantIds: [1],
                position: { x: 2500, y: 12500 },
              },
            ],
          },
          {
            timestamp: 620000,
            participantFrames: {
              '2': { participantId: 2, position: { x: 7000, y: 7000 } },
            },
            events: [
              {
                type: 'CHAMPION_KILL',
                timestamp: 615000,
                killerId: 2,
                victimId: 7,
                position: { x: 7000, y: 7000 },
              },
              {
                type: 'WARD_PLACED',
                timestamp: 618000,
                creatorId: 5,
                position: { x: 9000, y: 3000 },
              },
            ],
          },
        ],
      },
    };

    const cached = parseTimelineDtoToCached('EUW1_999', dto);

    assert.equal(cached.schemaVersion, 2);
    assert.equal(cached.matchId, 'EUW1_999');
    assert.equal(cached.frameInterval, 60000);
    assert.equal(cached.participants.length, 5);
    assert.deepEqual(cached.participants[1], {
      participantId: 2,
      puuid: 'p-jgl',
    });

    assert.equal(cached.earlyFrames.length, 2);
    assert.deepEqual(
      cached.earlyFrames.map((f) => f.timestamp),
      [60000, 610000]
    );
    assert.deepEqual(cached.earlyFrames[0].positions[2], { x: 4000, y: 11000 });

    assert.equal(cached.earlyEvents.length, 2);
    assert.deepEqual(
      cached.earlyEvents.map((e) => [e.type, e.timestamp]),
      [
        ['WARD_PLACED', 55000],
        ['CHAMPION_KILL', 610000],
      ]
    );
  });

  it('detects Top-Side jungler start, Level-1 invade, and TOP gank focus', () => {
    const players = [
      makePlayer('p-top', 'TOP'),
      makePlayer('p-jgl', 'JUNGLE'),
      makePlayer('p-mid', 'MIDDLE'),
    ];

    const timelines = [
      {
        schemaVersion: 2,
        matchId: 'M1',
        frameInterval: 60000,
        participants: [
          { participantId: 1, puuid: 'p-top' },
          { participantId: 2, puuid: 'p-jgl' },
          { participantId: 3, puuid: 'p-mid' },
        ],
        earlyFrames: [
          {
            timestamp: 60000,
            positions: { 2: { x: 9000, y: 8000 } }, // x + y = 17000 > 16500 (Blue invade)
          },
          {
            timestamp: 120000,
            positions: { 2: { x: 3500, y: 10500 } }, // y - x = 7000 > 1500 (Top-side start)
          },
        ],
        earlyEvents: [
          {
            type: 'CHAMPION_KILL',
            timestamp: 210000,
            killerId: 2,
            victimId: 6,
            position: { x: 2000, y: 12000 }, // y - x = 10000 > 2000 (TOP)
          },
        ],
      },
      {
        schemaVersion: 2,
        matchId: 'M2',
        frameInterval: 60000,
        participants: [
          { participantId: 6, puuid: 'p-top' },
          { participantId: 7, puuid: 'p-jgl' },
        ],
        earlyFrames: [
          {
            timestamp: 120000,
            positions: { 7: { x: 4000, y: 11000 } }, // y - x = 7000 > 1500 (Top-side start)
          },
        ],
        earlyEvents: [
          {
            type: 'WARD_PLACED',
            timestamp: 75000,
            creatorId: 6,
            position: { x: 5000, y: 6000 }, // Red team x + y = 11000 < 13000 (Invade)
          },
          {
            type: 'CHAMPION_KILL',
            timestamp: 300000,
            killerId: 6,
            assistingParticipantIds: [7],
            position: { x: 2500, y: 11500 }, // y - x = 9000 > 2000 (TOP)
          },
        ],
      },
    ];

    const result = analyzeTeamTimelines(players, timelines);

    assert.equal(result.earlyTendencies.analyzedMatches, 2);
    assert.equal(result.earlyTendencies.jungleStartTopPct, 100);
    assert.equal(result.earlyTendencies.jungleStartBotPct, 0);
    assert.equal(result.earlyTendencies.invadeRatePct, 100);
    assert.equal(result.earlyTendencies.preferredGankLane, 'TOP');
    assert.equal(result.earlyTendencies.preferredGankSharePct, 100);

    const jglBadges = (result.badgesByPuuid['p-jgl'] || []).map((b) => b.type);
    assert.ok(jglBadges.includes('EARLY_INVADE'));
    assert.ok(jglBadges.includes('JGL_PATH_TOP'));
    assert.ok(jglBadges.includes('CAMPS_LANE'));
    assert.ok(!jglBadges.includes('JGL_PATH_BOT'));
  });

  it('detects Bot-Side jungler start and BOTTOM gank focus without false invade', () => {
    const players = [
      makePlayer('p-jgl', 'FILL', 'JUNGLE'),
      makePlayer('p-bot', 'BOTTOM'),
    ];

    const timelines = [
      {
        schemaVersion: 2,
        matchId: 'M3',
        frameInterval: 60000,
        participants: [
          { participantId: 2, puuid: 'p-jgl' },
          { participantId: 4, puuid: 'p-bot' },
        ],
        earlyFrames: [
          {
            timestamp: 120000,
            positions: { 2: { x: 9500, y: 3500 } }, // x - y = 6000 > 1500 (Bot-side start)
          },
        ],
        earlyEvents: [
          {
            type: 'CHAMPION_KILL',
            timestamp: 240000,
            killerId: 2,
            victimId: 9,
            position: { x: 12000, y: 2500 }, // x - y = 9500 > 2000 (BOTTOM)
          },
        ],
      },
      {
        schemaVersion: 2,
        matchId: 'M4',
        frameInterval: 60000,
        participants: [
          { participantId: 2, puuid: 'p-jgl' },
          { participantId: 4, puuid: 'p-bot' },
        ],
        earlyFrames: [
          {
            timestamp: 120000,
            positions: { 2: { x: 10000, y: 3000 } }, // x - y = 7000 > 1500 (Bot-side start)
          },
        ],
        earlyEvents: [
          {
            type: 'CHAMPION_KILL',
            timestamp: 360000,
            killerId: 4,
            assistingParticipantIds: [2],
            position: { x: 11500, y: 2000 }, // x - y = 9500 > 2000 (BOTTOM)
          },
        ],
      },
    ];

    const result = analyzeTeamTimelines(players, timelines);

    assert.equal(result.earlyTendencies.analyzedMatches, 2);
    assert.equal(result.earlyTendencies.jungleStartTopPct, 0);
    assert.equal(result.earlyTendencies.jungleStartBotPct, 100);
    assert.equal(result.earlyTendencies.invadeRatePct, 0);
    assert.equal(result.earlyTendencies.preferredGankLane, 'BOTTOM');
    assert.equal(result.earlyTendencies.preferredGankSharePct, 100);

    const jglBadges = (result.badgesByPuuid['p-jgl'] || []).map((b) => b.type);
    assert.ok(jglBadges.includes('JGL_PATH_BOT'));
    assert.ok(jglBadges.includes('CAMPS_LANE'));
    assert.ok(!jglBadges.includes('EARLY_INVADE'));
    assert.ok(!jglBadges.includes('JGL_PATH_TOP'));
  });

  it('extracts min15Frame and earlyObjectives (Ticket 10) and skips short games (<15m)', () => {
    const shortDto = {
      metadata: { matchId: 'SHORT1', participants: ['p1', 'p6'] },
      info: {
        frameInterval: 60000,
        frames: [
          {
            timestamp: 180000,
            participantFrames: {
              '1': { participantId: 1, totalGold: 1200, minionsKilled: 20, jungleMinionsKilled: 0 },
              '6': { participantId: 6, totalGold: 1100, minionsKilled: 18, jungleMinionsKilled: 0 },
            },
            events: [],
          },
        ],
      },
    };
    const shortCached = parseTimelineDtoToCached('SHORT1', shortDto);
    assert.equal(shortCached.schemaVersion, 2);
    assert.equal(shortCached.min15Frame, undefined);

    const fullDto = {
      metadata: { matchId: 'FULL1', participants: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'] },
      info: {
        frameInterval: 60000,
        frames: [
          {
            timestamp: 900000,
            participantFrames: {
              '1': { participantId: 1, totalGold: 6200, minionsKilled: 130, jungleMinionsKilled: 5 },
              '6': { participantId: 6, totalGold: 5400, minionsKilled: 115, jungleMinionsKilled: 0 },
            },
            events: [
              { type: 'ELITE_MONSTER_KILL', timestamp: 420000, monsterType: 'HORDE', killerId: 2, killerTeamId: 100 },
              { type: 'ELITE_MONSTER_KILL', timestamp: 430000, monsterType: 'HORDE', killerId: 2, killerTeamId: 100 },
              { type: 'ELITE_MONSTER_KILL', timestamp: 860000, monsterType: 'RIFTHERALD', killerId: 2, killerTeamId: 100 },
            ],
          },
        ],
      },
    };
    const fullCached = parseTimelineDtoToCached('FULL1', fullDto);
    assert.equal(fullCached.min15Frame[1].totalGold, 6200);
    assert.equal(fullCached.min15Frame[1].cs, 135);
    assert.equal(fullCached.earlyObjectives.length, 3);

    const players = [makePlayer('p1', 'TOP'), makePlayer('p2', 'JUNGLE')];
    const analysis = analyzeTeamTimelines(players, [shortCached, fullCached]);
    assert.deepEqual(analysis.laningStatsByPuuid.p1, {
      gamesAnalyzed: 1,
      avgGd15: 800,
      avgCsd15: 20,
    });
    assert.equal(analysis.earlyTendencies.objectiveFocus, 'GRUBS_HERALD');
  });
});
