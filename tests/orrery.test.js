import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { keys } from '../src/core/input.js';
import { game, changeMode } from '../src/core/session.js';
import { finale, orrery } from '../src/game/constants.js';
import { beginRun } from '../src/game/run.js';
import { hit } from '../src/game/combat.js';
import { dash, jump } from '../src/game/movement.js';
import { tick } from '../src/game/simulation.js';
import {
  syncKeeper,
  keeperCue,
  inkState,
  handAngles,
  windup,
  chimeDelay,
  parryWindow,
  recordTime,
  dryTime,
  burnTime,
} from '../src/game/keeper.js';
import { itemOf, readGear, legendaryGear } from '../src/game/gear.js';
import { openRegion, pendingTier, profile, recordRun } from '../src/game/progression.js';
import { learnedSpells } from '../src/game/upgrades.js';
import { keeper, keeperPose } from '../src/render/models/keeper.js';

beforeEach(() => {
  changeMode('play');
  profile.clears.fill(true);
  profile.classId = 'mage';
  profile.orreryBest = { mage: 0, necromancer: 0 };
  profile.gear = readGear();
  profile.shroud = readGear();
});
function fight(phase = 1) {
  beginRun(orrery, [], 5);
  game.player.cd = Infinity;
  for (const name in game.player.spellRanks) game.player.spellRanks[name] = 0;
  const b = game.boss;
  for (let n = 1; n < phase; n++) {
    hit(b, 1e6, 'Foxfire Dart');
    syncKeeper(b);
  }
  return b;
}
function sideDash() {
  keys.add('KeyD');
  dash();
  keys.clear();
}
function advance(seconds) {
  for (let frame = 0; frame < Math.round(seconds * 60); frame++) {
    const event = tick(1 / 60);
    if (event) return event;
  }
}

test('Titan victory opens a separate fixed-difficulty duel for both classes', () => {
  profile.clears[finale] = false;
  assert.equal(openRegion(orrery), false);
  profile.clears[finale] = true;
  for (const id of ['mage', 'necromancer']) {
    profile.classId = id;
    assert.ok(openRegion(orrery));
    assert.equal(pendingTier(orrery), 0);
    beginRun(orrery, [], 5);
    assert.equal(game.tier, 0);
    assert.equal(game.boss.name, 'Veyr');
    assert.equal(game.boss.max, 72000);
    assert.equal(game.player.level, 18);
    assert.equal(learnedSpells(game.player.spellRanks).length, 5);
    game.player.immune = 100;
    advance(32);
    assert.equal(game.foes.length, 1);
    assert.equal(game.waveTime, 0);
    assert.equal(game.warnings.length, 0);
  }
  beginRun(finale);
  assert.ok(game.boss.titan && !game.orrery);
});

