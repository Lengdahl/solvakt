import test from 'node:test';
import assert from 'node:assert/strict';
import { spellChoices, startingRanks } from '../src/game/upgrades.js';
import { game, changeMode } from '../src/core/session.js';
import { profile } from '../src/game/progression.js';
import { beginRun } from '../src/game/run.js';
import { updateNecromancy } from '../src/game/necromancy.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';
import { damageFor } from '../src/game/combat.js';
import {
  legendaryGear,
  legendarySet,
  readGear,
  gearStats,
  staffSpell,
  staffAttack,
  itemOf,
  classItem,
  setCount,
  healingFor,
} from '../src/game/gear.js';
import { tipContent } from '../src/ui/action-bar.js';
import { dressedMage } from '../src/render/models/mage.js';
function setup(roll) {
  profile.classId = 'necromancer';
  profile.soulRanks.fill(0);
  profile.soulRanks[0] = 1;
  profile.shroud = legendaryGear(true);
  profile.shroud.worn = legendarySet(roll, true);
  changeMode('play');
  beginRun(0);
  game.player.spellRanks['Soul Pyre'] = 1;
  const target = { x: 0, z: -0.8, s: 1, hp: 5000, max: 5000, type: 1 };
  game.foes = [target, { ...target, x: 1, hp: 4000, max: 4000 }];
}

test('old Frost and Nature IDs keep slot and quality, with new stats only on Necromancer', () => {
  for (const roll of [1, 2]) {
    const ids = legendarySet(roll, true);
    const mageIds = ids.map((id) => id.slice(2));
    const inherited = readGear({ owned: mageIds, worn: mageIds }, true);
    const shroud = readGear({ owned: ids, worn: ids }, true);
    assert.deepEqual(shroud.worn, ids);
    assert.equal(setCount(shroud), 6);
    assert.equal(setCount(inherited), 0);
    assert.deepEqual(gearStats(inherited, true), gearStats(shroud));
    assert.deepEqual(gearStats(shroud), {
      hp: 120,
      bonus: [0, 0, 0, 0, roll === 1 ? 90 : 150],
      minionPower: roll === 1 ? 120 : 0,
    });
    assert.equal(gearStats(inherited, false).bonus[roll], 150);
    assert.equal(staffAttack(inherited, true).school, 4);
    assert.equal(staffAttack(inherited).school, roll);
    for (const [i, id] of mageIds.entries()) {
      const item = classItem(id, true);
      assert.equal(item.id, id);
      assert.equal(item.slot, i);
      assert.equal(item.tier, itemOf(id).tier);
      assert.equal(item.hp, itemOf(id).hp);
      assert.equal(item.aspect, 4);
      assert.equal(itemOf(id).aspect, roll);
    }
  }
});
test('Shadow covers bone spells and curses, Minion Power stacks once only for summons', () => {
  setup(1);
  for (const source of [
    'Soul Rend',
    'Marrow Spike',
    'Bone Prison',
    'Grave Chill',
    'Withering Hex',
    'Death Chain',
    'Veilstep',
    staffSpell,
  ])
    assert.equal(damageFor(game, 100, source), 190, source);
  assert.equal(damageFor(game, 100, 'Grave Guard'), 310);
  assert.ok(Math.abs(damageFor(game, 100, 'Soul Pyre') - 220) < 1e-8);
  for (const source of ['Funeral Flame', 'Blood Moon']) assert.equal(damageFor(game, 100, source), 100);
  assert.equal(healingFor(game, 100), 100);
  setup(0);
  assert.equal(game.staff.school, 0);
  for (const source of [staffSpell, 'Soul Pyre', 'Funeral Flame', 'Blood Moon'])
    assert.equal(damageFor(game, 100, source), 250);
  assert.equal(damageFor(game, 100, 'Grave Guard'), 100);
  setup(3);
  assert.equal(game.staff.school, 4);
  assert.equal(staffAttack(readGear(), true).school, 4);
  assert.equal(healingFor(game, 100), 268);
  assert.equal(damageFor(game, 100, staffSpell), 100);
});
test('summon tips predict real damage including a cleave and a bounce', () => {
  setup(1);
  game.soul.cleave = true;
  game.soul.bounce = true;
  const slot = (name) => spellbook(game).find((s) => s.name === name);
  const guard = slot('Grave Guard'),
    pyre = slot('Soul Pyre');
  for (const s of [guard, pyre]) assert.match(tipContent(game, s), /\+120% Minion Power/);
  assert.match(tipContent(game, guard), /\+90% Shadow gear/);
  assert.doesNotMatch(tipContent(game, pyre), /Shadow gear/);
  const melee = spellDetails(game, guard).normal;
  const blast = spellDetails(game, pyre).normal;
  updateNecromancy(1 / 60);
  assert.equal(game.minions.length, 3);
  assert.ok(Math.abs(game.damage['Grave Guard'] - 3 * melee * 1.5) < 1e-8);
  assert.ok(Math.abs(game.damage['Soul Pyre'] - blast * 1.65) < 1e-8);
});
test('all four Necromancer gear rolls have valid meshes and distinct palettes', () => {
  const palettes = new Set();
  for (let i = 0; i < 4; i++) {
    const model = dressedMage(legendarySet(i, true), 'gravecaller');
    assert.ok(model.p.flat().every(Number.isFinite));
    const colors = new Set(model.f.map((face) => face.color));
    for (const color of colors) assert.match(color, /^!?#([0-9a-f]{6})$/i);
    palettes.add([...colors].sort().join(','));
  }
  assert.equal(palettes.size, 4);
});
test('an unspecialized Necromancer still drafts Fire, Shadow and support', () => {
  const choices = spellChoices(startingRanks([], 'necromancer'));
  assert.equal(new Set(choices.map((s) => s.name)).size, 3);
  assert.ok(choices.some((s) => s.school === 0));
  assert.ok(choices.some((s) => s.school === 4 && s.offensive));
  assert.ok(choices.some((s) => !s.offensive));
});
