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
  const { profile, freePoints, spend, refund, openRegion, recordRun } = await import(
    '../src/game/progression.js'
  );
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
  assert.equal(profile.scores.length, 5);

  saved = JSON.stringify({ earned: 9, clears: [true, false, false], map: 2, scores: [20, 0, 1800] });
  const old = await import('../src/game/progression.js?old');
  assert.equal(old.profile.map, 2);
  assert.equal(old.profile.earned, 9);
  assert.ok(old.openRegion(2));
  assert.equal(old.openRegion(3), false);
  const reloaded = await import('../src/game/progression.js?reload');
  assert.ok(reloaded.openRegion(2));
  assert.deepEqual(reloaded.profile.scores, [20, 0, 1800, 0, 0]);
});

test('a full pre-expansion build survives reload, refunds and the 18-point limit', async (t) => {
  const ranks = Array(27).fill(0);
  for (const id of [0, 0, 1, 2, 12, 14, 3, 3, 4, 5, 18, 20, 6, 6, 7, 8, 24, 26]) ranks[id]++;
  let save = JSON.stringify({ earned: 18, ranks });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => save,
      setItem: (_, data) => {
        save = data;
      },
    },
  });
  const tree = await import('../src/game/progression.js?beforeExpansion');
  setRun({ region: 0, earned: 0 });
  assert.deepEqual(tree.profile.ranks, [...ranks, 0, 0, 0, 0, 0, 0]);
  assert.equal(tree.freePoints(), 0);
  assert.equal(tree.grant(3), 0);
  assert.equal(tree.spend(27), false);
  assert.ok(tree.refund(26));
  assert.ok(tree.spend(27));
  assert.equal(tree.refund(0), false);
  assert.equal(tree.refund(14), false);
  assert.equal(tree.spend(29), false);
  const loaded = await import('../src/game/progression.js?afterExpansion');
  assert.deepEqual(loaded.profile.ranks, tree.profile.ranks);
  assert.equal(loaded.freePoints(), 0);
  assert.equal(loaded.profile.earned, 18);
});

test('each sixth row requires its own ultimate and allows one reversible choice', async () => {
  const { profile, spend, refund, lanes, freePoints } = await import(
    '../src/game/progression.js?choices'
  );
  profile.earned = 18;
  for (const ids of lanes) {
    profile.ranks.fill(0);
    const [root, second, , third, , , spec, , ultimate, left, right] = ids;
    for (const id of [root, root, second, third, spec]) assert.ok(spend(id));
    assert.equal(spend(left), false);
    assert.equal(spend(right), false);
    assert.ok(spend(ultimate));
    for (const [chosen, other] of [
      [left, right],
      [right, left],
    ]) {
      assert.ok(spend(chosen));
      assert.equal(spend(chosen), false);
      assert.equal(spend(other), false);
      assert.equal(refund(ultimate), false);
      assert.equal(refund(root), false);
      assert.ok(refund(chosen));
      assert.equal(freePoints(), 12);
    }
    assert.ok(refund(ultimate));
  }
});

test('Refund All and undo apply only to the selected class and survive a reload', async (t) => {
  let saved = '{}';
  globalThis.localStorage = { getItem: () => saved, setItem: (_, value) => (saved = value) };
  t.after(() => delete globalThis.localStorage);
  const { profile, spend, refundAll, freePoints } = await import('../src/game/progression.js?allPoints');
  profile.earned = 18;
  for (const id of [0, 0, 1, 2, 12, 14, 3, 3, 4, 5, 18, 20, 6, 6, 7, 8, 24, 26]) assert.ok(spend(id));
  const mage = profile.ranks.slice();
  assert.equal(freePoints(), 0);
  const restore = refundAll();
  assert.equal(freePoints(), 18);
  assert.equal(refundAll(), undefined);
  restore();
  assert.deepEqual(profile.ranks, mage);
  profile.classId = 'necromancer';
  for (const id of [0, 1, 9, 3, 4, 15]) assert.ok(spend(id));
  const soul = profile.soulRanks.slice();
  const undo = refundAll();
  assert.equal(profile.hero, 'necromancer');
  assert.equal(freePoints(), 18);
  assert.deepEqual(profile.ranks, mage);
  const reset = await import('../src/game/progression.js?allReset');
  assert.equal(reset.freePoints(), 18);
  assert.deepEqual(reset.profile.ranks, mage);
  undo();
  assert.equal(profile.hero, 'gravecaller');
  assert.deepEqual(profile.soulRanks, soul);
  const restored = await import('../src/game/progression.js?allRestored');
  assert.deepEqual(restored.profile.soulRanks, soul);
  const stale = refundAll();
  assert.ok(spend(6));
  stale();
  assert.equal(profile.hero, 'hexbinder');
  assert.equal(freePoints(), 17);
});
