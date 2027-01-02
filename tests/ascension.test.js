import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import { finale, stages } from '../src/game/constants.js';
import {
  ascensionHazards,
  lootOdds,
  milestone,
  readAscensions,
  rules,
  titanChance,
  lastTier,
} from '../src/game/ascension.js';
import {
  profile,
  recordRun,
  unlockedTier,
  playableTier,
  chestClaimed,
  bestTier,
} from '../src/game/progression.js';
import { itemOf, readGear, rollLoot, titanLoot, milestoneLoot } from '../src/game/gear.js';
import { beginRun } from '../src/game/run.js';
import { spawn, updateEnemies } from '../src/game/enemies.js';
import { startBoss, resolveBoss } from '../src/game/encounters.js';
import { hit, hurt, strongest } from '../src/game/combat.js';
import { syncTitan } from '../src/game/titan.js';

function unlock(tier = 0) {
  profile.clears.fill(true);
  profile.classId = 'mage';
  profile.gear = readGear();
  profile.shroud = readGear();
  profile.ascensions = readAscensions(null, ['mage', 'necromancer']);
  for (const stage of profile.ascensions) stage.best = tier;
}

test('Titan clear opens tier 1 for both classes. Only a new victory advances one stage.', () => {
  unlock();
  profile.clears[finale] = false;
  assert.equal(unlockedTier(0), 0);
  beginRun(0, [], 1);
  assert.equal(game.tier, 0);
  beginRun(finale);
  recordRun(true, 100);
  for (const i of stages.keys()) assert.equal(unlockedTier(i), 1);
  for (const n of [2, -1, 1.1, '1', NaN, Infinity]) assert.equal(playableTier(0, n), 0);
  beginRun(0, [], 1);
  recordRun(false, 10);
  assert.equal(unlockedTier(0), 1);
  recordRun(true, 10);
  assert.equal(unlockedTier(0), 2);
  assert.equal(unlockedTier(1), 1);
  profile.classId = 'necromancer';
  assert.equal(unlockedTier(0), 2);
  profile.soulRanks[0] = 1;
  beginRun(0, [], 2);
  assert.equal(game.tier, 2);
  recordRun(true, 11);
  profile.soulRanks[0] = 0;
  profile.soulRanks[6] = 1;
  assert.equal(unlockedTier(0), 3);
  profile.soulRanks[6] = 0;
  profile.classId = 'mage';
  assert.equal(unlockedTier(0), 3);
  assert.equal(unlockedTier(1), 1);
});
test('existing Titan saves retain gear and invalid stage records never unlock tiers', async (t) => {
  let save = { clears: stages.map(() => true), gear: readGear({ owned: ['0-0-0-0-3'] }), earned: 16 };
  globalThis.localStorage = {
    getItem: () => JSON.stringify(save),
    setItem: (_, s) => (save = JSON.parse(s)),
  };
  t.after(() => delete globalThis.localStorage);
  const old = await import('../src/game/progression.js?beforeAscension');
  assert.equal(old.unlockedTier(0), 1);
  assert.equal(old.profile.earned, 16);
  assert.equal(old.profile.gear.owned.length, 1);
  old.profile.ascensions[1].best = 3;
  old.saveProgress();
  save.ascensions[0] = { best: '3', pending: true, claimed: { mage: [2] } };
  save.ascensions[1].claimed.mage = [1, 2, 2, '3', 4];
  save.ascensions[2] = null;
  save.ascensions[3] = { best: 100 };
  save.ascensions[4] = { best: 2.1 };
  const next = await import('../src/game/progression.js?afterAscension');
  assert.equal(next.unlockedTier(1), 4);
  assert.deepEqual(
    stages.map((_, i) => next.bestTier(i)),
    [0, 3, 0, 0, 0],
  );
  assert.deepEqual(next.profile.ascensions[1].claimed.mage, [2]);
  assert.equal(next.chestClaimed(0, 2), false);
  assert.equal(next.pendingTier(0), 0);
  assert.equal(next.profile.gear.owned.length, 1);
});

