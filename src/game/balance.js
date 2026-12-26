// Base values shared by combat, the talent tree and level-up cards.
// Keep fractional damage until the final damage report.
export const emberInkPercent = 35;
export const splitScriptPercent = 65;
export const quickBrushPercent = 18;

export function boltDamage(rank, split) {
  const power = (15 * (100 + emberInkPercent * rank)) / 100;
  return split ? (power * splitScriptPercent) / 100 : power;
}

export const lunarPower = (rank) => ((13 + 9 * rank) * 115) / 100;
export const meteorPower = (rank) => 40 + 20 * (rank - 1);
export const meteorDelay = (rank) => 5 - 0.5 * (rank - 1);

// Ashwing, Jade Tithe and Rime Needle, in school order.
export const spellPower = (school, rank) =>
  (([32, 18, 25][school] + (rank - 1) * [14, 10, 12][school]) * [125, 115, 120][school]) / 100;
export const spellDelay = (school, rank) => [5, 7, 4][school] - 0.5 * (rank - 1);
