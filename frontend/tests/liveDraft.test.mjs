import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeLiveDraftInsights } from '../src/utils/liveDraftInsights.js';

const ALL_CHAMPIONS = [
  { id: 266, key: 'Aatrox', name: 'Aatrox' },
  { id: 64, key: 'LeeSin', name: 'Lee Sin' },
  { id: 103, key: 'Ahri', name: 'Ahri' },
  { id: 222, key: 'Jinx', name: 'Jinx' },
  { id: 412, key: 'Thresh', name: 'Thresh' },
  { id: 112, key: 'Viktor', name: 'Viktor' },
  { id: 777, key: 'Yone', name: 'Yone' },
];

function makeScoutingFixture() {
  return {
    teamId: 'opp-1',
    teamName: 'Enemy Team',
    shortName: 'ENM',
    region: 'euw1',
    fetchedAt: 1000,
    players: [
      {
        gameName: 'TopEnemy',
        tagLine: 'EUW',
        position: 'TOP',
        role: 'MEMBER',
        topMastery: [{ championId: 266, championName: 'Aatrox', championKey: 'Aatrox', championLevel: 7, championPoints: 200000 }],
        recentChampions: {
          all: [{ championId: 266, championName: 'Aatrox', championKey: 'Aatrox', games: 6, wins: 4, winrate: 67, avgKills: 6, avgDeaths: 3, avgAssists: 5, kda: 3.6 }],
          ranked: [{ championId: 266, championName: 'Aatrox', championKey: 'Aatrox', games: 6, wins: 4, winrate: 67, avgKills: 6, avgDeaths: 3, avgAssists: 5, kda: 3.6 }],
          clash: [],
        },
        clashMatches: [],
        gamesAnalyzed: { all: 6, ranked: 6, clash: 0 },
        badges: [{ type: 'OTP', detail: 'Aatrox' }],
        fetchedAt: 1000,
      },
      {
        gameName: 'JglEnemy',
        tagLine: 'EUW',
        position: 'JUNGLE',
        role: 'CAPTAIN',
        topMastery: [],
        recentChampions: {
          all: [{ championId: 64, championName: 'Lee Sin', championKey: 'LeeSin', games: 4, wins: 3, winrate: 75, avgKills: 7, avgDeaths: 3, avgAssists: 8, kda: 5 }],
          ranked: [{ championId: 64, championName: 'Lee Sin', championKey: 'LeeSin', games: 4, wins: 3, winrate: 75, avgKills: 7, avgDeaths: 3, avgAssists: 8, kda: 5 }],
          clash: [],
        },
        clashMatches: [],
        gamesAnalyzed: { all: 4, ranked: 4, clash: 0 },
        badges: [],
        fetchedAt: 1000,
      },
      {
        gameName: 'MidEnemy',
        tagLine: 'EUW',
        position: 'MIDDLE',
        role: 'MEMBER',
        topMastery: [],
        recentChampions: {
          all: [
            { championId: 103, championName: 'Ahri', championKey: 'Ahri', games: 5, wins: 4, winrate: 80, avgKills: 6, avgDeaths: 2, avgAssists: 9, kda: 7.5 },
            { championId: 777, championName: 'Yone', championKey: 'Yone', games: 2, wins: 1, winrate: 50, avgKills: 5, avgDeaths: 4, avgAssists: 5, kda: 2.5 },
          ],
          ranked: [{ championId: 103, championName: 'Ahri', championKey: 'Ahri', games: 5, wins: 4, winrate: 80, avgKills: 6, avgDeaths: 2, avgAssists: 9, kda: 7.5 }],
          clash: [],
        },
        clashMatches: [],
        gamesAnalyzed: { all: 7, ranked: 5, clash: 0 },
        badges: [],
        fetchedAt: 1000,
      },
      {
        gameName: 'BotEnemy',
        tagLine: 'EUW',
        position: 'BOTTOM',
        role: 'MEMBER',
        topMastery: [],
        recentChampions: {
          all: [{ championId: 222, championName: 'Jinx', championKey: 'Jinx', games: 5, wins: 3, winrate: 60, avgKills: 7, avgDeaths: 3, avgAssists: 6, kda: 4.3 }],
          ranked: [{ championId: 222, championName: 'Jinx', championKey: 'Jinx', games: 5, wins: 3, winrate: 60, avgKills: 7, avgDeaths: 3, avgAssists: 6, kda: 4.3 }],
          clash: [],
        },
        clashMatches: [],
        gamesAnalyzed: { all: 5, ranked: 5, clash: 0 },
        badges: [],
        fetchedAt: 1000,
      },
      {
        gameName: 'SupEnemy',
        tagLine: 'EUW',
        position: 'UTILITY',
        role: 'MEMBER',
        topMastery: [],
        recentChampions: {
          all: [{ championId: 412, championName: 'Thresh', championKey: 'Thresh', games: 4, wins: 3, winrate: 75, avgKills: 1, avgDeaths: 3, avgAssists: 14, kda: 5 }],
          ranked: [{ championId: 412, championName: 'Thresh', championKey: 'Thresh', games: 4, wins: 3, winrate: 75, avgKills: 1, avgDeaths: 3, avgAssists: 14, kda: 5 }],
          clash: [],
        },
        clashMatches: [],
        gamesAnalyzed: { all: 4, ranked: 4, clash: 0 },
        badges: [],
        fetchedAt: 1000,
      },
    ],
    banSuggestions: [
      { championId: 266, championName: 'Aatrox', championKey: 'Aatrox', targetPlayer: 'TopEnemy#EUW', targetRole: 'TOP', reason: 'OTP', score: 98, detail: 'OTP' },
      { championId: 112, championName: 'Viktor', championKey: 'Viktor', targetPlayer: 'MidEnemy#EUW', targetRole: 'MIDDLE', reason: 'HIGH_WR', score: 85, detail: 'High WR' },
      { championId: 103, championName: 'Ahri', championKey: 'Ahri', targetPlayer: 'MidEnemy#EUW', targetRole: 'MIDDLE', reason: 'HIGH_WR', score: 80, detail: '80% WR' },
      { championId: 412, championName: 'Thresh', championKey: 'Thresh', targetPlayer: 'SupEnemy#EUW', targetRole: 'UTILITY', reason: 'CLASH_PICK', score: 78, detail: '75% WR' },
    ],
  };
}

