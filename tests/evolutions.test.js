import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { profile } from '../src/game/progression.js';
import { beginRun } from '../src/game/run.js';
import { evolve, evolutions } from '../src/game/evolutions.js';
import { learnedSpells, poolForHero } from '../src/game/upgrades.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';
import { spellIndex } from '../src/game/spell-index.js';
import { nova, updateSpells, updateMeteors } from '../src/game/spells.js';
import { hit, hurt } from '../src/game/combat.js';
import { legendaryGear, legendarySet, readGear, classItem } from '../src/game/gear.js';
import { equippedPowers, legendaryPower } from '../src/game/legendary.js';

function setup(hero, roll) {
  const necro = hero !== 'mage';
  profile.classId = necro ? 'necromancer' : 'mage';
  profile.soulRanks.fill(0);
  profile.ranks.fill(0);
  if (necro) profile.soulRanks[hero === 'gravecaller' ? 0 : 6] = 1;
  const gear = roll == null ? readGear() : legendaryGear(necro);
  if (roll != null) gear.worn = legendarySet(roll, necro);
  profile[necro ? 'shroud' : 'gear'] = gear;
  changeMode('play');
  beginRun(0);
  game.foes = Array.from({ length: 7 }, (_, i) => ({
    x: i * 0.4,
    z: -1,
    s: 1,
    hp: 50000 - i,
    max: 50000,
    type: 1,
  }));
  const p = game.player;
  p.timers.fill(0);
  p.moving = true;
  p.hp = 50;
  return p;
}
function cast(seconds) {
  const dt = 1 / 60;
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    game.time += dt;
    game.spells = game.spells.filter((e) => game.time - e.start < e.duration);
    updateSpells(dt);
    updateMeteors(game, dt);
  }
}
test('both paths of all 19 spells cast at max rank, use one slot and reset on a new run', () => {
  const seen = new Set();
  for (const hero of ['mage', 'gravecaller', 'hexbinder'])
    for (const spell of poolForHero(hero)) {
      const name = spell.name;
      if (seen.has(name)) continue;
      seen.add(name);
      assert.equal(evolutions[name].length, 2);
      assert.notEqual(evolutions[name][0].id, evolutions[name][1].id);
      for (const path of [0, 1]) {
        const p = setup(hero);
        assert.deepEqual(p.evolutions, {});
        assert.equal(evolve(p, spell, path), false);
        p.spellRanks[name] = spell.max;
        const before = learnedSpells(p.spellRanks);
        assert.ok(evolve(p, spell, path));
        assert.equal(evolve(p, spell, 1 - path), false);
        cast(2.95);
        const slot = spellbook(game).find((s) => s.name === name);
        assert.equal(slot.evolution, evolutions[name][path]);
        assert.deepEqual(learnedSpells(p.spellRanks), before);
        assert.ok(Number.isFinite(slot.delay), name);
        if (spell.damaging) {
          assert.ok(game.damage[name] > 0, name);
          assert.ok(Number.isFinite(spellDetails(game, slot).normal), name);
        } else if (name === 'Spirit Bloom') assert.ok(p.hp > 50);
        else assert.ok(p.windUntil > game.time);
      }
    }
  assert.equal(seen.size, 19);
});
test('all 16 Legendary powers derive from worn pieces, including inherited gear. Base spellbook stays neutral', () => {
  const powers = new Set();
  for (const necro of [false, true])
    for (let roll = 0; roll < 4; roll++) {
      const worn = legendarySet(roll, necro);
      const effects = equippedPowers({ worn }, necro);
      assert.equal(Object.keys(effects).length, 6);
      Object.keys(effects).forEach((id) => powers.add(id));
      assert.deepEqual(equippedPowers({ worn: legendarySet(roll) }, necro), effects);
      for (const id of worn) assert.equal(legendaryPower(classItem(id.slice(0, -1) + '2', necro)), null);
    }
  assert.equal(powers.size, 16);
  const p = setup('mage', 0);
  const sun = poolForHero('mage').find((s) => s.name === 'Falling Sun');
  p.spellRanks[sun.name] = 5;
  evolve(p, sun, 1);
  profile.gear.worn.fill(null);
  assert.ok(game.powers.sun);
  const entry = spellIndex('mage', game).find((s) => s.name === sun.name);
  assert.equal(entry.levels[4].details.normal, 120);
  assert.equal(entry.levels[4].slot.evolution, undefined);
  assert.ok(!entry.levels[4].slot.powers.length);
});
test('Falling Sun stacks with Sunshards and reports the exact damage of five staggered impacts', () => {
  const p = setup('mage', 0);
  const spell = poolForHero('mage').find((s) => s.name === 'Falling Sun');
  p.spellRanks[spell.name] = 5;
  evolve(p, spell, 0);
  game.foes.length = 1;
  cast(0.1);
  assert.equal(game.spells.filter((e) => e.kind === 'meteor').length, 5);
  assert.equal(game.damage[spell.name], undefined);
  cast(1.1);
  const expected = 120 * (3 * 0.48 + 2 * 0.18) * 2.5;
  assert.ok(Math.abs(game.damage[spell.name] - expected) < 1e-8);
});
test('a full squad keeps five guards without Lord of the Dead, eight with crown and Army, or one fused knight', () => {
  for (const [roll, path, count] of [
    [0, null, 5],
    [1, 0, 8],
    [1, 1, 1],
  ]) {
    setup('gravecaller', roll);
    game.soul.count = 2;
    const spell = poolForHero('gravecaller').find((s) => s.name === 'Grave Guard');
    game.player.spellRanks[spell.name] = 4;
    if (path !== null) evolve(game.player, spell, path);
    cast(1);
    assert.equal(game.minions.length, count);
    assert.equal(new Set(game.minions.map((m) => m.offset)).size, count);
    assert.ok(game.minions.every((m) => Number.isFinite(m.x + m.z)));
    const guard = spellbook(game).find((s) => s.name === spell.name);
    assert.equal(guard.count, count);
    if (path === 1) assert.ok(Math.abs(guard.power - 20 * 1.1 * 6 * 1.3) < 1e-8);
  }
});
test('Amber Heart refreshes after 18s. Ossuary needs kills or a boss hit with Grave Chill', () => {
  const p = setup('mage', 1);
  hurt(10);
  assert.equal(p.hp, 50);
  game.time = 5;
  p.immune = 0;
  hurt(10);
  assert.equal(p.hp, 40);
  game.time = 18;
  p.immune = 0;
  hurt(10);
  assert.equal(p.hp, 40);
  const q = setup('gravecaller', 1);
  hurt(10);
  assert.equal(q.hp, 40);
  q.immune = 0;
  game.foes[0].type = 3;
  nova();
  hurt(10);
  assert.equal(q.hp, 40);
  assert.equal(game.boneShield, false);
  game.kills = 11;
  hit(game.foes[1], 1e8, 'Marrow Spike');
  assert.ok(game.boneShield);
});
test('Blood Pool and Black Embers pulse independently without recursively spawning new effects', () => {
  const p = setup('hexbinder', 0);
  const spell = poolForHero('hexbinder').find((s) => s.name === 'Blood Moon');
  p.spellRanks['Withering Hex'] = 0;
  p.spellRanks[spell.name] = 4;
  evolve(p, spell, 0);
  game.foes.length = 1;
  cast(0.2);
  const base = game.damage[spell.name];
  assert.equal(p.hp, 50);
  cast(2.1);
  assert.ok(Math.abs(game.damage[spell.name] - base * 1.9) < 1e-6);
  assert.equal(p.hp, 53);
  assert.equal(game.spells.filter((e) => e.kind === 'aftershock').length, 0);
});
