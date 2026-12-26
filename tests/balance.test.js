import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import { beginRun } from '../src/game/run.js';
import { autoAttack } from '../src/game/projectiles.js';
import { tick } from '../src/game/simulation.js';
import { talents } from '../src/game/progression.js';
import { updateMeteors, spellText } from '../src/game/spells.js';
import { upgrades } from '../src/game/upgrades.js';

beforeEach(() => {
  beginRun(0);
  game.spawn = Infinity;
  game.foes.length = 1;
  Object.assign(game.foes[0], { x: 0, z: -2, hp: 10000, max: 10000, speed: 0 });
  game.player.cd = Infinity;
});

function advance(frames) {
  for (let i = 0; i < frames; i++) tick(1 / 60);
}

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-8, `Expected ${expected}, received ${actual}`);
}

test('the base bolt still hits for 15 every half second', () => {
  game.player.cd = 0;
  advance(1);
  close(game.player.cd, 0.5);
  advance(20);
  close(game.damage['Foxfire Dart'], 15);
});

test('only Split Script bolts lose damage, including their Storm Thread jumps', () => {
  const p = game.player;
  game.foes.push({ ...game.foes[0], x: 2 });
  game.stats[12] = 1;
  p.casts = 3;
  p.upgrade[0] = 2;
  p.upgrade[1] = 1;
  p.upgrade[2] = 2;
  p.upgrade[4] = 1;
  p.cd = 0;
  autoAttack(0);
  close(p.cd, 0.5 / 1.18 ** 2);
  assert.equal(game.shots.length, 4);
  p.upgrade[1]++; // The two Fourfold bolts already in flight stay at full power.
  p.cd = Infinity;
  advance(40);
  const volley = 15 * 1.7 * (1 + 0.65 + 2);
  close(game.damage['Foxfire Dart'], volley);
  close(game.damage['Storm Thread'], volley * 0.8);
});

for (const [rank, sun, lunar] of [
  [1, 40, 25.3],
  [5, 120, 66.7],
]) {
  test('Falling Sun and Lunar Tide at rank ' + rank, () => {
    const p = game.player;
    p.upgrade[9] = p.upgrade[3] = rank;
    p.pulse = 0;
    game.stats[2] = 1;
    game.gear.bonus[0] = 10;
    advance(45);
    close(game.damage['Falling Sun'], sun * 1.3 * 1.1);
    close(game.damage['Lunar Tide'], lunar);
  });
}

for (const [rank, ash, jade, ice] of [
  [1, 40, 20.7, 30],
  [4, 92.5, 55.2, 73.2],
]) {
  test('school damage, healing and freeze at rank ' + rank, () => {
    const p = game.player;
    p.hp = 50;
    p.upgrade.fill(rank, 10, 13);
    p.timers.fill(0, 0, 3);
    advance(20);
    close(game.damage.Ashwing, ash);
    close(game.damage['Jade Tithe'], jade);
    close(game.damage['Rime Needle'], ice);
    assert.equal(p.hp, 52);
    assert.ok(game.foes[0].frozen > 0);
    for (const [school, power] of [ash, jade, ice].entries()) {
      assert.ok(spellText(school, rank).includes(String(power)));
      if (rank === 1) assert.ok(talents[9 + 6 * school][1].includes(String(power)));
    }
  });
}

test('level-up cards advertise the current bolt and meteor values', () => {
  for (const [slot, value] of [
    [0, '35%'],
    [1, '65%'],
    [2, '18%'],
    [9, '40 damage at the center'],
  ])
    assert.ok(upgrades[slot][1].includes(value));
});

test('Falling Sun hits once, with a full core, a fading rim and no damage outside the ring', () => {
  game.player.upgrade[9] = 1;
  const target = game.foes[0];
  updateMeteors(game, 0);
  const meteor = game.spells[0];
  close(meteor.radius, 2.45);
  const offsets = [0, 0.45, 0.725, 1, 1.001];
  game.foes = offsets.map((f) => ({ ...target, x: f * meteor.radius }));
  game.time = 0.6;
  updateMeteors(game, 0.6);
  updateMeteors(game, 0.01);
  const expected = [40, 40, 25, 10, 0];
  game.foes.forEach((f, i) => close(f.max - f.hp, expected[i]));
  close(game.damage['Falling Sun'], 115);
});

test('Lunar Tide stays ready until a living target enters its radius', () => {
  const p = game.player;
  p.upgrade[3] = 1;
  p.pulse = 0;
  game.foes[0].z = -6;
  game.foes.push({ ...game.foes[0], z: -1, hp: 0 });
  autoAttack(0.01);
  assert.equal(game.spells.length, 0);
  game.foes[0].z = -3;
  autoAttack(0.01);
  autoAttack(0.01);
  assert.equal(game.spells.length, 1);
  close(game.damage['Lunar Tide'], 25.3);
});
