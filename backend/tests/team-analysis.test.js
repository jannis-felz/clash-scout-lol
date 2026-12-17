'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { buildSelfScoutTargets, detectTeamSynergies } = require('../dist/teamAnalysis');

function makePlayer(gameName, tagLine, position, overrides = {}) {
  return {
    gameName,
    tagLine,
    position,
    role: 'MEMBER',
    puuid: `puuid-${gameName.toLowerCase()}`,
    topMastery: [],
    recentChampions: { all: [], ranked: [], clash: [] },
    clashMatches: [],
    gamesAnalyzed: { all: 0, ranked: 0, clash: 0 },
    badges: [],
    fetchedAt: 1000,
    ...overrides,
  };
}

function makeParticipant(puuid, gameName, tagLine, teamId, win) {
  return {
    puuid,
    riotIdGameName: gameName,
    riotIdTagline: tagLine,
    teamId,
    teamPosition: 'UNSELECTED',
    championId: 1,
    championName: 'Annie',
    championKey: 'Annie',
    champLevel: 18,
    win,
    kills: 5,
    deaths: 2,
    assists: 8,
    cs: 200,
    csPerMin: 7.0,
    goldEarned: 12000,
    totalDamageDealtToChampions: 20000,
    visionScore: 25,
    wardsPlaced: 10,
    controlWards: 3,
    items: [],
    summoner1Id: 4,
    summoner2Id: 14,
    summoner1Image: '',
    summoner2Image: '',
    keystoneId: 8112,
    keystoneIcon: '',
    keystoneName: '',
    secondaryStyleId: 8200,
    secondaryStyleIcon: '',
    secondaryStyleName: '',
    killParticipation: 65,
  };
}

