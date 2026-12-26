import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { keys } from '../src/core/input.js';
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
  keys.clear();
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

for (const [rank, sun] of [
  [1, 40],
  [5, 120],
]) {
  test('Falling Sun at rank ' + rank, () => {
    const p = game.player;
    p.spellRanks['Falling Sun'] = rank;
    game.stats[2] = 1;
    game.gear.bonus[0] = 10;
    advance(45);
    close(game.damage['Falling Sun'], sun * 1.3 * 1.1);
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
    assert.ok(choices.some((s) => s.offensive));
    assert.ok(choices.some((s) => !s.offensive));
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
  assert.ok(options.some((s) => !p.spellRanks[s.name] && s.offensive));
  assert.ok(options.some((s) => !p.spellRanks[s.name] && !s.offensive));
  assert.ok(grant('Briar Snare'));
  assert.equal(grant('Windstride'), false);
  assert.equal(learnedSpells(p.spellRanks).length, 5);
  beginRun(0);
  assert.equal(learnedSpells(game.player.spellRanks).length, 0);
});

test('nine choices keep three spells per school and cover all five roles', () => {
  for (const school of [0, 1, 2]) assert.equal(upgrades.filter((s) => s.school === school).length, 3);
  assert.deepEqual(
    new Set(upgrades.map((s) => s.role)),
    new Set(['Single Target', 'AoE', 'Healing', 'Mobility', 'Crowd Control']),
  );
  assert.equal(new Set(upgrades.map((s) => s.icon)).size, 9);
});
test('Glacial Lance strikes once and adds Thin Ice when the strongest foe is frozen', () => {
  const f = game.foes[0];
  f.hp = 500;
  game.foes.push(
    { ...f, x: 1, hp: 450, frozen: 1 },
    { ...f, x: 2, hp: 650, frozen: 1 },
    { ...f, x: 11, hp: 10000, frozen: 1 },
  );
  game.player.spellRanks['Glacial Lance'] = 1;
  game.stats[25] = 1;
  advance(30);
  close(game.damage['Glacial Lance'], 48 * 1.85);
  close(game.foes[2].hp, 650 - 48 * 1.85);
  close(f.hp, 500);
  close(game.foes[1].hp, 450);
  close(game.foes[3].hp, 10000);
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
  test(
    'Spirit Bloom waits at full HP, then heals four times away from enemies at ' + fps + ' FPS',
    () => {
      game.foes = [];
      game.gear.bonus[3] = 25;
      const p = game.player;
      p.spellRanks['Spirit Bloom'] = 1;
      p.max = p.hp = 150;
      tick(1 / fps);
      assert.equal(p.cooldowns['Spirit Bloom'], 0);
      p.hp = 70;
      tick(1 / fps);
      close(p.cooldowns['Spirit Bloom'], 12);
      for (let i = 0; i < 5 * fps; i++) {
        tick(1 / fps);
        if (i === fps) close(p.hp, 73);
      }
      close(p.hp, 85);
      close(p.healRemainder, 0);
      assert.deepEqual(game.damage, {});
    },
  );
test('max Spirit Bloom heals 14% and never overheals', () => {
  const p = game.player;
  game.nextStorm = Infinity;
  p.spellRanks['Spirit Bloom'] = 4;
  p.hp = 50;
  advance(250);
  close(p.hp, 64);
  p.hp = 99;
  advance(560);
  close(p.hp, p.max);
});
test('Windstride waits for movement, stacks with Tailwind and expires while cooling down', () => {
  const p = game.player;
  game.foes = [];
  game.stats[6] = 2;
  p.spellRanks.Windstride = 1;
  advance(60);
  close(p.cooldowns.Windstride, 0);
  keys.add('KeyD');
  advance(1);
  close(p.cooldowns.Windstride, 8);
  const step = () => {
    const { x, z } = p;
    advance(1);
    return 60 * Math.hypot(p.x - x, p.z - z);
  };
  close(step(), 4.35 * 1.12 * 1.35);
  p.chillUntil = game.time + 1;
  close(step(), 4.35 * 1.12 * 1.35 * 0.61);
  advance(180);
  close(step(), 4.35 * 1.12);
  keys.clear();
});
test('upgrading support spells cannot retrigger active effects', () => {
  const p = game.player;
  keys.add('KeyW');
  p.hp = 50;
  for (const s of upgrades.filter((s) => !s.damaging)) learnSpell(p, s);
  advance(30);
  for (const s of upgrades.filter((s) => !s.damaging)) {
    const delay = p.cooldowns[s.name];
    learnSpell(p, s);
    assert.ok(delay > 6);
    close(p.cooldowns[s.name], delay);
  }
  advance(30);
  assert.equal(game.spells.filter((e) => e.kind === 'wind' || e.kind === 'bloom').length, 2);
  keys.clear();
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

test('Glacial Lance waits for a live target in range', () => {
  const p = game.player;
  p.spellRanks['Glacial Lance'] = 1;
  game.foes[0].z = -12;
  game.foes.push({ ...game.foes[0], z: -1, hp: 0 });
  advance(2);
  assert.equal(p.cooldowns['Glacial Lance'], 0);
  game.foes[0].z = -6;
  advance(2);
  close(game.damage['Glacial Lance'], 48);
});

test('maximum rank of each new spell matches the card and the matching school bonus', () => {
  const p = game.player;
  game.gear.bonus = [10, 20, 30, 0];
  for (const [name, value] of [
    ['Cinder Brand', 47],
    ['Glacial Lance', 126],
    ['Briar Snare', 79],
  ]) {
    const s = upgrades.find((s) => s.name === name);
    assert.ok(s.describe(s.max).includes(String(value)));
    for (let i = 0; i < s.max; i++) learnSpell(p, s);
  }
  advance(120);
  close(game.damage['Cinder Brand'], 47 * 4 * 1.1);
  close(game.damage['Glacial Lance'], 126 * 1.2);
  close(game.damage['Briar Snare'], 79 * 1.3);
  beginRun(0);
  assert.ok(Object.values(game.player.spellRanks).every((n) => n === 0));
  assert.deepEqual(game.player.cooldowns, {});
});

test('Ash Altar trades focused damage for wider coverage', () => {
  for (const [choice, damage, outside] of [
    [27, 150, 0],
    [28, 110, 110],
  ]) {
    beginRun(0);
    game.stats[14] = game.stats[choice] = 1;
    game.player.timers[3] = 0;
    game.player.cd = game.spawn = Infinity;
    const target = { ...game.foes[0], x: 0, z: -2, hp: 1000, max: 1000, speed: 0, type: 0 };
    const edge = { ...target, x: 4.7 };
    game.foes = [target, edge];
    advance(180);
    close(1000 - target.hp, damage);
    close(1000 - edge.hp, outside);
  }
});

test('Sacred Cedar offers stronger stationary healing or a mobile grove', () => {
  for (const [choice, move, healing] of [
    [29, false, 35],
    [29, true, 0],
    [30, true, 25],
  ]) {
    beginRun(0);
    game.stats[20] = game.stats[choice] = 1;
    game.foes = [];
    game.spawn = Infinity;
    game.player.hp = 40;
    game.player.timers[4] = 0;
    advance(1);
    if (move) game.player.x = 9;
    advance(320);
    close(game.player.hp, 40 + healing);
  }
});

test('Snow Dance gains two pulses or a larger area with a longer freeze', () => {
  for (const [choice, pulses, freeze] of [
    [31, 8, 0.62],
    [32, 6, 1],
  ]) {
    beginRun(0);
    game.stats[26] = game.stats[choice] = 1;
    game.player.timers[5] = 0;
    game.player.cd = game.spawn = Infinity;
    const target = { ...game.foes[0], x: 0, z: -2, hp: 1000, max: 1000, speed: 0, type: 0 };
    const edge = { ...target, z: -6 };
    game.foes = [target, edge];
    advance(11);
    assert.ok(target.frozen > freeze - 0.05 && target.frozen <= freeze);
    advance(260);
    close(1000 - target.hp, 15 * pulses);
    close(1000 - edge.hp, choice === 32 ? 90 : 0);
  }
});
