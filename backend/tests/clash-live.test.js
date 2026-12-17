'use strict';

const { beforeEach, describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  clearClashLiveCaches,
  getCachedClashTournaments,
  getLiveBracketGames,
  normalizeActiveGameToLiveBracket,
} = require('../dist/clashLiveTracker');

function makeTeam(teamId, memberCount = 5) {
  const members = [];
  for (let i = 0; i < memberCount; i++) {
    members.push({
      gameName: `${teamId}-Player${i + 1}`,
      tagLine: 'EUW',
      position: 'UNSELECTED',
      role: i === 1 ? 'CAPTAIN' : 'MEMBER',
    });
  }
  return {
    teamId,
    name: `Team ${teamId}`,
    shortName: teamId.slice(0, 3).toUpperCase(),
    iconId: 1,
    tier: 1,
    isOwnTeam: false,
    isNextOpponent: false,
    members,
  };
}

describe('clashLiveTracker', () => {
  beforeEach(() => {
    clearClashLiveCaches();
  });

  it('caches tournaments for 30 minutes per region and sorts schedules & tournaments', async () => {
    let fetchCount = 0;
    const baseTime = 1_700_000_000_000;

    const fetcher = async () => {
      fetchCount += 1;
      return [
        {
          id: 2,
          themeId: 10,
          nameKey: 'later_cup',
          nameKeySecondary: 'day_1',
          schedule: [
            { id: 202, registrationTime: baseTime + 50_000, startTime: baseTime + 200_000, cancelled: false },
            { id: 201, registrationTime: baseTime + 10_000, startTime: baseTime + 100_000, cancelled: false },
          ],
        },
        {
          id: 1,
          themeId: 11,
          nameKey: 'sooner_cup',
          nameKeySecondary: 'day_1',
          schedule: [
            { id: 101, registrationTime: baseTime + 1_000, startTime: baseTime + 10_000, cancelled: true },
            { id: 102, registrationTime: baseTime + 20_000, startTime: baseTime + 50_000, cancelled: false },
          ],
        },
      ];
    };

    const first = await getCachedClashTournaments('euw1', fetcher, baseTime);
    assert.equal(fetchCount, 1);
    assert.equal(first[0].id, 1);
    assert.equal(first[1].id, 2);
    assert.deepEqual(
      first[1].schedule.map((s) => s.id),
      [201, 202]
    );

    // Within 30 minutes -> cache hit
    const second = await getCachedClashTournaments('euw1', fetcher, baseTime + 29 * 60 * 1000);
    assert.equal(fetchCount, 1);
    assert.equal(second, first);

    // Different region -> separate cache entry
    await getCachedClashTournaments('na1', fetcher, baseTime + 1_000);
    assert.equal(fetchCount, 2);

    // At 30 minutes -> cache expired
    await getCachedClashTournaments('euw1', fetcher, baseTime + 30 * 60 * 1000);
    assert.equal(fetchCount, 3);
  });

  it('normalizes RawSpectatorGame into LiveBracketGame and filters invalid bans', () => {
    const getChamp = (id) => {
      if (id === 157) return { name: 'Yasuo', key: 'Yasuo' };
      if (id === 64) return { name: 'Lee Sin', key: 'LeeSin' };
      return { name: `Champ ${id}`, key: `Champ${id}` };
    };

    const normalized = normalizeActiveGameToLiveBracket(
      {
        gameId: 999888,
        gameStartTime: 1_700_000_123_000,
        gameLength: 725.8,
        bannedChampions: [
          { championId: -1, teamId: 100, pickTurn: 1 },
          { championId: 238, teamId: 200, pickTurn: 2 },
        ],
        participants: [
          { puuid: 'p1', riotId: 'Alpha#EUW', championId: 157, teamId: 100 },
          { puuid: 'p2', summonerName: 'BetaOld', championId: 64, teamId: 200 },
        ],
      },
      'match-1',
      'team-1',
      'team-2',
      getChamp
    );

    assert.equal(normalized.gameId, 999888);
    assert.equal(normalized.bracketMatchId, 'match-1');
    assert.equal(normalized.team1Id, 'team-1');
    assert.equal(normalized.team2Id, 'team-2');
    assert.equal(normalized.gameLengthSec, 725);
    assert.equal(normalized.gameStartTime, 1_700_000_123_000);
    assert.deepEqual(normalized.bannedChampionIds, [238]);
    assert.equal(normalized.participants.length, 2);
    assert.deepEqual(normalized.participants[0], {
      puuid: 'p1',
      riotId: 'Alpha#EUW',
      championId: 157,
      championName: 'Yasuo',
      championKey: 'Yasuo',
      teamId: 100,
    });
    assert.deepEqual(normalized.participants[1], {
      puuid: 'p2',
      riotId: 'BetaOld',
      championId: 64,
      championName: 'Lee Sin',
      championKey: 'LeeSin',
      teamId: 200,
    });
  });

  it('enforces max 1 PUUID lookup per open match, skips closed matches, and caches for 45s', async () => {
    const resolvedCalls = [];
    const spectatorCalls = [];

    const bracket = {
      bracketId: 'bracket-1',
      tournamentId: 't-1',
      tournamentName: 'Test Clash',
      region: 'euw1',
      teams: [makeTeam('t1', 5), makeTeam('t2', 5), makeTeam('t3', 5), makeTeam('t4', 5)],
      matches: [
        { matchId: 'm-open', round: 1, team1Id: 't1', team2Id: 't2', status: 'STARTED' },
        { matchId: 'm-closed', round: 1, team1Id: 't3', team2Id: 't4', winnerId: 't3', status: 'COMPLETED' },
      ],
      updatedAt: 1_700_000_000_000,
    };

    const resolvePuuid = async (region, gameName, tagLine) => {
      resolvedCalls.push({ region, gameName, tagLine });
      return `puuid-${gameName}`;
    };

    const fetchActiveGame = async (region, puuid) => {
      spectatorCalls.push({ region, puuid });
      return {
        gameId: 4242,
        gameStartTime: 1_700_000_000_000,
        gameLength: 300,
        bannedChampions: [],
        participants: [{ puuid, riotId: 't1-Player2#EUW', championId: 157, teamId: 100 }],
      };
    };

    const getChamp = (id) => ({ name: `Champ${id}`, key: `Champ${id}` });
    const t0 = 1_700_000_000_000;

    const first = await getLiveBracketGames(bracket, fetchActiveGame, resolvePuuid, getChamp, t0);
    assert.equal(first.length, 1);
    assert.equal(first[0].bracketMatchId, 'm-open');
    // Only 1 member (CAPTAIN = Player2) from open match, closed match skipped
    assert.equal(resolvedCalls.length, 1);
    assert.equal(resolvedCalls[0].gameName, 't1-Player2');
    assert.equal(spectatorCalls.length, 1);

    // Within 45s -> cache hit
    const second = await getLiveBracketGames(bracket, fetchActiveGame, resolvePuuid, getChamp, t0 + 44_999);
    assert.equal(second, first);
    assert.equal(resolvedCalls.length, 1);
    assert.equal(spectatorCalls.length, 1);

    // At 45s -> cache expired
    await getLiveBracketGames(bracket, fetchActiveGame, resolvePuuid, getChamp, t0 + 45_000);
    assert.equal(resolvedCalls.length, 2);
    assert.equal(spectatorCalls.length, 2);
  });

  it('handles null (404) active game and null PUUID gracefully', async () => {
    let spectatorCalls = 0;

    const bracket = {
      bracketId: 'bracket-404',
      tournamentId: 't-404',
      tournamentName: 'Test Clash',
      region: 'euw1',
      teams: [makeTeam('t1', 2), makeTeam('t2', 2), makeTeam('t3', 2), makeTeam('t4', 2)],
      matches: [
        { matchId: 'm-no-game', round: 1, team1Id: 't1', team2Id: 't2', status: 'STARTED' },
        { matchId: 'm-no-puuid', round: 1, team1Id: 't3', team2Id: 't4', status: 'STARTED' },
      ],
      updatedAt: 1_700_000_000_000,
    };

    const resolvePuuid = async (_region, gameName) => {
      if (gameName.startsWith('t3')) return null;
      return `puuid-${gameName}`;
    };

    const fetchActiveGame = async () => {
      spectatorCalls += 1;
      return null;
    };

    const games = await getLiveBracketGames(
      bracket,
      fetchActiveGame,
      resolvePuuid,
      (id) => ({ name: `C${id}`, key: `C${id}` }),
      1_700_000_000_000
    );

    assert.deepEqual(games, []);
    assert.equal(spectatorCalls, 1);
  });
});
