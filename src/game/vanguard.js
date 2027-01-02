// The three paths use the shared six-row layout. Ranks are local to Vanguard.
export const vanguardGrants = { 9: 'Sundering Thrust', 15: 'Iron Halo', 21: 'Shieldbound' };
export const vanguardSlots = { 9: 38, 15: 39, 21: 40 };
export const vanguardTree = {
  paths: ['Onslaught', 'Bulwark', 'Pursuit'],
  talents: [
    ['Tempered Edge', 'All three sword strikes deal 10% more damage per rank.', 2],
    ['Quick Steel', 'Each rank shortens the time between sword swings by 0.03s.', 2],
    ['Longblade', 'Extend sword reach by 0.6 m on every swing.', 1],
    ['Fortification', 'Gain 15 maximum HP per rank.', 2],
    ['High Guard', 'Extend the window to block a hit by 0.1s per rank.', 2],
    ['Plate Mail', 'Reduce incoming attacks by 10%. Falling and ring collapse still pierce armor.', 1],
    ['Marching Orders', 'Move 6% faster per rank.', 2],
    ['Slipstream', 'Reduce Veilstep’s cooldown by 0.25s per rank.', 2],
    ['Long Cast', 'Extend Shield Toss range by 3 m.', 1],
    ['Breach', 'Pierce the strongest enemy within 5 m for 50 Fire damage every 3.8s.', 1],
    ['Broad Cut', 'Secondary sword hits deal 80% of the main hit, up from 60%.', 1],
    ['Splinterpoint', 'Sundering Thrust deals 25% more damage.', 1],
    ['Sweeping Arc', 'The finisher swings through a full circle and hits up to eight enemies.', 1],
    ['Duelist', 'Deal 35% more sword damage to heavy foes and bosses.', 1],
    [
      'Sunbreaker',
      'Every third swing releases a second strike for 45% of finisher damage. It cannot trigger Rally.',
      1,
    ],
    [
      'Ring of Blades',
      'Hit enemies within 3.8 m for 24 Fire damage and stun lesser foes for 0.35s every 5s.',
      1,
    ],
    ['Second Wind', 'Amber HP lasts 6 seconds instead of 4.', 1],
    ['Outer Wall', 'Increase Iron Halo’s radius by 1.2 m.', 1],
    ['Reprisal', 'The Counterguard bash deals double damage.', 1],
    ['Concussion', 'Counterguard stuns lesser foes for 2s instead of 0.5s.', 1],
    ['Steel Resolve', 'Cut Counterguard’s cooldown by 2s.', 1],
    [
      'First Flight',
      'Launch shields at three strong enemies within 10 m for 25 Frost damage every 5.25s.',
      1,
    ],
    ['Lodestone', 'Attract crystals from 50% farther away.', 1],
    ['Sharpened Rim', 'Shieldbound deals 30% more damage per hit.', 1],
    ['Vault Runner', 'After dashing, move 25% faster for 2s.', 1],
    ['Bank Shot', 'Shield Toss bounces to one more enemy within 6 m for full damage.', 1],
    ['Horizon', 'Shield Toss hits 50% harder and recharges 0.3s faster.', 1],
    ['Solar Flare', 'The extra strike from Sunbreaker deals 85% of finisher damage instead of 45%.', 1],
    ['Shatterline', 'Sunbreaker deals its extra hit to every enemy within sword reach.', 1],
    ['Tower Guard', 'Counterguard reduces a direct hit by 90% instead of 75%.', 1],
    ['Battle Rhythm', 'A successful block immediately refreshes Veilstep.', 1],
    ['Gale Force', 'Shieldbound hits two more enemies and gains 3 m of range.', 1],
    ['Return Flight', 'Shield Toss strikes its first target a second time for 60% damage.', 1],
  ],
  icons: [
    140, 141, 142, 150, 151, 152, 160, 161, 134, 126, 143, 144, 145, 146, 147, 124, 123, 153, 154, 155,
    156, 125, 162, 159, 129, 121, 164, 148, 149, 158, 157, 163, 135,
  ],
};
export const rallyTime = (r) => (r[16] ? 6 : 4);
export const rallyCap = (run) => Math.round(4 * (1 + run.gear.bonus[3] / 100));
export const amberHP = (run) =>
  (run.player.wounds ?? []).reduce((n, w) => n + (w.until > run.time ? w.hp : 0), 0);
