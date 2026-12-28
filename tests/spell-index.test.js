import test from 'node:test';
import assert from 'node:assert/strict';
import { game } from '../src/core/session.js';
import { profile } from '../src/game/progression.js';
import { legendaryGear, legendarySet } from '../src/game/gear.js';
import { beginRun } from '../src/game/run.js';
import { poolForHero } from '../src/game/upgrades.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';
import { spellIndex } from '../src/game/spell-index.js';
import { spellPage } from '../src/ui/spellbook.js';

test('every selectable spell and rank has a readable page, including locked paths and talent spells', () => {
  for (const [id, heroes] of [
    ['mage', ['mage']],
    ['necromancer', ['gravecaller', 'hexbinder']],
  ]) {
    const entries = spellIndex(id);
    assert.equal(entries.length, id === 'mage' ? 18 : 14);
    assert.equal(new Set(entries.map((e) => e.name + e.school)).size, entries.length);
    for (const hero of heroes)
      for (const s of poolForHero(hero)) {
        assert.equal(entries.find((e) => e.name === s.name)?.levels.length, s.max, s.name);
      }
    for (const e of entries) {
      assert.ok(e.learn && e.role && e.icon != null);
      for (const [i, { slot }] of e.levels.entries()) {
        const html = spellPage(e, i + 1);
        assert.ok(html.includes(slot.text) && html.includes(e.learn));
        assert.doesNotMatch(html, /undefined|NaN|Infinity|\[object Object\]/);
      }
    }
  }
  const mage = spellIndex('mage');
  for (const name of [
    'Ash Altar',
    'Sacred Cedar',
    'Snow Dance',
    'Thorn Knot',
    'Winter Bell',
    'Veilstep',
    'Frost Dart',
    'Nature Dart',
    'Foxfire Dart',
  ])
    assert.ok(
      mage.some((e) => e.name === name),
      name,
    );
  assert.deepEqual(
    mage.filter((e) => e.healing).map((e) => e.name),
    ['Jade Tithe', 'Spirit Bloom', 'Sacred Cedar'],
  );
  assert.deepEqual(
    spellIndex('necromancer')
      .filter((e) => e.name === 'Soul Bolt')
      .map((e) => e.school),
    [4, 0],
  );
});

test('each rank matches action bar values with gear, active talents and character level', () => {
  profile.gear = legendaryGear();
  profile.shroud = legendaryGear(true);
  for (const hero of ['mage', 'gravecaller', 'hexbinder']) {
    profile.classId = hero === 'mage' ? 'mage' : 'necromancer';
    profile.ranks.fill(0);
    profile.soulRanks.fill(0);
    if (hero === 'mage') for (const i of [0, 2, 3, 14, 18, 20, 25, 26, 27]) profile.ranks[i] = 1;
    else {
      profile.soulRanks[hero === 'gravecaller' ? 0 : 6] = 2;
      profile.soulRanks[3] = 1;
    }
    beginRun(0);
    game.player.level = 12;
    game.player.max += 20;
    const entries = spellIndex(profile.classId, game);
    const pool = poolForHero(hero);
    for (let i = 1; i <= 5; i++) {
      for (const s of pool) game.player.spellRanks[s.name] = i <= s.max ? i : 0;
      for (const slot of spellbook(game)) {
        if (slot.control === 'jump') continue;
        const entry = entries.find(
          (e) => e.name === (slot.label ?? slot.name) && e.school === slot.school,
        );
        const preview = entry.levels[(slot.rank || 1) - 1];
        assert.equal(preview.slot.delay, slot.delay, entry.name);
        assert.equal(preview.slot.text, slot.text, entry.name);
        assert.deepEqual(preview.details, spellDetails(game, slot, null), entry.name);
      }
    }
  }
});

test('reading both classes preserves the paused game and never applies summon talents to curses', () => {
  profile.classId = 'necromancer';
  profile.soulRanks.fill(0);
  profile.soulRanks[0] = 2;
  profile.soulRanks[10] = 1;
  profile.shroud = legendaryGear(true);
  profile.shroud.worn = legendarySet(1, true);
  beginRun(0);
  game.player.spellRanks['Grave Guard'] = 3;
  const saved = JSON.stringify(profile),
    before = JSON.stringify(game);
  const pages = spellIndex('necromancer', game);
  const guard = pages.find((e) => e.name === 'Grave Guard');
  assert.equal(guard.rank, 3);
  assert.match(spellPage(guard, 3), /120% Minion Power/);
  const hex = pages.find((e) => e.name === 'Withering Hex');
  assert.ok(hex.locked);
  assert.match(spellPage(hex, 1), /Hexcraft/);
  assert.equal(hex.levels[0].slot.bonus, 10);
  assert.doesNotMatch(spellPage(hex, 1), /Minion Power|Raise Dead/);
  assert.ok(spellIndex('mage', game).every((e) => !e.rank));
  assert.equal(JSON.stringify(profile), saved);
  assert.equal(JSON.stringify(game), before);
});
