import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import {
  activeRanks,
  activeTree,
  buildStats,
  collectGear,
  freePoints,
  profile,
  refund,
  specialize,
  spend,
  toggleGear,
} from '../src/game/progression.js';
import { legendaryGear, itemOf, readGear, setCount } from '../src/game/gear.js';
import { graveValues } from '../src/game/classes.js';
import { beginRun } from '../src/game/run.js';
import { finale } from '../src/game/constants.js';
import { updateNecromancy } from '../src/game/necromancy.js';
import { learnedSpells } from '../src/game/upgrades.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';

function setup(path, ids = [], gear = readGear()) {
  profile.earned = 18;
  profile.hero = path;
  profile.shroud = gear;
  activeRanks().fill(0);
  for (const id of ids) assert.ok(spend(id), 'learn ' + id);
  beginRun(0);
}

test('migration keeps the Mage, separate Necromancer allocations, old gear and new class loot', async (t) => {
  let data = JSON.stringify({
    hero: 'hexbinder',
    earned: 4,
    ranks: [2],
    gear: legendaryGear(),
    clears: [true],
  });
  globalThis.localStorage = {
    getItem: () => data,
    setItem: (_, s) => {
      data = s;
    },
  };
  t.after(() => delete globalThis.localStorage);
  const before = await import('../src/game/progression.js?oldSoul');
  assert.equal(before.profile.classId, 'necromancer');
  assert.equal(before.profile.specialization, 'hexbinder');
  assert.equal(before.freePoints(), 4);
  assert.deepEqual(before.activeGear(), legendaryGear());
  assert.ok(before.spend(0));
  assert.ok(before.specialize('gravecaller'));
  assert.ok(before.spend(3));
  before.profile.shroud = legendaryGear(true);
  before.saveProgress();
  const after = await import('../src/game/progression.js?newSoul');
  assert.equal(setCount(after.activeGear()), 6);
  assert.equal(after.activeRanks()[3], 1);
  assert.ok(after.specialize('hexbinder'));
  assert.equal(after.activeRanks()[0], 1);
  assert.equal(after.activeRanks()[3], 0);
  after.profile.classId = 'mage';
  assert.equal(after.activeRanks()[0], 2);
  assert.equal(after.freePoints(), 2);
  assert.deepEqual(after.activeGear(), legendaryGear());
  assert.equal(after.profile.clears[0], true);
  assert.equal(after.specialize('gravecaller'), false);
});
test('both paths enforce prerequisites, exclusive choices and an independent 18-point ceiling', () => {
  for (const key of ['gravecaller', 'hexbinder']) {
    setup(key, [0, 0, 1, 1, 9, 11, 13, 14, 27, 3, 3, 4, 6, 6, 7, 8, 24, 26]);
    assert.equal(activeTree().talents.length, 33);
    assert.equal(freePoints(), 0);
    assert.equal(spend(5), false);
    assert.equal(refund(14), false);
    assert.equal(refund(27), true);
    assert.equal(spend(12), false);
    assert.equal(spend(28), true);
    assert.equal(game.stats[14], 0);
    assert.equal(game.stats[26], 0);
    assert.equal(game.stats[12], 1);
    assert.equal(game.stats[9], 0);
  }
});
test('Hollow King set thresholds use equipped pieces and keep active runs unchanged', () => {
  setup('gravecaller', [], legendaryGear(true));
  const { worn } = profile.shroud;
  assert.equal(game.player.max, 240);
  assert.equal(game.soul.count, 1);
  assert.equal(game.soul.mainPower, 10);
  assert.equal(graveValues('Grave Guard', 4, game.soul).count, 4);
  for (const id of [...worn].reverse()) {
    toggleGear(id);
    const count = setCount(profile.shroud);
    const { soul } = buildStats();
    assert.equal(soul.count, 0);
    assert.equal(soul.hp, count >= 4 ? 20 : 0);
    assert.equal(soul.mainPower, count >= 2 ? 10 : 0);
  }
  assert.equal(game.soul.count, 1);
  assert.equal(game.player.max, 240);
});
test('Legion and a full set raise five guards with separate positions, cleave and life recovery', () => {
  setup('gravecaller', [0, 1, 9, 10, 2, 12, 14, 27], legendaryGear(true));
  const p = game.player;
  p.spellRanks['Grave Guard'] = 4;
  p.hp = 70;
  game.foes = [0, 1].map((x) => ({ x, z: -5, s: 1, type: 1, hp: 5000, max: 5000 }));
  for (let i = 0; i < 60; i++) {
    game.time += 1 / 60;
    updateNecromancy(1 / 60);
  }
  assert.equal(game.minions.length, 5);
  assert.equal(new Set(game.minions.map((m) => m.offset)).size, 5);
  assert.ok(p.hp > 70);
  assert.ok(game.damage['Soul Pyre'] > 0);
  assert.ok(game.foes.every((f) => f.hp < 5000));
  assert.equal(p.spellRanks.Ashwing, 0);
  assert.equal(spellbook(game).find((s) => s.name === 'Grave Guard').count, 5);
});
test('Curses can root five foes, heal once per pulse and empower Blood Moon without any summons', () => {
  setup('hexbinder', [0, 1, 9, 10, 2, 12, 14, 28], legendaryGear(true));
  game.foes = Array.from({ length: 6 }, (_, i) => ({
    x: i * 0.2,
    z: -3,
    s: 1,
    type: 1,
    hp: 5000,
    max: 5000,
  }));
  game.player.hp = 50;
  updateNecromancy(1 / 60);
  assert.equal(game.foes.filter((f) => f.root).length, 5);
  assert.equal(game.minions.length, 0);
  assert.equal(game.skull, undefined);
  assert.equal(game.player.hp, 52);
  const slots = spellbook(game);
  assert.equal(slots.find((s) => s.name === 'Withering Hex').hits, 6);
  const moon = slots.find((s) => s.name === 'Blood Moon');
  const { normal, amount } = spellDetails(game, moon, game.foes[0]);
  assert.equal(amount, normal * 1.65);
  assert.ok(Math.abs(game.damage['Blood Moon'] - 5 * amount - normal) < 1e-6);
});
test('Pacts stay in five slots for Skyvault with the selected path', () => {
  for (const path of ['gravecaller', 'hexbinder']) {
    setup(path, [0, 9, 3, 15, 6, 21]);
    beginRun(finale, ['Spirit Bloom']);
    const names = learnedSpells(game.player.spellRanks).map((s) => s.name);
    assert.equal(names.length, 5);
    for (const name of [
      'Spirit Bloom',
      'Jade Tithe',
      'Rime Needle',
      path === 'gravecaller' ? 'Soul Pyre' : 'Blood Moon',
    ])
      assert.ok(names.includes(name));
  }
});
test('island and Titan rewards follow the class, keep rarity rules and remain wearable after reload', () => {
  setup('gravecaller');
  for (let i = 0; i < 3; i++) collectGear(i);
  beginRun(finale);
  collectGear(0);
  assert.equal(game.loot.length, 2);
  assert.equal(itemOf(game.loot[0].id).tier, 3);
  assert.ok(itemOf(game.loot[1].id).tier >= 2);
  assert.equal(profile.shroud.owned.length, 5);
  for (const id of profile.shroud.owned) {
    assert.ok(itemOf(id).hollow);
    toggleGear(id);
  }
  assert.deepEqual(readGear(profile.shroud, true), profile.shroud);
  assert.equal(readGear(profile.shroud).owned.length, 0);
  profile.hero = 'mage';
  beginRun(0);
  collectGear(0);
  assert.ok(!itemOf(game.loot[0].id).hollow);
});
