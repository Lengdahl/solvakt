import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { beginRun } from '../src/game/run.js';
import { profile, toggleGear, recordRun } from '../src/game/progression.js';
import { gearStats, heal, itemOf, readGear, rollLoot, schools, slots } from '../src/game/gear.js';
import { regions } from '../src/game/constants.js';
import { hit } from '../src/game/combat.js';
import { spawn } from '../src/game/enemies.js';
import { startBoss } from '../src/game/encounters.js';
import { tick } from '../src/game/simulation.js';
import { magePose } from '../src/render/animation.js';
import { damageRows } from '../src/ui/damage-report.js';

const hat = '0-0-0-0-1',
  hood = '0-0-0-1-3',
  mantle = '0-1-2-2-2',
  staff = '0-2-10-3-0';
beforeEach(() => {
  profile.gear = readGear();
  changeMode('play');
  beginRun(0);
  game.spawn = Infinity;
  game.foes = [];
});

test('each island covers all six slots and prioritizes missing pieces', () => {
  for (const [region, map] of regions.entries()) {
    const gear = readGear();
    for (let n = 0; n < 2; n++) {
      for (let rank = 0; rank < 3; rank++) {
        const drop = rollLoot(gear, region, rank, () => 0.4);
        const piece = itemOf(drop.id);
        assert.equal(piece.boss, map.bosses[rank]);
        assert.equal(drop.duplicate, false);
      }
    }
    assert.equal(new Set(gear.owned.map((id) => itemOf(id).slot)).size, 6);
    assert.ok(gear.worn.every((id) => id === null));
  }
  assert.deepEqual(slots, ['Weapon', 'Head', 'Shoulders', 'Chest', 'Cloak', 'Hands']);
  assert.ok(!slots.some((name) => /ring|trinket/i.test(name)));
});

test('each boss has eight unique Legendaries and island level never changes their stats', () => {
  const gear = readGear();
  for (let i = 0; i < 8; i++) assert.equal(rollLoot(gear, 0, 0, () => 0).duplicate, false);
  assert.equal(rollLoot(gear, 0, 0, () => 0).duplicate, true);
  assert.equal(gear.owned.length, 8);
  const a = itemOf('0-0-0-0-0'),
    b = itemOf('0-0-0-0-3'),
    c = itemOf('3-0-0-0-3');
  assert.ok(a.hp < b.hp && a.power < b.power);
  assert.equal(b, c);
});

test('a boss awards one item immediately even when the run ends in defeat', () => {
  startBoss(spawn);
  hit(game.boss, 1e6, 'Foxfire Dart');
  assert.equal(tick(0.01), 'level');
  assert.equal(game.loot.length, 1);
  const id = game.loot[0].id;
  assert.ok(profile.gear.owned.includes(id));
  assert.equal(game.gear.hp, 0);
  game.player.hp = 0;
  assert.equal(tick(0.01), 'defeat');
  recordRun(false, 50);
  assert.deepEqual(profile.gear.owned, [id]);
  assert.equal(game.loot.length, 1);
  beginRun(0);
  assert.deepEqual(game.loot, []);
  assert.deepEqual(profile.gear.owned, [id]);
});

test('simultaneous deaths award the item without resurrecting the mage', () => {
  startBoss(spawn);
  hit(game.boss, 1e6, 'Winter Bell');
  game.player.hp = 0;
  assert.equal(tick(0.01), 'defeat');
  assert.equal(game.player.hp, 0);
  assert.equal(game.loot.length, 1);
});

test('gear is snapshotted per run and swaps replace a single slot', () => {
  profile.gear = readGear({ owned: [hat, hood, mantle, staff] });
  toggleGear(hat);
  toggleGear(mantle);
  toggleGear(staff);
  assert.equal(game.player.max, 100);
  beginRun(0);
  assert.equal(game.player.max, 125);
  assert.equal(game.player.hp, 125);
  assert.deepEqual(game.gear.bonus, [11, 0, 16, 10]);
  const pose = magePose(game);
  assert.ok(pose.m.p.every((p, i) => pose.vertex(p, i).every(Number.isFinite)));
  toggleGear(hood);
  assert.deepEqual(game.gear.bonus, [11, 0, 16, 10]);
  assert.deepEqual(gearStats(profile.gear).bonus, [0, 25, 16, 10]);
  toggleGear(hood);
  toggleGear('3-0-0-0-3');
  assert.equal(profile.gear.worn[1], null);
  assert.equal(profile.gear.owned.length, 4);
});

