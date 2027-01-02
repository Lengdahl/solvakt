import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { beginRun } from '../src/game/run.js';
import {
  profile,
  spend,
  activeGear,
  loadoutsFor,
  refundAll,
  combatLoadout,
} from '../src/game/progression.js';
import { steelSkills, vanguardTree, amberHP } from '../src/game/vanguard.js';
import { hurt, damageFor } from '../src/game/combat.js';
import { updateSteel, swingSword } from '../src/game/vanguard-combat.js';
import { nova } from '../src/game/spells.js';
import { tick } from '../src/game/simulation.js';
import {
  legendaryGear,
  legendarySet,
  readGear,
  itemOf,
  staffSpell,
  rollLoot,
  titanLoot,
  milestoneLoot,
  heal,
} from '../src/game/gear.js';
import { levelDraft, learnSpell, learnedSpells } from '../src/game/upgrades.js';
import { evolve, evolutions } from '../src/game/evolutions.js';
import { spellbook, spellDetails } from '../src/game/spellbook.js';
import { spellIndex } from '../src/game/spell-index.js';
import { spellPage } from '../src/ui/spellbook.js';
import { tipContent } from '../src/ui/action-bar.js';
import { damageReport } from '../src/ui/damage-report.js';
import { magePose } from '../src/render/animation.js';
import { finale, orrery, riftfall } from '../src/game/constants.js';
import { endless } from '../src/game/endless.js';

