import { steelPaths } from './vanguard.js';
import { trailPaths } from './ranger.js';
import { masteryStep } from './endless.js';
// The same descriptions appear in the draft, duel loadout, action bar and spellbook.
const path = (id, name, text) => ({ id, name, text });
export const evolutions = {
  ...trailPaths,
  ...steelPaths,
  'Falling Sun': [
    path(
      'shower',
      'Starfall',
      'Drop three meteors for 48% damage each. Spread them across enemies or focus all three on a lone target.',
    ),
    path('giant', 'Red Giant', 'One meteor strikes with 30% more damage and a 35% wider radius.'),
  ],
  Ashwing: [
    path('flock', 'Twin Tails', 'Launch two more phoenixes at an angle for 60% damage each.'),
    path('cinder', 'Firebird', 'Each phoenix hits 35% harder and burns through a wider line.'),
  ],
  'Jade Tithe': [
    path('feast', 'Harvest', 'Drain a 7 m circle and heal from up to five foes.'),
    path('sap', 'Deep Tap', 'Drain 50% more damage and recover 3 HP per foe instead of 2.'),
  ],
  'Rime Needle': [
    path('fan', 'Crystal Fan', 'Add two narrow-angle spears for 55% damage each.'),
    path('ice', 'Cold Snap', 'Deal 30% more damage and freeze for 2.4s. Bosses thaw sooner.'),
  ],
  Windstride: [
    path('gust', 'Second Wind', 'Refresh Veilstep whenever Windstride starts.'),
    path('wind', 'Crosswind', 'Run 55% faster for 6s. Clear chills on activation.'),
  ],
  'Spirit Bloom': [
    path('burst', 'First Blossom', 'Heal 18% of max HP in two large pulses over 2s.'),
    path(
      'grove',
      'Evergreen',
      'Heal 20% of max HP over five pulses. Each pulse cuts Veilstep’s cooldown by 0.4s.',
    ),
  ],
  'Cinder Brand': [
    path('spread', 'Wild Embers', 'Also brand a second foe within 5 m at full power.'),
    path('scorch', 'Slow Burn', 'Burn the same target six times over 3s.'),
  ],
  'Glacial Lance': [
    path('fork', 'Forked Ice', 'Strike a second foe within 6 m for 80% damage.'),
    path(
      'shard',
      'Black Ice',
      'Freeze the target for 1.5s before impact, triggering frozen damage. Bosses thaw sooner.',
    ),
  ],
  'Briar Snare': [
    path('thicket', 'Thicket', 'Root a 5 m radius for 3s. Bosses break free sooner.'),
    path('thorns', 'Barbed Roots', 'Strike again for 65% damage after 1s at the same spot.'),
  ],
  'Grave Guard': [
    path('army', 'Bone Legion', 'Raise two more skeletons. All guards keep their talents.'),
    path(
      'knight',
      'Grave Knight',
      'Fuse the squad into one giant knight with 130% of its combined damage and increased reach.',
    ),
  ],
  'Soul Pyre': [
    path('pyres', 'Cinderstorm', 'Each skull blast also hits other foes within 2.8 m for half damage.'),
    path('fury', 'Ravenous Flame', 'Reduce the skull’s attack interval by 30%.'),
  ],
  'Withering Hex': [
    path('plague', 'Pestilence', 'Curse three more foes and spread up to 6 m from the first target.'),
    path('rot', 'Doom', 'Curse for two additional pulses of damage and healing.'),
  ],
  'Blood Moon': [
    path(
      'pool',
      'Blood Pool',
      'Leave three pulses of 20% damage in the blast area. Each damaging pulse heals 1 HP.',
    ),
    path('nova', 'Crimson Nova', 'Detonate in a 4.5 m radius for 35% more damage.'),
  ],
  'Soul Rend': [
    path('drain', 'Soul Feast', 'Drain two additional foes and gain 1 more HP per foe.'),
    path('focus', 'Soul Ripper', 'Focus on the strongest foe for double damage and double healing.'),
  ],
  'Bone Prison': [
    path('cage', 'Catacombs', 'Raise a 4.5 m cage and root for 3.5s. Bosses break free sooner.'),
    path('crush', 'Cave In', 'The cage collapses after 0.8s, striking again for 70% damage.'),
  ],
  'Marrow Spike': [
    path('bones', 'Splinter', 'A second spike strikes another foe within 5 m.'),
    path('impale', 'Heartseeker', 'Hit 35% harder and trigger the execution bonus below 55% HP.'),
  ],
  'Funeral Flame': [
    path('wake', 'Last Rites', 'Widen the fire to 5 m and restore 3 HP per kill.'),
    path('embers', 'Afterburn', 'Reignite the same circle after 0.75s for 65% damage.'),
  ],
  Mistwalk: [
    path('veil', 'Veil of Night', 'Become immune to damage for the first 1.2s of each Mistwalk.'),
    path('mist', 'Endless Mist', 'Move 55% faster for 6.5s and clear chills on activation.'),
  ],
  'Death Chain': [
    path('web', 'Spiderweb', 'Chain to six foes within 7 m of the first target.'),
    path('return', 'Recoil', 'The chain lashes the first enemy a second time for 65% damage.'),
  ],
};

