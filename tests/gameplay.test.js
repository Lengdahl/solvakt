import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { keys } from '../src/core/input.js';
import { changeMode, game } from '../src/core/session.js';
import { airTime, jumpHeight } from '../src/game/constants.js';
import { jump, dash } from '../src/game/movement.js';
import { beginRun } from '../src/game/run.js';
import { tick } from '../src/game/simulation.js';
import { magePose } from '../src/render/animation.js';

beforeEach(() => {
  keys.clear();
  changeMode('play');
  beginRun(0);
  // Remove random spawns so each test controls its own encounter.
  game.foes = [];
  game.spawn = Infinity;
});

for (const fps of [30, 60, 120]) {
  test('a running jump clears the ground and lands at ' + fps + ' FPS', () => {
    keys.add('KeyW');
    jump();
    const steps = fps * Math.ceil(45 / fps);
    let peak = 0;
    for (let i = 0; i < steps; i++) {
      tick(1 / steps);
      peak = Math.max(peak, game.player.y);
      if (i === 6) jump(); // A second jump in the air must not extend the first.
    }
    assert.ok(Math.abs(peak - jumpHeight) < 0.002);
    assert.equal(game.player.y, 0);
    assert.ok(Math.abs(game.player.z + 4.35) < 1e-8);
  });
}

test('airborne dash and staff pose follow the player', () => {
  jump();
  for (let i = 0; i < 20; i++) tick(airTime / 40);
  dash();
  tick(0.01);
  const pose = magePose(game);
  assert.ok(pose.tip.every(Number.isFinite));
  assert.ok(pose.tip[1] > jumpHeight);
  assert.ok(game.player.z < 0);
  assert.equal(game.player.blink.endY, game.player.y);
});

test('eruption damage depends on jump timing', () => {
  const erupt = () => game.warnings.push({ x: 0, z: 0, r: 2, life: 0.005, full: 1.55, ice: true });
  jump();
  for (let i = 0; i < 33; i++) tick(0.01);
  erupt();
  tick(0.01);
  assert.equal(game.player.hp, game.player.max);
  for (let i = 0; i < 40; i++) tick(0.01);
  erupt();
  tick(0.01);
  assert.ok(game.player.hp < game.player.max);
  assert.ok(game.player.chillUntil > game.time);
});

test('an automatic bolt hits a stationary enemy', () => {
  beginRun(1);
  game.foes.length = 1;
  Object.assign(game.foes[0], { x: 0, z: -3, hp: 1, speed: 0 });
  for (let i = 0; i < 55; i++) tick(1 / 60);
  assert.equal(game.kills, 1);
});

test('the fifth wave ends with a boss and victory takes precedence over leveling up', () => {
  game.time = 149.99;
  game.wave = 5;
  tick(0.02);
  assert.equal(game.boss.type, 3);
  game.boss.hp = 0;
  game.player.xp = game.player.need;
  assert.equal(tick(0.01), 'victory');
});

test('all three starting spells can trigger against a nearby foe', () => {
  beginRun(0);
  game.foes.length = 1;
  Object.assign(game.foes[0], { x: 0, z: -2, hp: 500, speed: 0 });
  game.player.upgrade.fill(1, 10, 13);
  game.player.timers.fill(0, 0, 3);
  tick(0.01);
  const casts = game.spells.filter((e) => e.kind === 'pierce' || e.kind === 'drain');
  assert.deepEqual(
    casts.map((e) => e.j),
    [0, 1, 2],
  );
  assert.ok(game.foes[0].hp < 500);
});
