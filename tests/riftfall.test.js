import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { dist } from '../src/core/math.js';
import { camYaw } from '../src/render/camera.js';
import { nyra, nyraPose } from '../src/render/models/nyra.js';
import { finale, riftfall } from '../src/game/constants.js';
import { beginRun } from '../src/game/run.js';
import { hit, bossMultiplier } from '../src/game/combat.js';
import { tick } from '../src/game/simulation.js';
import { itemOf, readGear, legendaryGear, staffSpell } from '../src/game/gear.js';
import { profile, openRegion, recordRun } from '../src/game/progression.js';
import { learnedSpells } from '../src/game/upgrades.js';
import {
  islandRadius,
  islands,
  keepOnIsland,
  onCut,
  updateRift,
  syncRift,
  riftCue,
} from '../src/game/riftfall.js';

beforeEach(() => {
  changeMode('play');
  profile.classId = 'mage';
  profile.orreryBest = { mage: 0, necromancer: 0, ranger: 0 };
  profile.riftBest = { mage: 0, necromancer: 0, ranger: 0 };
  profile.gear = readGear();
});

function fight() {
  beginRun(riftfall, [], 5);
  game.player.immune = 2;
  return game.boss;
}
// Advance Nyra's actual casts in isolation. Keep spell damage, healing and
// player movement under test control until the final simulation tick.
function frame() {
  game.time += 1 / 60;
  updateRift(game.boss, 1 / 60);
}
function until(kind) {
  const r = game.boss.rift;
  for (let i = 0; i < 1200 && r.kind !== kind; i++) frame();
  assert.equal(r.kind, kind);
  return r;
}
function stand({ x, z }) {
  Object.assign(game.player, { x, z });
}
function step(correct = true) {
  const r = game.boss.rift;
  const gate = islands[r.island].gates.find((g) => (g.to === r.route[0]) === correct);
  stand(gate);
  frame();
  assert.equal(r.island, gate.to);
  assert.ok(Math.abs(camYaw - islands[gate.to].yaw) < 1e-8);
}
function burst() {
  hit(game.boss, 1e7, staffSpell);
  syncRift(game.boss);
}
function bait() {
  const r = until('bait');
  assert.equal(bossMultiplier(game.boss), 0.25);
  stand(r.anchor);
  until('brand');
  assert.ok(r.aligned);
  stand(islands[r.island].at(0, 2.55));
  until('rise');
  assert.equal(bossMultiplier(game.boss), 1);
}

test('any class can open Riftfall with an existing Veyr clear and keep separate time records', async (t) => {
  profile.clears[finale] = true;
  assert.equal(openRegion(riftfall), false);
  let saved = JSON.stringify({ clears: profile.clears, orreryBest: { ranger: 82 }, map: riftfall });
  globalThis.localStorage = { getItem: () => saved, setItem: (_, s) => (saved = s) };
  t.after(() => delete globalThis.localStorage);
  const old = await import('../src/game/progression.js?beforeRiftfall');
  assert.equal(old.profile.map, riftfall);
  for (const [i, id] of ['mage', 'necromancer', 'ranger'].entries()) {
    profile.classId = old.profile.classId = id;
    assert.ok(old.openRegion(riftfall));
    const b = fight();
    assert.equal(game.tier, 0);
    assert.equal(b.name, 'Nyra');
    assert.equal(game.player.level, 18);
    assert.equal(learnedSpells(game.player.spellRanks).length, 5);
    assert.equal(game.foes.length, 1);
    game.time = 102 + i;
    assert.ok(old.recordRun(true, 0));
    game.time += 22;
    assert.equal(old.recordRun(true, 0), false);
  }
  const reloaded = await import('../src/game/progression.js?afterRiftfall');
  assert.deepEqual(reloaded.profile.riftBest, { mage: 102, necromancer: 103, ranger: 104 });
  assert.equal(reloaded.profile.orreryBest.ranger, 82);
});

test('burst cannot skip a route, either anchor or the second crossing. Victory grants three Legendaries', () => {
  const before = JSON.stringify([profile.clears, profile.scores, profile.ascensions]);
  const b = fight(),
    r = b.rift;
  assert.equal(b.max, 96000);
  for (const [phase, floor] of [
    [1, 67200],
    [2, 33600],
    [3, 1],
  ]) {
    assert.equal(b.phase, phase);
    burst();
    burst();
    assert.equal(b.hp, floor);
    assert.equal(b.phase, phase);
    if (phase > 1) bait();
    until('gate');
    const pose = nyraPose(b);
    assert.ok(nyra.p.every((p, i) => pose.vertex(p, i).every(Number.isFinite)));
    const second = r.route[1];
    if (phase === 3) assert.ok(riftCue(b)[1].includes(islands[second].name));
    step();
    if (phase === 3) {
      assert.equal(r.kind, 'recall');
      assert.ok(!riftCue(b)[1].includes(islands[second].name));
      burst();
      assert.equal(b.hp, 1);
      step();
      assert.equal(r.island, second);
    }
    assert.equal(r.crossings, phase);
    assert.equal(bossMultiplier(b), 1.35);
  }
  burst();
  assert.equal(tick(1 / 60), 'victory');
  assert.equal(game.damage[staffSpell], 96000);
  assert.deepEqual(game.drops, []);
  assert.equal(game.loot.length, 3);
  assert.ok(game.loot.every((d) => d.source === 'Nyra' && itemOf(d.id).tier === 3));
  assert.equal(new Set(game.loot.map((d) => itemOf(d.id).slot)).size, 3);
  assert.ok(recordRun(true, 123));
  assert.equal(JSON.stringify([profile.clears, profile.scores, profile.ascensions]), before);
});

