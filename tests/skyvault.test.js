import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { finale, regions } from '../src/game/constants.js';
import { openRegion, profile, recordRun } from '../src/game/progression.js';
import { readGear, legendaryGear, itemOf, titanLoot } from '../src/game/gear.js';
import { beginRun } from '../src/game/run.js';
import { tick } from '../src/game/simulation.js';
import { keys } from '../src/core/input.js';
import { jump } from '../src/game/movement.js';
import { updateWaves } from '../src/game/enemies.js';
import { hit, bossMultiplier } from '../src/game/combat.js';
import { updateObjective } from '../src/game/boss-objectives.js';
import { bossTurn } from '../src/game/boss-attacks.js';
import { learnedSpells, spellLimit } from '../src/game/upgrades.js';

test('Skyvault requires every clear, including islands skipped by legacy unlocks', () => {
  profile.legacyEmberfall = true;
  const all = (1 << regions.length) - 1;
  for (let mask = 0; mask <= all; mask++) {
    regions.forEach((_, i) => (profile.clears[i] = !!(mask & (1 << i))));
    assert.equal(openRegion(finale), mask === all);
  }
  profile.legacyEmberfall = false;
});

test('old four-island wins unlock Skyvault and the duel clear survives reloading', async (t) => {
  let data = JSON.stringify({ clears: [true, true, true, true], scores: [1, 2, 3, 4], map: 3 });
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => data, setItem: (_, s) => (data = s) },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else delete globalThis.localStorage;
  });
  const before = await import('../src/game/progression.js?beforeDuel');
  assert.equal(before.openRegion(finale), true);
  assert.equal(before.profile.clears[finale], false);
  beginRun(finale);
  before.profile.map = finale;
  before.recordRun(true, 18000);
  const after = await import('../src/game/progression.js?afterDuel');
  assert.deepEqual(after.profile.scores, [1, 2, 3, 4, 18000]);
  assert.equal(after.profile.clears[finale], true);
  assert.equal(after.profile.map, finale);
});

test('the duel starts at level 18 with five maxed spells, respects Pacts, and never spawns waves', () => {
  profile.ranks[9] = 1;
  beginRun(finale, ['Windstride', 'Rime Needle', 'Cinder Brand', 'Glacial Lance', 'Briar Snare']);
  profile.ranks[9] = 0;
  assert.equal(game.player.level, 18);
  const ranks = game.player.spellRanks;
  assert.equal(learnedSpells(ranks).length, spellLimit);
  for (const s of learnedSpells(ranks)) assert.equal(ranks[s.name], s.max);
  assert.ok(ranks.Ashwing && ranks.Windstride);
  assert.equal(ranks['Briar Snare'], 0);
  updateWaves(999);
  assert.equal(game.boss.name, 'Prism Titan');
  assert.deepEqual(game.foes, [game.boss]);
  assert.deepEqual(game.warnings, []);
  beginRun(0);
  assert.equal(game.player.level, 1);
  assert.equal(learnedSpells(game.player.spellRanks).length, 0);
});

function startElement(pattern, fast = false) {
  beginRun(finale);
  const b = game.boss;
  b.pattern = pattern;
  b.attack = 0;
  if (fast) Object.assign(b, { stage: 2, hpFloor: 0, hp: 10000 });
  bossTurn(b, 1 / 60, 0);
  return b;
}

test('Solar Tide hits once per ring and real jumps clear the faster three-ring phase', () => {
  changeMode('play');
  const first = startElement(0);
  assert.equal(first.cast.zones.length, 2);
  game.player.hp = game.player.max = 300;
  game.player.spellRanks['Spirit Bloom'] = game.player.spellRanks['Jade Tithe'] = 0;
  for (let i = 0; i < 240; i++) tick(1 / 60);
  assert.equal(game.player.hp, 300 - 2 * Math.round(40 * 1.38));
  const fast = startElement(0, true);
  assert.equal(fast.cast.zones.length, 3);
  const impacts = fast.cast.zones.map(
    (r) => r.at + ((game.player.z - r.from) * r.duration) / (r.to - r.from),
  );
  assert.ok(impacts[1] - impacts[0] < first.cast.zones[1].at - first.cast.zones[0].at);
  for (let i = 0; i < 300 && fast.cast; i++) {
    if (fast.cast.time > impacts[0] - 0.28) {
      jump();
      impacts.shift();
    }
    tick(1 / 60);
  }
  assert.equal(impacts.length, 0);
  assert.equal(game.player.hp, game.player.max);
});

