'use strict';

const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { startClashScoutServer } = require('../dist/index');
const { getOfflineTestBracket } = require('../dist/demoData');

describe('Backend HTTP API integration tests', () => {
  let dataDir;
  let publicDir;
  let handle;
  let baseUrl;
  let originalApiKey;

  before(async () => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clashscout-api-data-'));
    publicDir = fs.mkdtempSync(path.join(os.tmpdir(), 'clashscout-api-public-'));
    fs.writeFileSync(
      path.join(publicDir, 'index.html'),
      '<!doctype html><html><head><title>ClashScout</title></head><body><div id="root"></div></body></html>',
      'utf-8'
    );

    originalApiKey = process.env.RIOT_API_KEY;
    delete process.env.RIOT_API_KEY;

    handle = await startClashScoutServer({
      port: 0,
      host: '127.0.0.1',
      dataDir,
      publicDir,
      isDesktop: true,
      enableLcuWatcher: false,
    });
    baseUrl = `http://127.0.0.1:${handle.port}`;
  });

  after(async () => {
    if (handle) {
      await handle.close();
    }
    if (originalApiKey !== undefined) {
      process.env.RIOT_API_KEY = originalApiKey;
    } else {
      delete process.env.RIOT_API_KEY;
    }
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.rmSync(publicDir, { recursive: true, force: true });
  });

  it('GET /api/health returns desktop status and ddragonVersion', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.isDesktop, true);
    assert.equal(typeof body.appVersion, 'string');
    assert.ok(body.appVersion.length > 0);
    assert.equal(typeof body.ddragonVersion, 'string');
    assert.ok(body.ddragonVersion.length > 0);
  });

  it('GET/PUT /api/settings persists settings, masks and clears API key', async () => {
    const putRes = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        riotApiKey: 'RGAPI-abcdefgh-1111-2222-3333-444455556666',
        defaultRegion: 'eun1',
        cacheTtlMinutes: 30,
      }),
    });
    assert.equal(putRes.status, 200);
    const updated = await putRes.json();
    assert.equal(updated.hasApiKey, true);
    assert.equal(updated.defaultRegion, 'eun1');
    assert.equal(updated.cacheTtlMinutes, 30);
    assert.ok(updated.apiKeyMasked.includes('...'));

    const clearRes = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ riotApiKey: '' }),
    });
    assert.equal(clearRes.status, 200);
    const cleared = await clearRes.json();
    assert.equal(cleared.hasApiKey, false);

    const getRes = await fetch(`${baseUrl}/api/settings`);
    assert.equal(getRes.status, 200);
    const fetched = await getRes.json();
    assert.equal(fetched.defaultRegion, 'eun1');
  });

  it('GET /api/bracket?mode=demo returns 2 teams with 5 players each', async () => {
    const res = await fetch(`${baseUrl}/api/bracket?mode=demo`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.mode, 'demo');
    assert.equal(body.bracket.teams.length, 2);
    assert.equal(body.bracket.teams[0].members.length, 5);
    assert.equal(body.bracket.teams[1].members.length, 5);
  });

  it('POST /api/lcu/heartbeat and /api/lcu/sync update live bracket state', async () => {
    const hbRes = await fetch(`${baseUrl}/api/lcu/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connected: true, currentSummoner: 'ApiTester#EUW', region: 'euw1', inClash: false }),
    });
    assert.equal(hbRes.status, 200);
    assert.deepEqual(await hbRes.json(), { ok: true });

    const badSync = await fetch(`${baseUrl}/api/lcu/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invalid: true }),
    });
    assert.equal(badSync.status, 200);
    assert.equal((await badSync.json()).ok, false);

    const bracket = getOfflineTestBracket('ApiTester#EUW', 'euw1');
    const goodSync = await fetch(`${baseUrl}/api/lcu/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bracket),
    });
    assert.equal(goodSync.status, 200);
    assert.deepEqual(await goodSync.json(), { ok: true });

    const liveRes = await fetch(`${baseUrl}/api/bracket?mode=live`);
    assert.equal(liveRes.status, 200);
    const liveBody = await liveRes.json();
    assert.equal(liveBody.mode, 'live');
    assert.equal(liveBody.bracket.bracketId, bracket.bracketId);
  });

  it('PUT/GET /api/draft/:teamId persists notes and caps bans at 5', async () => {
    const bans = Array.from({ length: 6 }, (_, i) => ({
      priority: i + 1,
      championName: `Champ${i + 1}`,
      championKey: `Champ${i + 1}`,
    }));
    const putRes = await fetch(`${baseUrl}/api/draft/test-team-2`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bans,
        teamNote: 'Early herald priority',
        playerNotes: { 'P1#EUW': 'Plays scaling' },
      }),
    });
    assert.equal(putRes.status, 200);
    const saved = await putRes.json();
    assert.equal(saved.bans.length, 5);

    const getRes = await fetch(`${baseUrl}/api/draft/test-team-2`);
    assert.equal(getRes.status, 200);
    const fetched = await getRes.json();
    assert.equal(fetched.teamNote, 'Early herald priority');
    assert.equal(fetched.bans.length, 5);
  });

  it('POST /api/scout/team validates input and returns demo scouting', async () => {
    const badRes = await fetch(`${baseUrl}/api/scout/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(badRes.status, 400);

    const demo = getOfflineTestBracket(undefined, 'euw1');
    const oppTeam = demo.teams.find((t) => t.teamId === 'test-team-2');
    const okRes = await fetch(`${baseUrl}/api/scout/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team: oppTeam, region: 'euw1', forceRefresh: false }),
    });
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.equal(body.players.length, 5);
    assert.ok(Array.isArray(body.banSuggestions));
    assert.ok(body.banSuggestions.length > 0);
  });

  it('POST /api/scout/manual rejects empty player lists and POST /api/cache/clear succeeds', async () => {
    const manualRes = await fetch(`${baseUrl}/api/scout/manual`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ players: [] }),
    });
    assert.equal(manualRes.status, 400);

    const cacheRes = await fetch(`${baseUrl}/api/cache/clear`, { method: 'POST' });
    assert.equal(cacheRes.status, 200);
    assert.deepEqual(await cacheRes.json(), { ok: true });
  });

  it('serves 404 JSON for unknown /api/* routes and index.html for SPA routes', async () => {
    const api404 = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(api404.status, 404);
    const errBody = await api404.json();
    assert.equal(errBody.error, 'API route not found');

    const spaRes = await fetch(`${baseUrl}/bracket`);
    assert.equal(spaRes.status, 200);
    const html = await spaRes.text();
    assert.ok(html.includes('ClashScout'));
  });

  it('GET /api/health reports apiKeyStatus and new endpoints handle unconfigured states cleanly', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.apiKeyStatus, 'missing');

    const badWebhookPut = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ discordWebhookUrl: 'http://evil.example.com/hook' }),
    });
    assert.equal(badWebhookPut.status, 400);

    const okWebhookPut = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        discordWebhookUrl: 'https://discord.com/api/webhooks/123456789/secret-token-value',
      }),
    });
    assert.equal(okWebhookPut.status, 200);
    const updatedSettings = await okWebhookPut.json();
    assert.equal(updatedSettings.hasDiscordWebhook, true);
    assert.ok(!updatedSettings.discordWebhookMasked.includes('secret-token-value'));

    await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ discordWebhookUrl: '' }),
    });

    const postNoWebhook = await fetch(`${baseUrl}/api/discord/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ team: { teamId: 't1', name: 'Test', shortName: 'TST', iconId: 1, tier: 1, isOwnTeam: false, isNextOpponent: false, members: [] } }),
    });
    assert.equal(postNoWebhook.status, 400);

    const tournamentsRes = await fetch(`${baseUrl}/api/clash/tournaments`);
    assert.equal(tournamentsRes.status, 200);
    assert.deepEqual(await tournamentsRes.json(), { tournaments: [], hasApiKey: false });

    const liveGamesRes = await fetch(`${baseUrl}/api/bracket/live-games`);
    assert.equal(liveGamesRes.status, 200);
    assert.deepEqual(await liveGamesRes.json(), { liveGames: [] });

    const csRes = await fetch(`${baseUrl}/api/lcu/champ-select`);
    assert.equal(csRes.status, 200);
    const cs = await csRes.json();
    assert.equal(cs.active, false);
  });
});