describe('teamAnalysis unit tests', () => {
  it('buildSelfScoutTargets limits to top 5, excludes threatened champ, and caps backups at 2', () => {
    const players = [
      makePlayer('Alpha', 'EUW', 'TOP', {
        recentChampions: {
          all: [],
          clash: [
            { championId: 10, championName: 'Aatrox', championKey: 'Aatrox', games: 5, wins: 4, winrate: 80, avgKills: 6, avgDeaths: 2, avgAssists: 5, kda: 5.5 },
            { championId: 20, championName: 'Camille', championKey: 'Camille', games: 3, wins: 2, winrate: 67, avgKills: 5, avgDeaths: 3, avgAssists: 6, kda: 3.7 },
          ],
          ranked: [
            { championId: 20, championName: 'Camille', championKey: 'Camille', games: 10, wins: 6, winrate: 60, avgKills: 5, avgDeaths: 3, avgAssists: 5, kda: 3.3 },
            { championId: 30, championName: 'Jax', championKey: 'Jax', games: 8, wins: 5, winrate: 63, avgKills: 6, avgDeaths: 4, avgAssists: 4, kda: 2.5 },
          ],
        },
        topMastery: [
          { championId: 40, championName: 'Garen', championKey: 'Garen', championLevel: 7, championPoints: 120000 },
        ],
      }),
      makePlayer('Beta', 'EUW', 'JUNGLE', {
        topMastery: [
          { championId: 50, championName: 'LeeSin', championKey: 'LeeSin', championLevel: 7, championPoints: 85000 },
          { championId: 60, championName: 'Viego', championKey: 'Viego', championLevel: 6, championPoints: 45000 },
        ],
      }),
    ];

    const banSuggestions = [
      { championId: 10, championName: 'Aatrox', championKey: 'Aatrox', targetPlayer: 'Alpha#EUW', targetRole: 'TOP', reason: 'OTP', score: 95, detail: '80% WR' },
      { championId: 50, championName: 'LeeSin', championKey: 'LeeSin', targetPlayer: 'Beta#EUW', targetRole: 'JUNGLE', reason: 'HIGH_MASTERY', score: 85, detail: '85k pts' },
      { championId: 70, championName: 'Ahri', championKey: 'Ahri', targetPlayer: 'Gamma#EUW', reason: 'HIGH_WR', score: 80, detail: '70% WR' },
      { championId: 80, championName: 'Jinx', championKey: 'Jinx', targetPlayer: 'Delta#EUW', reason: 'CLASH_PICK', score: 75, detail: '4 games' },
      { championId: 90, championName: 'Thresh', championKey: 'Thresh', targetPlayer: 'Epsilon#EUW', reason: 'OTP', score: 70, detail: 'OTP' },
      { championId: 100, championName: 'Orianna', championKey: 'Orianna', targetPlayer: 'Gamma#EUW', reason: 'HIGH_WR', score: 65, detail: '65% WR' },
    ];

    const targets = buildSelfScoutTargets(players, banSuggestions);

    assert.equal(targets.length, 5);
    assert.equal(targets[0].championId, 10);
    // Threatened champion (10 / Aatrox) is excluded, Camille deduplicated, Jax picked from ranked, capped at 2
    assert.deepEqual(targets[0].backupChampions, [
      { championId: 20, championName: 'Camille', championKey: 'Camille', games: 3, winrate: 67 },
      { championId: 30, championName: 'Jax', championKey: 'Jax', games: 8, winrate: 63 },
    ]);

    // Beta's threatened champ (50 / LeeSin) is excluded; Viego comes from topMastery
    assert.deepEqual(targets[1].backupChampions, [
      { championId: 60, championName: 'Viego', championKey: 'Viego', games: 5, winrate: 50 },
    ]);

    // Unmatched player still produces target with empty backups
    assert.deepEqual(targets[2].backupChampions, []);
  });

  it('detectTeamSynergies counts same-team matches, ignores opposite-team matches, filters and sorts', () => {
    const alice = makePlayer('Alice', 'EUW', 'JUNGLE');
    const bob = makePlayer('Bob', 'EUW', 'MIDDLE');
    const carol = makePlayer('Carol', 'EUW', 'BOTTOM');
    const dave = makePlayer('Dave', 'EUW', 'UTILITY');

    const matches = [
      // Alice & Bob same team (100), win, clash (700)
      {
        schemaVersion: 1,
        matchId: 'm1',
        queueId: 700,
        gameCreation: 1,
        gameDuration: 1800,
        teams: [{ teamId: 100, win: true, kills: 20, gold: 50000, baronKills: 1, dragonKills: 3, towerKills: 8, heraldKills: 1 }],
        participants: [
          makeParticipant('puuid-alice', 'Alice', 'EUW', 100, true),
          makeParticipant('puuid-bob', 'Bob', 'EUW', 100, true),
          makeParticipant('puuid-carol', 'Carol', 'EUW', 200, false),
        ],
      },
      // Alice & Bob same team (200), loss, ranked
      {
        schemaVersion: 1,
        matchId: 'm2',
        queueId: 420,
        gameCreation: 2,
        gameDuration: 1800,
        teams: [{ teamId: 200, win: false, kills: 10, gold: 40000, baronKills: 0, dragonKills: 1, towerKills: 2, heraldKills: 0 }],
        participants: [
          makeParticipant('puuid-alice', 'Alice', 'EUW', 200, false),
          makeParticipant('puuid-bob', 'Bob', 'EUW', 200, false),
        ],
      },
      // Alice & Bob same team (100), win, ranked
      {
        schemaVersion: 1,
        matchId: 'm3',
        queueId: 420,
        gameCreation: 3,
        gameDuration: 1800,
        teams: [{ teamId: 100, win: true, kills: 25, gold: 55000, baronKills: 1, dragonKills: 4, towerKills: 9, heraldKills: 1 }],
        participants: [
          makeParticipant('puuid-alice', 'Alice', 'EUW', 100, true),
          makeParticipant('puuid-bob', 'Bob', 'EUW', 100, true),
        ],
      },
      // Alice & Bob on OPPOSITE teams -> must be ignored!
      {
        schemaVersion: 1,
        matchId: 'm4',
        queueId: 420,
        gameCreation: 4,
        gameDuration: 1800,
        teams: [
          { teamId: 100, win: true, kills: 20, gold: 50000, baronKills: 1, dragonKills: 2, towerKills: 7, heraldKills: 1 },
          { teamId: 200, win: false, kills: 12, gold: 42000, baronKills: 0, dragonKills: 1, towerKills: 3, heraldKills: 0 },
        ],
        participants: [
          makeParticipant('puuid-alice', 'Alice', 'EUW', 100, true),
          makeParticipant('puuid-bob', 'Bob', 'EUW', 200, false),
        ],
      },
      // Carol & Dave same team (100) for 4 games (3 wins -> 75% WR), matched via riotId fallback
      ...['m5', 'm6', 'm7', 'm8'].map((id, idx) => ({
        schemaVersion: 1,
        matchId: id,
        queueId: 420,
        gameCreation: 10 + idx,
        gameDuration: 1800,
        teams: [{ teamId: 100, win: idx < 3, kills: 20, gold: 50000, baronKills: 1, dragonKills: 2, towerKills: 7, heraldKills: 1 }],
        participants: [
          makeParticipant('', 'carol', 'euw', 100, idx < 3),
          makeParticipant('', 'DAVE', 'EUW', 100, idx < 3),
        ],
      })),
    ];

    const pairs = detectTeamSynergies([alice, bob, carol, dave], matches, 3);

    assert.equal(pairs.length, 2);

    // Carol & Dave have 4 shared games -> sorted first
    assert.deepEqual(pairs[0], {
      playerA: 'Carol#EUW',
      playerB: 'Dave#EUW',
      roleA: 'BOTTOM',
      roleB: 'UTILITY',
      sharedGames: 4,
      sharedWins: 3,
      winrate: 75,
      clashGames: 0,
    });

    // Alice & Bob have 3 shared same-team games (opposite-team m4 excluded)
    assert.deepEqual(pairs[1], {
      playerA: 'Alice#EUW',
      playerB: 'Bob#EUW',
      roleA: 'JUNGLE',
      roleB: 'MIDDLE',
      sharedGames: 3,
      sharedWins: 2,
      winrate: 67,
      clashGames: 1,
    });
  });
});
