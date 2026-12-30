import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { profile } from '../src/game/progression.js';
import { beginRun } from '../src/game/run.js';
import { endless, masteryCap } from '../src/game/endless.js';
import { levelDraft, learnSpell, poolForHero, startingRanks, spellLimit } from '../src/game/upgrades.js';

function setup(region = 0) {
  profile.classId = 'ranger';
  profile.trailRanks.fill(0);
  changeMode('play');
  beginRun(region);
  return game.player;
}
test('rerolls show unseen skills first for every class and both Necromancer paths', () => {
  for (const id of ['mage', 'ranger', 'necromancer', 'hexbinder', 'gravecaller']) {
    const pool = poolForHero(id);
    const player = { spellRanks: startingRanks([], id) };
    const run = { player, rerolls: 2 };
    const draft = levelDraft(run);
    const offered = new Set(draft.choices);
    for (const left of [1, 0]) {
      const before = draft.choices;
      assert.ok(draft.reroll());
      assert.equal(run.rerolls, left);
      assert.equal(draft.choices.length, 3);
      assert.equal(new Set(draft.choices).size, 3);
      for (const s of draft.choices) {
        assert.ok(pool.includes(s));
        assert.ok(!before.includes(s));
        offered.add(s);
      }
      assert.equal(offered.size, Math.min(pool.length, (3 - left) * 3));
    }
    const last = draft.choices;
    assert.equal(draft.reroll(), false);
    assert.equal(draft.choices, last);
  }
});
test('two rerolls are shared between levels, then reset on a fresh run', () => {
  const p = setup();
  assert.equal(game.rerolls, 2);
  const first = levelDraft(game);
  assert.ok(first.reroll());
  assert.ok(learnSpell(p, first.choices[0]));
  p.level++;
  const state = structuredClone(p);
  const second = levelDraft(game);
  assert.ok(second.reroll());
  assert.deepEqual(p, state);
  assert.equal(game.rerolls, 0);
  assert.equal(levelDraft(game).canReroll, false);
  assert.equal(levelDraft(game).reroll(), false);
  setup();
  assert.equal(game.rerolls, 2);
});
test('a full bar shows only upgrades, keeps the fewest repeats possible and never wastes a charge', () => {
  const p = setup();
  const slots = poolForHero('ranger').slice(0, spellLimit);
  for (const s of slots) p.spellRanks[s.name] = 1;
  const draft = levelDraft(game);
  const before = draft.choices;
  assert.ok(draft.reroll());
  assert.deepEqual(new Set([...before, ...draft.choices]), new Set(slots));
  p.spellRanks[slots[0].name] = slots[0].max;
  p.spellRanks[slots[1].name] = slots[1].max;
  const narrow = levelDraft(game);
  assert.deepEqual(new Set(narrow.choices), new Set(slots.slice(2)));
  assert.equal(narrow.reroll(), false);
  assert.equal(game.rerolls, 1);
  for (const s of slots) p.spellRanks[s.name] = s.max;
  assert.equal(levelDraft(game).choices.length, 0);
  assert.equal(levelDraft(game).reroll(), false);
});
test('Endless mastery draws use the same reroll budget and skip capped spells', () => {
  const p = setup(endless);
  assert.ok(levelDraft(game).reroll());
  const slots = poolForHero(game.hero).slice(0, spellLimit);
  for (const s of slots) p.spellRanks[s.name] = s.max;
  p.mastery[slots[0].name] = masteryCap;
  const draft = levelDraft(game);
  assert.ok(draft.mastery);
  const before = draft.choices;
  assert.ok(draft.reroll());
  assert.deepEqual(new Set([...before, ...draft.choices]), new Set(slots.slice(1)));
  assert.equal(game.rerolls, 0);
  assert.equal(levelDraft(game).canReroll, false);
});
