import { pick } from '../core/math.js';
import { lunarPower, lunarDelay, meteorText, spellPower, spellDelay, wildMagic } from './balance.js';
import { schools } from './gear.js';
import { iconOf, spellName, spellIds } from './progression.js';

export const spellLimit = 5;
const utility = {
  'Jade Tithe': 'Healing',
  'Rime Needle': 'Freeze',
  'Briar Snare': 'Root',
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
    school: schools[name],
    role: utility[name] ?? 'Damage',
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
  spell(
    'Lunar Tide',
    20,
    '#acacff',
    (r) =>
      `Pulse for ${lunarPower(r)} damage ${r > 1 ? 'in a wider area' : 'around you'} every ${lunarDelay(r).toFixed(2)}s.`,
    5,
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
    'Storm Thread',
    15,
    '#66cfff',
    ({ power, targets }) => `Chain lightning through up to ${targets} foes for ${power} damage each`,
  ),
  wild(
    'Cinder Brand',
    4,
    '#ff8156',
    ({ power, pulses }) => `Burn the toughest foe for ${pulses} hits of ${power} damage`,
  ),
  wild(
    'Frostwheel',
    28,
    '#78dfff',
    ({ power }) => `Throw a returning blade for ${power} damage each way`,
  ),
  wild(
    'Briar Snare',
    16,
    '#7df196',
    ({ power, hold }) => `Root a group for ${Number(hold.toFixed(1))}s and deal ${power} damage`,
  ),
];

export function startingRanks(stats) {
  return Object.fromEntries(upgrades.map((s) => [s.name, s.talent == null ? 0 : stats[s.talent]]));
}

export function learnedSpells(ranks) {
  return upgrades.filter((s) => ranks[s.name] > 0);
}

function canLearn(ranks, spell, full) {
  const rank = ranks[spell.name];
  return rank < spell.max && (rank > 0 || !full);
}

export function spellChoices(ranks) {
  const count = learnedSpells(ranks).length;
  const pool = upgrades.filter((s) => canLearn(ranks, s, count >= spellLimit));
  const choices = [];
  function take(options) {
    if (!options.length) return;
    const spell = pick(options);
    choices.push(spell);
    pool.splice(pool.indexOf(spell), 1);
  }
  if (!count) {
    // All three schools on the opening draw, including at least one survival option.
    take(pool.filter((s) => s.school === 0));
    take(pool.filter((s) => s.school === 1));
    take(pool.filter((s) => s.school === 2 && (choices[1].role !== 'Damage' || s.role !== 'Damage')));
  } else {
    take(pool.filter((s) => ranks[s.name]));
    // No forced split. The player can take five damage spells if they want.
    take(pool.filter((s) => !ranks[s.name] && s.role === 'Damage'));
    take(pool.filter((s) => !ranks[s.name] && s.role !== 'Damage'));
  }
  while (choices.length < 3 && pool.length) take(pool);
  return choices;
}

export function learnSpell(player, spell) {
  const { name, talent } = spell;
  if (!canLearn(player.spellRanks, spell, learnedSpells(player.spellRanks).length >= spellLimit))
    return false;
  player.spellRanks[name]++;
  if (name === 'Lunar Tide') player.pulse = 0.1;
  else if (name === 'Falling Sun') player.meteor = 0.24;
  else if (talent != null) player.timers[spellIds.indexOf(talent)] = 0.18;
  else player.cooldowns[name] = 0.18;
  return true;
}
