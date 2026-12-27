import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { finale } from '../src/game/constants.js';
import { beginRun } from '../src/game/run.js';
import { bossMultiplier, hit, nearest, strongest } from '../src/game/combat.js';
import { bossTurn } from '../src/game/boss-attacks.js';
import { tick } from '../src/game/simulation.js';
import { spawn } from '../src/game/enemies.js';
import { syncTitan, updateTitan } from '../src/game/titan.js';
import { previewTarget } from '../src/game/spellbook.js';
import { autoAttack, updateShots } from '../src/game/projectiles.js';
import { updateSpells, updateMeteors } from '../src/game/spells.js';

function setup() {
  beginRun(finale);
  changeMode('play');
  game.player.cd = Infinity;
  for (const spell in game.player.spellRanks) game.player.spellRanks[spell] = 0;
  return game.boss;
}
function advance(frames) {
  for (let i = 0; i < frames; i++) tick(1 / 60);
}
function startWardens() {
  const b = setup();
  hit(b, 1e6, 'Foxfire Dart');
  updateTitan(b, 15, spawn);
  hit(b, 1e6, 'Foxfire Dart');
  syncTitan(b, spawn);
  return b;
}

test('65% interrupts a charge and starts a single 15-second flight, with faster volleys and no orphan fireballs', () => {
  const b = setup();
  game.player.immune = 60;
  b.pattern = 1;
  b.attack = 0;
  bossTurn(b, 0.01, 0);
  assert.equal(b.cast.name, 'Prism Rush');
  hit(b, 16799, 'Foxfire Dart');
  advance(1);
  assert.ok(!b.flight);
  hit(b, 1, 'Foxfire Dart');
  advance(60);
  assert.ok(b.flight && b.lift > 3);
  assert.equal(b.cast, null);
  assert.ok(game.warnings[0].fireball.y > b.lift);
  hit(b, 200, 'Glacial Lance');
  assert.equal(b.hp, 31000);
  advance(390);
  const volley = b.flight.volley;
  advance(449);
  assert.ok(b.flight.volley > volley * 2);
  assert.equal(b.stage, 1);
  advance(1);
  assert.equal(b.flight, null);
  assert.equal(b.lift, 0);
  assert.equal(game.warnings.length, 0);
  b.hp = 32000;
  hit(b, 1200, 'Foxfire Dart');
  advance(100);
  assert.ok(!b.flight && !b.wardens);
});

test('fireballs lock the impact point and can be dodged before impact', () => {
  for (const move of [true, false]) {
    const b = setup();
    hit(b, 16800, 'Foxfire Dart');
    advance(41);
    const target = game.warnings[0];
    assert.equal(target.x, 0);
    if (move) game.player.x += 3;
    advance(45);
    assert.equal(target.x, 0);
    assert.equal(game.player.hp, move ? 100 : 68);
  }
});

test('each warden heals independently and only the second death removes immunity, even after healing past 65%', () => {
  const b = startWardens();
  const [a, c] = b.wardens;
  assert.equal(b.hp, 14400);
  assert.equal(game.foes.length, 3);
  assert.equal(bossMultiplier(b), 0);
  const initial = game.damage['Foxfire Dart'];
  hit(b, 1e6, 'Foxfire Dart');
  assert.equal(game.damage['Foxfire Dart'], initial);
  updateTitan(b, 2, spawn);
  assert.equal(b.hp, 14400 + 864);
  hit(a, 1e6, 'Glacial Lance');
  updateTitan(b, 2, spawn);
  assert.equal(b.hp, 14400 + 864 + 432);
  hit(b, 1e6, 'Foxfire Dart');
  assert.equal(b.hp, 15696);
  updateTitan(b, 200, spawn);
  assert.equal(b.hp, b.max);
  hit(c, 1e6, 'Glacial Lance');
  advance(1);
  assert.equal(bossMultiplier(b), 1);
  assert.equal(game.foes.length, 1);
  assert.equal(game.drops.length, 0);
  assert.equal(game.player.xp, 0);
  hit(b, 34000, 'Foxfire Dart');
  advance(1);
  assert.equal(b.hp, 14000);
  assert.ok(!b.flight && !b.wardens);
});

test('staff bolts already in flight, new casts, area spells and previews ignore the shield', () => {
  const b = setup();
  hit(b, 16800, 'Foxfire Dart');
  updateTitan(b, 15, spawn);
  game.player.cd = 0;
  autoAttack(0.01);
  const bolt = game.shots[0];
  assert.equal(bolt.target, b);
  hit(b, 1e6, 'Foxfire Dart');
  syncTitan(b, spawn);
  const [a, c] = b.wardens;
  a.hp -= 1;
  updateShots(0.01);
  assert.equal(bolt.target, c);
  assert.equal(strongest(game, game.player, 10), c);
  assert.ok(b.wardens.includes(nearest(game.player, new Set(), 10)));
  assert.ok(b.wardens.includes(previewTarget(game)));
  game.player.cd = 0;
  autoAttack(0.01);
  assert.equal(game.shots.at(-1).target, c);
  Object.assign(game.player.spellRanks, { 'Glacial Lance': 4, 'Cinder Brand': 4, 'Falling Sun': 5 });
  updateSpells(0.01);
  updateMeteors(game, 0.01);
  assert.ok(b.wardens.includes(game.spells.find((e) => e.kind === 'brand').target));
  assert.ok(b.wardens.includes(game.spells.find((e) => e.kind === 'meteor').target));
  assert.ok(game.damage['Glacial Lance'] > 0);
  assert.equal(b.hp, 14400);
});

test('Thornweaver and Rime Herald cast different attacks while the Titan stays passive', () => {
  const b = startWardens();
  game.player.immune = 60;
  const [vine, ice] = b.wardens;
  advance(65);
  assert.equal(vine.cast.name, 'Briar Cage');
  assert.equal(vine.cast.zones.length, 2);
  assert.ok(vine.cast.zones.every((z) => z.length > 0));
  advance(95);
  assert.equal(ice.cast.name, 'Icebreak');
  assert.ok(ice.cast.zones[0].to > ice.cast.zones[0].from);
  assert.ok(!b.cast && !b.trial);
  assert.equal(game.foes.length, 3);
});

test('warden hits are avoidable and the frost wave only chills on a hit', () => {
  for (const dodge of [true, false]) {
    const [vine, ice] = startWardens().wardens;
    const p = game.player;
    vine.attack = 0;
    bossTurn(vine, 0.01, 0);
    if (dodge) {
      p.x += 2;
      p.z += 2;
    }
    bossTurn(vine, 1.1, 0);
    assert.equal(p.hp, dodge ? 100 : 71);
    p.immune = 0;
    ice.x = p.x;
    ice.z = p.z - 4;
    ice.attack = 0;
    if (dodge) p.y = 1;
    for (let i = 0; i < 130; i++) bossTurn(ice, 1 / 60, 0);
    assert.equal(p.hp, dodge ? 100 : 38);
    assert.equal(p.chillUntil > 0, !dodge);
  }
});
