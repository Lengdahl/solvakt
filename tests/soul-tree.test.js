import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import {
  activeRanks,
  activeTree,
  buildStats,
  collectGear,
  freePoints,
  profile,
  refund,
  lanes,
  talents,
  spend,
  toggleGear,
} from '../src/game/progression.js';
import { legendaryGear, itemOf, readGear, setCount } from '../src/game/gear.js';
import { graveValues } from '../src/game/classes.js';
import { beginRun } from '../src/game/run.js';
import { finale } from '../src/game/constants.js';
import { updateNecromancy } from '../src/game/necromancy.js';
import { tipContent } from '../src/ui/action-bar.js';
import { damageRows } from '../src/ui/damage-report.js';
import { poolForHero, upgrades, spellChoices, learnSpell, learnedSpells } from '../src/game/upgrades.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';

function setup(path, ids = [], gear = readGear()) {
  profile.earned = 18;
  profile.classId = 'necromancer';
  profile.shroud = gear;
  activeRanks().fill(0);
  const root = path === 'hexbinder' ? 6 : 0;
  if (path !== 'necromancer' && !ids.includes(root)) assert.ok(spend(root));
  for (const id of ids) assert.ok(spend(id), 'learn ' + id);
  beginRun(0);
}

test('old saves keep the active path, refund retired nodes and preserve Mage ranks and both outfits', async (t) => {
  let data = JSON.stringify({
    classId: 'necromancer',
    specialization: 'hexbinder',
    builds: { gravecaller: [2], hexbinder: [1, 1, 0, 1, 1] },
    earned: 4,
    ranks: [2],
    gear: legendaryGear(),
    shroud: legendaryGear(true),
    clears: [true],
  });
  globalThis.localStorage = {
    getItem: () => data,
    setItem: (_, s) => {
      data = s;
    },
  };
  t.after(() => delete globalThis.localStorage);
  const before = await import('../src/game/progression.js?oldSoul');
  assert.equal(before.profile.hero, 'hexbinder');
  assert.equal(before.activeRanks()[6], 1);
  assert.equal(before.activeRanks()[7], 1);
  assert.equal(before.freePoints(), 1);
  assert.equal(before.spend(0), false);
  assert.ok(before.refund(7));
  assert.ok(before.refund(6));
  assert.equal(before.profile.hero, 'necromancer');
  assert.ok(before.spend(0));
  const after = await import('../src/game/progression.js?newSoul');
  assert.equal(after.profile.hero, 'gravecaller');
  assert.equal(setCount(after.activeGear()), 6);
  assert.equal(after.activeRanks()[3], 1);
  assert.equal(after.activeRanks()[6], 0);
  after.profile.classId = 'mage';
  assert.equal(after.activeRanks()[0], 2);
  assert.equal(after.freePoints(), 2);
  assert.deepEqual(after.activeGear(), legendaryGear());
  assert.equal(after.profile.clears[0], true);
});
test('both paths enforce prerequisites, exclusive choices and one 18-point ceiling', () => {
  for (const path of ['gravecaller', 'hexbinder']) {
    const lane = lanes[path === 'gravecaller' ? 0 : 2];
    const branch = [0, 0, 1, 1, 2, 3, 4, 5, 7, 8, 9].map((k) => lane[k]);
    setup(path, [...branch, 3, 3, 4, 4, 15, 5, 16]);
    assert.equal(activeTree().talents.length, 33);
    assert.equal(freePoints(), 0);
    assert.equal(spend(17), false);
    assert.equal(refund(lane[8]), false);
    assert.equal(refund(lane[9]), true);
    assert.equal(spend(lane[6]), false);
    assert.equal(spend(lane[10]), true);
    assert.ok(game.stats.slice(0, 33).every((n) => n === 0));
  }
});
test('Hollow King set thresholds use equipped pieces and keep active runs unchanged', () => {
  setup('gravecaller', [], legendaryGear(true));
  const { worn } = profile.shroud;
  assert.equal(game.player.max, 240);
  assert.equal(game.soul.count, 1);
  assert.equal(game.soul.mainPower, 10);
  assert.equal(graveValues('Grave Guard', 4, game.soul).count, 4);
  for (const id of [...worn].reverse()) {
    toggleGear(id);
    const count = setCount(profile.shroud);
    const { soul } = buildStats();
    assert.equal(soul.count, 0);
    assert.equal(soul.hp, count >= 4 ? 20 : 0);
    assert.equal(soul.mainPower, count >= 2 ? 10 : 0);
  }
  assert.equal(game.soul.count, 1);
  assert.equal(game.player.max, 240);
});
test('Legion, the Legendary crown and a full set raise six guards with separate positions, cleave and life recovery', () => {
  setup('gravecaller', [0, 1, 9, 10, 2, 12, 14, 27], legendaryGear(true));
  const p = game.player;
  p.spellRanks['Grave Guard'] = 4;
  p.hp = 70;
  game.foes = [0, 1].map((x) => ({ x, z: -5, s: 1, type: 1, hp: 5000, max: 5000 }));
  for (let i = 0; i < 60; i++) {
    game.time += 1 / 60;
    updateNecromancy(1 / 60);
  }
  assert.equal(game.minions.length, 6);
  assert.equal(new Set(game.minions.map((m) => m.offset)).size, 6);
  assert.ok(p.hp > 70);
  assert.ok(game.damage['Soul Pyre'] > 0);
  assert.ok(game.foes.every((f) => f.hp < 5000));
  assert.ok(!('Ashwing' in p.spellRanks));
  assert.equal(spellbook(game).find((s) => s.name === 'Grave Guard').count, 6);
});
test('Curses can root five foes, heal once per pulse and empower Blood Moon without any summons', () => {
  setup('hexbinder', [6, 7, 21, 22, 8, 24, 26, 32], legendaryGear(true));
  game.foes = Array.from({ length: 6 }, (_, i) => ({
    x: i * 0.2,
    z: -3,
    s: 1,
    type: 1,
    hp: 5000,
    max: 5000,
  }));
  game.player.hp = 50;
  updateNecromancy(1 / 60);
  assert.equal(game.foes.filter((f) => f.root).length, 5);
  assert.equal(game.minions.length, 0);
  assert.equal(game.skull, undefined);
  assert.equal(game.player.hp, 52);
  const slots = spellbook(game);
  assert.equal(slots.find((s) => s.name === 'Withering Hex').hits, 6);
  const moon = slots.find((s) => s.name === 'Blood Moon');
  const { normal, amount } = spellDetails(game, moon, game.foes[0]);
  assert.equal(amount, normal * 1.65);
  assert.ok(Math.abs(game.damage['Blood Moon'] - 5 * amount - normal) < 1e-6);
});
test('Pacts stay in five slots for Skyvault with the selected path', () => {
  for (const path of ['gravecaller', 'hexbinder']) {
    setup(path, [...(path === 'gravecaller' ? [0, 9] : [6, 21]), 3, 15]);
    beginRun(finale, ['Mistwalk', 'Bone Prison']);
    const names = learnedSpells(game.player.spellRanks).map((s) => s.name);
    assert.equal(names.length, 5);
    for (const name of [
      'Mistwalk',
      'Soul Rend',
      'Bone Prison',
      path === 'gravecaller' ? 'Soul Pyre' : 'Blood Moon',
    ])
      assert.ok(names.includes(name));
  }
});
test('island and Titan rewards follow the class, keep rarity rules and remain wearable after reload', () => {
  setup('gravecaller');
  for (let i = 0; i < 3; i++) collectGear(i);
  beginRun(finale);
  collectGear(0);
  assert.equal(game.loot.length, 2);
  assert.equal(itemOf(game.loot[0].id).tier, 3);
  assert.ok(itemOf(game.loot[1].id).tier >= 2);
  assert.equal(profile.shroud.owned.length, 5);
  for (const id of profile.shroud.owned) {
    assert.ok(itemOf(id).hollow);
    toggleGear(id);
  }
  assert.deepEqual(readGear(profile.shroud, true), profile.shroud);
  assert.equal(readGear(profile.shroud).owned.length, 0);
  profile.classId = 'mage';
  beginRun(0);
  collectGear(0);
  assert.ok(!itemOf(game.loot[0].id).hollow);
});

