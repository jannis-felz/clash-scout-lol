'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const { EMPTY_CHAMP_SELECT, normalizeChampSelectSession } = require('../dist/lcuWatcher');

describe('normalizeChampSelectSession', () => {
  it('returns inactive EMPTY_CHAMP_SELECT state for null or invalid inputs', () => {
    const fixedNow = 1700000000000;

    assert.deepEqual(normalizeChampSelectSession(null, fixedNow), {
      ...EMPTY_CHAMP_SELECT,
      updatedAt: fixedNow,
    });
    assert.deepEqual(normalizeChampSelectSession(undefined, fixedNow), {
      ...EMPTY_CHAMP_SELECT,
      updatedAt: fixedNow,
    });
    assert.deepEqual(normalizeChampSelectSession('invalid', fixedNow), {
      ...EMPTY_CHAMP_SELECT,
      updatedAt: fixedNow,
    });
    assert.deepEqual(normalizeChampSelectSession([], fixedNow), {
      ...EMPTY_CHAMP_SELECT,
      updatedAt: fixedNow,
    });
  });

  it('splits completed bans by team, deduplicates them, and ignores uncompleted or empty bans', () => {
    const raw = {
      timer: { phase: 'BAN_PICK', adjustedTimeLeftInPhase: 21500 },
      myTeam: [{ cellId: 0 }, { cellId: 1 }],
      theirTeam: [{ cellId: 5 }, { cellId: 6 }],
      actions: [
        [
          { type: 'ban', actorCellId: 0, championId: 157, completed: true },
          { type: 'ban', actorCellId: 1, championId: 157, completed: true }, // duplicate myTeam ban
          { type: 'ban', actorCellId: 5, championId: 238, completed: true },
          { type: 'ban', actorCellId: 6, championId: 777, completed: false }, // uncompleted
          { type: 'ban', actorCellId: 0, championId: 0, completed: true }, // no champ
          { type: 'pick', actorCellId: 0, championId: 86, completed: true }, // pick, not ban
        ],
      ],
    };

    const result = normalizeChampSelectSession(raw, 12345);
    assert.equal(result.active, true);
    assert.deepEqual(result.myTeamBans, [157]);
    assert.deepEqual(result.theirTeamBans, [238]);
    assert.equal(result.updatedAt, 12345);
  });

  it('extracts picks, championPickIntent hovers, and normalizes assigned positions', () => {
    const raw = {
      timer: { phase: 'PLANNING', adjustedTimeLeftInPhase: 12000 },
      myTeam: [
        { cellId: 0, championId: 86, championPickIntent: 0, assignedPosition: 'top' },
        { cellId: 1, championId: 0, championPickIntent: 64, assignedPosition: 'JUNGLE' },
        { cellId: 2, championId: 0, championPickIntent: 103, assignedPosition: 'mid' },
      ],
      theirTeam: [
        { cellId: 5, championId: 222, championPickIntent: 0, assignedPosition: 'adc' },
        { cellId: 6, championId: 0, championPickIntent: 412, assignedPosition: 'support' },
      ],
      actions: [],
    };

    const result = normalizeChampSelectSession(raw, 999);
    assert.deepEqual(result.myTeamPicks, [
      { cellId: 0, championId: 86, championPickIntent: 0, assignedPosition: 'TOP', completed: true },
      { cellId: 1, championId: 0, championPickIntent: 64, assignedPosition: 'JUNGLE', completed: false },
      { cellId: 2, championId: 0, championPickIntent: 103, assignedPosition: 'MIDDLE', completed: false },
    ]);
    assert.deepEqual(result.theirTeamPicks, [
      { cellId: 5, championId: 222, championPickIntent: 0, assignedPosition: 'BOTTOM', completed: true },
      { cellId: 6, championId: 0, championPickIntent: 412, assignedPosition: 'UTILITY', completed: false },
    ]);
  });

  it('extracts phase and timer with safe defaults', () => {
    const planning = normalizeChampSelectSession({
      timer: { phase: 'PLANNING', adjustedTimeLeftInPhase: 15000 },
    });
    assert.equal(planning.phase, 'PLANNING');
    assert.equal(planning.timeLeftMs, 15000);

    const finalization = normalizeChampSelectSession({
      timer: { phase: 'FINALIZATION', adjustedTimeLeftInPhase: 30000 },
    });
    assert.equal(finalization.phase, 'FINALIZATION');
    assert.equal(finalization.timeLeftMs, 30000);

    const fallback = normalizeChampSelectSession({
      timer: { phase: 'UNKNOWN_PHASE', adjustedTimeLeftInPhase: -500 },
    });
    assert.equal(fallback.phase, 'BAN_PICK');
    assert.equal(fallback.timeLeftMs, 0);
  });
});
