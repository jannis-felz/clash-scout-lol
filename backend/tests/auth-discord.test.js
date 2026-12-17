'use strict';

const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const db = require('../dist/db');
const {
  buildDiscordScoutingEmbed,
  isValidDiscordWebhookUrl,
  maskWebhookUrl,
} = require('../dist/discordWebhook');

describe('Auth, Discord webhook & timeline cache tests', () => {
  let tmpDir;

  before(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clashscout-auth-discord-'));
    db.initDb(tmpDir);
  });

  after(() => {
    db.flushDbSync();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('validates Discord webhook URLs strictly', () => {
    assert.equal(
      isValidDiscordWebhookUrl('https://discord.com/api/webhooks/123456789/abcdef-token'),
      true
    );
    assert.equal(
      isValidDiscordWebhookUrl('https://discordapp.com/api/webhooks/123456789/abcdef-token'),
      true
    );
    assert.equal(
      isValidDiscordWebhookUrl('http://discord.com/api/webhooks/123456789/abcdef-token'),
      false
    );
    assert.equal(
      isValidDiscordWebhookUrl('https://evil.example.com/api/webhooks/123456789/abcdef-token'),
      false
    );
    assert.equal(isValidDiscordWebhookUrl('https://discord.com/api/webhooks/'), false);
    assert.equal(isValidDiscordWebhookUrl('https://discord.com/channels/123/456'), false);
    assert.equal(isValidDiscordWebhookUrl('not-a-url'), false);
    assert.equal(isValidDiscordWebhookUrl(''), false);
  });

  it('masks webhook URLs while preserving empty string for unset URLs', () => {
    assert.equal(maskWebhookUrl(''), '');
    assert.equal(maskWebhookUrl('   '), '');
    assert.equal(
      maskWebhookUrl('https://discord.com/api/webhooks/123456789/secretToken987654'),
      'https://discord.com/api/webhooks/...987654'
    );
    assert.equal(
      maskWebhookUrl('https://discordapp.com/api/webhooks/123/abc123'),
      'https://discordapp.com/api/webhooks/...abc123'
    );
  });

  it('builds Discord scouting embed with ban priorities, notes, roster, links, and Discord limits', () => {
    const longNote = 'X'.repeat(1500);
    const roles = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
    const members = roles.map((position, i) => ({
      gameName: `Player${i + 1}`,
      tagLine: 'EUW',
      position,
      role: i === 0 ? 'CAPTAIN' : 'MEMBER',
    }));

    const team = {
      teamId: 'team-1',
      name: 'Test Squad',
      shortName: 'TST',
      iconId: 1,
      tier: 1,
      isOwnTeam: false,
      isNextOpponent: true,
      members,
    };

    const scouting = {
      teamId: 'team-1',
      teamName: 'Test Squad',
      shortName: 'TST',
      region: 'euw1',
      fetchedAt: Date.now(),
      banSuggestions: [],
      players: members.map((m, i) => ({
        gameName: m.gameName,
        tagLine: m.tagLine,
        position: m.position,
        role: m.role,
        soloRank: {
          queueType: 'RANKED_SOLO_5x5',
          tier: 'DIAMOND',
          rank: 'II',
          leaguePoints: 50,
          wins: 30,
          losses: 20,
          winrate: 60,
          hotStreak: i === 0,
        },
        topMastery: [],
        recentChampions: {
          all: [],
          clash: [],
          ranked: [
            {
              championId: 100 + i,
              championName: `ChampA${i}`,
              championKey: `ChampA${i}`,
              games: 12,
              wins: 8,
              winrate: 67,
              avgKills: 5,
              avgDeaths: 3,
              avgAssists: 6,
              kda: 3.67,
            },
            {
              championId: 200 + i,
              championName: `ChampB${i}`,
              championKey: `ChampB${i}`,
              games: 6,
              wins: 3,
              winrate: 50,
              avgKills: 4,
              avgDeaths: 4,
              avgAssists: 5,
              kda: 2.25,
            },
          ],
        },
        clashMatches: [],
        gamesAnalyzed: { all: 20, ranked: 18, clash: 2 },
        badges: i === 0 ? [{ type: 'OTP', detail: '80% games' }] : [],
        fetchedAt: Date.now(),
      })),
    };

    const draft = {
      teamId: 'team-1',
      bans: [
        { priority: 1, championName: 'Azir', championKey: 'Azir', targetPlayer: 'Player3#EUW', reason: 'OTP' },
        { priority: 2, championName: 'LeeSin', championKey: 'LeeSin', targetPlayer: 'Player2#EUW' },
      ],
      teamNote: longNote,
      playerNotes: {
        'Player1#EUW': 'Watch level 1 cheese',
      },
      updatedAt: Date.now(),
    };

    const payload = buildDiscordScoutingEmbed({
      team,
      scouting,
      draft,
      region: 'euw1',
      lang: 'en',
    });

    assert.equal(payload.username, 'Clash Scout');
    assert.equal(payload.embeds.length, 1);

    const embed = payload.embeds[0];
    assert.ok(embed.title.includes('Test Squad'));
    assert.ok(embed.fields.length <= 25);
    assert.ok(embed.fields.every((f) => f.value.length > 0 && f.value.length <= 1024));

    const serialized = JSON.stringify(embed);
    assert.ok(serialized.includes('Azir'));
    assert.ok(serialized.includes('LeeSin'));
    assert.ok(serialized.includes('Player1#EUW'));
    assert.ok(serialized.includes('DIAMOND II (60% WR)'));
    assert.ok(serialized.includes('ChampA0 12G 67%'));
    assert.ok(serialized.includes('[OTP]'));
    assert.ok(serialized.includes('Watch level 1 cheese'));
    assert.ok(serialized.includes('https://op.gg/multisearch/euw'));
    assert.ok(serialized.includes('https://u.gg/lol/multisearch?region=euw1'));
  });

  it('saves, masks, validates, and clears Discord webhook URL in db settings', () => {
    const validUrl = 'https://discord.com/api/webhooks/999888777/tokenXYZ123';
    const saved = db.updateSettings({ discordWebhookUrl: `  ${validUrl}  ` });

    assert.equal(saved.hasDiscordWebhook, true);
    assert.equal(saved.discordWebhookMasked, 'https://discord.com/api/webhooks/...XYZ123');
    assert.equal(db.getDiscordWebhookUrl(), validUrl);

    assert.throws(
      () => db.updateSettings({ discordWebhookUrl: 'http://discord.com/api/webhooks/1/2' }),
      /Invalid Discord webhook URL/
    );
    assert.equal(db.getDiscordWebhookUrl(), validUrl);

    const cleared = db.updateSettings({ discordWebhookUrl: '' });
    assert.equal(cleared.hasDiscordWebhook, false);
    assert.equal(cleared.discordWebhookMasked, '');
    assert.equal(db.getDiscordWebhookUrl(), '');
  });

  it('stores, retrieves, and clears timeline cache entries', () => {
    const matchId = 'EUW1_1234567890';
    assert.equal(db.getCachedTimeline(matchId), null);

    const summary = {
      schemaVersion: 1,
      matchId,
      frameInterval: 60000,
      participants: [{ participantId: 1, puuid: 'puuid-1' }],
      earlyFrames: [
        {
          timestamp: 60000,
          positions: { 1: { x: 1000, y: 2000 } },
        },
      ],
      earlyEvents: [
        {
          type: 'WARD_PLACED',
          timestamp: 55000,
          creatorId: 1,
        },
      ],
    };

    db.setCachedTimeline(summary);
    const loaded = db.getCachedTimeline(matchId);
    assert.deepEqual(loaded, summary);

    db.clearPlayerAndMatchCache();
    assert.equal(db.getCachedTimeline(matchId), null);
  });
});