describe('Live draft insights (Ticket 08)', () => {
  it('excludes already banned and picked champions from phase-2 recommendations', () => {
    const scouting = makeScoutingFixture();
    const champSelect = {
      active: true,
      phase: 'BAN_PICK',
      timeLeftMs: 25000,
      myTeamBans: [112],
      theirTeamBans: [412],
      myTeamPicks: [{ cellId: 1, championId: 222, championPickIntent: 0, assignedPosition: 'BOTTOM', completed: true }],
      theirTeamPicks: [{ cellId: 6, championId: 266, championPickIntent: 0, assignedPosition: 'TOP', completed: true }],
      updatedAt: 1000,
    };

    const insights = computeLiveDraftInsights(champSelect, scouting, ALL_CHAMPIONS);
    const recIds = insights.phase2BanRecommendations.map((r) => r.championId);

    assert.equal(recIds.includes(112), false);
    assert.equal(recIds.includes(412), false);
    assert.equal(recIds.includes(222), false);
    assert.equal(recIds.includes(266), false);
    assert.equal(recIds.includes(103), true);
  });

  it('identifies remaining open roles and prioritizes bans for those roles', () => {
    const scouting = makeScoutingFixture();
    // Add Yone to TopEnemy so Yone triggers flex warning too
    scouting.players[0].recentChampions.all.push({
      championId: 777,
      championName: 'Yone',
      championKey: 'Yone',
      games: 3,
      wins: 2,
      winrate: 67,
      avgKills: 6,
      avgDeaths: 4,
      avgAssists: 4,
      kda: 2.5,
    });

    const champSelect = {
      active: true,
      phase: 'BAN_PICK',
      timeLeftMs: 20000,
      myTeamBans: [],
      theirTeamBans: [],
      myTeamPicks: [],
      theirTeamPicks: [
        { cellId: 6, championId: 777, championPickIntent: 0, assignedPosition: 'TOP', completed: true },
        { cellId: 7, championId: 64, championPickIntent: 0, assignedPosition: 'JUNGLE', completed: true },
        { cellId: 8, championId: 222, championPickIntent: 0, assignedPosition: 'BOTTOM', completed: true },
      ],
      updatedAt: 1000,
    };

    const insights = computeLiveDraftInsights(champSelect, scouting, ALL_CHAMPIONS);
    assert.deepEqual(insights.remainingRoles, ['MIDDLE', 'UTILITY']);

    // Top recommendation should target MIDDLE or UTILITY, not TOP (Aatrox)
    const firstRec = insights.phase2BanRecommendations[0];
    assert.ok(firstRec.targetRole === 'MIDDLE' || firstRec.targetRole === 'UTILITY');

    // Yone is played by both TopEnemy and MidEnemy => flex warning; Lee Sin has 4 games => comfort pick
    const yonePick = insights.pickedEnemyChampions.find((p) => p.championId === 777);
    assert.equal(yonePick?.isFlexWarning, true);
    const leePick = insights.pickedEnemyChampions.find((p) => p.championId === 64);
    assert.equal(leePick?.isComfortPick, true);
  });
});
