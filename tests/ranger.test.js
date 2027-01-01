import test from 'node:test';
import assert from 'node:assert/strict';
import { changeMode, game } from '../src/core/session.js';
import { profile, buildStats, activeGear } from '../src/game/progression.js';
import {
  legendaryGear,
  readGear,
  staffSpell,
  rollLoot,
  titanLoot,
  itemOf,
  staffAttack,
  legendarySet,
} from '../src/game/gear.js';
import { spellIndex } from '../src/game/spell-index.js';
import { bowPreview, formatValue, spellbook, spellDetails } from '../src/game/spellbook.js';
import { itemInfo } from '../src/ui/gear-art.js';
import { tipContent } from '../src/ui/action-bar.js';
import { damageRows } from '../src/ui/damage-report.js';
import { learnSpell, learnedSpells, spellChoices, duelRanks } from '../src/game/upgrades.js';
import { evolve, evolution } from '../src/game/evolutions.js';
import { rangerTree, trailSkills, trailValues, bowStats } from '../src/game/ranger.js';
import { beginRun } from '../src/game/run.js';
import { autoAttack, updateShots } from '../src/game/projectiles.js';
import { updateRanger } from '../src/game/ranger-combat.js';
import { damageFor, hurt } from '../src/game/combat.js';
import { nova } from '../src/game/spells.js';
import { magePose } from '../src/render/animation.js';
import { tick } from '../src/game/simulation.js';
import { finale, orrery } from '../src/game/constants.js';
import { endless } from '../src/game/endless.js';

function setup(ids = [], region = 0, kit = readGear(null, 'ranger')) {
  profile.classId = 'ranger';
  profile.quiver = kit;
  profile.trailRanks.fill(0);
  for (const id of ids) profile.trailRanks[id] = 1;
  changeMode('play');
  beginRun(region);
  game.spawn = Infinity;
  return game.player;
}
function target(z, hp = 10000) {
  const f = game.foes[0];
  Object.assign(f, { x: 0, z, max: hp, hp, speed: 0, attack: Infinity });
  game.foes = [f];
  return f;
}
test('an older save can mix all three paths and save Ranger talents and equipment independently', async (t) => {
  let data = JSON.stringify({
    classId: 'mage',
    earned: 18,
    ranks: [1],
    soulRanks: [1],
    clears: [true, true, true, true, true],
    ascensions: [{ best: 3, claimed: { mage: [2, 3] } }],
  });
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => data,
      setItem(_, v) {
        data = v;
      },
    },
  });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  });
  const m = await import('../src/game/progression.js?beforeRanger');
  m.profile.classId = 'ranger';
  assert.equal(m.unlockedTier(0), 4);
  assert.equal(m.chestClaimed(0, 2), false);
  assert.equal(m.freePoints(), 18);
  for (const id of [0, 9, 3, 15, 6, 21]) assert.equal(m.spend(id), true);
  assert.equal(m.freePoints(), 12);
  m.profile.quiver = legendaryGear('ranger');
  m.loadoutsFor('talents').save('Forest');
  m.loadoutsFor('gear').save('Wind');
  m.refundAll();
  m.profile.quiver.worn.fill(null);
  m.saveProgress();
  const next = await import('../src/game/progression.js?afterRanger');
  assert.equal(next.profile.hero, 'ranger');
  for (const kind of ['talents', 'gear']) {
    const book = next.loadoutsFor(kind);
    assert.equal(book.entries.length, 1);
    assert.equal(book.apply(book.entries[0]), true);
  }
  assert.equal(next.freePoints(), 12);
  assert.deepEqual(next.activeGear().worn, legendarySet(null, 'ranger'));
  assert.equal(next.profile.ranks[0], 1);
  assert.equal(next.profile.soulRanks[0], 1);
  assert.deepEqual(next.profile.ascensions[0].claimed.mage, [2, 3]);
  assert.equal(next.profile.gear.owned.length, 0);
  assert.equal(next.profile.shroud.owned.length, 0);
});
test('three starting skills occupy real slots and duels and drafts respect the five skill limit', () => {
  const p = setup([0, 9, 3, 15, 6, 21]);
  assert.deepEqual(
    learnedSpells(p.spellRanks).map((s) => s.name),
    ['Comet Shaft', 'Duskfang', 'Thistle Mine'],
  );
  assert.equal(game.stats[0], 0);
  assert.equal(game.stats[9], 0);
  assert.equal(p.max, 115);
  for (const s of trailSkills.slice(3, 5)) assert.ok(learnSpell(p, s));
  assert.equal(learnSpell(p, trailSkills[5]), false);
  assert.ok(spellChoices(p.spellRanks).every((s) => p.spellRanks[s.name]));
  assert.equal(
    learnedSpells(duelRanks(game.stats, ['Sleetfall', 'Flint Fan', 'Sunfalcon'], 'ranger')).length,
    5,
  );
  assert.equal(buildStats('mage').ranger, undefined);
});
test('arrows lock onto the strongest target at range, with independent critical and echo damage', () => {
  const p = setup([0, 1, 2, 10, 14, 27]);
  const f = target(-13);
  const near = { ...f, hp: 500, z: -2 };
  game.foes.push(near);
  const stats = bowStats(game.ranger, p);
  assert.equal(stats.range, 14.5);
  assert.equal(stats.crit, 18);
  p.casts = 3;
  p.cd = 0;
  autoAttack(0.01);
  assert.equal(game.shots.length, 3);
  let sum = 0;
  for (const [i, b] of game.shots.entries()) {
    assert.equal(b.target, f);
    assert.equal(b.power, stats.power * (i ? 0.7 : 1) * (b.critical ? 3 : 1));
    sum += b.power;
  }
  for (let n = 0; n < 45; n++) {
    game.time += 1 / 60;
    updateShots(1 / 60);
    game.shots = game.shots.filter((b) => b.life > 0);
  }
  assert.ok(Math.abs(game.damage[staffSpell] - sum) < 1e-6);
  assert.equal(near.hp, 500);
  assert.ok(damageRows(game).some((row) => row.name === 'Yew Arrow' && row.value === sum));
});

