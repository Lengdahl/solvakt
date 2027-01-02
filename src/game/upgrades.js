import { steelSkills, vanguardGrants, vanguardSlots } from './vanguard.js';
import { trailSkills, trailGrants, trailSlots } from './ranger.js';
import { masteryCap } from './endless.js';
import { heroes, graveMagic, pathPact, soulPact, soulSpells } from './classes.js';
import { pick } from '../core/math.js';
import { lanceBonus, meteorText, spellPower, spellDelay, wildMagic } from './balance.js';
import { schools } from './gear.js';
import { iconOf, spellName, spellIds } from './progression.js';

export const spellLimit = 5;
export const rerollsPerRun = 2;
// Support spells have a school for the draft, without receiving a damage bonus.
const supportSchools = { Windstride: 1, 'Spirit Bloom': 2 };
const utility = {
  'Jade Tithe': 'Healing',
  'Spirit Bloom': 'Healing',
  Windstride: 'Mobility',
  'Rime Needle': 'Crowd Control',
  'Briar Snare': 'Crowd Control',
};

const pactEffects = [
  (n) => `Send a phoenix through enemies for ${n} damage`,
  (n) => `Drain nearby enemies for ${n} damage and heal up to 6 HP`,
  (n) => `Pierce enemies for ${n} damage and freeze them`,
];
function spell(name, icon, color, describe, max = 4, talent = null) {
  return {
    name,
    icon,
    color,
    describe,
    max,
    talent,
    school: schools[name] ?? supportSchools[name],
    role:
      utility[name] ?? (name === 'Glacial Lance' || name === 'Cinder Brand' ? 'Single Target' : 'AoE'),
    offensive: !utility[name],
    damaging: schools[name] != null,
  };
}
function wild(name, icon, color, text) {
  return spell(name, icon, color, (rank) => {
    const values = wildMagic[name](rank);
    return `${text(values)} every ${Number(values.delay.toFixed(2))}s.`;
  });
}

// The same entries drive selection, the pause menu and the damage report.
export const upgrades = [
  spell('Falling Sun', 2, '#ffb451', meteorText, 5),
  wild(
    'Windstride',
    21,
    '#81eaff',
    ({ speed, duration }) => `While moving, gain +${speed}% speed for ${duration}s`,
  ),
  ...spellIds.map((id, j) =>
    spell(
      spellName(id),
      iconOf(id),
      ['#ff965b', '#6decb2', '#81dbff'][j],
      (r) => `${pactEffects[j](spellPower(j, r))} every ${spellDelay(j, r)}s.`,
      4,
      id,
    ),
  ),
  wild(
    'Spirit Bloom',
    11,
    '#88ffa1',
    ({ percent, pulses }) => `When hurt, recover ${percent}% of max HP over ${pulses}s`,
  ),
  wild(
    'Cinder Brand',
    4,
    '#ff8156',
    ({ power, pulses }) => `Burn the toughest foe for ${pulses} hits of ${power} damage`,
  ),
  wild(
    'Glacial Lance',
    25,
    '#78dfff',
    ({ power }) => `Hit one foe for ${power} damage (+${lanceBonus}% vs frozen)`,
  ),
  wild(
    'Briar Snare',
    16,
    '#7df196',
    ({ power, hold }) => `Root a group for ${Number(hold.toFixed(1))}s and deal ${power} damage`,
  ),
];

const pools = { mage: upgrades, ranger: trailSkills, vanguard: steelSkills };
for (const [key, hero] of Object.entries(heroes)) {
  if (pools[key]) continue;
  const spells = [hero.starter, hero.secondary, ...soulSpells].filter(Boolean).map((name) => {
    const { icon, color, role, school, describe, values } = graveMagic[name];
    return {
      name,
      icon,
      color,
      role,
      school,
      max: 4,
      companion: name === hero.secondary,
      offensive: !['Soul Rend', 'Bone Prison', 'Mistwalk'].includes(name),
      damaging: name !== 'Mistwalk',
      signature: name === hero.starter,
      describe: (rank) => describe(values(rank)),
    };
  });
  pools[key] = spells;
}
export const poolForHero = (hero = 'mage') => pools[hero];
const poolForRanks = (ranks) =>
  Object.hasOwn(ranks, 'Iron Halo')
    ? pools.vanguard
    : Object.hasOwn(ranks, 'Duskfang')
      ? pools.ranger
      : Object.hasOwn(ranks, 'Grave Guard')
        ? pools.gravecaller
        : Object.hasOwn(ranks, 'Withering Hex')
          ? pools.hexbinder
          : Object.hasOwn(ranks, 'Soul Rend')
            ? pools.necromancer
            : upgrades;

const steelStart = Object.fromEntries(
  Object.entries(vanguardGrants).map(([id, name]) => [name, vanguardSlots[id]]),
);
const trailStart = Object.fromEntries(
  Object.entries(trailGrants).map(([id, name]) => [name, trailSlots[id]]),
);
export function startingRanks(stats, hero) {
  return Object.fromEntries(
    poolForHero(hero).map((s) => [
      s.name,
      hero === 'vanguard'
        ? stats[steelStart[s.name]] || 0
        : hero === 'ranger'
          ? stats[trailStart[s.name]] || 0
          : s.signature
            ? 1
            : s.name === 'Soul Rend'
              ? stats[soulPact] || 0
              : s.name === heroes[hero]?.secondary
                ? stats[pathPact] || 0
                : s.talent == null
                  ? 0
                  : (stats[s.talent] ?? 0),
    ]),
  );
}

