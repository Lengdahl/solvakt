import test from 'node:test';
import assert from 'node:assert/strict';
import { legendaryGear, legendarySet, readGear, gearStats } from '../src/game/gear.js';

function setup(t, data = {}, admin = false) {
  let stored = JSON.stringify(data);
  const localStorage = {
    getItem: () => stored,
    setItem(key, value) {
      assert.equal(key, 'solvakt.progress.v1');
      stored = value;
    },
  };
  for (const [key, value] of Object.entries({
    localStorage,
    location: { search: admin ? '?admin=1' : '' },
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else delete globalThis[key];
    });
  }
  return () => JSON.parse(stored);
}

const ranks = (values) => Object.assign(Array(33).fill(0), values);

test('a saved tree survives reloading and leaves extra earned points and equipment alone', async (t) => {
  const stored = setup(t, { earned: 4, gear: legendaryGear(), clears: [true] });
  const p = await import('../src/game/progression.js?build');
  const list = p.loadoutsFor('talents');
  assert.deepEqual(list.entries, []);
  for (const i of [0, 0, 9]) assert.ok(p.spend(i));
  assert.equal(list.save('  Fire   pact  '), undefined);
  assert.equal(list.entries[0].name, 'Fire pact');
  assert.ok(p.spend(1));
  assert.equal(list.matches(list.entries[0]), false);
  p.refundAll();
  const next = await import('../src/game/progression.js?buildReload');
  next.profile.earned = 8;
  const saved = next.loadoutsFor('talents');
  assert.ok(saved.apply(saved.entries[0]));
  assert.equal(next.freePoints(), 5);
  assert.equal(next.profile.clears[0], true);
  assert.deepEqual(stored().ranks, ranks({ 0: 2, 9: 1 }));
  assert.deepEqual(stored().gear, legendaryGear());
  next.spend(1);
  assert.equal(saved.entries[0].values[1], 0);
});

test('Summoning and Curses can be swapped directly without touching the Mage', async (t) => {
  setup(t, { earned: 6, ranks: [1], shroud: legendaryGear(true) });
  const p = await import('../src/game/progression.js?paths');
  const mage = p.loadoutsFor('talents');
  mage.save('Raid');
  p.profile.classId = 'necromancer';
  const necro = p.loadoutsFor('talents');
  assert.deepEqual(necro.entries, []);
  for (const i of [0, 0, 9, 3]) assert.ok(p.spend(i));
  necro.save('Raid');
  const undo = p.refundAll();
  for (const i of [6, 21]) assert.ok(p.spend(i));
  necro.save('Hex');
  assert.equal(p.profile.hero, 'hexbinder');
  assert.ok(necro.apply(necro.entries[0]));
  assert.equal(p.profile.hero, 'gravecaller');
  assert.equal(p.freePoints(), 2);
  assert.equal(p.combatLoadout().soul.count, 1);
  assert.ok(necro.apply(necro.entries[1]));
  undo();
  assert.equal(p.profile.hero, 'hexbinder');
  assert.equal(p.freePoints(), 4);
  assert.equal(necro.apply(mage.entries[0]), false);
  assert.deepEqual(p.profile.ranks, ranks({ 0: 1 }));
  assert.deepEqual(p.profile.shroud, legendaryGear(true));
  const next = await import('../src/game/progression.js?pathsReload');
  assert.equal(next.profile.hero, 'hexbinder');
  assert.equal(next.loadoutsFor('talents').entries.length, 2);
  next.profile.classId = 'mage';
  assert.equal(next.loadoutsFor('talents').entries.length, 1);
});

test('gear restores six independent slots including empties and never changes drops or talents', async (t) => {
  const gear = legendaryGear();
  gear.unseen = [gear.owned[1]];
  const stored = setup(t, { gear, ranks: [1], shroud: legendaryGear(true) });
  const p = await import('../src/game/progression.js?equip');
  const outfits = p.loadoutsFor('gear');
  outfits.save('Mixed');
  const frost = legendarySet(1);
  for (const id of frost) if (!p.activeGear().worn.includes(id)) p.toggleGear(id);
  p.toggleGear(frost[4]);
  outfits.save('Ice');
  assert.ok(outfits.apply(outfits.entries[0]));
  assert.deepEqual(stored().gear, gear);
  const next = await import('../src/game/progression.js?equipReload');
  const saved = next.loadoutsFor('gear');
  assert.ok(saved.apply(saved.entries[1]));
  frost[4] = null;
  assert.deepEqual(next.activeGear().worn, frost);
  assert.equal(next.combatLoadout().staff.label, 'Frost Dart');
  assert.deepEqual(next.combatLoadout().gear, gearStats({ worn: frost }));
  assert.deepEqual(stored().gear, { ...gear, worn: frost });
  assert.deepEqual(next.activeRanks(), ranks({ 0: 1 }));
  next.profile.classId = 'necromancer';
  assert.deepEqual(next.loadoutsFor('gear').entries, []);
  assert.deepEqual(next.activeGear(), legendaryGear(true));
});

