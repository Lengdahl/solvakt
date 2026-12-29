import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { regions } from '../src/game/constants.js';
import { beginRun } from '../src/game/run.js';
import { startBoss } from '../src/game/encounters.js';
import { spawn } from '../src/game/enemies.js';
import { bossTurn } from '../src/game/boss-attacks.js';
import { attackFrame, attackGround } from '../src/render/attack-ground.js';
import * as strikes from '../src/render/models/strikes.js';

function setup(region, rank, pattern = 0, echo = false) {
  changeMode('play');
  beginRun(region);
  game.foes = [];
  game.rules.guardian = echo;
  game.bossesDown = rank;
  startBoss(spawn);
  const boss = game.boss;
  Object.assign(boss, { x: 0, z: -6, attack: 0, pattern });
  bossTurn(boss, 0.05, 0);
  return boss;
}

test('retargeted meteors appear only at lock and fade separately after impact', () => {
  const b = setup(2, 1);
  const [first, second] = b.cast.zones;
  assert.deepEqual(
    attackFrame(game).map((m) => m.zone),
    [first],
  );
  game.player.x = 3;
  bossTurn(b, 0.55, 0);
  bossTurn(b, 0.15, 0);
  const marks = attackFrame(game);
  assert.deepEqual(
    marks.map((m) => m.zone),
    [second, first],
  );
  assert.equal(first.x, 0);
  assert.equal(second.x, 3);
  assert.ok(Math.abs(marks[1].progress - 0.75) < 1e-10);
  const frozen = structuredClone(marks.map((m) => [m.alpha, m.heat, m.progress]));
  game.time += 1;
  assert.deepEqual(
    attackFrame(game).map((m) => [m.alpha, m.heat, m.progress]),
    frozen,
  );
  bossTurn(b, 0.56, 0);
  assert.deepEqual(
    attackFrame(game).map((m) => m.zone),
    [second],
  );
});

test('the primary guardian and its Ascension echo each contribute one attack', () => {
  const b = setup(0, 0, 0, true);
  b.echo.attack = 0;
  bossTurn(b.echo, 0.05, 0.6);
  assert.deepEqual(
    attackFrame(game).map((m) => m.cast.name),
    ['Crimson Rush', 'Bronze Chime'],
  );
  b.cast = null;
  bossTurn(b.echo, b.echo.cast.end, 0);
  assert.equal(attackFrame(game).length, 0);
  assert.equal(attackGround([], 'Auto', false), null);
});

test('the bull lights the trail from the start of the charge and leaves only embers behind', () => {
  const b = setup(2, 0);
  const [lane] = b.cast.zones;
  bossTurn(b, lane.at - 0.05 + lane.duration / 2, 0);
  const marks = attackFrame(game);
  assert.equal(marks.at(-1).zone, lane);
  assert.ok(marks[0].alpha > marks.at(-2).alpha);
  bossTurn(b, lane.duration * 0.51, 0);
  assert.ok(attackFrame(game).every((m) => !m.zone.charge));
});

test('all guardian impact meshes have valid triangles and unit normals', () => {
  for (const [name, m] of Object.entries(strikes)) {
    assert.ok(m.f.length && m.p.every((v) => v.every(Number.isFinite)), name);
    for (const f of m.f) {
      assert.ok(
        f.ids.every((id) => m.p[id]),
        name,
      );
      assert.match(f.color, /^!?#[a-f0-9]{6}$/i, name);
      assert.ok(Math.abs(Math.hypot(...f.normal) - 1) < 1e-5, name);
    }
  }
});

test('the floor canvas covers every island attack without mutating its cast', (t) => {
  let stack = 0,
    paints = 0;
  const ctx = new Proxy(
    {
      save() {
        stack++;
      },
      restore() {
        assert.ok(stack-- > 0);
      },
      fill() {
        paints++;
      },
      addColorStop(offset) {
        assert.ok(offset >= 0 && offset <= 1);
      },
      getImageData(x, z, w, h) {
        return { data: new Uint8ClampedArray(4 * w * h) };
      },
    },
    {
      get(target, key) {
        return (
          target[key] ??
          ((...args) => {
            for (const n of args) if (typeof n === 'number') assert.ok(Number.isFinite(n), key);
            return ctx;
          })
        );
      },
    },
  );
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => delete globalThis.document);
  const seen = new Set();
  for (const [region, island] of regions.entries()) {
    for (const rank of island.bosses.keys())
      for (const pattern of [0, 1]) {
        const b = setup(region, rank, pattern);
        seen.add(b.cast.name);
        for (const dt of [0.15, b.cast.zones[0].at - 0.1]) {
          bossTurn(b, dt, 0);
          const snapshot = structuredClone(b.cast);
          const marks = attackFrame(game);
          const old = paints;
          const art = attackGround(marks, 'HD', false);
          assert.equal(art.pixels, null);
          assert.ok(paints > old, b.name);
          assert.equal(stack, 0);
          for (const { zone: z } of marks) {
            const inside = (x, y) => Math.max(Math.abs(x - art.x), Math.abs(y - art.z)) < art.span / 2;
            if (z.r) {
              assert.ok(inside(z.x - z.r, z.z - z.r) && inside(z.x + z.r, z.z + z.r), b.name);
            } else {
              const dx = Math.sin(z.angle),
                dz = Math.cos(z.angle);
              for (const d of [0, z.length])
                for (const w of [-z.width, z.width]) {
                  assert.ok(inside(z.x + dx * d + dz * w, z.z + dz * d - dx * w), b.name);
                }
            }
          }
          assert.deepEqual(b.cast, snapshot);
        }
      }
  }
  assert.equal(seen.size, 15);
  const lite = attackGround(attackFrame(game), 'Lite', true);
  assert.equal(lite.pixels.length, lite.size ** 2);
});
