import test from 'node:test';
import assert from 'node:assert/strict';
import { game, setRun } from '../src/core/session.js';
import { finale, stages } from '../src/game/constants.js';
import { lastTier } from '../src/game/ascension.js';
import { itemOf, readGear, rollLoot } from '../src/game/gear.js';

function saveFixture(t, data = {}) {
  let saved = JSON.stringify(data);
  globalThis.localStorage = {
    getItem: () => saved,
    setItem: (_, value) => (saved = value),
  };
  t.after(() => {
    delete globalThis.localStorage;
    setRun(null);
  });
}

function run(region, tier = 0) {
  setRun({ region, tier, loot: [], earned: 0 });
}

test('Titan victory gives one shared unlock reminder until the picker opens, even across reloads', async (t) => {
  saveFixture(t, { clears: stages.map((_, i) => i !== finale) });
  const first = await import('../src/game/progression.js?beforeTitan');
  run(finale);
  first.recordRun(false, 0);
  assert.equal(first.pendingTier(0), 0);
  first.recordRun(true, 100);
  const win = await import('../src/game/progression.js?afterTitan');
  for (const i of stages.keys()) assert.equal(win.pendingTier(i), 1);
  win.profile.classId = 'necromancer';
  win.reviewTier(1);
  const again = await import('../src/game/progression.js?afterReview');
  again.profile.classId = 'mage';
  again.recordRun(true, 200);
  assert.equal(again.unlockedTier(finale), 1);
  for (const i of stages.keys()) assert.equal(again.pendingTier(i), 0);
});

test('tier reminders follow the stage across classes and clear once for everyone', async (t) => {
  saveFixture(t, { clears: stages.map(() => true) });
  const p = await import('../src/game/progression.js?legacyTitan');
  assert.equal(p.pendingTier(0), 1);
  p.reviewTier(0);
  run(0, 1);
  p.recordRun(true, 10);
  const next = await import('../src/game/progression.js?newTier');
  assert.equal(next.pendingTier(0), 2);
  assert.equal(next.pendingTier(1), 0);
  next.profile.classId = 'necromancer';
  assert.equal(next.pendingTier(0), 2);
  next.reviewTier(0);
  next.profile.classId = 'mage';
  assert.equal(next.pendingTier(0), 0);
  next.recordRun(true, 10);
  assert.equal(next.pendingTier(0), 0);
  for (let tier = 2; tier <= lastTier; tier++) {
    run(0, tier);
    next.recordRun(true, 100);
    assert.equal(next.pendingTier(0), tier < lastTier ? tier + 1 : 0);
    assert.equal(next.activeGear().unseen.length, tier - 1);
    assert.equal(next.activeGear().unseen.at(-1), game.loot[0].id);
    next.reviewTier(0);
  }
});

test('a filtered gear visit only acknowledges its slot, including on defeat and after reload', async (t) => {
  saveFixture(t);
  const p = await import('../src/game/progression.js?unreadGear');
  run(0);
  p.collectGear(0);
  p.recordRun(false, 0);
  const [island] = p.activeGear().unseen;
  assert.ok(island);
  p.profile.classId = 'necromancer';
  run(finale);
  p.collectGear(0);
  const [a, b] = game.loot;
  assert.notEqual(itemOf(a.id).slot, itemOf(b.id).slot);
  assert.deepEqual(p.activeGear().unseen, [a.id, b.id]);
  p.reviewGear(itemOf(a.id).slot);
  const reload = await import('../src/game/progression.js?afterPartialReview');
  assert.deepEqual(reload.activeGear().unseen, [b.id]);
  reload.reviewGear();
  assert.deepEqual(reload.activeGear().unseen, []);
  reload.profile.classId = 'mage';
  assert.deepEqual(reload.activeGear().unseen, [island]);
  reload.reviewGear();
  const done = await import('../src/game/progression.js?afterGearReview');
  assert.deepEqual(done.activeGear().unseen, []);
  assert.deepEqual(done.activeGear().owned, [island]);
});

test('duplicates, old gear, and invalid save entries never add a reminder', () => {
  const gear = readGear();
  for (let i = 0; i < 8; i++) rollLoot(gear, 0, 0, () => 0);
  const previous = readGear({ owned: gear.owned });
  assert.equal(rollLoot(previous, 0, 0, () => 0).duplicate, true);
  assert.deepEqual(previous.unseen, []);
  const [id] = gear.owned;
  const restored = readGear({ owned: [id], unseen: [id, id, gear.owned[1], 'bad'] });
  assert.deepEqual(restored.unseen, [id]);
});