test('a Mage clear of tier 3 lets Necromancer start at 4 and unlock 5 for both, including Skyvault', () => {
  for (const i of stages.keys()) {
    unlock();
    for (const tier of [1, 2, 3]) {
      beginRun(i, [], tier);
      recordRun(true, 50);
    }
    profile.classId = 'necromancer';
    assert.equal(bestTier(i), 3);
    assert.equal(unlockedTier(i), 4);
    beginRun(i, [], 4);
    assert.equal(game.tier, 4);
    recordRun(false, 10);
    assert.equal(bestTier(i), 3);
    assert.equal(chestClaimed(i, 4), false);
    beginRun(i, [], 4);
    recordRun(true, 100);
    assert.equal(game.loot.length, 1);
    assert.ok(itemOf(game.loot[0].id).hollow);
    assert.equal(chestClaimed(i, 4), true);
    assert.equal(chestClaimed(i, 2), false);
    profile.classId = 'mage';
    assert.equal(unlockedTier(i), 5);
    assert.equal(chestClaimed(i, 4), false);
    assert.equal(chestClaimed(i, 2), true);
    assert.equal(unlockedTier((i + 1) % stages.length), 1);
  }
});
test('every boss has strictly increasing Legendary odds. Actual drops follow the displayed thresholds', () => {
  for (let tier = 1; tier <= lastTier; tier++) {
    for (let i = 0; i < finale; i++)
      for (let rank = 0; rank < 3; rank++) {
        const odds = lootOdds(i, rank, tier);
        assert.ok(odds.legendary > lootOdds(i, rank, tier - 1).legendary);
        const roll = (n) => itemOf(rollLoot(readGear(), i, rank, () => n, false, tier).id).tier;
        assert.equal(roll(odds.legendary - 0.00001), 3);
        assert.equal(roll(odds.legendary), 2);
        assert.equal(roll(0.99999), tier >= 2 ? 2 : 1);
      }
    assert.ok(titanChance(tier) > titanChance(tier - 1));
    for (const n of [0.00001, -0.00001]) {
      const drops = titanLoot(readGear(), () => titanChance(tier) + n, true, tier);
      assert.deepEqual(
        drops.map((d) => itemOf(d.id).tier),
        [3, n > 0 ? 2 : 3],
      );
      assert.notEqual(drops[0].id, drops[1].id);
    }
  }
  assert.equal(titanChance(0), 0.4);
  assert.equal(titanChance(lastTier), 0.95);
});
test('milestone chest grants missing slots first and can never be claimed twice', () => {
  unlock();
  for (let tier = 1; tier <= lastTier; tier++) {
    beginRun(0, [], tier);
    recordRun(true, 100);
    assert.equal(game.loot.length, milestone(tier) ? 1 : 0);
    beginRun(0, [], tier);
    recordRun(true, 100);
    assert.equal(game.loot.length, 0);
  }
  assert.equal(unlockedTier(0), lastTier);
  assert.equal(profile.gear.owned.length, 4);
  for (const necro of [false, true]) {
    const gear = readGear();
    for (let i = 0; i < 6; i++) milestoneLoot(gear, necro, () => 0);
    assert.equal(new Set(gear.owned.map((id) => itemOf(id).slot)).size, 6);
    assert.ok(gear.owned.every((id) => itemOf(id).tier === 3 && !!itemOf(id).hollow === necro));
  }
});
test('each island guardian has a working echo with no independent victory or loot', () => {
  unlock(lastTier);
  for (let i = 0; i < finale; i++)
    for (let j = 0; j < 3; j++) {
      beginRun(i, [], lastTier);
      game.bossesDown = j;
      game.foes = [];
      startBoss(spawn);
      const { boss, player } = game;
      const echo = boss.echo;
      assert.notEqual(echo.name, boss.name);
      assert.equal(strongest(game, echo, 20), echo);
      assert.equal(strongest(game, boss, 20), boss);
      echo.attack = 0;
      updateEnemies(1 / 60);
      assert.ok(echo.cast);
      hit(echo, 1e9, 'Falling Sun');
      assert.equal(resolveBoss(), false);
      assert.equal(game.loot.length, 0);
      hit(boss, 1e9, 'Falling Sun');
      assert.equal(resolveBoss(), j === 2);
      assert.equal(game.loot.length, 1);
      assert.ok(player.hp > 0);
      assert.ok(!game.foes.includes(echo));
    }
});
test('the Ascended Titan retains phase floors, dismisses Redwing and summons stronger wardens', () => {
  unlock(lastTier);
  beginRun(finale, [], lastTier);
  const b = game.boss;
  assert.equal(b.max, 153600);
  assert.ok(b.echo.hp > 0);
  hit(b, 1e9, 'Glacial Lance');
  syncTitan(b, spawn);
  assert.ok(b.flight);
  assert.equal(b.echo.hp, 0);
  assert.equal(b.hp, 0.65 * b.max);
  b.flight = null;
  hit(b, 1e9, 'Glacial Lance');
  syncTitan(b, spawn);
  assert.equal(b.wardens.length, 2);
  assert.equal(b.wardens[0].hp, 7000);
  assert.equal(b.hp, 0.3 * b.max);
  const w = b.wardens[0];
  hit(w, 1e9, 'Glacial Lance');
  assert.ok(game.warnings.some((mark) => mark.ice));
});
test('Ascension rifts do not overlap compulsory objectives and hazards differ by stage', () => {
  unlock(lastTier);
  for (let i = 0; i <= finale; i++) {
    beginRun(i, [], 5);
    game.time = 10;
    if (!game.boss) startBoss(spawn);
    game.boss.trial = {};
    ascensionHazards(game);
    assert.equal(game.warnings.length, 0);
    game.boss.trial = null;
    game.boss.nextRift = 20;
    ascensionHazards(game);
    assert.equal(game.warnings.length, [3, 5, 6, 8, 4][i]);
    game.time = 20;
    game.warnings = [];
    ascensionHazards(game);
    assert.deepEqual(
      game.warnings.map((w) => w.life),
      [1.15, 1.85],
    );
  }
  assert.equal(new Set([0, 1, 2].map((i) => rules(3, i).modifiers[0][0])).size, 3);
  beginRun(0, [], lastTier);
  hurt(10);
  assert.equal(game.player.hp, game.player.max - 18);
});

