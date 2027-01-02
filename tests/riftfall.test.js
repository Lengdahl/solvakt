import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { dist } from '../src/core/math.js';
import { camYaw } from '../src/render/camera.js';
import { rim, rimPose, islandClips } from '../src/render/models/crumbling-rim.js';
import { nyra, nyraPose } from '../src/render/models/nyra.js';
import { finale, riftfall } from '../src/game/constants.js';
import { beginRun } from '../src/game/run.js';
import { hit, bossMultiplier } from '../src/game/combat.js';
import { jump } from '../src/game/movement.js';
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
  stand(islands[id].at(0, islandRadius - 0.3));
  until('arrival');
  assert.equal(r.fractures, 1);
  assert.equal(b.hp, 67200);
  assert.equal(r.island, id);
  assert.equal(shore.radius, ringRadii[1]);
  assert.ok(Math.abs(dist(game.player, islands[id]) - (shore.radius - 0.27)) < 1e-6);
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
      assert.match(riftCue(b)[0], /1\/2/);
      step(first);
      assert.equal(r.kind, 'relay');
      assert.equal(r.crossings, 0);
      assert.equal(r.shores[intermediate].radius, islandRadius);
      assert.equal(r.shores[0].radius, ringRadii[1]);
      step(second);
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
  assert.ok(game.player.hp < game.player.max);
  assert.equal(r.island, id);
  assert.equal(r.kind, 'arrival');
  assert.equal(r.shores[id].radius, ringRadii[1]);
  assert.equal(r.fractures, 1);
  assert.equal(r.crossings, 0);
  assert.equal(b.exposed, 0);
  assert.equal(b.hpFloor, 1);
  assert.equal(b.hp, 13840);
});

test('Sun echoes the locked cut, Moon sends one long wave and Star pulls inward', () => {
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

test('enlarged islands stay separate and the shortest timers allow walking from the rim', () => {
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
  // Even walking directly against Star's pull allows time to react during the relay.
  assert.ok((landingDistance - gateRadius) / (4.35 - 1.35) + 0.4 < r.duration);
  assert.ok(islandRadius ** 2 > 3 * 6.65 ** 2);
  for (const [id, deck] of islands.entries()) {
    for (const other of islands) if (other !== deck) assert.ok(dist(deck, other) > 2 * islandRadius);
    assert.ok(Math.hypot(deck.x, deck.z) + islandRadius < 29);
    const p = { ...deck.at(0, 11), dash: 0 };
    keepOnIsland(p, id);
    assert.ok(dist(p, deck) > 10.9);
    for (const gate of deck.gates) {
      const offset = dist(deck, gate);
      assert.ok(offset + gateRadius < islandRadius);
      assert.ok((islandRadius + offset - gateRadius) / 4.35 + 0.4 < gateTime);
    }
    assert.ok((islandRadius + anchorDistance - anchorRadius) / 4.35 + 0.4 < baitTime);
  }
});

test('a single well-timed jump avoids the whole tide', () => {
  const b = fight(),
    p = game.player;
  until('wave');
  p.immune = 0;
  for (let i = 0; i < 120 && riftCue(b)[1] !== 'Jump now!'; i++) tick(1 / 60);
  assert.equal(riftCue(b)[1], 'Jump now!');
  jump();
  for (let i = 0; i < 120 && b.rift.kind !== 'gate'; i++) tick(1 / 60);
  assert.equal(b.rift.kind, 'gate');
  assert.ok(b.rift.touched);
  assert.equal(p.y, 0);
  assert.equal(p.hp, p.max);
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
  assert.ok(dist(game.player, islands[0]) < sun.radius);
  assert.equal(r.fractures, 0);
});

test('repeated escapes keep both gates on solid ground and a retry restores all islands', () => {
  const r = fight().rift;
  for (let i = 0; i < 14; i++) {
    const id = r.island;
    until('gate');
    if (i >= 10) {
      assert.match(riftCue(game.boss)[0], /gates closing/i);
      assert.match(islandLabel(r, id), /Core/);
    }
    const old = r.shores[id].radius;
    step(id === 0 ? 0 : 1);
    assert.ok(r.shores[id].radius <= old);
    assert.equal(r.shores[id].breaks, Math.min(5, Math.floor(i / 2) + 1));
    assert.ok(r.shores[id].radius >= coreRadius);
    assert.equal(r.fractures, 0);
    for (const g of islands[id].gates) {
      assert.ok(dist(g, islands[id]) + gateRadius < r.shores[id].radius - 0.27);
    }
  }
  assert.deepEqual(
    r.shores.map((s) => s.radius),
    [coreRadius, coreRadius, islandRadius],
  );
  assert.ok(fight().rift.shores.every((s) => s.radius === islandRadius && !s.fall));
});
