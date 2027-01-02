// Combat loadout keys are derived from spent talents.
// Stable keys are used in saves. A missing or unknown choice is the original Mage.
// Combat rank reserved for the second Necromancer spell, separate from the Mage's Fire Pact.
export const pathPact = 33,
  soulPact = 34;
// A damage school, independent of the four historical item roll codes.
export const shadow = 4;
export const soulSpells = [
  'Soul Rend',
  'Bone Prison',
  'Marrow Spike',
  'Funeral Flame',
  'Mistwalk',
  'Death Chain',
];
export const graveChill = {
  name: 'Grave Chill',
  icon: 54,
  school: shadow,
  color: '#62ffd5',
  radius: 5.15,
  fear: 1.6,
  duration: 3,
  bonus: 15,
  delay: 10,
  power: (level) => 16 + 1.5 * level,
};
export const heroes = {
  vanguard: { name: 'Vanguard', title: 'Vanguard', color: '#ffc46c', bolt: 17 },
  ranger: { name: 'Ranger', title: 'Ranger', color: '#9dedaa', bolt: 12 },
  mage: { name: 'Star Mage', title: 'Star Mage', color: '#ffce73', bolt: 15 },
  necromancer: { name: 'Necromancer', title: 'Soulcraft', color: '#9bdbff', bolt: 11 },
  gravecaller: {
    name: 'Necromancer',
    title: 'Summoning',
    color: '#72ffcf',
    bolt: 11,
    starter: 'Grave Guard',
    secondary: 'Soul Pyre',
    description:
      'Raise two skeletons to hunt the strongest foe. A third joins at rank 3. Learn Soul Pyre to summon a fire-spitting skull.',
  },
  hexbinder: {
    name: 'Necromancer',
    title: 'Curses',
    color: '#e8a4ff',
    bolt: 11,
    starter: 'Withering Hex',
    secondary: 'Blood Moon',
    description:
      'Curse a group and drain life with each pulse. Learn Blood Moon to blast the strongest foe and deal extra damage to cursed enemies.',
  },
};

export function heroKey(value) {
  return typeof value === 'string' && Object.hasOwn(heroes, value) ? value : 'mage';
}

