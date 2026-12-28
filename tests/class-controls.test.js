import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { profile } from '../src/game/progression.js';
import { beginRun } from '../src/game/run.js';
import { damageFor } from '../src/game/combat.js';
import { updateEnemies, spawn } from '../src/game/enemies.js';
import { nova } from '../src/game/spells.js';
import { dash } from '../src/game/movement.js';
import { magePose } from '../src/render/animation.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';
import { damageRows } from '../src/ui/damage-report.js';
import { tipContent } from '../src/ui/action-bar.js';
import { startBoss } from '../src/game/encounters.js';
import { tick } from '../src/game/simulation.js';
import { objectiveCue } from '../src/game/boss-objectives.js';

function setup(classId = 'necromancer', region = 0) {
  profile.classId = classId;
  changeMode('play');
  beginRun(region);
  game.spawn = Infinity;
  game.player.cd = Infinity;
  game.foes = [];
  const foe = spawn(0);
  Object.assign(foe, { x: 0, z: -1, hp: 500, max: 500, speed: 2 });
  return foe;
}
const slot = (key) => spellbook(game).find((s) => s.control === key);

test('both classes have the same baseline Veilstep, including cooldown, icon, hit and report', () => {
  let original;
  for (const name of ['mage', 'necromancer']) {
    const foe = setup(name);
    const s = slot('dash');
    assert.equal(s.name, 'Veilstep');
    assert.equal(s.school, name === 'mage' ? 1 : 4);
    const tip = tipContent(game, s).replace(name === 'mage' ? 'Frost' : 'Shadow', 'School');
    original ??= tip;
    assert.equal(tip, original);
    dash();
    assert.equal(s.remaining(), s.delay);
    updateEnemies(1 / 60);
    updateEnemies(1 / 60);
    assert.equal(500 - foe.hp, s.power);
    assert.equal(damageRows(game).find((r) => r.name === s.name).value, s.power);
  }
});

test('Grave Chill has a distinct cast, respects Shadow gear, cooldown and range, and never freezes', () => {
  const mageFoe = setup('mage');
  nova();
  assert.equal(mageFoe.frozen, 2.6);
  assert.equal(game.spells[0].kind, 'frost');
  const mageIcon = slot('nova').icon;
  const foe = setup();
  const far = spawn(0);
  far.z = 6;
  game.gear.bonus[4] = 40;
  const q = slot('nova');
  assert.equal(q.name, 'Grave Chill');
  assert.notEqual(q.icon, mageIcon);
  assert.match(tipContent(game, q), /flee/);
  const expected = spellDetails(game, q).normal;
  assert.equal(expected, q.power * 1.4);
  nova();
  nova();
  assert.equal(game.spells.length, 1);
  assert.equal(game.spells[0].kind, 'dread');
  assert.equal(foe.frozen, undefined);
  assert.equal(far.dreadUntil, undefined);
  assert.equal(game.player.novaCD, 10);
  assert.deepEqual(game.damage, { 'Grave Chill': expected });
  assert.equal(damageRows(game).find((row) => row.name === q.name).value, expected);
  game.time = 0.35;
  assert.ok(magePose(game).dread > 0.95);
  assert.equal(game.player.frostTime, undefined);
});

test('fear reverses pursuit, suspends attacks, and expires before the mark on summon and spell damage', () => {
  const f = setup();
  Object.assign(f, { type: 2, attack: 0, z: -0.2 });
  nova();
  updateEnemies(0.1);
  assert.ok(f.z < -0.2);
  assert.equal(game.warnings.length, 0);
  assert.equal(game.player.hp, game.player.max);
  const z = f.z;
  game.time = 1.6;
  updateEnemies(0.1);
  assert.ok(f.z > z);
  assert.equal(game.warnings.length, 1);
  for (const source of ['Grave Guard', 'Withering Hex', 'Veilstep'])
    assert.equal(Math.round(damageFor(game, 100, source, f)), 115);
  assert.match(tipContent(game, slot('dash')), /Grave Chill · \+15%/);
  game.time = 3;
  assert.equal(damageFor(game, 100, 'Grave Guard', f), 100);
});

test('wardens resist fear, shielded Titan ignores the mark and Pyre Kite can still be interrupted', () => {
  const warden = setup();
  warden.warden = true;
  const immune = spawn(3);
  Object.assign(immune, { x: 1, z: 0, wardens: true, titan: true });
  nova();
  assert.equal(warden.dreadUntil, 3);
  assert.equal(warden.fearUntil, undefined);
  assert.equal(immune.dreadUntil, undefined);
  setup('necromancer', 2);
  game.foes = [];
  game.bossesDown = 1;
  game.wave = 4;
  startBoss(spawn);
  const kite = game.boss;
  Object.assign(kite, { x: 0, z: -5, speed: 0, hp: kite.max * 0.66 });
  tick(1 / 60);
  assert.match(objectiveCue(kite.trial), /Grave Chill/);
  nova();
  assert.equal(kite.fearUntil, undefined);
  assert.ok(kite.dreadUntil > game.time);
  tick(1 / 60);
  assert.ok(kite.exposed > 0 && !kite.trial);
});