test('True Echo and Second String use separate power on the same attack and in the tooltip', () => {
  const p = setup([14, 28], 0, legendaryGear('ranger'));
  target(-4);
  p.casts = 11;
  p.cd = 0;
  autoAttack(1 / 60);
  assert.deepEqual(
    game.shots.map((b) => b.power / (b.critical ? 2 : 1)),
    [12, 12 * 1.1, 6],
  );
  const tip = tipContent(game, spellbook(game)[0]);
  assert.match(tip, /one extra arrow at 110% power/);
  assert.match(tip, /second arrow at 50% power/);
  assert.match(rangerTree.talents[28][1], /110% damage/);
});

test('Ranger spell damage per bite, wave and poison pulse increases at every rank', () => {
  for (const [name, expected] of [
    ['Duskfang', [16.8, 25.2, 33.6, 42]],
    ['Sleetfall', [17.25, 24.15, 31.05, 37.95]],
    ['Adder Kiss', [13.2, 19.8, 26.4, 33]],
  ]) {
    assert.deepEqual(
      [1, 2, 3, 4].map((rank) => trailValues(name, rank).power),
      expected,
      name,
    );
  }
});

// Mixed armor grants +7% Fire, +11% Frost and +16% Nature. Only the matching
// bonus should stack with the bow on normal, Echo String and Second String shots.
for (const [roll, element, label, bonus] of [
  [0, 'Fire', 'Cinder Arrow', 32],
  [1, 'Frost', 'Rime Arrow', 36],
  [2, 'Nature', 'Yew Arrow', 41],
  [3, 'Nature', 'Yew Arrow', 16],
  [null, 'Nature', 'Yew Arrow', 16],
]) {
  const weapon = roll == null ? null : legendarySet(roll, 'ranger')[0];
  test((itemOf(weapon)?.name ?? 'Empty bow slot') + ' matches gear preview, hits and results', () => {
    const worn = [weapon, 'r-0-0-0-0-0', 'r-0-1-2-1-1', 'r-0-2-4-2-2'];
    const p = setup([0, 14], 0, readGear({ owned: worn, worn }, 'ranger'));
    const f = target(-4);
    const expected = 12 * 1.12 * (1 + bonus / 100);
    const previous = [legendarySet(roll === 0 ? 1 : 0, 'ranger')[0], ...worn.slice(1)];
    const preview = bowPreview(weapon, Object.freeze(previous), profile.trailRanks);
    assert.equal(preview.normal, expected);
    if (weapon) {
      const card = itemInfo(itemOf(weapon), preview);
      assert.ok(card.includes(`${formatValue(expected)} ${element} damage per arrow`));
    }
    const slot = spellbook(game)[0];
    assert.equal(slot.label, label);
    assert.equal(slot.icon, preview.icon);
    assert.equal(spellDetails(game, slot, null).normal, expected);
    const tip = tipContent(game, slot);
    assert.ok(tip.includes(`Deal ${element} damage`));
    assert.ok(tip.includes(`+${bonus}% ${element} gear`));
    p.casts = 11;
    p.cd = 0;
    autoAttack(1 / 60);
    assert.equal(game.shots.length, weapon ? 3 : 2);
    const total = game.shots.reduce(
      (sum, shot, i) => sum + expected * [1, 0.7, 0.5][i] * (shot.critical ? 2 : 1),
      0,
    );
    for (let frame = 0; frame < 60 && game.shots.length; frame++) {
      game.time += 1 / 60;
      updateShots(1 / 60);
      game.shots = game.shots.filter((shot) => shot.life > 0);
    }
    assert.ok(Math.abs(f.max - f.hp - total) < 1e-8);
    assert.ok(Math.abs(damageRows(game).find((row) => row.name === label).value - total) < 1e-8);
  });
}

