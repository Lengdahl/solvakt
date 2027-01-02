import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { dist } from '../src/core/math.js';
import { camYaw, turnCamera } from '../src/render/camera.js';
import { rim, rimPose, islandClips } from '../src/render/models/crumbling-rim.js';
import { nyra, nyraPose } from '../src/render/models/nyra.js';
import { finale, riftfall } from '../src/game/constants.js';
import { beginRun } from '../src/game/run.js';
import { hit, bossMultiplier } from '../src/game/combat.js';
import { keys } from '../src/core/input.js';
import { dash, jump } from '../src/game/movement.js';
import { tick } from '../src/game/simulation.js';
import { itemOf, readGear, legendaryGear, staffSpell } from '../src/game/gear.js';
import { profile, openRegion, recordRun } from '../src/game/progression.js';
import { learnedSpells } from '../src/game/upgrades.js';
import {
  islandRadius,
  coreRadius,
  ringRadii,
  gatesOpen,
  islandLabel,
  gateRadius,
  anchorRadius,
  islands,
  applyWind,
  windDirection,
  windSpeed,
  exits,
  onCut,
  updateRift,
  syncRift,
  riftCue,
} from '../src/game/riftfall.js';

beforeEach(() => {
  keys.clear();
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
function step(side = 0) {
  const r = game.boss.rift;
  const gate = islands[r.island].gates[side];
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
  until(r.tideNext ? 'rise' : 'calm');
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
  assert.deepEqual(reloaded.profile.riftBest, { mage: 102, necromancer: 103, ranger: 104, vanguard: 0 });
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
    assert.match(riftCue(b)[1], /either gate/i);
    step();
    if (phase === 3) {
      assert.equal(r.kind, 'relay');
      assert.match(riftCue(b)[0], /2\/2/);
      assert.match(riftCue(b)[1], /either gate/i);
      burst();
      assert.equal(b.hp, 1);
      step(1);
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

test('missing a gate removes one ring in place and heals only within the phase. Three misses end the fight', () => {
  const b = fight(),
    r = b.rift;
  burst();
  until('gate');
  step();
  const id = r.island,
    links = r.crossings,
    shore = r.shores[id];
  until('gate');
  stand(islands[id].at(0, 7));
  until('arrival');
  assert.equal(r.fractures, 1);
  assert.equal(b.hp, 67200);
  assert.equal(r.island, id);
  assert.equal(shore.radius, ringRadii[1]);
  assert.ok(Math.abs(dist(game.player, islands[id]) - 7) < 1e-6);
  assert.equal(islandClips(r)[3 * id + 2], shore.radius ** 2);
  burst();
  until('gate');
  stand(islands[id].at(1, 0));
  const before = { ...game.player };
  until('arrival');
  assert.equal(r.island, id);
  assert.equal(dist(before, game.player), 0);
  assert.equal(r.crossings, links);
  assert.equal(gatesOpen(r), false);
  assert.equal(shore.radius, ringRadii[2]);
  assert.ok(Math.abs(islandClips(r)[3 * id + 2] - shore.radius ** 2) < 1e-4);
  assert.equal(b.exposed, 0);
  assert.match(riftCue(b)[1], /Too late/);
  assert.equal(r.fractures, 2);
  assert.equal(b.hp, 33600 + 3840);
  until('gate');
  until('arrival');
  assert.equal(r.fractures, 3);
  assert.equal(tick(1 / 60), 'defeat');
  assert.deepEqual(game.loot, []);
  assert.equal(recordRun(false, 0), false);
});

test('both gates are valid on both legs, with no penalty for returning to the first island', () => {
  for (const first of [0, 1])
    for (const second of [0, 1]) {
      const b = fight(),
        r = b.rift;
      b.phase = 3;
      r.sealed = true;
      bait();
      until('gate');
      const intermediate = islands[0].gates[first].to;
      const destination = islands[intermediate].gates[second].to;
      game.player.immune = 0;
      const hp = game.player.hp;
      assert.match(riftCue(b)[0], /1\/2/);
      step(first);
      assert.equal(r.kind, 'relay');
      assert.equal(r.crossings, 0);
      assert.equal(r.shores[intermediate].radius, islandRadius);
      assert.equal(r.shores[0].radius, ringRadii[1]);
      step(second);
      assert.equal(game.player.hp, hp);
      assert.equal(r.pulse, undefined);
      assert.equal(r.island, destination);
      assert.deepEqual(
        r.shores.map((s) => s.breaks),
        islands.map((_, i) => +(i === 0 || i === intermediate)),
      );
      assert.equal(r.fractures, 0);
      assert.equal(r.crossings, 1);
      assert.equal(bossMultiplier(b), 1.35);
    }
});

test('missing the second crossing grants no stagger or progress and leaves the player on that island', () => {
  const b = fight(),
    r = b.rift;
  b.phase = 3;
  b.hpFloor = 1;
  b.hp = 10000;
  r.sealed = true;
  bait();
  until('gate');
  step(1);
  const id = r.island;
  r.left = 0.005;
  stand(islands[id].gates[1]);
  game.player.immune = 0;
  frame();
  assert.equal(game.player.max - game.player.hp, Math.round(72 * (1 + 0.095 * finale)));
  assert.equal(r.island, id);
  assert.equal(r.kind, 'arrival');
  assert.equal(r.shores[id].radius, ringRadii[1]);
  assert.equal(r.fractures, 1);
  assert.equal(r.crossings, 0);
  assert.equal(b.exposed, 0);
  assert.equal(b.hpFloor, 1);
  assert.equal(b.hp, 13840);
});

test('Sun echoes the locked cut and Moon sends one long wave', () => {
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
  Object.assign(b, islands[1].at(0, -2.85));
  stand(islands[1].at(0, islandRadius - 0.3));
  p.immune = 0;
  until('wave');
  assert.equal(riftCue(b)[1], 'Get ready to jump');
  for (let i = 0; i < 180 && r.kind === 'wave'; i++) frame();
  assert.equal(r.kind, 'gate');
  assert.ok(p.hp < hp);
});

test('Sun pushes out from the center, including midair, and can send you over the rim', () => {
  const b = fight(),
    p = game.player,
    sun = islands[0];
  stand(sun.at(3, -4));
  jump();
  for (let i = 0; i < 15; i++) tick(1 / 60);
  assert.ok(p.y > 0);
  assert.ok(dist(p, sun.at(3 + (0.6 * windSpeed) / 4, -4 - (0.8 * windSpeed) / 4)) < 1e-6);
  stand(sun);
  applyWind(b, p, 1);
  assert.equal(dist(p, sun), 0);
  stand(sun.at(-islandRadius + 0.1, 0));
  for (let i = 0; i < 30; i++) tick(1 / 60);
  assert.match(p.fall.cause, /Fell off/);
});

test('Moon alternates left and right on landing, independent of the camera, missed gates and retries', () => {
  for (let run = 0; run < 2; run++) {
    const b = fight(),
      p = game.player,
      moon = islands[1];
    until('gate');
    step(0);
    turnCamera(1.7);
    stand(moon);
    applyWind(b, p, 0.5);
    assert.ok(dist(p, moon.at(-windSpeed / 2, 0)) < 1e-6);
    until('gate');
    until('arrival');
    assert.equal(b.rift.fractures, 1);
    applyWind(b, p, 0.5);
    assert.ok(dist(p, moon.at(-windSpeed, 0)) < 1e-6);
    until('gate');
    step(1);
    until('gate');
    step(0);
    stand(moon);
    applyWind(b, p, 1);
    assert.ok(dist(p, moon.at(windSpeed, 0)) < 1e-6);
    until('gate');
    step(0);
    until('gate');
    step(1);
    stand(moon);
    applyWind(b, p, 1);
    assert.ok(dist(p, moon.at(-windSpeed, 0)) < 1e-6);
  }
});

test('Star pulls toward Nyra past the island center and stops at her feet', () => {
  const b = fight(),
    p = game.player;
  until('gate');
  step(1);
  stand(islands[2]);
  const d = dist(p, b);
  for (let i = 0; i < 60; i++) tick(1 / 60);
  assert.ok(windSpeed > 1.35);
  assert.ok(Math.abs(dist(p, b) - (d - windSpeed)) < 1e-6);
  applyWind(b, p, 2);
  applyWind(b, p, 1);
  assert.ok(dist(p, b) < 1e-6);
  assert.deepEqual(windDirection(b, p), { x: 0, z: 0 });
});

test('dash ignores all three winds and each wind resumes immediately after it', () => {
  const b = fight(),
    p = game.player;
  for (const deck of islands) {
    assert.equal(islands[b.rift.island], deck);
    const start = { ...p };
    p.dash = 0.2;
    applyWind(b, p, 0.2);
    assert.equal(dist(p, start), 0);
    p.dash = 0;
    applyWind(b, p, 0.2);
    assert.ok(Math.abs(dist(p, start) - windSpeed * 0.2) < 1e-6);
    until('gate');
    step(0);
  }
});

test('one jump every other round, with room to avoid a tide entirely on Sun', () => {
  const b = fight(),
    p = game.player,
    r = b.rift;
  stand(islands[0].at(0, islandRadius - 0.5));
  until('rise');
  assert.equal(riftCue(b)[1], 'Outside wave range');
  p.immune = 0;
  until('gate');
  assert.equal(p.hp, p.max);
  step();
  p.immune = 2;
  for (let round = 1; round <= 4; round++) {
    let waves = 0;
    for (let i = 0; i < 1200 && r.kind !== 'gate'; i++) {
      const before = r.kind;
      frame();
      if (r.kind === 'wave' && (before !== 'wave' || r.radius === 0)) waves++;
      if (round % 2) assert.doesNotMatch(riftCue(b)[1], /jump/i);
    }
    assert.equal(r.kind, 'gate');
    assert.equal(waves, round % 2 === 0 ? 1 : 0);
    step();
  }
});

test('islands stay separate and timers allow crossing in still air with room for a reaction', () => {
  const b = fight(),
    r = b.rift;
  b.phase = 3;
  until('bait');
  const baitTime = r.duration;
  const anchorDistance = dist(r.anchor, islands[0]);
  until('gate');
  const gateTime = r.duration;
  step();
  assert.equal(r.kind, 'relay');
  const landingDistance = dist(game.player, islands[r.island].gates[0]);
  assert.ok((landingDistance - gateRadius) / (4.35 - windSpeed) + 0.4 < r.duration);
  assert.ok(islandRadius ** 2 > 3 * 6.65 ** 2);
  for (const [id, deck] of islands.entries()) {
    for (const other of islands) if (other !== deck) assert.ok(dist(deck, other) > 2 * islandRadius);
    assert.ok(Math.hypot(deck.x, deck.z) + islandRadius < 29);
    for (const gate of deck.gates) {
      const offset = dist(deck, gate);
      assert.ok(offset + gateRadius < islandRadius);
      assert.ok((islandRadius + offset - gateRadius) / 4.35 + 0.4 < gateTime);
    }
    assert.ok((islandRadius + anchorDistance - anchorRadius) / 4.35 + 0.4 < baitTime);
  }
});

test('both gates are reachable on a bare Moon core in a phase-three relay, even walking upwind', () => {
  for (const side of [0, 1]) {
    const b = fight(),
      r = b.rift,
      p = game.player;
    b.phase = 3;
    Object.assign(r.shores[1], { radius: coreRadius, breaks: 5 });
    until('gate');
    step(0);
    assert.equal(r.kind, 'relay');
    const goal = islands[1].gates[side];
    for (let i = 0; i < 24; i++) tick(1 / 60);
    for (let i = 0; i < 180 && r.kind === 'relay'; i++) {
      const dx = (goal.x - p.x) * Math.cos(camYaw) + (goal.z - p.z) * Math.sin(camYaw);
      const dz = (goal.z - p.z) * Math.cos(camYaw) - (goal.x - p.x) * Math.sin(camYaw);
      keys.clear();
      if (Math.abs(dx) > Math.abs(dz) * 0.41) keys.add(dx > 0 ? 'KeyD' : 'KeyA');
      if (Math.abs(dz) > Math.abs(dx) * 0.41) keys.add(dz > 0 ? 'KeyS' : 'KeyW');
      tick(1 / 60);
    }
    keys.clear();
    assert.equal(r.island, goal.to);
    assert.equal(r.fractures, 0);
    assert.equal(r.shores[1].radius, 0);
  }
});

test('jumping on the tide cue clears the wave while drifting on all three islands', () => {
  for (const id of [0, 1, 2]) {
    const b = fight(),
      p = game.player;
    if (id) {
      until('gate');
      step(id - 1);
      b.rift.tideNext = true;
    }
    until('wave');
    p.immune = 0;
    for (let i = 0; i < 120 && riftCue(b)[1] !== 'Jump now!'; i++) tick(1 / 60);
    assert.equal(riftCue(b)[1], 'Jump now!');
    jump();
    for (let i = 0; i < 180 && b.rift.kind !== 'gate'; i++) tick(1 / 60);
    assert.equal(b.rift.kind, 'gate');
    assert.ok(b.rift.touched);
    assert.equal(p.y, 0);
    assert.equal(p.hp, p.max);
  }
});

test('the jump cue follows the leading edge of the wave at the current player position', () => {
  const b = fight(),
    r = until('wave');
  stand(islands[0].at(0, 5));
  assert.equal(riftCue(b)[1], 'Get ready to jump');
  stand(islands[0].at(0, 0));
  assert.equal(riftCue(b)[1], 'Jump now!');
  assert.match(riftCue(b)[0], /0\.5s/);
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

test('the ring stays intact until escape, then the smaller floor persists in the distance and on return', () => {
  const b = fight(),
    r = b.rift,
    sun = r.shores[0];
  stand(islands[0].at(0, islandRadius - 0.27));
  until('gate');
  assert.match(riftCue(b)[0], /ring breaking/i);
  assert.match(islandLabel(r, 0), /5 rings/);
  while (r.left > 0.08 && r.kind === 'gate') frame();
  assert.equal(sun.radius, islandRadius);
  assert.equal(sun.breaks, 0);
  assert.equal(sun.fall, undefined);
  step(0);
  assert.equal(sun.radius, ringRadii[1]);
  assert.equal(sun.breaks, 1);
  assert.equal(r.shores[r.island].radius, islandRadius);
  assert.equal(islandClips(r)[2], sun.radius ** 2);
  assert.equal(sun.fall.from, islandRadius);
  assert.equal(sun.fall.to, sun.radius);
  const pose = rimPose(sun.fall, game.time + 0.5);
  assert.ok(rim.p.every((p, i) => pose.vertex(p, i).every(Number.isFinite)));
  assert.equal(rimPose(sun.fall, game.time + 3), null);
  until('gate');
  assert.match(islandLabel(r, 0), /Sun · 4 rings/);
  step(1);
  assert.equal(r.island, 0);
  assert.equal(sun.radius, ringRadii[1]);
  stand(islands[0].at(0, islandRadius));
  tick(1 / 60);
  assert.ok(game.player.fall);
  assert.equal(game.player.hp, 0);
  assert.equal(r.fractures, 0);
});

function erodeSunAndMoon() {
  const b = fight(),
    r = b.rift;
  for (let i = 0; i < 10; i++) {
    const id = r.island;
    until('gate');
    step(id === 0 ? 0 : 1);
    assert.equal(r.shores[id].radius, ringRadii[Math.floor(i / 2) + 1]);
    assert.equal(r.fractures, 0);
    for (const g of islands[id].gates)
      assert.ok(dist(g, islands[id]) + gateRadius < r.shores[id].radius);
  }
  assert.deepEqual(
    r.shores.map((s) => s.radius),
    [coreRadius, coreRadius, islandRadius],
  );
  return b;
}

function finishFall() {
  let result;
  const p = game.player;
  assert.ok(p.fall);
  assert.equal(p.hp, 0);
  for (let i = 0; i < 75 && !result; i++) result = tick(1 / 60);
  assert.equal(result, 'defeat');
  assert.ok(p.y < -5);
  assert.deepEqual(game.loot, []);
}

test('walking and dashing off the rim are fatal even with immunity and a revive', () => {
  for (const sprint of [false, true]) {
    const b = fight(),
      p = game.player;
    stand(islands[0].at(0, islandRadius - 0.04));
    game.stats[19] = 1;
    game.boneShield = true;
    keys.add('KeyS');
    if (sprint) dash();
    tick(1 / 60);
    keys.clear();
    assert.match(p.fall.cause, /Fell off/);
    const hp = b.hp;
    jump();
    dash();
    assert.equal(p.jumpTime, 0);
    assert.equal(p.dash, 0);
    finishFall();
    assert.equal(b.hp, hp);
    assert.ok(!p.revived);
  }
});

test('a jump can be steered back onto the stone but landing in the void kills', () => {
  for (const recover of [true, false]) {
    fight();
    const p = game.player;
    stand(islands[0].at(0, islandRadius - 0.04));
    jump();
    keys.add('KeyS');
    for (let i = 0; i < 8; i++) tick(1 / 60);
    keys.clear();
    assert.ok(dist(p, islands[0]) > islandRadius && p.hp > 0);
    if (recover) keys.add('KeyW');
    for (let i = 0; i < 35; i++) tick(1 / 60);
    keys.clear();
    assert.equal(p.jumpTime, 0);
    if (recover) assert.ok(!p.fall && p.hp > 0);
    else finishFall();
  }
});

test('a missed gate kills players standing on the breaking ring', () => {
  const r = fight().rift;
  until('gate');
  stand(islands[0].at(0, islandRadius - 0.3));
  until('fall');
  assert.equal(r.shores[0].radius, ringRadii[1]);
  assert.equal(r.pulse, undefined);
  assert.match(riftCue(game.boss)[1], /ring broke/i);
  finishFall();
});

test('on the sixth escape the core shatters, its gate closes permanently, and a retry resets the fight', () => {
  const b = erodeSunAndMoon(),
    r = b.rift;
  until('gate');
  assert.match(riftCue(b)[0], /core shattering/i);
  step(0);
  assert.equal(r.shores[0].radius, 0);
  assert.equal(islandClips(r)[2], 0);
  assert.deepEqual(
    exits(r).map((g) => g.to),
    [2],
  );
  const pose = rimPose(r.shores[0].fall, game.time + 0.8);
  assert.ok(rim.p.every((p, i) => pose.vertex(p, i).every(Number.isFinite)));
  assert.equal(rimPose(r.shores[0].fall, game.time + 3), null);
  until('gate');
  assert.match(riftCue(b)[1], /Escape to Star/);
  stand(islands[1].gates.find((g) => g.to === 0));
  frame();
  assert.equal(r.island, 1);
  assert.equal(r.kind, 'gate');
  step(0);
  assert.equal(exits(r).length, 0);
  assert.equal(r.fractures, 0);
  assert.ok(fight().rift.shores.every((s) => s.radius === islandRadius && !s.fall));
});

test('the core cannot be saved by jumping or a protective shield on timeout', () => {
  const b = erodeSunAndMoon();
  until('gate');
  b.rift.left = 0.03;
  jump();
  game.boneShield = true;
  until('fall');
  assert.equal(b.rift.shores[0].radius, 0);
  assert.match(game.player.fall.cause, /core shattered/i);
  finishFall();
});

test('a shielded missed gate still costs the ring shock without stacking two hits', () => {
  const b = fight();
  const r = until('gate');
  game.player.immune = 0;
  game.boneShield = true;
  r.left = 0.001;
  tick(1 / 60);
  assert.equal(game.player.hp, game.player.max - Math.round(game.player.max * 0.15));
  assert.equal(game.boneShield, false);
  assert.equal(r.fractures, 1);
  assert.equal(b.rift.kind, 'arrival');
});

test('phase three on the last island charges one shock through a jump or dash and leaves wards intact', () => {
  for (const action of [jump, dash]) {
    const b = fight(),
      r = b.rift,
      p = game.player;
    b.phase = 3;
    b.hpFloor = 1;
    b.hp = 15000;
    r.sealed = true;
    r.shores[1].radius = r.shores[2].radius = 0;
    bait();
    until('stand');
    stand(islands[0]);
    p.immune = 0;
    p.max = p.hp = 235;
    game.boneShield = true;
    r.left = 0.05;
    action();
    assert.match(riftCue(b)[1], /−35 HP/);
    for (let i = 0; i < 30; i++) tick(1 / 60);
    assert.equal(p.hp, 200);
    assert.equal(r.pulse.damage, 35);
    assert.equal(r.pulse.lethal, false);
    assert.equal(r.fractures, 0);
    assert.equal(r.shores[0].breaks, 1);
    assert.equal(game.boneShield, true);
    assert.equal(bossMultiplier(b), 1.35);
  }
});

test('the shock can kill you on solid ground or activate a remaining revive', () => {
  for (const revive of [false, true]) {
    const b = fight(),
      r = b.rift,
      p = game.player;
    r.shores[1].radius = r.shores[2].radius = 0;
    until('stand');
    r.left = 0.001;
    game.stats[19] = Number(revive);
    p.hp = 1;
    assert.equal(tick(1 / 60), revive ? undefined : 'defeat');
    assert.equal(r.pulse.lethal, !revive);
    assert.equal(p.hp, revive ? Math.ceil(p.max * 0.35) : 0);
    assert.equal(r.passed, revive);
    assert.ok(!p.fall);
    assert.deepEqual(game.loot, []);
  }
});

test('the last island damages the player once per ring without impossible gates or fractures, then vanishes', () => {
  const b = erodeSunAndMoon(),
    r = b.rift;
  for (let i = 0; i < 2; i++) {
    until('gate');
    step(0);
  }
  for (let i = 1; i <= 5; i++) {
    until('stand');
    assert.match(riftCue(b)[1], /inside/);
    const cost = Math.round(game.player.max * 0.15);
    assert.equal(game.player.hp, game.player.max - (i - 1) * cost);
    until('arrival');
    assert.equal(game.player.hp, game.player.max - i * cost);
    assert.equal(r.shores[2].radius, ringRadii[i]);
  }
  assert.equal(r.fractures, 0);
  until('stand');
  assert.equal(r.duration, 8);
  assert.match(riftCue(b)[1], /Defeat Nyra/);
  until('fall');
  assert.ok(r.shores.every((s) => s.radius === 0));
  finishFall();
});

test('a relay ends on the only remaining island and the last core offers a winnable final window', () => {
  const b = erodeSunAndMoon(),
    r = b.rift;
  until('gate');
  step(0);
  b.phase = 3;
  b.hpFloor = 1;
  b.hp = 900;
  r.sealed = true;
  Object.assign(r.shores[2], { breaks: 5, radius: coreRadius });
  bait();
  until('gate');
  assert.doesNotMatch(riftCue(b)[0], /1\/2/);
  step(0);
  assert.equal(r.kind, 'arrival');
  assert.equal(r.island, 2);
  assert.equal(r.fractures, 0);
  until('stand');
  assert.equal(b.hpFloor, 0);
  assert.equal(bossMultiplier(b), 1.35);
  burst();
  assert.equal(tick(1 / 60), 'victory');
  assert.equal(game.loot.length, 3);
  assert.deepEqual(
    game.riftTerrain.shores.map((s) => s.radius),
    [0, 0, coreRadius],
  );
});
