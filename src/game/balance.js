// Base values shared by combat, the talent tree and level-up cards.
// Keep fractional damage until the final damage report.
export const boltDamage = 15;
export const boltDelay = (stats) => 0.5 / (1 + 0.07 * stats[1]);
export const lunarDelay = (rank) => 3.35 - rank * 0.14;
export const novaDelay = (stats) => 8 - 2 * stats[8];
export const novaPower = (level) => 22 + level * 2;
export const dashDelay = (stats) => (3.1 - 0.25 * stats[7]) / (1 + stats[24]);
export const dashPower = (level) => 32 + 4 * level;
export const thornPower = 45;
export const fields = [
  { delay: 12, power: 22, pulses: 5 },
  { delay: 15, power: 5, pulses: 5 },
  { delay: 13, power: 15, pulses: 6 },
];

// Permanent damage talents apply to the individual hit, before target conditions.
export function talentBonus(stats, name) {
  if (name === 'Foxfire Dart') return 12 * stats[0];
  if (name === 'Falling Sun') return 30 * stats[2];
  if (name === 'Veilstep') return 100 * stats[24];
  return 0;
}
export const lunarPower = (rank) => ((13 + 9 * rank) * 115) / 100;
export const meteorPower = (rank) => 40 + 20 * (rank - 1);
export const meteorDelay = (rank) => 5 - 0.5 * (rank - 1);

// Only the inner ring deals full damage. Keep the impact readable as the radius grows.
export const meteorRadius = (rank) => 2.45 + 0.18 * (rank - 1);
export const meteorCore = 0.45;
export function meteorMultiplier(distance, radius) {
  if (distance > radius) return 0;
  const edge = Math.max(0, distance / radius - meteorCore) / (1 - meteorCore);
  return 1 - 0.75 * edge;
}

export const meteorText = (rank) =>
  `Every ${meteorDelay(rank)}s, deal ${meteorPower(rank)} damage at the center${rank > 1 ? ' of a wider blast' : ''}, fading to 25% at the edge.`;

// Ashwing, Jade Tithe and Rime Needle, in school order.
export const spellPower = (school, rank) =>
  (([32, 18, 25][school] + (rank - 1) * [14, 10, 12][school]) * [125, 115, 120][school]) / 100;
export const spellDelay = (school, rank) => [5, 7, 4][school] - 0.5 * (rank - 1);

// For multi-hit spells power is per hit, not the combined damage of a cast.
export const wildMagic = {
  'Cinder Brand': (rank) => ({ power: 17 + 10 * (rank - 1), delay: 4.5 - 0.35 * (rank - 1), pulses: 4 }),
  Frostwheel: (rank) => ({ power: 17 + 12 * (rank - 1), delay: 4.3 - 0.4 * (rank - 1) }),
  'Briar Snare': (rank) => ({
    power: 28 + 17 * (rank - 1),
    delay: 5.5 - 0.5 * (rank - 1),
    radius: 2.55 + 0.25 * (rank - 1),
    hold: 1.2 + 0.2 * (rank - 1),
  }),
  'Storm Thread': (rank) => ({
    power: 21 + 10 * (rank - 1),
    delay: 3 - 0.25 * (rank - 1),
    targets: rank + 2,
  }),
};