test('all ten old clears migrate once, retaining chest credit, mastery and pending tiers', async (t) => {
  let save = {
    clears: stages.map(() => true),
    ascensions: { mage: [1, 2, 3, 4, 5], necromancer: [6, 7, 8, 9, 10] },
    newTiers: { mage: [2, 0, 4, 5, 6], necromancer: [7, 8, 9, 10, 0] },
  };
  globalThis.localStorage = {
    getItem: () => JSON.stringify(save),
    setItem: (_, s) => (save = JSON.parse(s)),
  };
  t.after(() => delete globalThis.localStorage);
  const old = await import('../src/game/progression.js?oldTen');
  assert.equal(save.ascensionCap, 5);
  assert.deepEqual(
    stages.map((_, i) => old.bestTier(i)),
    [3, 3, 3, 4, 5],
  );
  assert.deepEqual(
    stages.map((_, i) => old.pendingTier(i)),
    [4, 4, 4, 5, 0],
  );
  assert.deepEqual(
    old.profile.ascensions.map((s) => s.claimed.mage),
    [[], [], [2], [2], [2]],
  );
  assert.deepEqual(old.profile.ascensions[4].claimed.necromancer, [2, 3, 4, 5]);
  const next = await import('../src/game/progression.js?newFive');
  assert.deepEqual(next.profile.ascensions, old.profile.ascensions);
  assert.equal(next.playableTier(0, 6), 0);
  assert.equal(next.activeGear().owned.length, 0);
  beginRun(2);
  game.tier = 2;
  next.recordRun(true, 5);
  assert.equal(game.loot.length, 0);
  game.tier = 3;
  next.recordRun(true, 10);
  assert.equal(game.loot.length, 1);
});

