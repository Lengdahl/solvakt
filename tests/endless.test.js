import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { finale, regions, waveSeconds } from '../src/game/constants.js';
import { endless, endlessRules, endlessTier, nextChest } from '../src/game/endless.js';
import { openRegion, pendingTier, playableTier, profile, recordRun } from '../src/game/progression.js';
import { itemOf, readGear } from '../src/game/gear.js';
import { beginRun } from '../src/game/run.js';
import { tick } from '../src/game/simulation.js';
import { spawn } from '../src/game/enemies.js';
import { hit } from '../src/game/combat.js';
import { evolve } from '../src/game/evolutions.js';
import { spellbook } from '../src/game/spellbook.js';
import { learnedSpells, masteryChoices, poolForHero } from '../src/game/upgrades.js';
import { tipContent } from '../src/ui/action-bar.js';

beforeEach(() => {
  changeMode('play');
  profile.clears.fill(true);
  profile.classId = 'mage';
  profile.soulRanks.fill(0);
  profile.gear = readGear();
  profile.shroud = readGear();
  profile.bestWave = { mage: 0, necromancer: 0, ranger: 0 };
});

test('the first Titan victory opens Endless for both classes without a sixth Ascension ladder', () => {
  profile.clears[finale] = false;
  assert.equal(openRegion(endless), false);
  beginRun(finale);
  recordRun(true, 18000);
  for (const id of ['mage', 'necromancer']) {
    profile.classId = id;
    assert.equal(openRegion(endless), true);
    assert.equal(playableTier(endless, 1), 0);
    assert.equal(pendingTier(endless), 0);
  }
  assert.equal(profile.ascensions.length, 5);
});

function passWave() {
  game.waveTime = waveSeconds - 0.01;
  return tick(0.02);
}

for (const id of ['mage', 'necromancer']) {
  test(id + ' carries one build past wave 26 with all twelve bosses and class-specific loot', () => {
    profile.classId = id;
    beginRun(endless, undefined, 5);
    assert.equal(game.tier, 0);
    const p = game.player;
    p.immune = 999;
    p.cd = 900;
    const spell = poolForHero(game.hero)[0];
    p.spellRanks[spell.name] = spell.max;
    assert.ok(evolve(p, spell, 0));
    const seen = new Set();
    let health = 0;
    for (let n = 0; n < 13; n++) {
      assert.equal(game.region, n % 4);
      assert.equal(game.wave, 2 * n + 1);
      assert.equal(game.player, p);
      assert.equal(p.spellRanks[spell.name], spell.max);
      assert.ok(p.evolutions[spell.name]);
      game.spawn = 0;
      assert.equal(passWave(), undefined);
      assert.ok(Number.isFinite(game.spawn) && game.spawn > 0);
      assert.equal(game.boss, null);
      assert.equal(passWave(), undefined);
      const b = game.boss;
      assert.equal(b.name, regions[n % 4].bosses[n % 3]);
      seen.add(b.name);
      assert.ok(b.max > health);
      health = b.max;
      assert.equal(!!b.echo, n >= 2);
      b.attack = 0;
      tick(0.02);
      assert.ok(b.cast?.zones.length);
      const foe = spawn(0);
      assert.ok(Number.isFinite(foe.hp + foe.speed));
      hit(b, 1e8, 'Foxfire Dart');
      assert.equal(tick(0.02), 'level');
      p.xp = 0;
      assert.equal(game.boss, null);
      assert.equal(foe.hp, 0);
      assert.equal(game.foes.length + game.shots.length + game.warnings.length, 0);
      assert.equal(game.loot.length, n + 1);
      const drop = game.loot[n];
      const item = itemOf(drop.id);
      assert.equal(!!item.hollow, id === 'necromancer');
      assert.ok(item.tier >= 2);
      if (n % 3 === 2) {
        assert.equal(drop.source, 'Endless chest');
        assert.equal(item.tier, 3);
        assert.equal(drop.duplicate, false);
      } else assert.equal(drop.source, b.name);
    }
    assert.equal(seen.size, 12);
    assert.equal(game.wave, 27);
    p.hp = 0;
    assert.equal(tick(0.02), 'defeat');
    assert.equal(recordRun(false, 0), true);
    assert.equal(profile.bestWave[id], 27);
  });
}

