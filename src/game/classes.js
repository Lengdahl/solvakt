// Hero choices share the account's talents, equipment and island progress.
// Stable keys are used in saves. A missing or unknown choice is the original Mage.
export const heroes = {
  mage: { name: 'Star Mage', title: 'Star Mage', color: '#ffce73', bolt: 15 },
  gravecaller: {
    name: 'Necromancer',
    title: 'Gravecaller',
    color: '#72ffcf',
    bolt: 11,
    starter: 'Grave Guard',
    secondary: 'Soul Pyre',
    description:
      'Raise two skeletons to hunt the strongest foe. A third joins at rank 3. Learn Soul Pyre to summon a fire-spitting skull.',
  },
  hexbinder: {
    name: 'Necromancer',
    title: 'Hexbinder',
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
      `Every ${v.delay}s curse up to 3 foes for 4 pulses of ${v.power}. Recover 1 HP per pulse that deals damage.`,
  },
  'Blood Moon': {
    tip: 'Blast enemies around the strongest foe. Pair with Withering Hex for bonus damage.',
    icon: 39,
    school: 0,
    color: '#ff6577',
    role: 'AoE',
    values: (r) => ({ power: 16 + 24 * r, delay: (44 - 4 * r) / 10, radius: 3.1, unit: 'per enemy' }),
    describe: (v) =>
      `Every ${v.delay}s blast foes around the strongest for ${v.power}. Cursed foes take 35% more.`,
  },
};
