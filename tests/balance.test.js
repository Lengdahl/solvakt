import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import { beginRun } from '../src/game/run.js';
import { autoAttack } from '../src/game/projectiles.js';
import { tick } from '../src/game/simulation.js';
import { talents } from '../src/game/progression.js';
import { updateMeteors } from '../src/game/spells.js';
import {
  upgrades,
  learnSpell,
  spellChoices,
  startingRanks,
  spellLimit,
  learnedSpells,
} from '../src/game/upgrades.js';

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

test('learning spells never upgrades bolts or changes the Fourfold talent', () => {
  const p = game.player;
  for (const s of upgrades) learnSpell(p, s);
  game.stats[12] = 1;
  p.casts = 3;
  p.cd = 0;
  autoAttack(0);
  close(p.cd, 0.5);
  assert.equal(game.shots.length, 3);
  p.cd = Infinity;
  advance(40);
  close(game.damage['Foxfire Dart'], 45);
});

for (const [rank, sun, lunar] of [
  [1, 40, 25.3],
  [5, 120, 66.7],
]) {
  test('Falling Sun and Lunar Tide at rank ' + rank, () => {
    const p = game.player;
    p.spellRanks['Falling Sun'] = p.spellRanks['Lunar Tide'] = rank;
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
    for (const s of upgrades) if (s.talent != null) p.spellRanks[s.name] = rank;
    p.timers.fill(0, 0, 3);
    advance(20);
    close(game.damage.Ashwing, ash);
    close(game.damage['Jade Tithe'], jade);
    close(game.damage['Rime Needle'], ice);
    assert.equal(p.hp, 52);
    assert.ok(game.foes[0].frozen > 0);
    for (const [school, power] of [ash, jade, ice].entries()) {
      assert.ok(
        upgrades
          .find((s) => s.talent === 9 + 6 * school)
          .describe(rank)
          .includes(String(power)),
      );
      if (rank === 1) assert.ok(talents[9 + 6 * school][1].includes(String(power)));
    }
  });
}

test('opening draws include all three schools, damage and survival', () => {
  const ranks = game.player.spellRanks;
  assert.equal(upgrades.length, 9);
  assert.equal(spellLimit, 5);
  for (let i = 0; i < 50; i++) {
    const choices = spellChoices(ranks);
    assert.deepEqual(
      choices.map((s) => s.school),
      [0, 1, 2],
    );
    assert.ok(choices.some((s) => s.role === 'Damage'));
    assert.ok(choices.some((s) => s.role !== 'Damage'));
  }
  assert.match(upgrades.find((s) => s.name === 'Falling Sun').describe(1), /40 damage at the center/);
});

test('each possible five-spell build locks out a sixth, even via direct grants', () => {
  let builds = 0;
  for (let mask = 0; mask < 2 ** upgrades.length; mask++) {
    const build = upgrades.filter((s, i) => mask & (1 << i));
    if (build.length !== spellLimit) continue;
    builds++;
    const p = game.player;
    p.spellRanks = startingRanks(game.stats);
    for (const s of build) assert.equal(learnSpell(p, s), true);
    for (const s of upgrades)
      if (!build.includes(s)) {
        assert.equal(learnSpell(p, s), false);
        assert.equal(p.spellRanks[s.name], 0);
      }
    const total = build.reduce((n, s) => n + s.max - 1, 0);
    for (let i = 0; i < total; i++) {
      const remaining = build.filter((s) => p.spellRanks[s.name] < s.max);
      const choices = spellChoices(p.spellRanks);
      assert.equal(choices.length, Math.min(3, remaining.length));
      assert.equal(new Set(choices).size, choices.length);
      assert.ok(choices.every((s) => remaining.includes(s)));
      assert.ok(learnSpell(p, choices[0]));
    }
    assert.deepEqual(spellChoices(p.spellRanks), []);
    for (const s of build) {
      assert.equal(p.spellRanks[s.name], s.max);
      assert.equal(learnSpell(p, s), false);
    }
  }
  assert.equal(builds, 126);
});