export function bladeStats(r, powers = {}) {
  const scale = 1 + 0.1 * (r[0] || 0);
  return {
    range: 3.25 + (r[2] ? 0.6 : 0),
    delay: 0.6 - 0.03 * (r[1] || 0),
    power: 17 * scale,
    finish: 26 * scale * (powers.anvil ? 1.25 : 1),
    cleave: r[10] ? 0.8 : 0.6,
    echo: r[14] ? (r[27] ? 0.85 : 0.45) : 0,
  };
}
export function tossStats(r, powers = {}) {
  return {
    range: 11.5 + (r[8] ? 3 : 0),
    delay: r[26] ? 1.2 : 1.5,
    power: 12 * (r[26] ? 1.5 : 1) * (powers.keel ? 1.4 : 1),
  };
}
export function guardStats(r, powers = {}) {
  return {
    window: 0.75 + 0.1 * (r[4] || 0) + (powers.watch ? 0.2 : 0),
    reduce: r[29] ? 90 : 75,
    delay: r[20] ? 6 : 8,
    radius: 3.25 + (powers.rampart ? 1.5 : 0),
    power: r[18] ? 64 : 32,
    stun: r[19] ? 2 : 0.5,
  };
}

function skill(name, icon, school, role, values, tip, paths) {
  return {
    name,
    icon,
    school,
    role,
    values,
    tip,
    paths,
    max: 4,
    color: ['#ff965b', '#88eaff', '#86ed9f', '#ffcf7e'][school],
    offensive: ['Area', 'Single target', 'Multi-target'].includes(role),
    damaging: school !== 3 && role !== 'Mobility',
    describe(rank, ranks, powers) {
      const v = steelValues(this, rank, ranks, powers);
      const amount = v.power ? v.power + ' damage ' + v.unit + '. ' : v.heals ? v.heals + ' HP. ' : '';
      return tip(v) + ' ' + amount + 'Every ' + v.delay + 's.';
    },
  };
}
export const steelSkills = [
  skill(
    'Sundering Thrust',
    126,
    0,
    'Single target',
    (r) => ({ power: 50 + 26 * (r - 1), delay: 3.8 - 0.25 * (r - 1), range: 5, unit: 'per thrust' }),
    (v) => 'Pierce the strongest grounded foe within ' + v.range + ' m.',
    [
      ['Heartseeker', 'Deal 55% more damage.'],
      ['Lance of Dawn', 'Double reach to 10 m and hit every foe along the line.'],
    ],
  ),
  skill(
    'Iron Halo',
    124,
    0,
    'Area',
    (r) => ({
      power: 24 + 13 * (r - 1),
      delay: 5 - 0.35 * (r - 1),
      radius: 3.8,
      hold: 0.35,
      unit: 'per foe',
    }),
    (v) => 'Sweep a ' + v.radius + ' m circle. Stun lesser enemies for ' + v.hold + 's.',
    [
      ['Spinning Blades', 'Strike 40% harder and stun for 1.2s.'],
      ['Wide Orbit', 'Increase radius by 2 m and cut the cooldown by 25%.'],
    ],
  ),
  skill(
    'Shieldbound',
    125,
    1,
    'Multi-target',
    (r) => ({
      power: 25 + 13 * (r - 1),
      delay: 5.25 - 0.35 * (r - 1),
      range: 10,
      targets: 3,
      unit: 'per shield',
    }),
    (v) => 'Send a shield to each of the ' + v.targets + ' strongest enemies within ' + v.range + ' m.',
    [
      ['Convergence', 'Fire two extra shields at the first target for 50% each.'],
      ['Hailstorm', 'Strike 3 more enemies and deal 30% more damage.'],
    ],
  ),
  skill(
    'Crimson Standard',
    127,
    2,
    'Area',
    (r) => ({
      power: 26 + 19 * (r - 1),
      delay: 5.6 - 0.25 * r,
      radius: 3,
      range: 11,
      mark: 12,
      duration: 2.5,
      unit: 'per foe',
    }),
    (v) =>
      'Plant a banner on the strongest foe. Enemies within ' +
      v.radius +
      ' m take ' +
      v.mark +
      '% extra damage for ' +
      v.duration +
      's after impact.',
    [
      ['War Cry', 'Increase the damage mark to 22%.'],
      ['Unfurl', 'Mark a 5 m circle for 4s.'],
    ],
  ),
  skill(
    'Wintermarch',
    128,
    1,
    'Control',
    (r) => ({
      power: 19 + 14 * r,
      delay: 6 - 0.3 * r,
      radius: 4.5,
      hold: 1 + r * 0.25,
      unit: 'per foe',
    }),
    (v) => 'Freeze foes within ' + v.radius + ' m for ' + v.hold + 's. Bosses thaw sooner.',
    [
      ['Ice Rampart', 'Freeze for 3s in a 6 m radius.'],
      ['Hoarfang', 'Deal 70% more damage.'],
    ],
  ),
  skill(
    'Wind Spurs',
    129,
    2,
    'Mobility',
    (r) => ({ speed: 20 + r * 6, duration: 2 + 0.5 * r, delay: 8 }),
    (v) =>
      'While moving, gain ' + v.speed + '% speed for ' + v.duration + 's. Dash speed stays the same.',
    [
      ['Tail Chase', 'The burst lasts 6s.'],
      ['Breakaway', 'Clear slows on activation and sprint 70% faster.'],
    ],
  ),
  skill(
    'Cinderfall',
    130,
    0,
    'Area',
    (r) => ({ power: 28 + 23 * r, delay: 6 - 0.25 * r, radius: 2.3, range: 12, unit: 'per foe' }),
    (v) => 'Smash the ground under the strongest enemy. Blast a ' + v.radius + ' m circle.',
    [
      ['Lava Bed', 'Hit a 4 m radius with 20% more power.'],
      ['Hammerblow', 'Deal 60% more damage.'],
    ],
  ),
  skill(
    'Briar Salve',
    131,
    3,
    'Healing',
    (r) => ({ heals: 4 + 2 * r, delay: 12 - 0.5 * r, unit: 'per use' }),
    () => 'When below 75% HP, bind your wounds. Works even without amber HP.',
    [
      ['Field Medic', 'Heal 8 additional HP per use.'],
      ['Quick Bind', 'Reduce cooldown by 3s.'],
    ],
  ),
];
export const steelPaths = Object.fromEntries(
  steelSkills.map((s) => [
    s.name,
    s.paths.map(([name, text], i) => ({ name, text, id: i ? 'steelB' : 'steelA' })),
  ]),
);
export const steelSchools = Object.fromEntries(
  steelSkills.filter((s) => s.damaging).map((s) => [s.name, s.school]),
);
export function steelValues(skill, rank, r = [], powers = {}, player = {}) {
  const v = skill.values(rank),
    name = skill.name,
    id = player.evolutions?.[name],
    a = id === 'steelA',
    b = id === 'steelB';
  switch (name) {
    case 'Sundering Thrust':
      if (r[11]) v.power *= 1.25;
      if (a) v.power *= 1.55;
      if (b) {
        v.range = 10;
        v.pierce = true;
      }
      break;
    case 'Iron Halo':
      if (r[17]) v.radius += 1.2;
      if (powers.orbit) v.power *= 1.3;
      if (a) {
        v.power *= 1.4;
        v.hold = 1.2;
      }
      if (b) {
        v.radius += 2;
        v.delay *= 0.75;
      }
      break;
    case 'Shieldbound':
      if (r[23]) v.power *= 1.3;
      if (r[31]) {
        v.targets += 2;
        v.range += 3;
      }
      if (powers.fleet) v.delay -= 0.6;
      if (a) v.extra = true;
      if (b) {
        v.targets += 3;
        v.power *= 1.3;
      }
      break;
    case 'Crimson Standard':
      if (a) v.mark = 22;
      if (b) {
        v.radius = 5;
        v.duration = 4;
      }
      break;
    case 'Wintermarch':
      if (a) {
        v.hold = 3;
        v.radius = 6;
      }
      if (b) v.power *= 1.7;
      break;
    case 'Wind Spurs':
      if (a) v.duration = 6;
      if (b) {
        v.clear = true;
        v.speed = 70;
      }
      break;
    case 'Cinderfall':
      if (a) {
        v.radius = 4;
        v.power *= 1.2;
      }
      if (b) v.power *= 1.6;
      break;
    case 'Briar Salve':
      if (a) v.heals += 8;
      if (b) v.delay -= 3;
      break;
  }
  for (const k of ['power', 'radius', 'delay']) if (v[k]) v[k] = +v[k].toFixed(3);
  return v;
}
