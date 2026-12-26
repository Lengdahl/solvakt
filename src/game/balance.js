// Base values shared by combat, the talent tree and level-up cards.
// Keep fractional damage until the final damage report.
export const boltDamage = 15;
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