test('a spell from a Pact counts once, and upgrading it keeps the last slot open', () => {
  const p = game.player;
  for (const id of [9, 15, 21]) game.stats[id] = 1;
  p.spellRanks = startingRanks(game.stats);
  assert.equal(learnedSpells(p.spellRanks).length, 3);
  const grant = (name) =>
    learnSpell(
      p,
      upgrades.find((s) => s.name === name),
    );
  assert.ok(grant('Falling Sun'));
  assert.ok(grant('Ashwing'));
  assert.equal(learnedSpells(p.spellRanks).length, 4);
  const options = spellChoices(p.spellRanks);
  assert.ok(options.some((s) => p.spellRanks[s.name]));
  assert.ok(options.some((s) => !p.spellRanks[s.name] && s.role === 'Damage'));
  assert.ok(options.some((s) => s.name === 'Briar Snare'));
  assert.ok(grant('Briar Snare'));
  assert.equal(grant('Storm Thread'), false);
  assert.equal(learnedSpells(p.spellRanks).length, 5);
  beginRun(0);
  assert.equal(learnedSpells(game.player.spellRanks).length, 0);
});

test('Storm Thread strikes distinct targets without firing a bolt', () => {
  for (let x = 1; x <= 4; x++) game.foes.push({ ...game.foes[0], x });
  game.player.spellRanks['Storm Thread'] = 1;
  advance(2);
  close(game.damage['Storm Thread'], 63);
  assert.equal(game.foes.filter((f) => f.hp < f.max).length, 3);
  assert.equal(game.shots.length, 0);
});

test('Cinder Brand follows the highest HP enemy with exactly four fire ticks', () => {
  game.foes.push({ ...game.foes[0], z: -5, hp: 12000 });
  game.player.spellRanks['Cinder Brand'] = 1;
  game.gear.bonus[0] = 50;
  advance(5);
  game.foes[1].x = 12;
  advance(120);
  close(game.damage['Cinder Brand'], 102);
  close(game.foes[0].hp, 10000);
});

test('Briar Snare damages and holds a group but bosses resist the root', () => {
  game.foes.push(
    { ...game.foes[0], x: 1, type: 3, attack: Infinity, motion: 0 },
    { ...game.foes[0], x: 3 },
  );
  game.player.spellRanks['Briar Snare'] = 1;
  advance(2);
  close(game.damage['Briar Snare'], 56);
  assert.ok(game.foes[0].root > 1 && game.foes[1].root < 0.31);
  assert.ok(!game.foes[2].root);
});

for (const fps of [30, 60, 120])
  test('Frostwheel only hits once each way at ' + fps + ' FPS', () => {
    game.player.spellRanks.Frostwheel = 1;
    for (let i = 0; i < fps * 1.5; i++) tick(1 / fps);
    close(game.damage.Frostwheel, 34);
  });
test('Frostwheel can be steered onto another target on the return', () => {
  game.foes.push({ ...game.foes[0], x: 3, z: -5 });
  game.player.spellRanks.Frostwheel = 1;
  advance(38);
  game.player.x = 6;
  advance(45);
  for (const f of game.foes) close(f.max - f.hp, 17);
});

test('Falling Sun hits once, with a full core, a fading rim and no damage outside the ring', () => {
  game.player.spellRanks['Falling Sun'] = 1;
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
  p.spellRanks['Lunar Tide'] = 1;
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

test('maximum rank of each new spell matches the card and the matching school bonus', () => {
  const p = game.player;
  game.gear.bonus = [10, 20, 30, 0];
  for (const [name, value] of [
    ['Cinder Brand', 47],
    ['Frostwheel', 53],
    ['Briar Snare', 79],
  ]) {
    const s = upgrades.find((s) => s.name === name);
    assert.ok(s.describe(s.max).includes(String(value)));
    for (let i = 0; i < s.max; i++) learnSpell(p, s);
  }
  advance(120);
  close(game.damage['Cinder Brand'], 47 * 4 * 1.1);
  close(game.damage.Frostwheel, 53 * 2 * 1.2);
  close(game.damage['Briar Snare'], 79 * 1.3);
  beginRun(0);
  assert.ok(Object.values(game.player.spellRanks).every((n) => n === 0));
  assert.deepEqual(game.player.cooldowns, {});
});