// Pact spells reserve their usual slots. Fill the rest with the player's picks
// or a balanced default, without touching permanent talents or normal drafts.
export function duelRanks(stats, selection = [], hero = 'mage') {
  const ranks = startingRanks(stats, hero);
  const picks = new Set(learnedSpells(ranks).map((s) => s.name));
  for (const name of [
    ...selection,
    heroes[hero].secondary,
    'Sundering Thrust',
    'Iron Halo',
    'Shieldbound',
    'Crimson Standard',
    'Briar Salve',
    'Comet Shaft',
    'Duskfang',
    'Adder Kiss',
    'Sleetfall',
    'Fern Balm',
    'Marrow Spike',
    'Funeral Flame',
    'Soul Rend',
    'Bone Prison',
    'Death Chain',
    'Glacial Lance',
    'Cinder Brand',
    'Spirit Bloom',
    'Falling Sun',
    'Jade Tithe',
  ]) {
    if (picks.size >= spellLimit) break;
    if (Object.hasOwn(ranks, name)) picks.add(name);
  }
  for (const s of poolForHero(hero)) if (picks.has(s.name)) ranks[s.name] = s.max;
  return ranks;
}

export function learnedSpells(ranks) {
  return poolForRanks(ranks).filter((s) => ranks[s.name] > 0);
}

function canLearn(ranks, spell, full) {
  const rank = ranks[spell.name];
  return rank < spell.max && (rank > 0 || !full);
}

function eligibleSpells(ranks) {
  const full = learnedSpells(ranks).length >= spellLimit;
  return poolForRanks(ranks).filter((s) => canLearn(ranks, s, full));
}

export function spellChoices(ranks, pool = eligibleSpells(ranks)) {
  const count = learnedSpells(ranks).length;
  const available = poolForRanks(ranks);
  pool = pool.slice();
  const choices = [];
  function take(options) {
    if (!options.length) return;
    const spell = pick(options);
    choices.push(spell);
    pool.splice(pool.indexOf(spell), 1);
  }
  if (!count) {
    // The Necromancer has two damage schools. Keep a support pick in the first draft.
    if (available === upgrades) {
      for (const school of [0, 1, 2]) take(pool.filter((s) => s.school === school));
    } else {
      take(pool.filter((s) => s.school === 0));
      take(pool.filter((s) => s.offensive));
      take(pool.filter((s) => !s.offensive));
    }
  } else {
    take(pool.filter((s) => ranks[s.name]));
    // Offer the companion spell on the first draft, even with three pacts.
    const companion = pool.find((s) => !ranks[s.name] && s.companion);
    if (companion && available.some((s) => s.signature && ranks[s.name] === 1)) take([companion]);
    else take(pool.filter((s) => !ranks[s.name] && s.offensive));
    take(pool.filter((s) => !ranks[s.name] && !s.offensive));
  }
  while (choices.length < 3 && pool.length) take(pool);
  return choices;
}

export function learnSpell(player, spell) {
  const { name, talent } = spell;
  if (!canLearn(player.spellRanks, spell, learnedSpells(player.spellRanks).length >= spellLimit))
    return false;
  player.spellRanks[name]++;
  if (name === 'Falling Sun') player.meteor = 0.24;
  else if (talent != null) player.timers[spellIds.indexOf(talent)] = 0.18;
  else if (spell.damaging || player.spellRanks[name] === 1) player.cooldowns[name] = 0.18;
  return true;
}

function eligibleMasteries(player, spells) {
  if (
    !player.mastery ||
    spells.length !== spellLimit ||
    spells.some((s) => player.spellRanks[s.name] !== s.max)
  )
    return [];
  return spells.filter((s) => (player.mastery[s.name] ?? 0) < masteryCap);
}

export function masteryChoices(player, spells) {
  const pool = eligibleMasteries(player, spells);
  return sample(pool, 3);
}

function sample(pool, limit) {
  const choices = [];
  while (pool.length && choices.length < limit) {
    const spell = pick(pool);
    choices.push(spell);
    pool.splice(pool.indexOf(spell), 1);
  }
  return choices;
}

// The pool belongs to this level. Only the two rerolls persist between drafts.
export function levelDraft(run) {
  const player = run.player,
    ranks = player.spellRanks;
  const learned = learnedSpells(ranks);
  const spells = eligibleSpells(ranks);
  const mastery = run.endless && spells.length === 0;
  const pool = mastery ? eligibleMasteries(player, learned) : spells;
  const draw = (options) => (mastery ? sample(options.slice(), 3) : spellChoices(ranks, options));
  let choices = draw(pool);
  const seen = new Set(choices);
  return {
    learned,
    mastery,
    get choices() {
      return choices;
    },
    get canReroll() {
      return run.rerolls > 0 && pool.length > choices.length;
    },
    reroll() {
      if (!this.canReroll) return false;
      // Show every unseen option before revisiting earlier offers. Only keep
      // a current card if fewer than three alternatives are eligible.
      const next = draw(pool.filter((s) => !seen.has(s)));
      const older = pool.filter((s) => seen.has(s) && !choices.includes(s));
      next.push(...sample(older, choices.length - next.length));
      next.push(...sample(choices.slice(), choices.length - next.length));
      choices = next;
      for (const spell of choices) seen.add(spell);
      run.rerolls--;
      return true;
    },
  };
}
