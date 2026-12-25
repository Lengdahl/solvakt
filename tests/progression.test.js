import test from 'node:test';
import assert from 'node:assert/strict';
import { setRun } from '../src/core/session.js';

test('load a 0.9 save, enforce prerequisites, and persist the first win', async (t) => {
  const saveKey = 'solvakt.progress.v1';
  let saved = JSON.stringify({
    earned: 4,
    ranks: [1],
    scores: [800, 0, 0],
    clears: [false, false, false],
  });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem(key) {
        assert.equal(key, saveKey);
        return saved;
      },
      setItem(key, value) {
        assert.equal(key, saveKey);
        saved = value;
      },
    },
  });
  const { profile, freePoints, spend, refund, openRegion, recordRun } =
    await import('../src/game/progression.js');
  assert.equal(profile.scores[0], 800);
  assert.equal(freePoints(), 3);
  assert.equal(openRegion(1), false);
  assert.equal(spend(9), true);
  assert.equal(refund(0), false);
  assert.equal(refund(9), true);
  setRun({ region: 0, earned: 0 });
  assert.equal(recordRun(true, 1200), true);
  assert.equal(recordRun(true, 600), false);
  assert.ok(openRegion(1));
  assert.equal(openRegion(2), false);
  assert.equal(openRegion(3), false);
  const data = JSON.parse(saved);
  assert.equal(data.scores[0], 1200);
  assert.equal(data.earned, 7);
  setRun({ region: 1, earned: 0 });
  recordRun(true, 1300);
  assert.ok(openRegion(2));
  assert.equal(openRegion(3), false);
  setRun({ region: 2, earned: 0 });
  recordRun(true, 1420);
  assert.ok(openRegion(3));
  assert.equal(openRegion(4), false);
  assert.equal(profile.scores.length, 4);

  saved = JSON.stringify({ earned: 9, clears: [true, false, false], map: 2, scores: [20, 0, 1800] });
  const old = await import('../src/game/progression.js?old');
  assert.equal(old.profile.map, 2);
  assert.equal(old.profile.earned, 9);
  assert.ok(old.openRegion(2));
  assert.equal(old.openRegion(3), false);
  const reloaded = await import('../src/game/progression.js?reload');
  assert.ok(reloaded.openRegion(2));
  assert.deepEqual(reloaded.profile.scores, [20, 0, 1800, 0]);
});
