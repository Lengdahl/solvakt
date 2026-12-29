import { rules, lastTier } from './ascension.js';
import { bossCount, regions } from './constants.js';

// This is an Atlas destination, never an index into the campaign or loot tables.
export const endless = 'endless';
const chestInterval = 3;
export const nextChest = (down) => chestInterval - (down % chestInterval);
export const endlessTier = (down) => Math.min(lastTier, 2 + Math.floor(down / 2));

// The cycles of four islands and three ranks visit all twelve bosses before repeating.
export function endlessRound(down) {
  const region = down % regions.length;
  const rank = down % bossCount;
  return { region, rank, name: regions[region].bosses[rank] };
}

// Scale by encounters survived, independently of the current island. Bound movement,
// spawn rate and crowd size. Health and incoming damage keep climbing after the loop.
export function endlessRules(down) {
  const late = Math.max(0, down - 2);
  return {
    ...rules(0, 0),
    hp: 1.6 + 0.32 * down + 0.037 * late ** 2,
    bossHealth: 4200 + 4800 * down,
    damage: 1.18 + 0.12 * down + 0.03 * Math.max(0, down - 4) ** 2,
    speed: 1.06 + Math.min(0.29, 0.038 * down),
    pace: 1.08 + Math.min(0.34, 0.045 * down),
    rifts: true,
    traps: down >= 1,
    guardian: down >= 2,
    hazards: down >= 3,
    frost: down >= 4,
    recovery: 1 + Math.min(0.45, down * 0.055),
  };
}

export const masteryCap = 5;
export const masteryStep = 10;
