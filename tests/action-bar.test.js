import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { beginRun } from '../src/game/run.js';
import { spellbook, spellDetails, previewTarget } from '../src/game/spellbook.js';
import { tipContent } from '../src/ui/action-bar.js';
import { upgrades, learnSpell } from '../src/game/upgrades.js';
import { keys } from '../src/core/input.js';
import { tick } from '../src/game/simulation.js';
import { nova } from '../src/game/spells.js';
import { dash } from '../src/game/movement.js';
import { schools } from '../src/game/gear.js';

beforeEach(() => {
  keys.clear();
  changeMode('play');
  beginRun(0);
  game.spawn = Infinity;
  game.foes.length = 1;
  Object.assign(game.foes[0], { x: 0, z: -2, hp: 20000, max: 20000, speed: 0 });
});
const find = (name) => spellbook(game).find((s) => s.name === name);
const learn = (name) =>
  learnSpell(
    game.player,
    upgrades.find((s) => s.name === name),
  );
const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, actual + ' vs ' + expected);

test('the bar keeps controls separate from the five slots and resets next run', () => {
  assert.deepEqual(
    spellbook(game).map((s) => s.name),
    ['Foxfire Dart', 'Winter Bell', 'Veilstep', 'Jump'],
  );
  for (const s of upgrades) learn(s.name);
  assert.equal(spellbook(game).filter((s) => s.rank).length, 5);
  assert.equal(find('Glacial Lance'), undefined);
  learn('Ashwing');
  assert.equal(find('Ashwing').rank, 2);
  beginRun(0);
  assert.equal(find('Ashwing'), undefined);
});

// Split the coverage into two valid builds so every timer and tooltip is exercised.
for (const [i, build] of [upgrades.slice(0, 5), upgrades.slice(5)].entries()) {
  test('tooltips and talents for loadout ' + (i + 1), () => {
    for (const s of build) learn(s.name);
    game.stats.fill(1);
    const all = spellbook(game);
    assert.equal(new Set(all.map((s) => s.name)).size, 8 + build.length);
    assert.deepEqual(
      all
        .filter((s) => s.power)
        .map((s) => s.name)
        .sort(),
      Object.keys(schools)
        .filter((name) => !upgrades.some((s) => s.name === name) || build.some((s) => s.name === name))
        .sort(),
    );
    for (const s of all) {
      assert.ok(Number.isFinite(s.remaining()));
      assert.doesNotMatch(tipContent(game, s), /NaN|undefined|Infinity/);
    }
  });

  test('each cooldown follows its in-game timer for loadout ' + (i + 1), () => {
    for (const s of build) learn(s.name);
    game.stats.fill(1);
    const p = game.player;
    p.timers.fill(0);
    p.cd = p.meteor = 0;
    p.hp = 50;
    keys.add('KeyD');
    for (const key in p.cooldowns) p.cooldowns[key] = 0;
    const spells = spellbook(game);
    tick(0.01);
    keys.clear();
    nova();
    dash();
    for (const s of spells) {
      if (['Jump', 'Thorn Knot'].includes(s.name)) continue;
      close(s.remaining(), s.delay);
    }
    tick(0.01);
    for (const s of spells) if (s.delay && s.name !== 'Jump') close(s.remaining(), s.delay - 0.01);
  });
}

test('the tooltip matches live meteor damage with fire gear, Sun Pyre and target-dependent talents', () => {
  learn('Falling Sun');
  learn('Falling Sun');
  game.player.cd = Infinity;
  game.gear.bonus[0] = 45;
  for (const id of [2, 10, 13, 25]) game.stats[id] = 1;
  const f = game.foes[0],
    s = find('Falling Sun');
  Object.assign(f, { type: 2, attack: Infinity, hp: 5000, frozen: 2 });
  const details = spellDetails(game, s);
  close(details.normal, 60 * 1.3 * 1.45);
  close(details.amount, details.normal * 1.3 * 1.25 * 1.5);
  assert.match(tipContent(game, s), /28.28 damage at the edge/);
  for (let i = 0; i < 60; i++) tick(1 / 60);
  close(game.damage[s.name], details.amount);
  f.frozen = 0;
  f.hp = f.max;
  close(spellDetails(game, s).amount, details.normal * 1.3);
});

test('Winter Bell triggers Thin Ice on the same hit and a boss preview updates as the target thaws', () => {
  game.stats[25] = 1;
  game.gear.bonus[1] = 20;
  const f = game.foes[0];
  const s = find('Winter Bell');
  const before = spellDetails(game, s);
  close(before.normal, 24 * 1.2 * 1.5);
  nova();
  close(game.damage[s.name], before.normal);
  const boss = { x: 5, z: 1, name: 'Oni King', type: 3, max: 1000, hp: 900, frozen: 1 };
  game.boss = boss;
  game.foes.push(boss);
  assert.equal(previewTarget(game), boss);
  const bolt = find('Foxfire Dart');
  close(spellDetails(game, bolt).amount, 22.5);
  boss.frozen = 0;
  close(spellDetails(game, bolt).amount, 15);
  boss.x = 8;
  close(spellDetails(game, bolt).amount, 15);
  assert.match(tipContent(game, bolt), /9.5 m/);
  boss.x = 10;
  close(spellDetails(game, bolt).amount, 22.5);
  boss.hp = 0;
  assert.equal(previewTarget(game), f);
});

test('single-target, healing, and passive tooltips report the correct school and totals', () => {
  game.gear.bonus = [0, 20, 10, 40];
  learn('Glacial Lance');
  learn('Spirit Bloom');
  learn('Windstride');
  learn('Jade Tithe');
  game.stats[18] = game.stats[20] = 1;
  assert.match(tipContent(game, find('Glacial Lance')), /35% vs frozen/);
  assert.match(tipContent(game, find('Spirit Bloom')), /11.2 HP over 4 pulses/);
  assert.match(tipContent(game, find('Windstride')), /35% movement speed for 3s/);
  game.foes[0].frozen = 1;
  const s = find('Glacial Lance');
  close(spellDetails(game, s).amount, 48 * 1.2 * 1.35);
  assert.match(tipContent(game, find('Jade Tithe')), /Heal 2.8 HP per foe, up to 8.4 HP/);
  assert.match(tipContent(game, find('Sacred Cedar')), /35 HP over 5 pulses/);
  close(spellDetails(game, find('Thorn Knot')).normal, 49.5);
});

test('the bar shows the chosen ultimate upgrade and includes gear in its totals', () => {
  for (const i of [14, 20, 26, 27, 29, 31]) game.stats[i] = 1;
  game.gear.bonus.fill(20);
  for (const [name, upgrade, total] of [
    ['Ash Altar', 'Sunforge', '180 if all 5 hits land'],
    ['Sacred Cedar', 'Deep Roots', '42 HP over 5 pulses'],
    ['Snow Dance', 'Long Night', '144 if all 8 hits land'],
  ]) {
    const tip = tipContent(game, find(name));
    assert.ok(tip.includes(upgrade), tip);
    assert.ok(tip.includes(total), tip);
  }
});