test('all damage sources receive their own school bonus once, before the overkill cap', () => {
  game.stats.fill(1);
  for (const name in game.player.spellRanks) game.player.spellRanks[name] = 1;
  assert.deepEqual(
    damageRows(game)
      .map((row) => row.name)
      .sort(),
    [...Object.keys(schools), 'Sacred Cedar', 'Spirit Bloom'].sort(),
  );
  game.stats.fill(0);
  game.gear.bonus = [4, 6, 9, 10];
  for (const [name, school] of Object.entries(schools)) {
    const target = { hp: 500, max: 500, type: 1, x: 2, z: 0 };
    hit(target, 100, name);
    assert.ok(Math.abs(game.damage[name] - 100 - game.gear.bonus[school]) < 1e-8);
    hit(target, 1000, name);
    assert.equal(game.damage[name], 500);
  }
});

test('small healing bonuses carry across ticks and never exceed max health', () => {
  profile.gear = readGear({ owned: [staff] });
  toggleGear(staff);
  beginRun(0);
  game.player.hp = 10;
  for (let n = 0; n < 10; n++) heal(game, 2);
  assert.equal(game.player.hp, 32);
  heal(game, 100);
  assert.equal(game.player.hp, game.player.max);
  assert.equal(game.player.healRemainder, 0);
});

test('gear survives a reload and stored data cannot equip invalid or unowned pieces', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  let data = JSON.stringify({ earned: 7, ranks: [1], map: 1, clears: [true], scores: [850] });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => data,
      setItem: (k, v) => {
        data = v;
      },
    },
  });
  const old = await import('../src/game/progression.js?beforeGear');
  assert.deepEqual(old.profile.gear, readGear());
  old.profile.gear.owned.push(hat, hat, 'bad');
  old.toggleGear(hat);
  old.profile.gear.worn[0] = hat;
  old.profile.gear.worn[2] = mantle;
  old.saveProgress();
  const saved = (await import('../src/game/progression.js?afterGear')).profile;
  assert.deepEqual(saved.gear.owned, [hat]);
  assert.deepEqual(saved.gear.worn.filter(Boolean), [hat]);
  assert.equal(saved.scores[0], 850);
  assert.equal(saved.ranks[0], 1);
  assert.equal(saved.map, 1);
});

test('0.12 loadouts retain each active slot, including old gloves, without retired bonuses', () => {
  const worn = [
    hat,
    '0-2-1-0-0',
    mantle,
    '0-1-3-0-1',
    '0-2-4-1-0',
    '0-0-5-2-1',
    '0-1-6-3-0',
    '0-0-7-2-1',
    '0-1-8-0-3',
    '0-0-9-3-2',
    staff,
    '0-2-11-3-0',
  ];
  const gear = readGear({ owned: worn, worn });
  assert.deepEqual(gear.worn, [staff, hat, mantle, worn[4], worn[3], worn[6]]);
  assert.equal(gear.owned.length, 6);
  assert.equal(gear.archived.length, 6);
  assert.deepEqual(gearStats(gear), { hp: 43, bonus: [22, 7, 16, 20] });
  assert.deepEqual(readGear(JSON.parse(JSON.stringify(gear))), gear);
  profile.gear = gear;
  beginRun(0);
  assert.equal(game.player.hp, 143);
  const pose = magePose(game);
  assert.ok(pose.m.p.every((p, i) => pose.vertex(p, i).every(Number.isFinite)));
});

test('quality upgrades change the model and stats independently for each slot', () => {
  const codes = ['0-2-10', '0-0-0', '0-1-2', '0-2-4', '0-1-3', '0-0-6'];
  for (const [slot, prefix] of codes.entries()) {
    let count = 0;
    for (let tier = 0; tier < 4; tier++) {
      const id = prefix + '-0-' + tier;
      const worn = slots.map((_, i) => (i === slot ? id : null));
      profile.gear = readGear({ owned: [id], worn });
      beginRun(0);
      assert.equal(game.player.max, 100 + [5, 8, 12, 20][tier]);
      assert.equal(game.gear.bonus[0], [7, 11, 16, 25][tier]);
      assert.equal(itemOf(prefix + '-3-' + tier).power, [10, 14, 19, 28][tier]);
      assert.ok(game.mage.p.length > count, slots[slot] + ' tier ' + tier);
      count = game.mage.p.length;
    }
  }
});

test('one first-island fire item makes a base bolt lethal to the first wave', () => {
  const id = '0-0-0-0-0';
  const victim = () => Object.assign(spawn(0, 0, 2), { speed: 0 });
  const plain = victim();
  game.player.cd = 0;
  for (let i = 0; i < 20; i++) tick(1 / 60);
  assert.equal(plain.hp, 1);
  profile.gear = readGear({ owned: [id], worn: [null, id] });
  beginRun(0);
  game.foes = [];
  const geared = victim();
  game.player.cd = 0;
  for (let i = 0; i < 20; i++) tick(1 / 60);
  assert.equal(geared.hp, 0);
  assert.equal(game.damage['Foxfire Dart'], 16);
});