test('Briarburst interrupts the kite, roots and marks only enemies inside its radius', () => {
  const p = setup([24, 26, 31]);
  const f = target(-6);
  const outside = { ...f, z: -7 };
  game.foes.push(outside);
  f.trial = { kind: 'freeze' };
  p.dashCD = 2;
  nova();
  assert.equal(f.trial.interrupted, true);
  assert.equal(f.root, 1.8);
  assert.equal(f.markUntil, 5);
  assert.equal(p.dashCD, 0);
  assert.equal(outside.hp, outside.max);
  delete f.trial;
  assert.equal(damageFor(game, 100, 'Duskfang', f), 130);
  assert.equal(damageFor(game, 100, 'Duskfang', outside), 100);
  game.time = 5;
  assert.equal(damageFor(game, 100, 'Duskfang', f), 100);
});
test('each of the 18 evolution options runs in combat and has a matching tooltip and report', () => {
  const names = new Set();
  for (const s of trailSkills)
    for (const path of [0, 1]) {
      const p = setup();
      target(-3.5);
      p.hp = 45;
      p.moving = true;
      p.cd = Infinity;
      p.spellRanks[s.name] = s.max;
      assert.ok(evolve(p, s, path));
      names.add(evolution(p, s.name).name);
      for (let i = 0; i < 380; i++) {
        game.time += 1 / 60;
        game.spells = game.spells.filter((e) => game.time - e.start < e.duration);
        updateRanger(1 / 60);
      }
      const slot = spellbook(game).find((x) => x.name === s.name);
      assert.equal(slot.evolution.name, evolution(p, s.name).name);
      assert.doesNotMatch(tipContent(game, slot), /undefined|NaN|Winter Bell|Grave Chill/);
      const row = damageRows(game).find((row) => row.name === s.name);
      if (s.damaging) assert.ok(row.value > 0, s.name);
      if (s.name === 'Fern Balm') assert.equal(row.healing, path === 0 ? 36 : 30);
      if (s.name === 'Gale Skates') assert.equal(p.windSpeed, 46);
      if (s.name === 'Duskfang') assert.equal(game.wolves.length, path === 0 ? 2 : 1);
      if (s.name === 'Sunfalcon') assert.ok(Number.isFinite(game.bird.y));
    }
  assert.equal(names.size, 18);
});
test('the spellbook stays unbuffed with legendary gear and shows all three bow variants', () => {
  const p = setup([0, 1, 3, 9, 15, 21], 0, legendaryGear('ranger'));
  assert.equal(game.staff.label, 'Cinder Arrow');
  assert.equal(activeGear().owned.length, 24);
  assert.equal(Object.keys(game.powers).length, 6);
  const list = spellIndex('ranger', game);
  assert.equal(list.length, 14);
  for (const name of ['Cinder Arrow', 'Rime Arrow', 'Yew Arrow']) {
    const entry = list.find((e) => e.name === name);
    assert.equal(entry.levels[0].details.normal, 12);
    assert.equal(entry.equipped, name === 'Cinder Arrow');
  }
  assert.ok(spellDetails(game, spellbook(game)[0], null).normal > 12);
  assert.equal(list.find((e) => e.name === 'Duskfang').levels[0].details.normal, 16.8);
  assert.equal(spellbook(game).find((s) => s.name === 'Briarburst').delay, 6);
  hurt(10);
  assert.equal(p.hp, p.max);
  assert.equal(game.wardReady, 18);
  for (let i = 0; i < 4; i++)
    assert.equal(staffAttack({ worn: legendarySet(i, 'ranger') }, 'ranger').school, [0, 1, 2, 2][i]);
});
test('boss drops, admin gear and inventory migration cannot cross class boundaries', () => {
  const bag = readGear(null, 'ranger');
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const { id } = rollLoot(bag, i, j, () => 0.55, 'ranger');
      assert.equal(itemOf(id).ranger, true);
    }
  for (const { id } of titanLoot(bag, () => 0.12, 'ranger')) assert.ok(itemOf(id).ranger);
  assert.equal(readGear(bag, true).owned.length, 0);
  assert.equal(readGear(bag).owned.length, 0);
  assert.equal(readGear(legendaryGear(), 'ranger').owned.length, 0);
});
test('all islands, both challenge bosses and Endless animate the Ranger and companions', () => {
  assert.equal(rangerTree.talents.length, 33);
  for (const region of [0, 1, 2, 3, finale, orrery, endless]) {
    const p = setup([0, 9, 3, 15, 6, 21], region, legendaryGear('ranger'));
    p.spellRanks.Sunfalcon = 4;
    for (let i = 0; i < 72; i++) tick(1 / 60);
    assert.ok(game.wolves.length && game.bird);
    assert.ok(game.mage.ranger);
    const pose = magePose(game);
    assert.ok(pose.tip.every(Number.isFinite));
    assert.ok(spellbook(game).every((slot) => Number.isFinite(slot.remaining())));
  }
});

