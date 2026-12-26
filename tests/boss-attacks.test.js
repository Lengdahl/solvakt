import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { beginRun } from '../src/game/run.js';
import { regions, arena } from '../src/game/constants.js';
import { spawn, updateEnemies } from '../src/game/enemies.js';
import { startBoss } from '../src/game/encounters.js';
import { jump } from '../src/game/movement.js';
import { tick } from '../src/game/simulation.js';
import { creatures } from '../src/render/models/enemies.js';
import { dragonPose } from '../src/render/dragon-pose.js';

function setup(region, rank, pattern = 0) {
  changeMode('play');
  beginRun(region);
  game.foes = [];
  game.spawn = Infinity;
  game.player.cd = Infinity;
  game.player.immune = 0;
  game.bossesDown = rank;
  startBoss(spawn);
  game.spawn = Infinity;
  Object.assign(game.boss, { x: 0, z: -6, speed: 0, attack: 0, pattern });
  return game.boss;
}
function advance(seconds, fps = 60) {
  for (let i = 0; i < Math.round(seconds * fps); i++) tick(1 / fps);
}
test('all twelve guardians have distinct valid meshes and opening moves', () => {
  const models = new Set(),
    moves = new Set();
  for (const [id, region] of regions.entries())
    for (const [rank, name] of region.bosses.entries()) {
      const m = creatures[id][rank + 3];
      assert.ok(
        m.p.every((v) => v.every(Number.isFinite)),
        name,
      );
      for (const f of m.f) {
        assert.match(f.color, /^!?#[a-f0-9]{6}$/i, name);
        assert.ok(f.ids.every((i) => m.p[i]) && f.normal.every(Number.isFinite), name);
      }
      models.add(JSON.stringify(m.p));
      const b = setup(id, rank);
      advance(0.1);
      moves.add(b.cast.name);
      assert.equal(game.player.hp, game.player.max);
      assert.equal(game.shots.length, 0);
      advance(b.cast.end + 1);
      assert.equal(b.cast, null, name);
      assert.ok(Number.isFinite(b.x + b.z), name);
    }
  assert.equal(models.size, 12);
  assert.equal(moves.size, 12);
});

for (const fps of [30, 60, 120])
  test('Redwing locks aim, hits once and allows a sidestep at ' + fps + ' FPS', () => {
    const b = setup(0, 1);
    advance(1, fps);
    assert.equal(b.z, -6);
    assert.equal(game.player.hp, game.player.max);
    advance(0.8, fps);
    assert.equal(game.player.hp, game.player.max - 34);
    assert.ok(b.z > 4 && b.cast.zones[0].done);
    const second = setup(0, 1);
    advance(0.4, fps);
    game.player.x = 1.6;
    advance(1.6, fps);
    assert.equal(second.x, 0);
    assert.equal(game.player.hp, game.player.max);
    assert.equal(game.shots.length, 0);
  });

test('freezing a charge pauses its clock and a charge stops at the arena rim', () => {
  const b = setup(0, 1);
  game.player.z = 18;
  b.z = 13;
  advance(0.5);
  b.frozen = 0.5;
  advance(0.4);
  assert.ok(b.cast.time < 0.51);
  assert.equal(b.z, 13);
  advance(1.6);
  assert.ok(b.z <= arena && b.z >= arena - 0.01);
});

test('the chime is dangerous only as its advancing edge crosses the mage', () => {
  setup(0, 0);
  advance(1.32);
  assert.equal(game.player.hp, game.player.max);
  advance(0.63);
  assert.ok(game.player.hp < game.player.max);
  setup(0, 0);
  advance(1.32);
  jump();
  advance(0.83);
  assert.equal(game.player.hp, game.player.max);
});

test('Oni lands on the marked spot, even if the player leaves', () => {
  const b = setup(0, 2, 1);
  advance(0.83);
  assert.ok(b.lift > 3);
  game.player.x = 4;
  advance(0.7);
  assert.ok(Math.abs(b.lift) < 0.01 && Math.abs(b.x) + Math.abs(b.z) < 0.01);
  assert.equal(game.player.hp, game.player.max);
});

test('the eye of the ice storm is safe while the annulus chills and hurts', () => {
  setup(1, 2);
  advance(1.6);
  assert.equal(game.player.hp, game.player.max);
  setup(1, 2);
  advance(0.2);
  game.player.x = 3;
  advance(1.4);
  assert.ok(game.player.chillUntil > game.time && game.player.hp < game.player.max);
});

test('the bull leaves delayed fire, and the kite retargets each meteor', () => {
  const bull = setup(2, 0);
  advance(0.1);
  const [rush, ...trail] = bull.cast.zones;
  assert.ok(trail.length && trail.every((z) => z.at > rush.at + rush.duration));
  const kite = setup(2, 1);
  advance(0.35);
  game.player.x = 3;
  advance(0.53);
  game.player.x = 6;
  advance(0.65);
  assert.deepEqual(
    kite.cast.zones.map((z) => z.x),
    [0, 3, 6],
  );
});

test('the Empress switches from petals to rotating strips', () => {
  const b = setup(3, 2);
  updateEnemies(0.02);
  assert.equal(b.cast.name, 'Royal Bloom');
  advance(3.2);
  assert.equal(b.cast.name, 'Thorn Waltz');
  assert.equal(new Set(b.cast.zones.map((z) => z.angle)).size, 4);
});

test('Ash Tyrant walks on four legs and aims its jaws down every breath cone in either direction', () => {
  const body = creatures[2][5];
  for (const part of ['sail', 'claw', 'haunch', 'tail', 'neck', 'jaw'])
    assert.ok(body.joints.includes(part));
  const legs = body.p.filter((p, i) => body.joints[i] === 'claw' || body.joints[i] === 'haunch');
  assert.equal(new Set(legs.map(([x, , z]) => [Math.sign(x), Math.sign(z + 0.7)].join())).size, 4);
  for (const pattern of [0, 1]) {
    const b = setup(2, 2, pattern);
    advance(0.1);
    for (const z of b.cast.zones) {
      b.cast.time = z.at;
      const pose = dragonPose(b, body);
      assert.ok(body.p.every((p, i) => pose.vertex(p, i).every(Number.isFinite)));
      const [x, y, depth] = pose.mouth;
      assert.ok(y > 1);
      assert.ok(Math.abs((x - b.x) * Math.cos(z.angle) - (depth - b.z) * Math.sin(z.angle)) < 1e-6);
      assert.ok((x - b.x) * Math.sin(z.angle) + (depth - b.z) * Math.cos(z.angle) > 0);
    }
  }
});