function moveTo(m) {
  game.player.x = m.x;
  game.player.z = m.z;
}

test('each missed Heartseed heals the Titan and hurts the mage, collecting all breaks its guard', () => {
  const b = startElement(2, true);
  const t = b.trial;
  assert.equal(t.kind, 'seeds');
  assert.equal(bossMultiplier(b), 0.35);
  moveTo(t.marks[0]);
  updateObjective(b, 0.1);
  assert.equal(t.marks.length, 3);
  assert.equal(t.progress, 1 / 3);
  moveTo(t.marks[1]);
  updateObjective(b, 0.1);
  assert.equal(t.progress, 2 / 3);
  updateObjective(b, t.duration);
  assert.equal(b.hp, 10000 + Math.round(0.025 * b.max));
  assert.ok(game.player.hp < game.player.max);
  const early = startElement(2);
  assert.ok(early.trial.duration > t.duration);
  assert.equal(early.trial.marks.length, 2);
  for (const mark of early.trial.marks) {
    moveTo(mark);
    updateObjective(early, 0.1);
  }
  assert.equal(early.exposed, 3);
  assert.equal(bossMultiplier(early), 1.35);
});

test('Winterfall checks shelter at impact and chills anyone who left early', () => {
  const b = startElement(4);
  const t = b.trial;
  assert.equal(t.kind, 'shelter');
  moveTo(t.marks[0]);
  updateObjective(b, t.duration - 0.1);
  assert.equal(b.trial, t);
  game.player.z += 3;
  updateObjective(b, 0.2);
  assert.ok(game.player.chillUntil > game.time);
  assert.ok(game.player.hp < game.player.max);
  const fast = startElement(4, true);
  assert.ok(fast.trial.duration < t.duration);
  assert.ok(fast.trial.radius < t.radius);
  moveTo(fast.trial.marks[0]);
  updateObjective(fast, fast.trial.duration);
  assert.equal(fast.exposed, 3);
  assert.equal(game.player.hp, game.player.max);
});

test('a stationary mage in mixed Legendary gear loses without loot during the first cycle', () => {
  profile.gear = legendaryGear();
  beginRun(finale);
  const phases = new Set();
  let outcome;
  for (let i = 0; i < 60 * 90 && !outcome; i++) {
    const name = game.boss.trial?.name || game.boss.cast?.name;
    if (name) phases.add(name);
    assert.equal(game.foes.length, 1);
    outcome = tick(1 / 60);
  }
  // Amber Heart absorbs one hit, so the stationary Mage sees the fourth attack.
  assert.deepEqual([...phases], ['Solar Tide', 'Prism Rush', 'Heartseed', 'Winterfall']);
  assert.equal(outcome, 'defeat');
  assert.deepEqual(game.loot, []);
  profile.gear = readGear();
});

test('only the final Titan kill awards a Legendary plus an Epic or Legendary bonus', () => {
  profile.gear = readGear();
  beginRun(finale);
  const b = game.boss;
  game.player.immune = 60;
  hit(b, 1e6, 'Foxfire Dart');
  assert.equal(game.damage['Foxfire Dart'], 16800);
  assert.equal(tick(0.01), undefined);
  assert.ok(b.flight);
  hit(b, 1e6, 'Foxfire Dart');
  for (let i = 0; i < 900; i++) assert.equal(tick(1 / 60), undefined);
  assert.equal(b.wardens.length, 2);
  assert.equal(game.loot.length, 0);
  for (const w of b.wardens) hit(w, 1e6, 'Foxfire Dart');
  tick(0.01);
  assert.equal(game.loot.length, 0);
  hit(b, 1e6, 'Foxfire Dart');
  assert.equal(tick(0.01), 'victory');
  assert.equal(game.bossesDown, 1);
  assert.equal(game.loot.length, 2);
  assert.ok(itemOf(game.loot[1].id).tier >= 2);
  assert.ok(game.loot[1].bonus);
  assert.deepEqual(
    readGear(profile.gear).owned,
    game.loot.map((drop) => drop.id),
  );
  assert.equal(itemOf(game.loot[0].id).tier, 3);
  assert.equal(recordRun(true, 17000), true);
});

