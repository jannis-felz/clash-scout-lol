'use strict';

const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const db = require('../dist/db');
const { getAllChampions, getChampionById, getDDragonVersion, initDDragonCache } = require('../dist/ddragon');
const { getDemoTeamScouting, getOfflineTestBracket } = require('../dist/demoData');
const { getRegionalRouting } = require('../dist/riotClient');
const { getLcuStatus, handleLcuHeartbeat, handleLcuSync } = require('../dist/routes');
const { resolveManualTeam } = require('../dist/scoutingService');

describe('Backend unit tests', () => {
  let tmpDir;
  let originalApiKey;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clashscout-unit-'));
    originalApiKey = process.env.RIOT_API_KEY;
    delete process.env.RIOT_API_KEY;
    db.initDb(tmpDir);
  });

  after(() => {
    db.flushDbSync();
    if (originalApiKey !== undefined) {
      process.env.RIOT_API_KEY = originalApiKey;
    } else {
      delete process.env.RIOT_API_KEY;
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('maps all platform regions to Riot regional routing hosts', () => {
    assert.equal(getRegionalRouting('euw1'), 'europe');
    assert.equal(getRegionalRouting('eun1'), 'europe');
    assert.equal(getRegionalRouting('tr1'), 'europe');
    assert.equal(getRegionalRouting('ru'), 'europe');

    assert.equal(getRegionalRouting('na1'), 'americas');
    assert.equal(getRegionalRouting('br1'), 'americas');
    assert.equal(getRegionalRouting('la1'), 'americas');
    assert.equal(getRegionalRouting('la2'), 'americas');

    assert.equal(getRegionalRouting('kr'), 'asia');
    assert.equal(getRegionalRouting('jp1'), 'asia');

    assert.equal(getRegionalRouting('oc1'), 'sea');
  });

  it('parses English and German lobby chat lines and caps manual teams at 5 players', async () => {
    const team = await resolveManualTeam(
      [
        '  AlphaOne#EUW joined the lobby  ',
        'BetaTwo#DE1 ist der Lobby beigetreten',
        'invalid-line-without-tag',
        '',
        'GammaThree#EUW',
        'DeltaFour#EUW',
        'EpsilonFive#EUW',
        'ZetaSix#EUW',
      ],
      'euw1',
      false
    );

    assert.equal(team.members.length, 5);
    assert.deepEqual(team.members[0], {
      gameName: 'AlphaOne',
      tagLine: 'EUW',
      position: 'UNSELECTED',
      role: 'CAPTAIN',
    });
    assert.deepEqual(team.members[1], {
      gameName: 'BetaTwo',
      tagLine: 'DE1',
      position: 'UNSELECTED',
      role: 'MEMBER',
    });
    assert.equal(team.members[4].gameName, 'EpsilonFive');
  });

  it('rejects empty or invalid manual team input', async () => {
    await assert.rejects(
      () => resolveManualTeam(['', '   ', 'NoHashHere', '#MissingName', 'MissingTag#'], 'euw1', false),
      /valid Riot ID/i
    );
  });

  it('builds offline 5v5 test bracket and substitutes currentSummoner', () => {
    const bracket = getOfflineTestBracket('MySummoner#EUW', 'euw1');
    assert.equal(bracket.myTeamId, 'test-team-1');
    assert.equal(bracket.nextOpponentTeamId, 'test-team-2');
    assert.equal(bracket.testSource, 'offline_fallback');
    assert.equal(bracket.teams.length, 2);
    assert.equal(bracket.teams[0].members.length, 5);
    assert.equal(bracket.teams[1].members.length, 5);
    assert.equal(bracket.teams[0].members[0].gameName, 'MySummoner');
    assert.equal(bracket.teams[0].members[0].tagLine, 'EUW');
  });

  it('returns demo team scouting with 5 players and ban suggestions', () => {
    const scouting = getDemoTeamScouting('test-team-2');
    assert.ok(scouting);
    assert.equal(scouting.players.length, 5);
    assert.ok(Array.isArray(scouting.banSuggestions));
    assert.ok(scouting.banSuggestions.length > 0);
    assert.equal(getDemoTeamScouting('unknown-team-id'), null);
  });

  it('masks API keys, clamps cache TTL, and flushes store to disk', () => {
    const rawKey = 'RGAPI-12345678-aaaa-bbbb-cccc-1234567890ab';
    const updatedLow = db.updateSettings({
      riotApiKey: rawKey,
      defaultRegion: 'na1',
      cacheTtlMinutes: 0,
    });
    assert.equal(updatedLow.hasApiKey, true);
    assert.equal(updatedLow.apiKeySource, 'ui');
    assert.notEqual(updatedLow.apiKeyMasked, rawKey);
    assert.ok(updatedLow.apiKeyMasked.includes('...'));
    assert.equal(updatedLow.defaultRegion, 'na1');
    assert.equal(updatedLow.cacheTtlMinutes, 1);

    const updatedHigh = db.updateSettings({ cacheTtlMinutes: 9999 });
    assert.equal(updatedHigh.cacheTtlMinutes, 1440);

    db.flushDbSync();
    const storeFile = path.join(tmpDir, 'clashscout-store.json');
    assert.equal(fs.existsSync(storeFile), true);
  });

  it('normalizes player cache keys, caps draft bans at 5, and clears cache', () => {
    assert.equal(db.makePlayerCacheKey('euw1', ' Faker ', ' KR1 '), 'euw1:faker#kr1');

    const bans = Array.from({ length: 7 }, (_, i) => ({
      priority: i + 1,
      championName: `Champ${i + 1}`,
      championKey: `Champ${i + 1}`,
    }));
    const saved = db.saveTeamDraft('draft-team-1', {
      bans,
      teamNote: 'Focus top early',
      playerNotes: { 'Faker#KR1': 'Ban Azir' },
    });
    assert.equal(saved.bans.length, 5);
    assert.equal(db.getTeamDraft('draft-team-1').teamNote, 'Focus top early');

    db.setCachedMatch({
      schemaVersion: 2,
      matchId: 'EUW1_12345',
      queueId: 700,
      gameCreation: Date.now(),
      gameDurationSec: 1800,
      teams: [],
    });
    assert.ok(db.getCachedMatch('EUW1_12345'));
    db.clearPlayerAndMatchCache();
    assert.equal(db.getCachedMatch('EUW1_12345'), null);
  });

  it('updates LCU status on heartbeat and persists live bracket on sync', () => {
    const hb = handleLcuHeartbeat({
      connected: true,
      currentSummoner: 'ScoutUser#EUW',
      region: 'euw1',
      inClash: false,
    });
    assert.equal(hb.connected, true);
    assert.equal(hb.currentSummoner, 'ScoutUser#EUW');
    assert.equal(getLcuStatus().connected, true);

    const demo = getOfflineTestBracket('ScoutUser#EUW', 'euw1');
    const synced = handleLcuSync(demo);
    assert.equal(synced.inClash, true);
    assert.equal(db.loadBracketState('live')?.bracketId, demo.bracketId);
  });

  it('loads warm DDragon cache from disk without network calls', () => {
    const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clashscout-ddragon-'));
    try {
      fs.writeFileSync(
        path.join(cacheDir, 'ddragon-cache.json'),
        JSON.stringify({
          version: '16.1.1',
          savedAt: Date.now(),
          champions: [{ id: 266, key: 'Aatrox', name: 'Aatrox' }],
          spells: [],
          runes: [],
        }),
        'utf-8'
      );
      initDDragonCache(cacheDir);
      assert.equal(getDDragonVersion(), '16.1.1');
      assert.equal(getChampionById(266).name, 'Aatrox');
      assert.equal(getAllChampions().length, 1);
    } finally {
      fs.rmSync(cacheDir, { recursive: true, force: true });
    }
  });

  it('skips writing store file when clean and writes once mutated', () => {
    const cleanDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clashscout-dirty-'));
    try {
      db.initDb(cleanDir);
      db.flushDbSync();
      assert.equal(fs.existsSync(path.join(cleanDir, 'clashscout-store.json')), false);

      db.updateSettings({ defaultRegion: 'kr' });
      db.flushDbSync();
      assert.equal(fs.existsSync(path.join(cleanDir, 'clashscout-store.json')), true);
    } finally {
      db.initDb(tmpDir);
      fs.rmSync(cleanDir, { recursive: true, force: true });
    }
  });
});