test('only Raise Dead enables summons, even in Skyvault or after a refund', () => {
  setup('necromancer', [3, 15]);
  for (const id of [null, 6, 0]) {
    if (id != null) assert.ok(spend(id));
    for (const stage of [0, finale]) {
      beginRun(stage, ['Grave Guard', 'Soul Pyre', 'Withering Hex', 'Blood Moon']);
      updateNecromancy(1 / 60);
      assert.equal(game.minions.length > 0, id === 0);
      assert.equal('Soul Pyre' in game.player.spellRanks, id === 0);
      assert.equal('Blood Moon' in game.player.spellRanks, id === 6);
      assert.equal('Withering Hex' in game.player.spellRanks, id === 6);
      assert.ok(game.player.spellRanks['Soul Rend']);
      if (stage === finale) assert.equal(learnedSpells(game.player.spellRanks).length, 5);
    }
    if (id != null) assert.ok(refund(id));
  }
});

test('all Necromancer drafts, descriptions, icons, tooltips and report labels use the class kit', () => {
  const mageNames = [
    ...talents.map((t) => t[0]),
    ...upgrades.map((s) => s.name),
    'Winter Bell',
    'Wraith Step',
    'Foxfire Dart',
  ];
  for (const key of ['necromancer', 'hexbinder', 'gravecaller']) {
    setup(key);
    const tree = activeTree();
    const text = [...tree.talents.flat()];
    assert.ok(tree.icons.every((n) => n >= 36));
    const p = game.player;
    for (const s of poolForHero(key)) {
      assert.ok(learnSpell(p, s) || p.spellRanks[s.name]);
      text.push(
        s.name,
        s.describe(1),
        ...spellbook(game).map((slot) => tipContent(game, slot)),
        ...damageRows(game).map((row) => row.name),
      );
      p.spellRanks[s.name] = s.signature ? 1 : 0;
    }
    for (const word of mageNames) assert.equal(text.join(' ').includes(word), false, word);
    assert.doesNotMatch(text.join(' '), /undefined|NaN|Infinity/);
    for (let n = 0; n < 40; n++) {
      const choices = spellChoices(p.spellRanks);
      if (!choices.length) break;
      assert.ok(learnSpell(p, choices[0]));
    }
    assert.equal(learnedSpells(p.spellRanks).length, 5);
  }
});