test('Sunfalcon still bursts on nearby enemies when an arrow kills its target during the dive', () => {
  const p = setup();
  const f = target(-4);
  const other = { ...f, hp: 500, x: 1 };
  game.foes.push(other);
  p.spellRanks.Sunfalcon = 1;
  p.cooldowns.Sunfalcon = 0;
  updateRanger(0.01);
  assert.equal(game.bird.dive.target, f);
  f.hp = 0;
  f.x = 50;
  game.time = 0.41;
  updateRanger(0.01);
  assert.equal(other.hp, 471);
  assert.equal(game.damage.Sunfalcon, 29);
  game.time = 0.55;
  updateRanger(0.01);
  assert.equal(other.hp, 471);
});

test('painted Ranger tips show critical damage, companion totals, healing and speed', () => {
  const p = setup([0, 4, 18, 30]);
  Object.assign(p.spellRanks, { Duskfang: 4, 'Fern Balm': 2, 'Gale Skates': 1, 'Adder Kiss': 4 });
  p.evolutions.Duskfang = 'trailA';
  p.evolutions['Adder Kiss'] = 'trailB';
  game.gear.bonus[2] = 25;
  game.gear.bonus[3] = 30;
  const slots = spellbook(game);
  const tip = (name) =>
    tipContent(
      game,
      slots.find((s) => s.name === name),
    );
  assert.match(tip(staffSpell), /16\.8<\/b> damage per arrow/);
  assert.match(tip(staffSpell), /33\.6<\/b> critical hit/);
  assert.match(tip('Duskfang'), /44\.1<\/b> damage per bite/);
  assert.match(tip('Duskfang'), /88\.2<\/b> both wolves/);
  assert.match(tip('Duskfang'), /1.5 HP per bite/);
  assert.match(tip('Duskfang'), /Wild Call/);
  assert.match(tip('Adder Kiss'), /288\.75<\/b> all 7 pulses/);
  assert.match(tip('Fern Balm'), /18<\/b> HP over 3s/);
  assert.match(tip('Gale Skates'), /28%<\/b> movement speed/);
  assert.doesNotMatch(tip('Gale Skates'), /damage/);
  for (const s of slots.filter((s) => s.ranger)) assert.match(tip(s.name), /paint rangerSpell/);
});

