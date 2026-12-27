import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { keys } from '../src/core/input.js';
import { arena, regions } from '../src/game/constants.js';
import { beginRun } from '../src/game/run.js';
import { startBoss } from '../src/game/encounters.js';
import { spawn } from '../src/game/enemies.js';
import { tick } from '../src/game/simulation.js';
import { dash } from '../src/game/movement.js';
import { nova } from '../src/game/spells.js';
import { bossMultiplier, hit, strongest } from '../src/game/combat.js';
import { objectiveCue } from '../src/game/boss-objectives.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';

function setup(region, rank, ready = true) {
  keys.clear();
  changeMode('play');
  beginRun(region);
  game.foes = [];
  game.bossesDown = rank;
  game.wave = 2 * rank + 2;
  startBoss(spawn);
  game.spawn = Infinity;
  game.player.cd = Infinity;
  game.player.immune = 60;
  const b = game.boss;
  Object.assign(b, { x: 0, z: -5, speed: 0 });
  if (ready) {
    b.hp = b.max * 0.66;
    tick(1 / 60);
  }
  return b;
}
function advance(seconds) {
  for (let i = 0; i < Math.round(60 * seconds); i++) tick(1 / 60);
}
function moveTo(o) {
  game.player.x = o.x;
  game.player.z = o.z;
}

test('a committed strike finishes first and a frozen guardian cannot stall an objective', () => {
  const b = setup(0, 0, false);
  b.attack = 0;
  tick(0.01);
  b.hp = b.max * 0.65;
  advance(1);
  assert.ok(b.cast);
  assert.ok(!b.trial);
  advance(2);
  assert.ok(b.trial);
  b.frozen = 2;
  const time = b.trial.time;
  advance(1);
  assert.ok(b.trial.time - time > 0.99);
});
for (const [id, region] of regions.entries())
  for (const [rank, name] of region.bosses.entries()) {
    test(name + ' has a winnable one-time objective and a timed stagger', () => {
      const b = setup(id, rank);
      const t = b.trial;
      assert.ok(t && !b.cast);
      assert.ok(objectiveCue(t).includes(t.cue));
      assert.equal(bossMultiplier(b), t.kind === 'rage' ? 1 : 0.35);
      const dart = spellbook(game)[0];
      assert.equal(spellDetails(game, dart).amount, 15 * bossMultiplier(b));
      switch (t.kind) {
        case 'seal':
          moveTo(t.marks[0]);
          advance(1.3);
          break;
        case 'flock':
        case 'court':
          assert.equal(t.adds.length, t.kind === 'court' ? 2 : 3);
          assert.ok(t.adds.every((f) => f.summoner === b && game.foes.includes(f)));
          for (const f of t.adds) hit(f, 500, 'Ashwing');
          break;
        case 'dash':
          keys.add('KeyW');
          dash();
          advance(0.21);
          keys.clear();
          break;
        case 'freeze':
          nova();
          break;
        case 'locks':
        case 'eggs':
        case 'wisps':
          for (const m of t.marks) {
            moveTo(m);
            tick(1 / 60);
            assert.ok(m.done);
          }
          break;
        case 'run':
          keys.add('KeyD');
          advance(3.35);
          keys.clear();
          break;
        case 'still':
          advance(1.6);
          break;
        case 'tether':
          keys.add('KeyS');
          advance(1.1);
          keys.clear();
          break;
        case 'rage':
          hit(b, b.max * 0.08, 'Glacial Lance');
          break;
        default:
          assert.fail(t.kind);
      }
      tick(1 / 60);
      assert.ok(!b.trial && b.exposed > 2.6);
      assert.equal(bossMultiplier(b), 1.35);
      const hp = b.hp;
      hit(b, 100, 'Foxfire Dart');
      assert.equal(b.hp, hp - 135);
      advance(3.9);
      assert.equal(bossMultiplier(b), 1);
      assert.ok(b.cast && !b.trial);
    });
  }
