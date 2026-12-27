// Combat loadout keys. One Necromancer class has two switchable specializations.
// Stable keys are used in saves. A missing or unknown choice is the original Mage.
// Combat rank reserved for the second Necromancer spell, separate from the Mage's Fire Pact.
export const pathPact = 33;
export const heroes = {
  mage: { name: 'Star Mage', title: 'Star Mage', color: '#ffce73', bolt: 15 },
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
  'Grave Guard': {
    tip: 'Skeletons chase the strongest foe and strike in melee. A third joins at rank 3.',
    icon: 36,
    school: 1,
    color: '#74ffde',
    role: 'Summon',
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
    tip: 'A floating skull follows you and fires at the strongest foe.',
    icon: 37,
    school: 0,
    color: '#ff9c52',
    role: 'Summon',
    values: (r) => ({ power: 12 + 12 * r, delay: (23 - 3 * r) / 10, unit: 'per blast' }),
    describe: (v) =>
      `Summon a floating skull that blasts the strongest foe for ${v.power} every ${v.delay}s.`,
  },
  'Withering Hex': {
    tip: 'Curse the strongest foe and up to two nearby enemies. Drain life as they take damage.',
    icon: 38,
    school: 2,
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
      `Every ${v.delay}s curse up to ${v.targets ?? 3} foes for ${v.hits} pulses of ${v.power}. Recover ${v.heals} HP per pulse that deals damage.`,
  },
  'Blood Moon': {
    tip: 'Blast enemies around the strongest foe. Pair with Withering Hex for bonus damage.',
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