test('level-up previews apply gear and talents while the Ranger spellbook stays unbuffed', async () => {
  const { rangerOffer } = await import('../src/ui/ranger-metrics.js');
  const { spellPage } = await import('../src/ui/spellbook.js');
  const p = setup([4]);
  game.gear.bonus[2] = 25;
  const wolf = trailSkills.find((s) => s.name === 'Duskfang');
  assert.match(rangerOffer(game, wolf, 1), /23\.52 damage per bite/);
  assert.equal(p.spellRanks.Duskfang, 0);
  const index = spellIndex('ranger', game);
  const pages = index.filter((e) => e.name !== 'Veilstep');
  assert.equal(pages.length, 13);
  assert.equal(new Set(pages.map((e) => e.icon)).size, 13);
  for (const e of pages)
    for (let rank = 1; rank <= e.levels.length; rank++) {
      const html = spellPage(e, rank);
      assert.match(html, /paint rangerSpell/);
      assert.doesNotMatch(html, /undefined|NaN|Infinity|Wild Call|Nature gear|Healing · Healing/);
    }
  const page = spellPage(
    pages.find((e) => e.name === 'Duskfang'),
    1,
  );
  assert.match(page, /16\.8<\/strong>Base damage per bite/);
  assert.match(page, /Moon Whistle/);
  assert.doesNotMatch(page, /Longbow/);
  assert.doesNotMatch(page, /volley/);
});

test('all 33 Ranger talents use distinct painted icons with valid sprite coordinates', async () => {
  const { rangerIcon } = await import('../src/ui/ranger-art.js');
  const icons = rangerTree.icons.map(rangerIcon);
  assert.equal(icons.length, rangerTree.talents.length);
  assert.equal(new Set(icons).size, 33);
  for (const [i, html] of icons.entries()) {
    assert.match(html, /class="paint ranger(Spell|Talent)"/, rangerTree.talents[i][0]);
    assert.doesNotMatch(html, /<svg|undefined|NaN|position:-/);
    const [, x, y] = html.match(/background-position:([\d.]+)% ([\d.]+)%/);
    assert.ok(+x <= 100 && +y <= 100);
  }
  for (const [id, name] of [
    [9, 'Comet Shaft'],
    [15, 'Duskfang'],
    [21, 'Thistle Mine'],
  ])
    assert.equal(rangerTree.icons[id], trailSkills.find((s) => s.name === name).icon);
});

test('Ranger talent details compare ranks and show unmodified starting spell values', async () => {
  const { rangerTalentStats } = await import('../src/ui/ranger-metrics.js');
  for (const [id, [, , max]] of rangerTree.talents.entries()) {
    if (max !== 2) continue;
    assert.match(rangerTalentStats(id, 0), /^Next rank/);
    assert.match(rangerTalentStats(id, 1), /^Current .* · Next rank /);
    assert.doesNotMatch(rangerTalentStats(id, max), /Next|undefined|NaN/);
  }
  assert.match(rangerTalentStats(0, 1), /12%.*24%/);
  assert.match(rangerTalentStats(1, 1), /18% base crit chance.*26% base crit chance/);
  assert.match(rangerTalentStats(7, 1), /2.85s cooldown.*2.6s cooldown/);
  assert.match(rangerTalentStats(9, 0), /41 base damage per foe · 3.65s/);
  assert.match(rangerTalentStats(15, 1), /16\.8 base damage per bite · 1\.45s/);
  assert.match(rangerTalentStats(21, 0), /34 base damage per foe · 4.6s/);
});