export const evolution = (p, name) => evolutions[name]?.find((v) => v.id === p.evolutions?.[name]);
export function evolve(p, spell, index) {
  const choice = evolutions[spell.name]?.[index];
  if (!choice || p.spellRanks[spell.name] !== spell.max || p.evolutions[spell.name]) return false;
  p.evolutions[spell.name] = choice.id;
  return true;
}

// Only modify newly calculated spell values. Never mutate the base rank tables.
export function evolved(p, name, v, powers = {}, rank = p.spellRanks?.[name]) {
  const id = p.evolutions?.[name];
  switch (id) {
    case 'shower':
      v.power *= 0.48;
      break;
    case 'giant':
      v.power *= 1.3;
      v.radius *= 1.35;
      break;
    case 'cinder':
      v.power *= 1.35;
      break;
    case 'feast':
      v.radius = 7;
      v.targets = 5;
      break;
    case 'sap':
      v.power *= 1.5;
      v.heals = 3;
      break;
    case 'ice':
      v.power *= 1.3;
      v.freeze = 2.4;
      break;
    case 'wind':
      v.speed = 55;
      v.duration = 6;
      break;
    case 'burst':
      v.percent = 18;
      v.pulses = 2;
      break;
    case 'grove':
      v.percent = 20;
      v.pulses = 5;
      break;
    case 'scorch':
      v.pulses = 6;
      break;
    case 'thicket':
      v.radius = 5;
      v.hold = 3;
      break;
    case 'army':
      v.count += 2;
      break;
    case 'fury':
      v.delay *= 0.7;
      break;
    case 'plague':
      v.targets += 3;
      break;
    case 'rot':
      v.hits += 2;
      break;
    case 'nova':
      v.radius = 4.5;
      v.power *= 1.35;
      break;
    case 'drain':
      v.targets += 2;
      v.heals++;
      break;
    case 'focus':
      v.targets = 1;
      v.power *= 2;
      v.heals *= 2;
      break;
    case 'cage':
      v.radius = 4.5;
      v.hold = 3.5;
      break;
    case 'impale':
      v.power *= 1.35;
      break;
    case 'wake':
      v.radius = 5;
      v.killHeal = 3;
      break;
    case 'mist':
      v.duration = 6.5;
      v.speed = 55;
      break;
    case 'web':
      v.targets = 6;
      break;
  }
  if (name === 'Grave Guard') {
    if (powers.crown && rank === 4) v.count++;
    if (id === 'knight') {
      v.unit = 'per knight strike';
      v.power *= v.count * 1.3;
      v.count = 1;
    }
  }
  if (name === 'Withering Hex' && powers.crown && rank === 4) v.hits++;
  if (name === 'Soul Rend' && powers.siphon) v.heals++;
  if (v.delay && p.mastery?.[name]) v.delay /= 1 + (masteryStep * p.mastery[name]) / 100;
  return v;
}