function setup(gear = readGear(), ranks = []) {
  changeMode('play');
  profile.classId = 'vanguard';
  profile.earned = 18;
  profile.armory = gear;
  profile.steelRanks.fill(0);
  for (const id of ranks) assert.ok(spend(id), id);
  beginRun(0);
  game.foes = [];
  return game.player;
}
function foe(x, z = 0, type = 0) {
  const f = { x, z, hp: 5000, max: 5000, s: 1, type };
  game.foes.push(f);
  return f;
}
const strike = () => {
  game.player.cd = 0;
  swingSword(0.01);
};
test('Rally caps the entire combo and cannot scale with packs or overkill', () => {
  for (const count of [1, 4, 10]) {
    const p = setup();
    assert.equal(p.hp, 120);
    const primary = foe(1);
    for (let i = 1; i < count; i++) foe(1 + i / 10);
    hurt(30);
    assert.equal(amberHP(game), 12);
    for (const expected of [94, 98, 102]) {
      strike();
      assert.equal(p.hp, expected);
    }
    assert.equal(primary.hp, 5000 - 17 - 17 - 26);
    strike();
    assert.equal(p.hp, 102);
    assert.equal(amberHP(game), 0);
    assert.equal(game.healing.Rally, 12);
    assert.ok(Math.abs(game.damage[staffSpell] - 77 * (1 + 0.6 * Math.min(3, count - 1))) < 1e-6);
    assert.match(damageReport(game), /Rally/);
  }
});
test('separate wounds, healing bonuses, missed, locked and lethal hits', () => {
  const p = setup();
  game.gear.bonus[3] = 100;
  hurt(30);
  strike();
  assert.equal(p.hp, 90);
  const target = foe(1);
  target.hpFloor = target.hp;
  strike();
  assert.equal(p.hp, 90);
  target.hpFloor = 0;
  game.boss = { healLockUntil: 1 };
  strike();
  assert.equal(p.hp, 90);
  game.time = 1;
  p.immune = 0;
  hurt(20);
  strike();
  assert.equal(p.hp, 78);
  game.time = 4;
  updateSteel(0.1);
  assert.equal(amberHP(game), 8);
  strike();
  assert.equal(p.hp, 86);
  p.immune = 0;
  hurt(30);
  heal(game, 100);
  assert.equal(p.hp, 120);
  assert.equal(amberHP(game), 0);
  p.immune = 0;
  hurt(130);
  strike();
  assert.equal(p.hp, 0);
});
test('Counterguard mitigates one direct hit, counters and respects its timing and cooldown', () => {
  const p = setup(),
    f = foe(1);
  nova();
  assert.equal(p.novaCD, 8);
  game.time = 0.74;
  assert.equal(hurt(30), 8);
  assert.equal(amberHP(game), 3);
  updateSteel(0.01);
  assert.equal(f.hp, 4968);
  assert.equal(f.frozen, 0.5);
  p.immune = 0;
  assert.equal(hurt(30), 30);
  game.time = 2;
  nova();
  assert.equal(p.guardUntil, 0);
  p.novaCD = 0;
  nova();
  game.time = 2.76;
  p.immune = 0;
  assert.equal(hurt(30), 30);
});
test('ground damage and broken rings bypass both defenses, kite objective accepts guard', () => {
  const p = setup(),
    f = foe(3);
  f.trial = { kind: 'freeze' };
  nova();
  assert.ok(f.trial.interrupted);
  assert.equal(hurt(30, { hazard: true }), 30);
  assert.equal(amberHP(game), 0);
  assert.equal(hurt(0, { minimum: 32 }), 32);
  assert.equal(amberHP(game), 0);
  updateSteel(0.1);
  assert.equal(f.hp, 5000);
});
test('throw prefers bosses, hits a flying Titan and never delays a melee swing or heals', () => {
  const p = setup();
  hurt(30);
  const a = foe(6),
    b = foe(9, 0, 3);
  b.flight = {};
  strike();
  assert.equal(b.hp, 4988);
  assert.equal(a.hp, 5000);
  assert.equal(p.hp, 90);
  swingSword(0.3);
  assert.equal(b.hp, 4988);
  a.x = 1;
  swingSword(0.01);
  assert.equal(a.hp, 4983);
  assert.equal(p.hp, 94);
  b.wardens = [a];
  game.time += 1.5;
  a.x = 6;
  swingSword(1.5);
  assert.equal(b.hp, 4988);
  assert.equal(a.hp, 4971);
});
test('33 working talent nodes, three starting choices, five slots, rerolls and saved builds', () => {
  const ranks = [0, 9, 3, 15, 6, 21];
  const p = setup(legendaryGear('vanguard'), ranks);
  assert.deepEqual(vanguardTree.paths, ['Onslaught', 'Bulwark', 'Pursuit']);
  assert.equal(vanguardTree.talents.length, 33);
  assert.equal(new Set(vanguardTree.icons).size, 33);
  assert.equal(p.max, 255);
  assert.equal(game.stats[0], 0);
  assert.equal(learnedSpells(p.spellRanks).length, 3);
  const draft = levelDraft(game);
  assert.ok(draft.reroll());
  assert.ok(draft.reroll());
  assert.equal(draft.reroll(), false);
  for (const s of steelSkills.filter((s) => !p.spellRanks[s.name])) learnSpell(p, s);
  assert.equal(learnedSpells(p.spellRanks).length, 5);
  const book = loadoutsFor('talents');
  book.save('Blade');
  refundAll();
  assert.ok(book.apply(book.entries[0]));
  assert.equal(profile.steelRanks[21], 1);
  const gear = loadoutsFor('gear');
  gear.save('Heavy');
  activeGear().worn.fill(null);
  assert.ok(gear.apply(gear.entries[0]));
  assert.equal(activeGear().worn.filter(Boolean).length, 6);
});
test('gear is separate, all loot sources recognize Vanguard and weapons set damage school', () => {
  const kit = legendaryGear('vanguard');
  assert.equal(kit.owned.length, 24);
  for (const other of [false, true, 'ranger']) assert.equal(readGear(kit, other).owned.length, 0);
  const gear = readGear();
  setup(gear);
  for (const drop of [
    rollLoot(gear, 0, 0, Math.random, 'vanguard'),
    ...titanLoot(gear, Math.random, 'vanguard'),
    milestoneLoot(gear, 'vanguard'),
  ])
    assert.ok(itemOf(drop.id).vanguard);
  for (let i = 0; i < 4; i++) {
    kit.worn = legendarySet(i, 'vanguard');
    setup(kit);
    assert.equal(game.staff.school, i === 3 ? 0 : i);
    assert.equal(Object.keys(game.powers).length, 6);
    for (const name of [staffSpell, 'Shield Toss', 'Counterguard'])
      assert.equal(damageFor(game, 20, name), i === 3 ? 20 : 50);
  }
  assert.equal(combatLoadout('mage').health, 100);
});
test('every skill and evolution can cast, report damage or utility and render its tooltips', () => {
  for (const skill of steelSkills)
    for (let branch = 0; branch < 2; branch++) {
      const p = setup(legendaryGear('vanguard'));
      p.hp = 70;
      p.moving = true;
      const f = foe(2),
        h = foe(2.6);
      for (let rank = 1; rank <= 4; rank++) assert.ok(learnSpell(p, skill));
      assert.equal(evolutions[skill.name].length, 2);
      assert.ok(evolve(p, skill, branch));
      updateSteel(0.2);
      const entry = spellbook(game).find((s) => s.name === skill.name);
      assert.equal(entry.remaining(), entry.delay);
      assert.doesNotMatch(tipContent(game, entry), /NaN|undefined/);
      if (skill.damaging) {
        assert.ok(f.hp < 5000);
        const normal = spellDetails(game, entry, null).normal;
        assert.ok(Math.abs(5000 - f.hp - normal * (entry.extra ? 2 : 1)) < 0.001);
        if (entry.pierce) assert.ok(h.hp < 5000);
      } else if (entry.speed) assert.ok(p.windUntil > 0);
      else assert.ok(p.hp > 70);
    }
  const entries = spellIndex('vanguard', game);
  for (const entry of entries)
    for (let i = 1; i <= entry.levels.length; i++)
      assert.doesNotMatch(spellPage(entry, i), /NaN|undefined|Winter Bell/);
  assert.equal(entries.find((e) => e.name === 'Sunsteel Combo').levels[0].details.normal, 17);
});
test('island, Endless and all challenges start with valid posed meshes and ability bars', () => {
  for (const id of [0, 1, 2, 3, finale, orrery, riftfall, endless]) {
    setup(legendaryGear('vanguard'), [0, 9, 3, 15, 6, 21]);
    beginRun(id);
    if (game.region === finale) assert.equal(learnedSpells(game.player.spellRanks).length, 5);
    for (let i = 0; i < 120; i++) tick(1 / 60);
    const pose = magePose(game);
    assert.ok(pose.m.vanguard);
    assert.ok(pose.m.p.every((v, i) => pose.vertex(v, i).every(Number.isFinite)));
    for (const entry of spellbook(game)) {
      assert.ok(Number.isFinite(entry.remaining()));
      assert.doesNotMatch(tipContent(game, entry), /NaN|undefined|Winter Bell/);
    }
  }
});

test('normal Vanguard progression and both loadouts round-trip through a save', async (t) => {
  setup(legendaryGear('vanguard'), [0, 9, 3, 15]);
  const saved = JSON.stringify(profile);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => saved, setItem: () => {} },
  });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  });
  const next = await import('../src/game/progression.js?reloadVanguard');
  assert.equal(next.profile.classId, 'vanguard');
  assert.deepEqual(next.activeGear().worn, activeGear().worn);
  assert.deepEqual(next.activeRanks(), profile.steelRanks);
  assert.deepEqual(next.profile.loadouts.vanguard, profile.loadouts.vanguard);
  assert.equal(next.profile.gear.owned.length, 0);
});
