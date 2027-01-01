import { heroes } from './classes.js';

// The two Necromancer starting slots end at 34. Only use these for run setup.
export const trailSlots = { 9: 35, 15: 36, 21: 37 };
export const trailRange = 12.5;
const echo = 70,
  trueEcho = 110;
export const echoPercent = (ranks) => (ranks[28] ? trueEcho : echo);
export const secondStringPercent = 50;
// Ranger ranks use the same lane geometry as the other classes. Their indices
// are save keys, never Mage passive IDs in combat.
export const trailGrants = { 9: 'Comet Shaft', 15: 'Duskfang', 21: 'Thistle Mine' };
export const rangerTree = {
  paths: ['Skystring', 'Wildbond', 'Thorncraft'],
  talents: [
    ['Yew Core', 'Basic arrows deal 12% more damage per rank with any bow.', 2],
    ['Keen Eye', 'Each rank adds 8 percentage points to the critical chance of basic arrows.', 2],
    ['Long Draw', 'Basic arrows reach 2 m farther and fly 25% faster.', 1],
    ['Hide Vest', 'Gain 15 maximum HP per rank.', 2],
    ['Wild Call', 'Duskfang and Sunfalcon deal 12% more damage per rank.', 2],
    ['Den Mother', 'Take 10% less damage from all sources.', 1],
    ['Soft Tread', 'Gain 6% movement speed per rank.', 2],
    ['Fox Trail', 'Reduce the cooldown of Veilstep by 0.25s per rank.', 2],
    ['Biting Sap', 'Adder Kiss hits once more, adding a poison pulse after 0.5s.', 1],
    ['Star Nock', 'Pierce the strongest foe and every enemy along a 16 m line.', 1],
    ['Split Reed', 'Critical hits with basic arrows deal 3× damage, up from 2×.', 1],
    ['Overdraw', 'Comet Shaft cuts a 60% wider path and deals 25% more damage.', 1],
    ['Quick Quiver', 'Fire 20% more basic arrows per second.', 1],
    ['High Perch', 'Basic arrows deal 35% more damage to bosses and heavy enemies.', 1],
    [
      'Echo String',
      `Every fourth basic attack fires an extra arrow for ${echo}% damage. It can critically hit.`,
      1,
    ],
    ['Moon Whistle', 'Your wolf chases the strongest foe and bites at close range.', 1],
    ['High Dive', 'Sunfalcon’s dive hits enemies in a 40% larger radius.', 1],
    ['Fleet Paws', 'Duskfang runs 40% faster and bites 15% more often.', 1],
    ['Shared Meal', 'Each damaging Duskfang bite restores 1 HP. Healing gear increases this amount.', 1],
    ['Fire Crest', 'Sunfalcon deals 40% more damage to every foe in its dive.', 1],
    [
      'Pack Cry',
      'While Duskfang or Sunfalcon is active, basic arrows gain 10 percentage points of critical chance.',
      1,
    ],
    [
      'Burr Pouch',
      'Trap the strongest foe’s position. The blast roots enemies for 1.5s. Bosses break free sooner.',
      1,
    ],
    ['Magpie', 'Attract crystals from 50% farther away.', 1],
    ['Needle Bed', 'Thistle Mine deals 30% more damage to each enemy in the blast.', 1],
    ['Slipknot', 'Casting Briarburst immediately resets the cooldown of Veilstep.', 1],
    ['Venom Press', 'Every poison pulse of Adder Kiss deals 35% more damage.', 1],
    ['Briar Crown', 'Briarburst gains 1.5 m of radius. Its damage mark lasts 5s, up from 3s.', 1],
    [
      'Twin Echo',
      `Echo String fires two extra arrows every fourth attack. Each deals ${echo}% damage.`,
      1,
    ],
    ['True Echo', `Echo String’s extra arrow deals ${trueEcho}% damage, up from ${echo}%.`, 1],
    ['Hunt Song', 'Pack Cry increases the damage of Duskfang and Sunfalcon by 25%.', 1],
    ['Nest Song', 'While Duskfang or Sunfalcon is active, Pack Cry increases all healing by 20%.', 1],
    ['Red Thorns', 'Enemies marked by Briarburst take 30% more damage, up from 15%.', 1],
    [
      'Green Thorns',
      'Briarburst restores 3 HP per foe hit, up to 15 HP per cast before healing bonuses.',
      1,
    ],
  ],
  // Yew Core and High Dive have their own icons. Green Thorns uses Briarburst.
  icons: [
    112, 73, 74, 83, 84, 85, 94, 95, 96, 75, 76, 77, 78, 79, 80, 86, 113, 88, 89, 90, 91, 97, 98, 99,
    100, 101, 102, 81, 82, 92, 93, 103, 109,
  ],
};

