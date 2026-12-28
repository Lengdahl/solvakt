import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import { finale, stages } from '../src/game/constants.js';
import {
  ascensionHazards,
  lootOdds,
  milestone,
  records,
  rules,
  titanChance,
  lastTier,
} from '../src/game/ascension.js';
import { profile, recordRun, unlockedTier, playableTier } from '../src/game/progression.js';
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
  profile.ascensions = records();
  profile.ascensions.mage.fill(tier);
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
  assert.equal(unlockedTier(0), 1);
  profile.soulRanks[0] = 1;
  beginRun(0, [], 1);
  recordRun(true, 11);
  profile.soulRanks[0] = 0;
  profile.soulRanks[6] = 1;
  assert.equal(unlockedTier(0), 2);
});
test('existing Titan saves load without losing gear or sharing ascension records', async (t) => {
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
  old.profile.ascensions.mage[1] = 7;
  old.saveProgress();
  save.ascensions.necromancer = ['1', -1, null, 100, 2.1];
  const next = await import('../src/game/progression.js?afterAscension');
  assert.equal(next.unlockedTier(1), 8);
  assert.deepEqual(
    next.profile.ascensions.necromancer,
    stages.map(() => 0),
  );
  assert.equal(next.profile.gear.owned.length, 1);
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
        assert.equal(roll(0.99999), tier >= 3 ? 2 : 1);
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
  assert.equal(titanChance(10), 0.95);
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
  unlock(10);
  for (let i = 0; i < finale; i++)
    for (let j = 0; j < 3; j++) {
      beginRun(i, [], 10);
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
  unlock(10);
  beginRun(finale, [], 10);
  const b = game.boss;
  assert.equal(b.max, 144000);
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
  assert.equal(b.wardens[0].hp, 6720);
  assert.equal(b.hp, 0.3 * b.max);
  const w = b.wardens[0];
  hit(w, 1e9, 'Glacial Lance');
  assert.ok(game.warnings.some((mark) => mark.ice));
});
test('Ascension rifts do not overlap compulsory objectives and hazards differ by stage', () => {
  unlock(10);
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
  assert.equal(new Set([6, 7, 8].map((t) => rules(t, 0).mutation[0])).size, 3);
  beginRun(0, [], 10);
  hurt(10);
  assert.equal(game.player.hp, game.player.max - 17);
});