test('the bonus has exactly 40% Legendary odds and never reduces the primary reward', () => {
  let count = 0;
  for (let i = 0; i < 100; i++) {
    const [main, bonus] = titanLoot(readGear(), () => i / 100);
    assert.equal(itemOf(main.id).tier, 3);
    assert.equal(itemOf(bonus.id).tier, i < 40 ? 3 : 2);
    assert.notEqual(main.id, bonus.id);
    assert.notEqual(itemOf(main.id).slot, itemOf(bonus.id).slot);
    if (itemOf(bonus.id).tier === 3) count++;
  }
  assert.equal(count, 40);
});

test('Titan chests prioritize unowned gear per tier and avoid repeat IDs when full', () => {
  const gear = readGear();
  for (let i = 0; i < 24; i++) {
    const drops = titanLoot(gear, () => 0.8);
    for (const drop of drops) {
      assert.equal(drop.duplicate, false);
      assert.equal(itemOf(drop.id).region, 3);
    }
  }
  assert.equal(gear.owned.length, 48);
  for (const roll of [0, 0.9]) {
    const [first, second] = titanLoot(gear, () => roll);
    assert.ok(first.duplicate && second.duplicate);
    assert.notEqual(first.id, second.id);
  }
  assert.equal(gear.owned.length, 48);
  const empty = readGear();
  for (let i = 0; i < 12; i++) assert.ok(titanLoot(empty, () => 0).every((d) => !d.duplicate));
  assert.equal(empty.owned.length, 24);
});

test('Prism Rush locks its direction, hits a jumping mage once, and stops at the arena wall', () => {
  changeMode('play');
  const b = startElement(1);
  assert.equal(b.hp, 48000);
  assert.equal(b.cast.name, 'Prism Rush');
  const lane = b.cast.zones[0];
  assert.ok(lane.charge && lane.at < 0.8);
  game.player.hp = game.player.max = 300;
  game.player.spellRanks['Spirit Bloom'] = game.player.spellRanks['Jade Tithe'] = 0;
  for (let i = 0; i < 38; i++) tick(1 / 60);
  assert.equal(b.z, 0);
  jump();
  for (let i = 0; i < 32; i++) tick(1 / 60);
  assert.ok(lane.done && lane.hit);
  assert.equal(game.player.hp, 300 - Math.round(49 * 1.38));
  assert.ok(b.z > game.player.z);
  beginRun(finale);
  game.player.z = 18.9;
  Object.assign(game.boss, { attack: 0, pattern: 1 });
  bossTurn(game.boss, 1.7, 0);
  assert.ok(Math.abs(game.boss.z - 19) < 1e-6);
});

test('the faster second-phase charge is dodgeable by sidestepping after a reaction delay', () => {
  const b = startElement(3, true);
  const lane = b.cast.zones[0];
  assert.equal(lane.at, 0.55);
  b.frozen = 2;
  for (let i = 0; i < 14; i++) tick(1 / 60);
  keys.add('KeyD');
  try {
    for (let i = 0; i < 46; i++) tick(1 / 60);
  } finally {
    keys.clear();
  }
  assert.ok(lane.done && !lane.hit);
  assert.equal(b.x, 0);
  assert.equal(game.player.hp, game.player.max);
});

test('the Titan alternates both charges with the three elemental attacks, then repeats', () => {
  beginRun(finale);
  const b = game.boss;
  game.player.immune = 100;
  const sequence = [];
  for (let i = 0; i < 1800 && sequence.length < 6; i++) {
    const last = b.pattern;
    bossTurn(b, 1 / 60, Math.atan2(game.player.x - b.x, game.player.z - b.z));
    if (last !== b.pattern) sequence.push(b.cast?.name ?? b.trial.name);
    updateObjective(b, 1 / 60);
  }
  assert.deepEqual(sequence, [
    'Solar Tide',
    'Prism Rush',
    'Heartseed',
    'Prism Rush',
    'Winterfall',
    'Solar Tide',
  ]);
});
