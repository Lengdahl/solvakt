// Each path has its own saved allocation. Both use the same second and third lanes.
// IDs share the Mage layout so links, refunds, exclusivity and the cap use one validator.
const summons = [
  ['Bone Edge', 'Skeletons deal 10% more damage per rank.', 2],
  ['War Drums', 'Skeleton attack cooldown falls by 7% per rank.', 2],
  ['Skull Pact', 'Your floating skull blasts the strongest foe with Fire.', 1],
  ['Pursuit', 'Skeletons run 40% faster.', 1],
  ['Cleave', 'Each strike also hits one nearby enemy for half damage.', 1],
  ['Soulfire', 'Soul Pyre deals 20% more damage.', 1],
  ['Soul Bond', 'Recover 1 HP when your skeletons land a volley of strikes.', 1],
  ['Twin Flame', 'Soul Pyre jumps to one nearby enemy for 65% damage.', 1],
  ['Legion', 'Raise one additional skeleton at every Grave Guard rank.', 1],
  ['Frenzy', 'Reduce the skeleton attack cooldown by another 12%.', 1],
  ['Inferno', 'Reduce Soul Pyre’s cooldown by 20%.', 1],
];
const curses = [
  ['Malice', 'Withering Hex deals 10% more damage per rank.', 2],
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
const bone = [
  ['Bone Mail', 'Gain 15 maximum health per rank.', 2],
  ['Blood Feast', 'Recover 5 more HP per level, per rank.', 2],
  ['Drain Pact', 'Drain nearby foes and recover up to 6 HP per cast.', 1],
  ['Ossify', 'Take 10% less damage.', 1],
  ['Vessels', 'Green crystals restore 15 extra health.', 1],
  ['Grasp', 'Jade Tithe roots foes for 2s and bosses for 0.5s.', 1],
  ['Last Stand', 'Take 25% less damage while below half health.', 1],
  ['Phylactery', 'Once per run, survive a fatal hit with 35% health and 2s of immunity.', 1],
  ['Undying', 'Regenerate 3 HP every 5 seconds.', 1],
  ['Renewal', 'Regenerate 5 HP every 5 seconds instead of 3.', 1],
  ['Colossus', 'Gain 25 maximum health.', 1],
];
const spirit = [
  ['Wraithwalk', 'Move 6% faster per rank.', 2],
  ['Veil Slip', 'Reduce Veilstep’s cooldown by 0.25s per rank.', 2],
  ['Chill Pact', 'Pierce foes with ice and freeze them for 1.4s. Bosses thaw sooner.', 1],
  ['Deathchill', 'Reduce Winter Bell’s cooldown by 2s.', 1],
  ['Harvest', 'Attract crystals from 50% farther away.', 1],
  ['Shards', 'Rime Needle fires three spears in a fan.', 1],
  ['Haunt', 'Halve Veilstep’s cooldown and double its damage.', 1],
  ['Shatter', 'Deal 50% more damage to frozen targets.', 1],
  ['Reaper', 'Every fourth staff cast fires two extra bolts.', 1],
  ['Ruin', 'All staff bolts deal 24% more damage.', 1],
  ['Haste', 'Increase staff firing rate by 14%.', 1],
];

export function soulTree(hero, lanes) {
  const summoning = hero === 'gravecaller';
  const talents = [];
  const icons = [];
  const art = [
    summoning ? [36, 1, 37, 20, 7, 2, 10, 5, 36, 30, 37] : [38, 1, 39, 13, 10, 2, 15, 34, 38, 30, 39],
    [16, 11, 13, 12, 14, 15, 17, 36, 39, 32, 31],
    [20, 21, 23, 22, 24, 25, 26, 27, 38, 30, 35],
  ];
  [summoning ? summons : curses, bone, spirit].forEach((list, j) =>
    list.forEach((v, k) => {
      talents[lanes[j][k]] = v;
      icons[lanes[j][k]] = art[j][k];
    }),
  );
  return { talents, paths: [summoning ? 'Gravecraft' : 'Affliction', 'Bone', 'Spirit'], icons };
}

// Only forward shared combat effects. A Necromancer node must never activate a Mage ultimate.
export function necroStats(ranks) {
  const stats = ranks.map(() => 0);
  for (const id of [3, 4, 5, 6, 7, 8, 15, 16, 17, 19, 21, 22, 23, 24, 25]) stats[id] = ranks[id];
  stats[12] = ranks[26];
  stats[0] = 2 * ranks[31];
  stats[1] = 2 * ranks[32];
  return stats;
}
export function soulBonuses(hero, r, pieces) {
  const summon = hero === 'gravecaller';
  return {
    mainPower: 10 * r[0] + (pieces >= 2 ? 10 : 0),
    extraPower: 20 * r[11] + (pieces >= 2 ? 10 : 0),
    mainDelay: (100 - 7 * r[1] - (summon ? 12 * r[27] : 0)) / 100,
    extraDelay: 1 - (summon ? 0.2 * r[28] : 0.15 * r[13]),
    count: summon ? r[14] + Number(pieces >= 6) : 0,
    chase: !!r[2],
    cleave: !!r[10],
    bond: !!r[12],
    bounce: !!r[13],
    targets: 3 + 2 * r[2],
    pulses: 4 + r[14] + r[27] + Number(pieces >= 6),
    drain: 1 + r[10],
    root: !!r[12],
    moonBonus: !summon && r[28] ? 65 : 35,
    hp: 25 * r[30] + (pieces >= 4 ? 20 : 0),
    lastStand: !!r[18],
    regen: r[20] ? 3 + 2 * r[29] : 0,
  };
}