test('a missed mark keeps the ward up and another cycle lets you recover', () => {
  const b = fight();
  burst();
  until('gate');
  step();
  burst();
  until('gate');
  assert.ok(b.rift.sealed);
  step();
  assert.equal(b.phase, 2);
  assert.equal(b.rift.passed, false);
  assert.equal(b.rift.fractures, 0);
  bait();
  until('gate');
  step();
  assert.equal(b.phase, 3);
});

test('portal activation requires entry, carries companions, ends a dash and protects an open route at threshold', () => {
  const b = fight(),
    r = b.rift,
    p = game.player;
  stand(islands[0].gates[0]);
  until('gate');
  frame();
  assert.ok(r.blocked);
  assert.equal(r.island, 0);
  stand(islands[0]);
  frame();
  assert.equal(r.blocked, null);
  game.minions = [{ cd: 2 }];
  game.wolves = [{ cd: 3 }];
  game.bird = { dive: {} };
  game.shots.push({ life: 2 });
  p.dash = 0.1;
  p.dashCD = 2.4;
  step();
  assert.equal(game.shots.length, 0);
  assert.equal(p.dash, 0);
  assert.equal(p.dashCD, 2.4);
  for (const actor of [b, p, ...game.minions, ...game.wolves, game.bird])
    assert.ok(dist(actor, islands[r.island]) < islandRadius);
  assert.equal(game.minions[0].cd, 2);
  assert.equal(game.bird.dive.startX, game.bird.x);
  until('gate');
  burst();
  assert.equal(r.kind, 'gate');
  step();
  assert.equal(b.phase, 2);
});

test('wrong gates and timeouts heal only within the current phase. Three fractures defeat even an immune player', () => {
  const b = fight(),
    r = b.rift;
  burst();
  until('gate');
  step();
  until('gate');
  step(false);
  assert.equal(r.fractures, 1);
  assert.equal(b.hp, 67200);
  burst();
  until('gate');
  const id = r.island;
  until('arrival');
  assert.equal(r.island, id);
  assert.equal(r.fractures, 2);
  assert.equal(b.hp, 33600 + 3840);
  until('gate');
  step(false);
  assert.equal(r.fractures, 3);
  assert.equal(tick(1 / 60), 'defeat');
  assert.deepEqual(game.loot, []);
  assert.equal(recordRun(false, 0), false);
});

test('Sun echoes the locked cut, Moon sends a second jumpable wave and Star pulls inward', () => {
  const b = fight(),
    p = game.player;
  const r = until('cut'),
    line = r.lines[0];
  assert.ok(onCut(line, p));
  stand(islands[0].at(2, 2.55));
  assert.ok(!onCut(line, p));
  p.immune = 0;
  until('cross');
  assert.equal(p.hp, p.max);
  assert.ok(r.lines.includes(line));
  stand(line);
  until('rise');
  assert.ok(p.hp < p.max);
  const hp = p.hp;
  r.island = 1;
  Object.assign(b, islands[1].at(0, -2.36));
  stand(islands[1].at(0, 2.55));
  p.y = 1;
  p.immune = 0;
  until('wave');
  assert.ok(r.extraWave);
  for (let i = 0; i < 120 && r.extraWave; i++) frame();
  assert.equal(r.kind, 'wave');
  assert.equal(p.hp, hp);
  p.y = 0;
  until('gate');
  assert.ok(p.hp < hp);
  stand(islands[2].at(0, 3));
  keepOnIsland(p, 2, 0.5);
  assert.ok(dist(p, islands[2]) < 3);
  for (const [id, deck] of islands.entries()) {
    p.dash = 0.2;
    stand(deck.at(35, 0));
    keepOnIsland(p, id, 0.02);
    assert.ok(dist(p, deck) < islandRadius);
  }
});

test('the jump cue follows the leading edge of the wave at the current player position', () => {
  const b = fight(),
    r = until('wave');
  stand(islands[0].at(0, 5));
  assert.equal(riftCue(b)[1], 'Get ready to jump');
  stand(islands[0].at(0, 0));
  assert.equal(riftCue(b)[1], 'Jump now!');
  assert.match(riftCue(b)[0], /0\.4s/);
  assert.ok(r.left > 1.5);
  for (let i = 0; i < 30; i++) frame();
  assert.ok(r.touched);
  assert.equal(riftCue(b)[1], 'Watch for the gates');
});

test('complete collections get distinct items and simultaneous deaths never grant loot', () => {
  profile.gear = legendaryGear();
  for (const win of [true, false]) {
    const b = fight();
    b.hpFloor = 0;
    game.player.hp = win ? game.player.max : 0;
    hit(b, 1e7, staffSpell);
    assert.equal(tick(1 / 60), win ? 'victory' : 'defeat');
    assert.equal(new Set(game.loot.map((d) => d.id)).size, win ? 3 : 0);
  }
});