test('save, update, rename, delete and invalid names never change the active build', async (t) => {
  const stored = setup(t, { earned: 2 });
  const p = await import('../src/game/progression.js?edits');
  const list = p.loadoutsFor('talents');
  assert.ok(list.save('  '));
  assert.ok(list.save('X'.repeat(29)));
  list.save('One');
  assert.ok(list.save('one '));
  p.spend(0);
  list.save('Two');
  const [a, b] = list.entries;
  assert.equal(list.entries.length, 2);
  assert.ok(list.rename(a, ' TWO'));
  assert.equal(a.name, 'One');
  assert.equal(list.rename(a, '<Flame>'), undefined);
  list.update(a);
  p.spend(0);
  assert.deepEqual(a.values, ranks({ 0: 1 }));
  list.remove(b);
  list.remove(b);
  assert.deepEqual(stored().loadouts.mage.talents, [{ name: '<Flame>', values: ranks({ 0: 1 }) }]);
  assert.equal(list.apply(b), false);
  assert.equal(p.activeRanks()[0], 2);
  assert.equal(p.freePoints(), 0);
});

test('malformed saves, locked talents, invalid paths, wrong slots and unowned gear are rejected as a whole', async (t) => {
  const weapon = legendarySet(0)[0];
  const worn = [weapon, null, null, null, null, null];
  const invalid = [
    [1],
    ranks({ 0: -1 }),
    ranks({ 0: 0.5 }),
    ranks({ 0: 3 }),
    ranks({ 0: 2, 3: 2, 6: 2 }),
    ranks({ 1: 1 }),
    ranks({ 0: 1, 1: 1, 2: 1, 12: 1, 14: 1 }),
    ranks({ 0: 1, 1: 1, 10: 1, 12: 1, 13: 1 }),
  ];
  const entries = (rows) => rows.map((values, i) => ({ name: 'Save ' + i, values }));
  const gear = readGear({ owned: [weapon], worn });
  const stored = setup(t, {
    earned: 5,
    gear,
    loadouts: {
      mage: {
        talents: [null, ...entries(invalid), { name: 'Valid', values: ranks({ 0: 1 }) }],
        gear: entries([
          worn,
          [weapon],
          ['missing', ...worn.slice(1)],
          [null, weapon, null, null, null, null],
          legendarySet(1),
        ]),
      },
      necromancer: { talents: entries([ranks({ 0: 1, 6: 1 })]), gear: 'bad' },
    },
  });
  const p = await import('../src/game/progression.js?invalid');
  assert.equal(stored().loadouts.mage.talents.length, 1);
  assert.equal(stored().loadouts.mage.gear.length, 1);
  assert.deepEqual(stored().loadouts.necromancer, { talents: [], gear: [] });
  const outfits = p.loadoutsFor('gear');
  outfits.entries[0].values[2] = legendarySet(0)[2];
  assert.equal(outfits.apply(outfits.entries[0]), false);
  assert.deepEqual(p.activeGear(), gear);
  const list = p.loadoutsFor('talents');
  list.entries[0].values[3] = 9;
  assert.equal(list.apply(list.entries[0]), false);
  assert.equal(p.freePoints(), 5);
});

test('a saved inherited Legendary follows the matching Hollow King upgrade', async (t) => {
  const old = legendarySet(1)[0],
    upgrade = legendarySet(1, true)[0];
  setup(t, { classId: 'necromancer', shroud: { owned: [old], worn: [old] } });
  const p = await import('../src/game/progression.js?relic');
  p.loadoutsFor('gear').save('Legion');
  p.profile.shroud = readGear({ owned: [upgrade] }, true);
  const outfits = p.loadoutsFor('gear');
  assert.ok(outfits.apply(outfits.entries[0]));
  assert.equal(p.activeGear().worn[0], upgrade);
  assert.deepEqual(p.activeGear().owned, [upgrade]);
});

test('admin loadouts are local to the test session and do not replace regular saves', async (t) => {
  const data = {
    earned: 4,
    loadouts: { mage: { talents: [{ name: 'Mine', values: ranks({ 0: 1 }) }] } },
  };
  const stored = setup(t, data, true);
  const p = await import('../src/game/progression.js?testLoadouts');
  assert.equal(p.loadoutsFor('talents').entries.length, 0);
  p.spend(0);
  p.loadoutsFor('talents').save('Test');
  const gear = p.loadoutsFor('gear');
  gear.save('Admin');
  p.toggleGear(p.activeGear().worn[0]);
  assert.ok(gear.apply(gear.entries[0]));
  assert.deepEqual(stored(), data);
  const next = await import('../src/game/progression.js?testReload');
  assert.deepEqual(next.profile.loadouts.mage, { gear: [], talents: [] });
});
