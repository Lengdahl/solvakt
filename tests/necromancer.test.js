import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { heroes } from '../src/game/classes.js';
import { finale } from '../src/game/constants.js';
import { profile, spend } from '../src/game/progression.js';
import { beginRun } from '../src/game/run.js';
import { tick } from '../src/game/simulation.js';
import { updateNecromancy } from '../src/game/necromancy.js';
import {
  duelRanks,
  learnedSpells,
  learnSpell,
  poolForHero,
  spellChoices,
  startingRanks,
} from '../src/game/upgrades.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';
import { damageRows } from '../src/ui/damage-report.js';
import { tipContent } from '../src/ui/action-bar.js';
import { legendaryGear } from '../src/game/gear.js';
import { dressedMage } from '../src/render/models/mage.js';
import { guardPose, guard } from '../src/render/models/undead.js';

function setup(hero) {
  profile.classId = 'necromancer';
  profile.soulRanks.fill(0);
  assert.ok(spend(hero === 'gravecaller' ? 0 : 6));
  changeMode('play');
  beginRun(0);
  game.spawn = Infinity;
  game.player.cd = Infinity;
  game.foes.length = 1;
  return Object.assign(game.foes[0], { x: 0, z: -5, s: 1, hp: 5000, max: 5000, speed: 0 });
}

test('old and invalid saves select Mage, valid choices reload with gear and progress', async (t) => {
  let data = JSON.stringify({ clears: [true], earned: 4, gear: legendaryGear() });
  globalThis.localStorage = {
    getItem: () => data,
    setItem: (_, s) => {
      data = s;
    },
  };
  t.after(() => delete globalThis.localStorage);
  const old = await import('../src/game/progression.js?oldClass');
  assert.equal(old.profile.hero, 'mage');
  old.profile.classId = 'necromancer';
  assert.ok(old.spend(0));
  old.saveProgress();
  const next = await import('../src/game/progression.js?newClass');
  assert.deepEqual(next.profile, old.profile);
  data = JSON.stringify({ hero: 'constructor' });
  assert.equal((await import('../src/game/progression.js?badClass')).profile.hero, 'mage');
});

for (const hero of ['gravecaller', 'hexbinder']) {
  const { starter, secondary } = heroes[hero];
  test(hero + ' reserves one signature slot and offers its companion with any pact setup', () => {
    for (let mask = 0; mask < 8; mask++) {
      const stats = profile.ranks.map(() => 0);
      [9, 15, 21].forEach((id, j) => (stats[id] = (mask >> j) & 1));
      const ranks = startingRanks(stats, hero);
      assert.equal(ranks[starter], 1);
      assert.ok(spellChoices(ranks).some((s) => s.name === secondary));
      const duel = duelRanks(stats, ['Glacial Lance', 'Cinder Brand'], hero);
      const spells = learnedSpells(duel);
      assert.equal(spells.length, 5);
      assert.equal(duel[starter], 4);
      assert.equal(duel[secondary], 4);
      assert.ok(spells.every((s) => duel[s.name] === s.max));
      assert.ok(!('Glacial Lance' in duel));
    }
  });
  test(
    hero + ' respects the shield and targets living wardens, with real timers and report entries',
    () => {
      profile.classId = 'necromancer';
      profile.soulRanks.fill(0);
      assert.ok(spend(hero === 'gravecaller' ? 0 : 6));
      beginRun(finale);
      const titan = game.boss;
      const warden = { x: 1, z: 2, s: 1, hp: 2200, max: 2200, warden: true, type: 2 };
      titan.wardens = [warden];
      game.foes.push(warden);
      for (let i = 0; i < 60; i++) {
        game.time += 1 / 60;
        updateNecromancy(1 / 60);
      }
      assert.equal(titan.hp, titan.max);
      assert.ok(warden.hp < 2200);
      for (const name of [starter, secondary]) {
        const slot = spellbook(game).find((s) => s.name === name);
        assert.equal(slot.remaining(), game.player.cooldowns[name]);
        assert.ok(slot.remaining() > 0);
        assert.ok(game.damage[name] > 0);
        assert.equal(damageRows(game).find((row) => row.name === name).value, game.damage[name]);
        assert.doesNotMatch(tipContent(game, slot), /NaN|undefined|Infinity/);
      }
      profile.classId = 'mage';
      beginRun(0);
      assert.equal(game.minions.length, 0);
      assert.equal(game.skull, undefined);
      assert.equal(learnedSpells(game.player.spellRanks).length, 0);
      assert.equal(spellbook(game)[0].power, 15);
    },
  );
}

test('guards run to the strongest enemy, scale with Shadow and add a third at rank three', () => {
  const target = setup('gravecaller');
  game.gear.bonus[4] = 50;
  const weak = { ...target, z: -1, hp: 100 };
  game.foes.push(weak);
  tick(1 / 60);
  assert.equal(game.minions.length, 2);
  assert.equal(target.hp, 5000);
  for (let i = 0; i < 65; i++) tick(1 / 60);
  assert.equal(weak.hp, 100);
  assert.equal(target.hp, 5000 - 2 * 8 * 1.5);
  const summon = poolForHero(game.hero).find((s) => s.name === 'Grave Guard');
  learnSpell(game.player, summon);
  learnSpell(game.player, summon);
  for (let i = 0; i < 80; i++) tick(1 / 60);
  assert.equal(game.minions.length, 3);
  assert.equal(game.foes.length, 2);
  for (const ally of game.minions) {
    const pose = guardPose(ally);
    assert.ok(guard.p.every((p, i) => pose.vertex(p, i).every(Number.isFinite)));
  }
});

test('one drain per pulse across three targets, with conditional Blood Moon and gear bonuses', () => {
  const f = setup('hexbinder');
  game.foes.push({ ...f, x: 0.3 }, { ...f, x: 0.7 }, { ...f, x: 0.9 });
  game.player.hp = 50;
  game.gear.bonus = [50, 0, 0, 50, 25];
  game.player.spellRanks['Blood Moon'] = 1;
  tick(1 / 60);
  assert.equal(game.damage['Withering Hex'], 3 * 8 * 1.25);
  assert.equal(game.player.hp, 51);
  assert.equal(game.damage['Blood Moon'], 60 + 3 * 81);
  const spell = spellbook(game).find((s) => s.name === 'Blood Moon');
  assert.equal(spellDetails(game, spell, f).amount, 81);
  assert.equal(spellDetails(game, spell, game.foes[3]).amount, 60);
  for (let i = 0; i < 125; i++) tick(1 / 60);
  assert.equal(game.player.hp, 56);
  assert.equal(game.damage['Withering Hex'], 120);
});

test('life drain cannot heal off a phase floor or a dead target', () => {
  const f = setup('hexbinder');
  game.player.hp = 55;
  f.hpFloor = f.hp;
  tick(1 / 60);
  assert.equal(game.player.hp, 55);
  f.hp = 0;
  for (let i = 0; i < 135; i++) tick(1 / 60);
  assert.equal(game.player.hp, 55);
});

test('all classes have distinct models with and without equipment', () => {
  for (const worn of [[], legendaryGear().worn]) {
    const bodies = Object.keys(heroes).map((hero) => dressedMage(worn, hero));
    assert.notDeepEqual(bodies[0].p, bodies[1].p);
    assert.notDeepEqual(bodies[1].p, bodies[2].p);
    for (const body of bodies) assert.ok(body.p.every((p) => p.every(Number.isFinite)));
  }
});