// The same values drive the spell draft, action bar, combat and duel.
export const graveMagic = {
  'Soul Rend': {
    powerTalent: 'Sanguine',
    icon: 40,
    school: shadow,
    color: '#82fbd8',
    role: 'Life drain',
    tip: (v) => `Drain the strongest foe and up to ${v.targets - 1} others within 5 m.`,
    values: (r) => ({ power: 14 + 10 * r, delay: 5.5 - 0.5 * r, targets: 3, heals: 1, unit: 'per foe' }),
    describe: (v) =>
      `Drain up to ${v.targets} foes for ${v.power} every ${v.delay}s. Heal ${v.heals} HP per foe damaged.`,
  },
  'Bone Prison': {
    icon: 41,
    school: shadow,
    color: '#8ecbff',
    role: 'Control',
    tip: (v) =>
      `Raise a ${v.radius} m cage around the strongest foe. Roots enemies for ${v.hold}s and bosses for 0.4s.`,
    values: (r) => ({
      power: 20 + 14 * r,
      delay: 6 - 0.5 * r,
      hold: 1 + r * 0.25,
      radius: 2.8,
      unit: 'per foe',
    }),
    describe: (v) =>
      `Every ${v.delay}s deal ${v.power} in a circle and root foes for ${v.hold}s. Bosses break free sooner.`,
  },
  'Marrow Spike': {
    icon: 42,
    school: shadow,
    color: '#cceaff',
    role: 'Execution',
    tip: () => 'Drive a bone spear through the strongest foe in range.',
    values: (r) => ({ power: 16 + 12 * r, delay: (315 - 20 * r) / 100, unit: 'per strike' }),
    describe: (v) =>
      `Impale the strongest foe for ${v.power} every ${v.delay}s. Deal 40% more below 35% HP.`,
  },
  'Funeral Flame': {
    icon: 43,
    school: 0,
    color: '#ff9361',
    role: 'Area',
    tip: (v) => `Burn every enemy within ${v.radius} m of the strongest foe.`,
    values: (r) => ({
      power: 16 + 14 * r,
      delay: 5.5 - 0.5 * r,
      radius: 2.5 + 0.25 * r,
      unit: 'per foe',
    }),
    describe: (v) =>
      `Every ${v.delay}s deal ${v.power} within ${v.radius} m of the strongest foe. Each kill restores 1 HP.`,
  },
  Mistwalk: {
    icon: 44,
    school: shadow,
    color: '#66eec8',
    role: 'Mobility',
    tip: () => 'Shroud yourself in mist while moving. Dash speed stays the same.',
    values: (r) => ({ power: 0, delay: 8, speed: 25 + 5 * r, duration: 3 + 0.5 * r }),
    describe: (v) => `While moving gain ${v.speed}% speed for ${v.duration}s every 8s.`,
  },
  'Death Chain': {
    icon: 45,
    school: shadow,
    color: '#ff7098',
    role: 'Chain',
    tip: () => 'Strike the strongest foe. The chain can hit two more foes within 5 m.',
    values: (r) => ({ power: 12 + 13 * r, delay: 4 - 0.25 * r, unit: 'per foe' }),
    describe: (v) =>
      `Every ${v.delay}s deal ${v.power} to the strongest foe and up to two others within 5 m.`,
  },

  'Grave Guard': {
    powerTalent: 'Raise Dead',
    tip: (v, soul) =>
      `${v.count} skeletons chase the strongest foe and strike in melee.` +
      (soul?.cleave ? ' Cleave hits a second foe for half damage.' : '') +
      (soul?.chase ? ' Skeletons run 40% faster.' : ''),
    icon: 36,
    school: shadow,
    color: '#74ffde',
    role: 'Summon',
    summon: true,
    values: (r) => ({
      power: 4 + 4 * r,
      delay: (18 - r) / 10,
      count: r >= 3 ? 3 : 2,
      unit: 'per skeleton',
    }),
    describe: (v) =>
      `${v.count} skeletons chase the strongest foe and strike for ${v.power} each every ${v.delay}s in reach.`,
  },
  'Soul Pyre': {
    powerTalent: 'Soulfire',
    tip: (v, soul) =>
      'A floating skull follows you and fires at the strongest foe.' +
      (soul?.bounce ? ' The blast jumps to another foe within 4 m for 65% damage.' : ''),
    icon: 37,
    school: 0,
    color: '#ff9c52',
    role: 'Summon',
    summon: true,
    values: (r) => ({ power: 12 + 12 * r, delay: (23 - 3 * r) / 10, unit: 'per blast' }),
    describe: (v) =>
      `Summon a floating skull that blasts the strongest foe for ${v.power} every ${v.delay}s.`,
  },
  'Withering Hex': {
    powerTalent: 'Hexcraft',
    tip: (v, soul) =>
      `Curse up to ${v.targets ?? 3} foes near the strongest target for ${v.hits} pulses over ${Number((v.hits * 0.65).toFixed(2))}s.` +
      (soul?.root ? ' Roots foes for 1.5s and bosses for 0.4s.' : ''),
    icon: 38,
    school: shadow,
    color: '#ce91ff',
    role: 'Life drain',
    values: (r) => ({
      power: 1 + 7 * r,
      delay: (40 - 3 * r) / 10,
      hits: 4,
      heals: 1,
      unit: 'per pulse',
    }),
    describe: (v) =>
      `Every ${v.delay}s curse up to ${v.targets ?? 3} foes for ${v.hits} pulses of ${v.power} damage. Heal ${v.heals} HP per damaging pulse.`,
  },
  'Blood Moon': {
    powerTalent: 'Red Tide',
    tip: (v) => `Blast every enemy within ${v.radius} m of the strongest foe. Pair with Withering Hex.`,
    icon: 39,
    school: 0,
    color: '#ff6577',
    role: 'AoE',
    values: (r) => ({ power: 16 + 24 * r, delay: (44 - 4 * r) / 10, radius: 3.1, unit: 'per enemy' }),
    describe: (v) =>
      `Every ${v.delay}s blast foes around the strongest for ${v.power}. Cursed foes take ${v.moonBonus ?? 35}% more.`,
  },
};

export function graveValues(name, rank, soul) {
  const values = graveMagic[name].values(rank);
  if (!soul) return values;
  if (soulSpells.includes(name)) {
    if (name === 'Soul Rend') {
      values.targets = soul.rendTargets;
      values.heals = soul.rendHeal;
      values.bonus = soul.rendPower;
      values.power = +(values.power * (1 + values.bonus / 100)).toFixed(3);
    }
    return values;
  }
  const main = name === 'Grave Guard' || name === 'Withering Hex';
  values.bonus = main ? soul.mainPower : soul.extraPower;
  values.power = +(values.power * (1 + values.bonus / 100)).toFixed(3);
  values.delay = +(values.delay * (main ? soul.mainDelay : soul.extraDelay)).toFixed(3);
  if (name === 'Grave Guard') values.count += soul.count;
  if (name === 'Withering Hex')
    Object.assign(values, { hits: soul.pulses, heals: soul.drain, targets: soul.targets });
  if (name === 'Blood Moon') values.moonBonus = soul.moonBonus;
  return values;
}