test('markers stay reachable near the arena boundary', () => {
  for (const [id, rank] of [
    [0, 0],
    [1, 0],
    [1, 2],
    [2, 2],
  ]) {
    for (let i = 0; i < 12; i++) {
      const b = setup(id, rank, false);
      game.player.x = arena * Math.sin(i);
      game.player.z = arena * Math.cos(i);
      b.x = (arena - 4) * Math.sin(i + 0.4);
      b.z = (arena - 4) * Math.cos(i + 0.4);
      b.hp = b.max * 0.6;
      tick(0.01);
      for (const o of b.trial.marks) {
        assert.ok(Math.hypot(o.x, o.z) < arena);
        assert.ok(Math.hypot(o.x - game.player.x, o.z - game.player.z) < 5);
      }
    }
  }
});
test('failed channels heal, chill or enrage once and never lock the fight', () => {
  for (const [id, rank] of [
    [0, 0],
    [1, 1],
    [2, 0],
    [2, 1],
    [3, 2],
  ]) {
    const b = setup(id, rank);
    const hp = b.hp;
    const t = b.trial;
    advance(t.duration + 0.1);
    assert.ok(!b.trial && !b.exposed);
    if (t.kind === 'run') assert.ok(game.player.chillUntil > game.time);
    else if (id === 2) assert.ok(b.enraged > 7);
    else assert.ok(b.hp > hp && b.hp <= b.max);
    advance(1.2);
    assert.ok(b.cast);
  }
});
test('only untouched eggs hatch and all living summons vanish with the boss', () => {
  const b = setup(2, 2);
  moveTo(b.trial.marks[0]);
  advance(8.2);
  const drakes = game.foes.filter((f) => f.drake);
  assert.equal(drakes.length, 2);
  assert.equal(game.bossesDown, 2);
  hit(b, 1e6, 'Foxfire Dart');
  assert.equal(tick(1 / 60), 'victory');
  assert.equal(game.foes.length, 0);
  assert.equal(game.kills, 1);
  assert.ok(drakes.every((f) => f.hp === 0));
});
test('single-target spells choose an in-range boss even behind the mage and ignore frozen bait', () => {
  const b = setup(0, 0, false);
  Object.assign(b, { z: 5, hp: 400 });
  const bait = spawn(0, 0, 2);
  bait.hp = 999;
  bait.frozen = 2;
  const p = game.player;
  p.cd = 0;
  p.spellRanks['Cinder Brand'] = p.spellRanks['Glacial Lance'] = 1;
  tick(1 / 60);
  assert.equal(game.shots[0].target, b);
  assert.equal(game.spells.find((e) => e.kind === 'brand').target, b);
  assert.equal(b.hp, 400 - 48 - 17);
  assert.equal(bait.hp, 999);
});
test('health wins over freeze, proximity breaks ties, and only living foes in range qualify', () => {
  const b = setup(0, 0, false);
  b.z = 12;
  const far = spawn(0, 0, 6),
    near = spawn(0, 0, 3);
  near.hp = 50;
  near.frozen = 2;
  far.hp = 100;
  const p = game.player;
  p.cd = 0;
  p.spellRanks['Cinder Brand'] = p.spellRanks['Glacial Lance'] = 1;
  tick(1 / 60);
  assert.equal(far.hp, 100 - 48 - 17);
  assert.equal(near.hp, 50);
  assert.equal(game.shots[0].target, near);
  far.hp = 50;
  assert.equal(strongest(game, p, 10), near);
  near.hp = 0;
  tick(1 / 60);
  assert.equal(game.shots[0].target, far);
  far.hp = 0;
  assert.equal(strongest(game, p, 10), null);
});

test('the tether waits until in reach, then drains once before a missed break heals Rootbinder', () => {
  const b = setup(3, 0, false);
  b.hp = b.max * 0.62;
  b.z = -11;
  game.player.immune = 0;
  advance(0.1);
  assert.ok(!b.trial && !b.exposed);
  b.z = -6;
  advance(2.2);
  assert.ok(game.player.hp < game.player.max);
  const remaining = game.player.hp;
  const hp = b.hp;
  advance(3);
  assert.equal(game.player.hp, remaining);
  assert.ok(b.hp > hp && !b.trial);
});
test('an out-of-range Winter Bell cannot interrupt Fireheart', () => {
  const b = setup(2, 1);
  game.player.z = 3;
  nova();
  tick(1 / 60);
  assert.ok(b.trial && !b.exposed);
  moveTo(b);
  tick(1 / 60);
  assert.ok(b.trial && !b.exposed);
});
test('partial wisp interception limits the heal', () => {
  const b = setup(1, 0);
  const hp = b.hp;
  moveTo(b.trial.marks[0]);
  tick(1 / 60);
  game.player.x = 10;
  advance(7.1);
  assert.equal(b.hp, hp + Math.round(b.max * 0.05));
});
test('a boss killed during a summon phase clears its objective and living guards', () => {
  const b = setup(0, 1);
  assert.equal(game.foes.length, 4);
  hit(b, 1e6, 'Glacial Lance');
  assert.equal(tick(1 / 60), 'level');
  assert.equal(game.foes.length, 0);
  assert.equal(game.kills, 1);
  assert.equal(game.boss, null);
  assert.equal(b.trial, null);
});

test('mage bolts reach 9.5 m and ranged spells can acquire the boss farther out', () => {
  const b = setup(0, 0, false);
  Object.assign(b, { x: 0, z: 11.6, speed: 0, attack: 100 });
  const p = game.player;
  p.cd = 0;
  p.spellRanks['Cinder Brand'] = p.spellRanks['Glacial Lance'] = 1;
  tick(1 / 60);
  assert.equal(p.casts, 0);
  assert.equal(b.hp, b.max);
  b.z = 11.4;
  tick(1 / 60);
  assert.equal(p.casts, 0);
  assert.ok(game.damage['Cinder Brand'] && game.damage['Glacial Lance']);
  b.z = 9.6;
  tick(1 / 60);
  assert.equal(p.casts, 0);
  b.z = 9.4;
  tick(1 / 60);
  assert.equal(game.shots[0].target, b);
  advance(0.85);
  assert.ok(game.damage['Foxfire Dart'] > 0);
});