const skill = (name, icon, school, role, values, tip, paths) => ({
  name,
  icon,
  school,
  role,
  values,
  tip,
  paths,
  max: 4,
  color: ['#ff965b', '#88eaff', '#86ed9f', '#ffcf7e'][school],
  offensive: !['Healing', 'Mobility', 'Trap'].includes(role),
  damaging: !['Healing', 'Mobility'].includes(role),
  describe(rank, ranks = [], powers = {}) {
    const v = trailValues(name, rank, ranks, powers);
    return (
      tip(v) +
      ' ' +
      (v.power ? v.power + ' damage ' + v.unit + '. ' : v.heals ? v.heals + ' HP per pulse. ' : '') +
      'Every ' +
      v.delay +
      's.'
    );
  },
});
export const trailSkills = [
  skill(
    'Comet Shaft',
    75,
    1,
    'Pierce',
    (r) => ({ power: 23 + 18 * r, delay: 4 - 0.35 * r, width: 0.62, unit: 'per foe' }),
    () => 'Aim at the strongest foe in range. Pierce every enemy along a 16 m line.',
    [
      ['Ice Spine', 'Deal 40% more damage.'],
      ['Wide Orbit', 'Double the width and fire 25% more often.'],
    ],
  ),
  skill(
    'Duskfang',
    86,
    2,
    'Companion',
    (r) => ({ power: (7 + 7 * r) * 1.2, delay: 1.55 - 0.1 * r, pace: 7.8, unit: 'per bite' }),
    (v) =>
      v.count > 1
        ? 'Two wolves hunt the strongest foe and bite at close range.'
        : 'A wolf chases the strongest foe and bites at close range.',
    [
      ['Packmate', 'Call a second wolf. Each wolf deals 75% of normal bite damage.'],
      ['Grey Giant', 'Your wolf grows larger and bites all enemies within 2.5 m of its target.'],
    ],
  ),
  skill(
    'Thistle Mine',
    97,
    2,
    'Trap',
    (r) => ({ power: 18 + 16 * r, delay: 5 - 0.4 * r, radius: 2.75, hold: 1.5, unit: 'per foe' }),
    (v) =>
      'Trap the strongest foe’s position. Each trap bursts on contact or after 3s and roots enemies for ' +
      v.hold +
      's. Bosses break free sooner.',
    [
      ['Bramble Patch', 'Increase blast radius by 60% and root for 3s.'],
      ['Burr Storm', 'Fire two traps in quick succession, each at 75% power.'],
    ],
  ),
  skill(
    'Sunfalcon',
    87,
    0,
    'Companion',
    (r) => ({ power: 15 + 14 * r, delay: 4.4 - 0.35 * r, radius: 2.5, unit: 'per foe' }),
    () => 'Your falcon dives at the strongest foe, burning every enemy in the blast.',
    [
      ['Solar Dive', 'Deal 45% more damage.'],
      ['Fireflight', 'Double the blast radius and shorten the interval by 15%.'],
    ],
  ),
  skill(
    'Adder Kiss',
    96,
    2,
    'Poison',
    (r) => ({ power: (6 + 6 * r) * 1.1, delay: 4.5 - 0.3 * r, hits: 4, unit: 'per pulse' }),
    (v) => 'Poison the strongest foe for ' + v.hits + ' pulses, one every half second.',
    [
      ['Twin Fangs', 'Also poison a second target within 6 m.'],
      ['Deep Venom', 'The poison strikes for three extra pulses.'],
    ],
  ),
  skill(
    'Sleetfall',
    105,
    1,
    'Area',
    (r) => ({
      power: (9 + 6 * r) * 1.15,
      delay: 5.5 - 0.35 * r,
      hits: 3,
      radius: 3.1,
      unit: 'per wave',
    }),
    (v) => 'Rain ' + v.hits + ' waves of frozen arrows on the strongest foe’s position.',
    [
      ['Whiteout', 'Two additional waves hit the same area.'],
      ['Cold Front', 'Widen the storm by 50% and briefly freeze enemies on each wave.'],
    ],
  ),
  skill(
    'Flint Fan',
    106,
    0,
    'Volley',
    (r) => ({ power: 12 + 10 * r, delay: 3.5 - 0.25 * r, targets: 3, unit: 'per arrow' }),
    (v) => 'Shoot up to ' + v.targets + ' different foes, starting with the strongest.',
    [
      ['Firewheel', 'Hit up to six foes and deal 15% more damage.'],
      ['Kiln Shot', 'The first target takes double damage.'],
    ],
  ),
  skill(
    'Fern Balm',
    107,
    3,
    'Healing',
    (r) => ({ power: 0, heals: 2 + r, hits: 3, delay: 12, unit: 'per pulse' }),
    (v) => 'While hurt, recover health once a second for ' + v.hits + 's.',
    [
      ['Spring Sap', 'Heal twice as much per pulse.'],
      ['Rain Catcher', 'Heal for two extra pulses and clear chills when healing begins.'],
    ],
  ),
  skill(
    'Gale Skates',
    108,
    1,
    'Mobility',
    (r) => ({ power: 0, speed: 22 + 6 * r, duration: 2 + 0.5 * r, delay: 8 }),
    (v) =>
      'While moving, run ' + v.speed + '% faster for ' + v.duration + 's. Dash speed stays the same.',
    [
      ['Cloudstep', 'Run for 3s longer.'],
      ['Gale Guard', 'Gain 1.2s of immunity when the wind rises.'],
    ],
  ),
];
export const trailMagic = Object.fromEntries(trailSkills.map((s) => [s.name, s]));
export const trailPaths = Object.fromEntries(
  trailSkills.map((s) => [
    s.name,
    s.paths.map(([name, text], i) => ({ id: i ? 'trailB' : 'trailA', name, text })),
  ]),
);
export function trailValues(name, rank, r = [], powers = {}, player = {}) {
  const v = trailMagic[name].values(rank);
  const a = player.evolutions?.[name] === 'trailA',
    b = player.evolutions?.[name] === 'trailB';
  if (name === 'Comet Shaft') {
    if (r[11]) {
      v.width *= 1.6;
      v.power *= 1.25;
    }
    if (a) v.power *= 1.4;
    if (b) {
      v.width *= 2;
      v.delay /= 1.25;
    }
  }
  if (name === 'Duskfang' || name === 'Sunfalcon') {
    v.power *= 1 + 0.12 * (r[4] || 0) + (r[29] ? 0.25 : 0) + (powers.moonpair ? 0.2 : 0);
    if (name === 'Duskfang') {
      v.count = a ? 2 : 1;
      if (a) v.power *= 0.75;
      if (b) v.radius = 2.5;
      if (r[17]) {
        v.pace *= 1.4;
        v.delay /= 1.15;
      }
    } else {
      if (r[16]) v.radius *= 1.4;
      if (a) v.power *= 1.45;
      if (r[19]) v.power *= 1.4;
      if (b) {
        v.radius *= 2;
        v.delay *= 0.85;
      }
    }
  }
  if (name === 'Thistle Mine') {
    if (r[23]) v.power *= 1.3;
    if (a) {
      v.radius *= 1.6;
      v.hold = 3;
    }
    if (b) v.power *= 0.75;
    if (powers.burrow) v.radius += 1;
  }
  if (name === 'Adder Kiss') {
    if (r[8]) v.hits++;
    if (r[25]) v.power *= 1.35;
    if (b) v.hits += 3;
  }
  if (name === 'Sleetfall') {
    if (a) v.hits += 2;
    if (b) v.radius *= 1.5;
  }
  if (name === 'Flint Fan' && a) {
    v.targets = 6;
    v.power *= 1.15;
  }
  if (name === 'Fern Balm') {
    if (a) v.heals *= 2;
    if (b) v.hits += 2;
  }
  if (name === 'Gale Skates' && a) v.duration += 3;
  for (const k of ['power', 'radius', 'delay']) if (v[k]) v[k] = +v[k].toFixed(3);
  return v;
}
export function briarburst(level, r = [], powers = {}) {
  return {
    name: 'Briarburst',
    icon: 109,
    ranger: true,
    school: 2,
    control: 'nova',
    kind: 'Q',
    power: 18 + level * 1.8,
    radius: 5.15 + (r[26] ? 1.5 : 0),
    delay: powers.knot ? 6 : 8,
    mark: r[31] ? 30 : 15,
    duration: r[26] ? 5 : 3,
    unit: 'per enemy',
  };
}
export const hasBeast = (p) => !!(p.spellRanks.Duskfang || p.spellRanks.Sunfalcon);
export function bowStats(r, p, powers = {}) {
  const crit = 10 + 8 * (r[1] || 0) + (r[20] && hasBeast(p) ? 10 : 0) + (powers.hawkeye ? 10 : 0);
  return {
    range: trailRange + (r[2] ? 2 : 0),
    delay: 0.46 / (r[12] ? 1.2 : 1),
    speed: r[2] ? 30 : 24,
    crit,
    mult: r[10] ? 3 : 2,
    power: heroes.ranger.bolt * (1 + 0.12 * (r[0] || 0)),
  };
}
