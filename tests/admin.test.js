import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import { gearStats, itemOf, legendaryGear, legendarySet, poolFor, slots } from '../src/game/gear.js';

function browser(t, search, data) {
  const writes = [];
  const storage = {
    getItem: () => data,
    setItem: (key, value) => writes.push([key, value]),
    get solvaktBest() {
      return '456';
    },
    set solvaktBest(n) {
      writes.push(['solvaktBest', n]);
    },
  };
  for (const [key, value] of Object.entries({ localStorage: storage, location: { search } })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  return writes;
}

test('all five presets use real Legendary drops, one per slot', () => {
  const gear = legendaryGear();
  assert.equal(gear.owned.length, 24);
  assert.deepEqual(gearStats(gear), { hp: 120, bonus: [50, 50, 25, 28] });
  for (const aspect of [0, 1, 2, 3]) {
    gear.worn = legendarySet(aspect);
    assert.equal(gear.worn.length, slots.length);
    gear.worn.forEach((id, slot) => {
      const item = itemOf(id);
      assert.ok(gear.owned.includes(id));
      assert.ok(poolFor(item.region, item.rank).includes(slot));
      assert.equal(item.slot, slot);
      assert.equal(item.region, 3);
      assert.equal(item.tier, 3);
      assert.equal(item.aspect, aspect);
    });
    const expected = [0, 0, 0, 0];
    expected[aspect] = aspect === 3 ? 168 : 150;
    assert.deepEqual(gearStats(gear), { hp: 120, bonus: expected });
  }
});

test('test runs use the real mage and talents without writing a single reward or profile change', async (t) => {
  const hat = '0-0-0-0-1';
  const save = JSON.stringify({
    earned: 3,
    ranks: [0, 0, 0, 1],
    gear: { owned: [hat], worn: [null, hat] },
    scores: [123, 0, 0, 0],
  });
  const writes = browser(t, '?admin=1', save);
  const tree = await import('../src/game/progression.js');
  const { beginRun } = await import('../src/game/run.js');
  const { resolveBoss, startBoss } = await import('../src/game/encounters.js');
  const { spawn } = await import('../src/game/enemies.js');
  const { hit } = await import('../src/game/combat.js');
  const { profile } = tree;
  assert.ok(tree.adminMode);
  assert.deepEqual(profile.gear, legendaryGear());
  assert.equal(tree.openRegion(3), true);
  assert.equal(tree.openRegion(4), true);
  assert.equal(tree.openRegion(5), false);
  assert.ok(tree.openRegion('orrery'));
  assert.equal(tree.unlockedTier('orrery'), 0);
  beginRun('orrery');
  game.boss.hp = 0;
  assert.ok(resolveBoss());
  assert.deepEqual(game.loot, []);
  assert.equal(tree.recordRun(true, 0), false);
  assert.equal(profile.orreryBest.mage, 0);
  assert.ok(tree.openRegion('riftfall'));
  assert.equal(tree.unlockedTier('riftfall'), 0);
  beginRun('riftfall');
  game.boss.hp = 0;
  assert.ok(resolveBoss());
  assert.deepEqual(game.loot, []);
  assert.equal(tree.recordRun(true, 0), false);
  assert.equal(profile.riftBest.mage, 0);
  assert.ok(tree.openRegion('endless'));
  assert.equal(tree.unlockedTier('endless'), 0);
  beginRun('endless');
  startBoss(spawn);
  hit(game.boss, 1e6, 'Foxfire Dart');
  resolveBoss();
  assert.deepEqual(game.loot, []);
  assert.equal(tree.recordRun(false, 0), false);
  assert.equal(profile.bestWave.mage, 0);
  assert.equal(tree.openRegion(-1), false);
  profile.map = 3;
  tree.saveProgress();
  beginRun(3);
  assert.equal(game.player.max, 235);
  assert.ok(game.mage.regal && game.mage.wings);
  assert.equal(tree.grant(1), 0);
  assert.ok(tree.spend(0));
  tree.toggleGear(legendarySet(2)[0]);
  assert.deepEqual(game.gear.bonus, [50, 50, 25, 28]);
  assert.deepEqual(gearStats(profile.gear).bonus, [25, 50, 50, 28]);
  startBoss(spawn);
  hit(game.boss, 1e6, 'Foxfire Dart');
  resolveBoss();
  assert.equal(game.bossesDown, 1);
  assert.deepEqual(game.loot, []);
  assert.equal(profile.gear.owned.length, 24);
  assert.equal(tree.recordRun(false, 500), false);
  assert.equal(tree.recordRun(true, 1000), false);
  beginRun(4);
  const { tick } = await import('../src/game/simulation.js');
  game.player.immune = 60;
  hit(game.boss, 1e6, 'Foxfire Dart');
  for (let i = 0; i < 900; i++) tick(1 / 60);
  hit(game.boss, 1e6, 'Foxfire Dart');
  tick(0.01);
  for (const w of game.boss.wardens) hit(w, 1e6, 'Foxfire Dart');
  tick(0.01);
  hit(game.boss, 1e6, 'Foxfire Dart');
  assert.equal(resolveBoss(), true);
  assert.deepEqual(game.loot, []);
  assert.equal(tree.recordRun(true, 18000), false);
  tree.setBest(1000);
  assert.equal(tree.best, 456);
  assert.equal(profile.earned, 3);
  assert.equal(game.earned, 0);
  assert.deepEqual(profile.scores, [123, 0, 0, 0, 0]);
  assert.ok(profile.clears.every((clear) => !clear));
  assert.deepEqual(writes, []);
  // Simulate loading the regular entry point after exiting Admin.
  globalThis.location.search = '';
  const normal = await import('../src/game/progression.js?normal');
  assert.equal(normal.adminMode, false);
  assert.equal(normal.openRegion(3), false);
  assert.equal(normal.profile.map, 0);
  assert.equal(normal.profile.ranks[0], 0);
  assert.equal(normal.profile.gear.worn[1], hat);
  assert.deepEqual(normal.profile.gear.owned, [hat]);
  assert.ok(normal.spend(0));
  assert.equal(JSON.parse(writes.at(-1)[1]).ranks[0], 1);
});

test('an unreadable save does not prevent testing or get overwritten', async (t) => {
  const writes = browser(t, '?admin=1', '{');
  const tree = await import('../src/game/progression.js?damaged');
  assert.deepEqual(tree.profile.gear, legendaryGear());
  tree.saveProgress();
  assert.deepEqual(writes, []);
});

test('direct Vanguard playtest has 18 temporary points and keeps the normal class and build', async (t) => {
  const writes = browser(
    t,
    '?admin=1&class=vanguard',
    JSON.stringify({ classId: 'ranger', earned: 3, steelRanks: [2] }),
  );
  const preview = await import('../src/game/progression.js?steelAdmin');
  assert.equal(preview.profile.hero, 'vanguard');
  assert.equal(preview.freePoints(), 18);
  assert.ok(preview.spend(0));
  assert.equal(preview.activeGear().owned.length, 24);
  assert.deepEqual(writes, []);
  globalThis.location.search = '?class=vanguard';
  const normal = await import('../src/game/progression.js?steelNormal');
  assert.equal(normal.profile.hero, 'ranger');
  assert.equal(normal.profile.earned, 3);
  assert.equal(normal.profile.steelRanks[0], 2);
});