test('Endless waves persist independently of scores and Ascensions and survive older saves', async (t) => {
  let save = '';
  globalThis.localStorage = { getItem: () => save, setItem: (_, data) => (save = data) };
  t.after(() => delete globalThis.localStorage);
  const scores = profile.scores.slice(),
    ladder = structuredClone(profile.ascensions);
  profile.map = endless;
  beginRun(endless);
  game.wave = 11;
  assert.ok(recordRun(false, 300000));
  game.wave = 4;
  assert.equal(recordRun(false, 999999), false);
  profile.classId = 'necromancer';
  beginRun(endless);
  game.wave = 8;
  recordRun(false, 0);
  const saved = await import('../src/game/progression.js?endlessRecord');
  assert.equal(saved.profile.map, endless);
  assert.deepEqual(saved.profile.bestWave, { mage: 11, necromancer: 8, ranger: 0, vanguard: 0 });
  assert.deepEqual(saved.profile.scores, scores);
  assert.deepEqual(saved.profile.ascensions, ladder);
  save = JSON.stringify({ clears: [true, true, true, true, true] });
  const old = await import('../src/game/progression.js?beforeEndless');
  assert.ok(old.openRegion(endless));
  assert.deepEqual(old.profile.bestWave, { mage: 0, necromancer: 0, ranger: 0, vanguard: 0 });
});

test('danger keeps growing, with bounded speed, loot tiers and a repeating chest countdown', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 90].map(endlessTier), [2, 2, 3, 3, 4, 4, 5, 5, 5]);
  assert.deepEqual([0, 1, 2, 3].map(nextChest), [3, 2, 1, 3]);
  const late = endlessRules(1000);
  for (const field of ['damage', 'bossHealth', 'hp']) assert.ok(late[field] > endlessRules(999)[field]);
  for (const field of ['speed', 'pace', 'recovery']) assert.ok(late[field] < 1.5);
});

for (const [id, names] of [
  ['mage', ['Falling Sun', 'Jade Tithe', 'Ashwing', 'Rime Needle', 'Spirit Bloom']],
  ['necromancer', ['Soul Pyre', 'Grave Guard', 'Soul Rend', 'Marrow Spike', 'Bone Prison']],
]) {
  test(id + ' Spell Mastery uses the same cooldown in combat and tooltips, only for this run', () => {
    profile.classId = id;
    if (id === 'necromancer') profile.soulRanks[0] = 1;
    beginRun(endless);
    const p = game.player;
    for (const spell of poolForHero(game.hero).filter((s) => names.includes(s.name))) {
      p.spellRanks[spell.name] = spell.max;
      assert.ok(evolve(p, spell, 1));
    }
    const learned = learnedSpells(p.spellRanks);
    assert.equal(learned.length, 5);
    assert.equal(new Set(masteryChoices(p, learned)).size, 3);
    const base = spellbook(game).filter((s) => s.rank);
    for (const s of learned) p.mastery[s.name] = 5;
    assert.deepEqual(masteryChoices(p, learned), []);
    p.hp = 50;
    p.timers.fill(0);
    game.foes.length = 1;
    Object.assign(game.foes[0], { x: 0, z: -1, hp: 50000, max: 50000 });
    tick(0.01);
    for (const slot of spellbook(game).filter((s) => s.rank)) {
      assert.equal(slot.delay, base.find((s) => s.name === slot.name).delay / 1.5);
      assert.equal(slot.remaining(), slot.delay, slot.name);
      assert.match(tipContent(game, slot), /\+50% cast speed/);
    }
    beginRun(0);
    assert.equal(game.player.mastery, null);
    assert.equal(game.endless, false);
  });
}
