// The outer roots grant mutually exclusive spells. Soulcraft works with either root.
// IDs share the Mage layout so links, refunds, exclusivity and the cap use one validator.
const summons = [
  ['Raise Dead', 'Start with Grave Guard and unlock Soul Pyre. Rank 2 adds 20% skeleton damage.', 2],
  ['War Drums', 'Skeleton attack cooldown falls by 7% per rank.', 2],
  ['Skull Pact', 'Your floating skull blasts the strongest foe with Fire.', 1],
  ['Pursuit', 'Skeletons run 40% faster.', 1],
  ['Cleave', 'Each strike also hits one nearby enemy for half damage.', 1],
  ['Soulfire', 'Soul Pyre deals 20% more damage.', 1],
  ['Soul Bond', 'Recover 1 HP when your skeletons land a volley of strikes.', 1],
  ['Twin Flame', 'Soul Pyre jumps to one nearby enemy for 65% damage.', 1],
  ['Legion', 'Add one skeleton to your squad at all spell ranks.', 1],
  ['Frenzy', 'Reduce the skeleton attack cooldown by another 12%.', 1],
  ['Inferno', 'Reduce Soul Pyre’s cooldown by 20%.', 1],
];
const curses = [
  ['Hexcraft', 'Start with Withering Hex and unlock Blood Moon. Rank 2 adds 20% Hex damage.', 2],
  ['Quick Rot', 'Withering Hex cooldown falls by 7% per rank.', 2],
  ['Blood Pact', 'Blast a group with Fire. Cursed enemies take extra damage.', 1],
  ['Contagion', 'Withering Hex spreads to two more nearby enemies.', 1],
  ['Siphon', 'Recover 1 additional HP per damaging pulse.', 1],
  ['Red Tide', 'Blood Moon deals 20% more damage.', 1],
  ['Binding', 'Withering Hex roots enemies for 1.5s, or 0.4s against bosses.', 1],
  ['Eclipse', 'Reduce Blood Moon’s cooldown by 15%.', 1],
  ['Agony', 'Withering Hex deals a fifth pulse. Its curse lasts 0.65s longer.', 1],
  ['Torment', 'Add a sixth pulse and another 0.65s to the curse.', 1],
  ['Blood Rite', 'Blood Moon deals 65% extra damage to cursed enemies, up from 35%.', 1],
];
const souls = [
  ['Soul Vessel', 'Gain 10 max HP and 5% more healing per rank.', 2],
  ['Sanguine', 'Soul Rend deals 15% more damage per rank.', 2],
  ['Soul Pact', 'Siphon up to three enemies at range. Recover 1 HP per foe damaged.', 1],
  ['Ossify', 'Take 15% less damage while an enemy is within 3 m.', 1],
  ['Blood Price', 'Soul Rend heals 1 more HP per foe damaged.', 1],
  ['Reap', 'Soul Rend drains two more targets per cast.', 1],
  ['Last Stand', 'Take 25% less damage while below half health.', 1],
  [
    'Phylactery',
    'Survive one fatal hit per run with 25% HP. Freeze foes within 5 m for 2s, bosses for 0.5s.',
    1,
  ],
  ['Undying', 'Regenerate 3 HP every 5 seconds.', 1],
  ['Renewal', 'Regenerate 5 HP every 5 seconds instead of 3.', 1],
  ['Colossus', 'Gain 25 maximum health.', 1],
];

export const soulGrants = {
  0: 'Grave Guard',
  6: 'Withering Hex',
  9: 'Soul Pyre',
  15: 'Soul Rend',
  21: 'Blood Moon',
};
export function soulTree(lanes) {
  const talents = [],
    icons = [];
  // The starting pacts share the artwork of their granted spells.
  const art = [
    [36, 47, 37, 65, 48, 71, 64, 49, 50, 63, 43],
    [51, 52, 40, 53, 66, 55, 57, 58, 69, 44, 59],
    [38, 56, 39, 62, 54, 60, 67, 61, 68, 45, 70],
  ];
  [summons, souls, curses].forEach((list, j) =>
    list.forEach((v, k) => {
      talents[lanes[j][k]] = v;
      icons[lanes[j][k]] = art[j][k];
    }),
  );
  return { talents, paths: ['Summoning', 'Soulcraft', 'Curses'], icons };
}
export function soulPath(r) {
  return r[0] ? 'gravecaller' : r[6] ? 'hexbinder' : 'necromancer';
}

// Keep the previously active path. Replaced nodes return their points to the player.
export function migrateSoul(data, lanes) {
  if (Array.isArray(data.soulRanks)) return data.soulRanks;
  const key = data.specialization ?? data.hero;
  const old = data.builds?.[key] ?? [];
  const next = [];
  if (!['gravecaller', 'hexbinder'].includes(key)) return next;
  const path = lanes[key === 'gravecaller' ? 0 : 2];
  lanes[0].forEach((id, i) => (next[path[i]] = old[id]));
  for (const id of [3, 18, 19, 20, 29, 30]) next[id] = old[id];
  if (data.classId === 'necromancer' || (!data.classId && data.hero === key))
    next[path[0]] = next[path[0]] || 1;
  return next;
}

export function soulBonuses(hero, r, pieces, path) {
  const summon = hero === 'gravecaller';
  const [main, speed, , reach, drain, secondary, first, second, ultimate, left, right] = path.map(
    (i) => r[i],
  );
  const setPower = pieces >= 2 ? 10 : 0;
  return {
    setPower,
    mainPower: 20 * Math.max(0, main - 1) + setPower,
    extraPower: 20 * secondary + setPower,
    mainDelay: (100 - 7 * speed - (summon ? 12 * left : 0)) / 100,
    extraDelay: 1 - (summon ? 0.2 * right : 0.15 * second),
    count: summon ? ultimate + Number(pieces >= 6) : 0,
    chase: !!reach,
    cleave: !!drain,
    bond: !!first,
    bounce: !!second,
    targets: 3 + 2 * reach,
    pulses: 4 + ultimate + left + Number(pieces >= 6),
    drain: 1 + drain,
    root: !!first,
    moonBonus: !summon && right ? 65 : 35,
    hp: 10 * r[3] + 25 * r[30] + (pieces >= 4 ? 20 : 0),
    healing: 5 * r[3],
    rendPower: 15 * r[4],
    rendTargets: 3 + 2 * r[17],
    rendHeal: 1 + r[16],
    ossify: !!r[5],
    phylactery: !!r[19],
    lastStand: !!r[18],
    regen: r[20] ? 3 + 2 * r[29] : 0,
  };
}