test('Soulcraft applies its own drain, healing and control without activating any Mage talent', () => {
  setup('necromancer', [3, 4, 15, 16, 17]);
  const p = game.player;
  p.hp = 50;
  game.foes = Array.from({ length: 6 }, (_, i) => ({
    x: i * 0.2,
    z: -3,
    s: 1,
    type: 1,
    hp: 5000,
    max: 5000,
  }));
  updateNecromancy(1 / 60);
  assert.equal(p.hp, 60);
  assert.equal(game.damage['Soul Rend'], 5 * 27.6);
  assert.equal(game.foes.filter((f) => f.hp < 5000).length, 5);
  assert.equal(game.gear.bonus[3], 5);
  Object.assign(p.spellRanks, {
    'Bone Prison': 1,
    'Marrow Spike': 1,
    'Funeral Flame': 1,
    'Death Chain': 1,
  });
  updateNecromancy(1 / 60);
  assert.ok(game.foes.every((f) => f.root > 0));
  for (const name of ['Bone Prison', 'Marrow Spike', 'Funeral Flame', 'Death Chain'])
    assert.ok(game.damage[name] > 0);
  p.moving = true;
  p.spellRanks.Mistwalk = 1;
  updateNecromancy(1 / 60);
  assert.equal(p.windSpeed, 30);
});

test('all 33 talents have distinct artwork and pacts match the spells they grant', () => {
  setup('necromancer');
  const { icons } = activeTree();
  assert.equal(new Set(icons).size, 33);
  for (const [i, name] of [
    [0, 'Grave Guard'],
    [6, 'Withering Hex'],
    [9, 'Soul Pyre'],
    [15, 'Soul Rend'],
    [21, 'Blood Moon'],
  ]) {
    const spell = [...poolForHero('gravecaller'), ...poolForHero('hexbinder')].find(
      (s) => s.name === name,
    );
    assert.equal(icons[i], spell.icon);
  }
  const art = new Set(icons);
  for (const key of ['hexbinder', 'gravecaller']) {
    setup(key);
    for (const spell of poolForHero(key)) art.add(spell.icon);
    for (const slot of spellbook(game)) if (slot.icon >= 36) art.add(slot.icon);
  }
  assert.deepEqual(
    [...art].sort((a, b) => a - b),
    Array.from({ length: 36 }, (_, n) => 36 + n),
  );
});

test('Grave Guard separates per-skeleton damage from a full volley and names the bonuses', () => {
  setup('gravecaller', [0, 0], legendaryGear(true));
  game.gear.bonus.fill(0);
  game.gear.minionPower = 0;
  game.gear.bonus[4] = 50;
  game.player.spellRanks['Grave Guard'] = 4;
  const guard = spellbook(game).find((s) => s.name === 'Grave Guard');
  const html = tipContent(game, guard);
  assert.match(html, /paint soulArt/);
  assert.match(html, /39<\/b> damage per skeleton/);
  assert.match(html, /195<\/b> full volley/);
  assert.match(html, /\+20% Raise Dead/);
  assert.match(html, /\+10% Hollow King/);
  assert.match(html, /\+50% Shadow gear/);
  assert.doesNotMatch(html, /per damaging volley/);
});

test('Withering Hex totals use unrounded damage, heal once per pulse and show capped Mistwalk values', () => {
  setup('hexbinder', [6, 6], legendaryGear(true));
  game.gear.bonus = [0, 0, 0, 38, 25];
  Object.assign(game.player.spellRanks, { 'Withering Hex': 4, Mistwalk: 4 });
  const spells = spellbook(game);
  const hex = tipContent(
    game,
    spells.find((s) => s.name === 'Withering Hex'),
  );
  assert.match(hex, /47.13<\/b> damage per pulse/);
  assert.match(hex, /282.75<\/b> per foe · all pulses/);
  assert.match(hex, /1.38 HP once per damaging pulse/);
  assert.match(hex, /6 pulses over 3.9s/);
  const mist = tipContent(
    game,
    spells.find((s) => s.name === 'Mistwalk'),
  );
  assert.match(mist, /45%<\/b> movement speed/);
  assert.match(mist, /5s<\/b> duration/);
  assert.doesNotMatch(mist, /undefined|NaN|damage/);
});