test('five-tier saves merge by stage and keep skipped and claimed chests separate across reloads', async (t) => {
  let save = {
    clears: stages.map(() => true),
    ascensionCap: 5,
    classId: 'necromancer',
    ascensions: { mage: [3, 1, 4, 2, 5], necromancer: [0, 3, 4, 9, 1] },
    newTiers: { mage: [4, 2, 0, 0, 0], necromancer: [0, 0, 5, 10, 2] },
  };
  globalThis.localStorage = {
    getItem: () => JSON.stringify(save),
    setItem: (_, s) => (save = JSON.parse(s)),
  };
  t.after(() => delete globalThis.localStorage);
  const merged = await import('../src/game/progression.js?fiveSeparate');
  assert.deepEqual(
    stages.map((_, i) => merged.bestTier(i)),
    [3, 3, 4, 2, 5],
  );
  assert.deepEqual(
    stages.map((_, i) => merged.pendingTier(i)),
    [4, 0, 0, 0, 0],
  );
  assert.equal(merged.activeGear().owned.length, 0);
  beginRun(0);
  game.tier = 5;
  merged.recordRun(true, 100);
  assert.equal(game.loot.length, 0);
  game.tier = 4;
  merged.recordRun(true, 101);
  assert.equal(game.loot.length, 1);
  assert.ok(itemOf(game.loot[0].id).hollow);
  const next = await import('../src/game/progression.js?fiveShared');
  assert.equal(next.bestTier(0), 4);
  assert.equal(next.pendingTier(0), 5);
  assert.deepEqual(next.profile.ascensions[0].claimed, {
    mage: [2, 3],
    necromancer: [4],
    ranger: [],
    vanguard: [],
  });
  next.reviewTier(0);
  for (const tier of [4, 2, 2]) {
    game.tier = tier;
    next.recordRun(true, 102);
  }
  assert.equal(next.activeGear().owned.length, 2);
  assert.equal(next.bestTier(0), 4);
  assert.equal(next.pendingTier(0), 0);
  const reloaded = await import('../src/game/progression.js?afterSkipped');
  assert.deepEqual(reloaded.profile.ascensions[0].claimed.necromancer, [2, 4]);
  reloaded.profile.classId = 'mage';
  assert.equal(reloaded.unlockedTier(0), 5);
  assert.equal(reloaded.chestClaimed(0, 4), false);
  assert.equal(reloaded.activeGear().owned.length, 0);
});

test('each of five tiers raises every multiplier and adds a lasting mechanic', () => {
  assert.equal(lastTier, 5);
  for (const i of stages.keys()) {
    let previous = rules(0, i);
    assert.deepEqual([previous.hp, previous.bossHP, previous.damage], [1, 1, 1]);
    for (let tier = 1; tier <= lastTier; tier++) {
      const current = rules(tier, i);
      assert.ok(
        current.bossHP > previous.bossHP && current.hp > previous.hp && current.damage > previous.damage,
      );
      assert.equal(current.rifts, true);
      assert.equal(current.traps, tier >= 2);
      assert.equal(current.guardian, tier >= 2);
      assert.equal(current.hazards, tier >= 3);
      assert.equal(current.modifiers.length, Math.max(0, tier - 2));
      assert.ok(previous.modifiers.every((m) => current.modifiers.includes(m)));
      previous = current;
    }
    assert.ok(previous.speed > 1 && previous.recovery > 1 && previous.frost);
    assert.ok(previous.hp > 2.4 && previous.bossHP > 3 && previous.damage > 1.7);
  }
  assert.equal(lootOdds(0, 0, 5).legendary, 0.615);
  assert.equal(lootOdds(3, 2, 5).legendary, 0.675);
});