test('burst damage stops at both gates and all three owl poses have finite vertices', () => {
  const b = fight();
  for (const [phase, hp] of [
    [1, 50400],
    [2, 25200],
    [3, 0],
  ]) {
    assert.equal(b.phase, phase);
    const pose = keeperPose(b);
    assert.ok(keeper.p.every((p, i) => pose.vertex(p, i).every(Number.isFinite)));
    hit(b, 1e6, 'Foxfire Dart');
    hit(b, 1e6, 'Foxfire Dart');
    assert.equal(b.hp, hp);
    assert.equal(tick(1 / 60), hp ? undefined : 'victory');
  }
  assert.equal(game.damage['Foxfire Dart'], 72000);
  assert.deepEqual(game.drops, []);
});
test('hands respect windup, jump height and dash immunity but punish standing still', () => {
  for (const action of [jump, sideDash, null]) {
    const b = fight();
    const p = game.player;
    advance(windup + 1.24);
    assert.equal(p.hp, p.max);
    if (action) action();
    advance(0.51);
    assert.equal(p.hp, action ? p.max : p.max - 47);
    assert.equal(handAngles(b.dial).length, 2);
  }
});
test('Time Ink traces the actual path and burns only after an escape warning', () => {
  const b = fight(2),
    p = game.player;
  p.immune = windup + recordTime + dryTime - 0.01;
  advance(windup + 0.1);
  assert.equal(inkState(b.dial), 'record');
  const start = { x: p.x, z: p.z };
  p.x += 5;
  advance(recordTime);
  assert.equal(inkState(b.dial), 'dry');
  assert.match(keeperCue(b)[1], /Leave/);
  assert.deepEqual(b.dial.trail[0], start);
  p.x = 2.5;
  advance(dryTime - 0.18);
  assert.equal(p.hp, p.max);
  advance(0.14);
  assert.equal(inkState(b.dial), 'burn');
  assert.equal(p.hp, p.max - 43);
  p.immune = 60;
  p.z = -5;
  advance(burnTime);
  assert.equal(inkState(b.dial), 'record');
  assert.ok(b.dial.trail.every((s) => s.z < 0));
});
test('changing lanes avoids Time Ink and the center is unsafe', () => {
  const b = fight(2),
    p = game.player;
  p.immune = windup + recordTime + dryTime - 0.01;
  advance(windup + recordTime + 0.1);
  p.z = 3.5;
  advance(dryTime);
  assert.equal(inkState(b.dial), 'burn');
  assert.equal(p.hp, p.max);
  p.z = 0;
  tick(1 / 60);
  assert.ok(p.hp < p.max);
});
test('Midnight gives a full dash cooldown, reflects once and then repeats with three hands', () => {
  const b = fight(3),
    p = game.player;
  assert.ok(b.dial.chime);
  sideDash();
  advance(chimeDelay + 0.1);
  assert.ok(p.dashCD <= 0);
  assert.match(keeperCue(b)[1], /NOW/);
  const old = b.hp;
  sideDash();
  advance(0.45);
  assert.equal(b.hp, old - 1800);
  assert.equal(p.hp, p.max);
  assert.match(keeperCue(b)[1], /Reflected/);
  assert.equal(handAngles(b.dial).length, 3);
  p.immune = 30;
  advance(windup + recordTime + dryTime + burnTime);
  assert.ok(b.dial.chime);
  assert.equal(b.dial.trail.length, 0);
});
test('a premature dash cannot reflect Midnight, and a missed flash cannot hit twice', () => {
  const b = fight(3),
    p = game.player;
  advance(chimeDelay - 0.25);
  sideDash();
  advance(parryWindow + 0.6);
  assert.equal(p.hp, p.max - 94);
  assert.equal(b.hp, 25200);
  assert.match(keeperCue(b)[1], /Missed/);
});
test('victory awards distinct class Legendaries, prioritizes slots, and saves only faster times', () => {
  const before = JSON.stringify([profile.clears, profile.scores, profile.ascensions]);
  for (const id of ['mage', 'necromancer']) {
    profile.classId = id;
    const b = fight(3);
    game.time = 102;
    hit(b, 1e6, 'Veilstep');
    assert.equal(tick(1 / 60), 'victory');
    assert.equal(game.loot.length, 2);
    const drops = game.loot.map((d) => itemOf(d.id));
    assert.ok(drops.every((d) => d.tier === 3 && !!d.hollow === (id === 'necromancer')));
    assert.notEqual(drops[0].slot, drops[1].slot);
    assert.ok(recordRun(true, 20000));
    const time = game.time;
    game.time += 20;
    assert.equal(recordRun(true, 20000), false);
    assert.equal(profile.orreryBest[id], time);
    game.time = 80;
    assert.ok(recordRun(true, 20000));
    assert.equal(profile.orreryBest[id], 80);
  }
  assert.equal(JSON.stringify([profile.clears, profile.scores, profile.ascensions]), before);
});
test('complete collections do not get two identical drops and mutual defeat gives no loot', () => {
  profile.gear = legendaryGear();
  const b = fight(3);
  hit(b, 1e6, 'Veilstep');
  assert.equal(tick(1 / 60), 'victory');
  assert.notEqual(game.loot[0].id, game.loot[1].id);
  const other = fight(3);
  game.player.hp = 0;
  hit(other, 1e6, 'Veilstep');
  assert.equal(tick(1 / 60), 'defeat');
  assert.deepEqual(game.loot, []);
  assert.equal(recordRun(false, 0), false);
  assert.equal(profile.orreryBest.mage, 0);
});

test('existing Titan saves unlock the Orrery and retain both class records across reloads', async (t) => {
  let saved = JSON.stringify({ clears: profile.clears, earned: 18, scores: [0, 0, 0, 0, 1234] });
  globalThis.localStorage = { getItem: () => saved, setItem: (_, s) => (saved = s) };
  t.after(() => delete globalThis.localStorage);
  const old = await import('../src/game/progression.js?beforeOrrery');
  assert.ok(old.openRegion(orrery));
  assert.deepEqual(old.profile.orreryBest, { mage: 0, necromancer: 0 });
  old.profile.map = orrery;
  fight(3);
  game.time = 102.4;
  old.recordRun(true, 100);
  old.profile.classId = 'necromancer';
  game.time = 97.3;
  old.recordRun(true, 100);
  const reloaded = await import('../src/game/progression.js?afterOrrery');
  assert.equal(reloaded.profile.map, orrery);
  assert.deepEqual(reloaded.profile.orreryBest, { mage: 102.4, necromancer: 97.3 });
  assert.equal(reloaded.profile.scores[finale], 1234);
});