test('a legendary outfit follows the moving mage and its twin crystals orbit in combat', () => {
  const worn = ['3-2-10-0-3', '3-0-0-1-3', '3-1-2-2-3', '3-2-4-1-3', '3-1-3-0-3', '3-0-6-3-3'];
  profile.gear = readGear({ owned: worn, worn });
  beginRun(3);
  assert.deepEqual(game.gear, { hp: 120, bonus: [50, 50, 25, 28] });
  const m = game.mage;
  const i = m.satellites;
  const atRest = magePose(game).vertex(m.p[i], i);
  game.time = 0.4;
  assert.notDeepEqual(magePose(game).vertex(m.p[i], i), atRest);
  for (const motion of [
    { run: 1, stride: 1.9 },
    { y: 1.45, jumpTime: 0.33 },
    { castTime: 0.32, frostTime: 0.18 },
  ]) {
    Object.assign(game.player, motion);
    const pose = magePose(game);
    assert.ok(m.p.every((p, i) => pose.vertex(p, i).every(Number.isFinite)));
  }
});

test('Epic and Legendary cloak wings move independently and match the equipped aspect', () => {
  for (const tier of [2, 3]) {
    const silhouettes = new Set();
    for (let aspect = 0; aspect < 4; aspect++) {
      const id = '0-1-3-' + aspect + '-' + tier;
      profile.gear = readGear({ owned: [id], worn: [null, null, null, null, id, null] });
      beginRun(0);
      const m = game.mage;
      assert.ok(m.wings > m.scarf && m.wingEnd <= m.head);
      const wing = m.p.slice(m.wings, m.wingEnd);
      silhouettes.add(JSON.stringify(wing));
      const i = m.wings + 9;
      const rest = magePose(game).vertex(m.p[i], i);
      game.player.y = 1.46;
      const extended = magePose(game).vertex(m.p[i], i);
      assert.ok(Math.abs(extended[0]) > Math.abs(rest[0]));
      assert.ok(m.f.every((f) => f.normal.every(Number.isFinite)));
    }
    assert.equal(silhouettes.size, 4);
  }
});

test('Ember Robes merge across bosses and stay equipped at full power without a false notification', async () => {
  const { legendaryPower } = await import('../src/game/legendary.js');
  const oni = '0-2-4-0-3',
    empress = '3-2-4-0-3',
    frost = '0-2-4-1-3';
  for (const equipped of [oni, empress]) {
    const gear = readGear({
      owned: [empress, oni, frost],
      worn: [null, null, null, equipped],
      unseen: [oni, frost],
    });
    assert.equal(gear.owned.length, 2);
    assert.deepEqual(gear.unseen, [itemOf(frost).id]);
    assert.equal(gear.worn[3], empress);
    assert.deepEqual(gearStats(gear), { hp: 20, bonus: [25, 0, 0, 0] });
    assert.equal(legendaryPower(itemOf(gear.worn[3])).name, 'Amber Heart');
    assert.deepEqual(readGear(gear), gear);
  }
  const starter = readGear({ owned: [oni], worn: [null, null, null, oni], unseen: [oni] });
  assert.deepEqual(starter.unseen, [empress]);
  assert.deepEqual(gearStats(starter), { hp: 20, bonus: [25, 0, 0, 0] });
});

test('each class can collect exactly 24 named Legendaries across every island, Titan and chest', async () => {
  const { titanLoot, milestoneLoot } = await import('../src/game/gear.js');
  for (const necro of [false, true]) {
    const gear = readGear();
    for (const [region, map] of regions.entries()) {
      for (const [rank, boss] of map.bosses.entries()) {
        for (let i = 0; i < 8; i++) {
          const reward = rollLoot(gear, region, rank, () => 0, necro);
          assert.equal(reward.source, boss);
          assert.equal(reward.duplicate, region !== 0);
          assert.equal(itemOf(reward.id).hp, 20);
        }
      }
      assert.equal(gear.owned.length, 24);
      assert.equal(new Set(gear.owned.map((id) => itemOf(id).name)).size, 24);
      gear.unseen = [];
    }
    assert.ok(titanLoot(gear, () => 0, necro).every((drop) => drop.duplicate));
    assert.ok(milestoneLoot(gear, necro, () => 0).duplicate);
    assert.deepEqual(gear.unseen, []);
    assert.equal(gear.owned.length, 24);
  }
});

test('a native Legendary replaces the inherited version of the same relic on load and on drop', async () => {
  const { setCount } = await import('../src/game/gear.js');
  const hat = '0-0-0-0-3',
    native = 'h-3-0-0-0-3';
  const loaded = readGear({ owned: [hat, native], worn: [null, hat] }, true);
  assert.deepEqual(loaded.owned, [native]);
  assert.equal(loaded.worn[1], native);
  assert.equal(setCount(loaded), 1);
  const old = readGear({ owned: [hat], worn: [null, hat] }, true);
  assert.equal(setCount(old), 0);
  assert.equal(rollLoot(old, 0, 0, () => 0, true).id, native);
  assert.deepEqual(old.owned, [native]);
  assert.equal(old.worn[1], native);
  assert.equal(setCount(old), 1);
});
