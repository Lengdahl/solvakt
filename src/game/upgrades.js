import {
  emberInkPercent,
  splitScriptPercent,
  quickBrushPercent,
  meteorPower,
  meteorDelay,
  lunarPower,
} from './balance.js';
import { spellName } from './progression.js';
import { spellIds } from './spells.js';

const upgrades = [
  [
    'Ember Ink',
    `Add ${emberInkPercent}% of base damage to each bolt.`,
    6,
    'M12 22C2 21 3 12 8 8c0 3 2 4 2 4S9 6 14 2c-1 6 6 6 6 13 0 4-4 7-8 7Zm0 0q-5-3 1-9 5 7-1 9',
  ],
  [
    'Split Script',
    `Fire an extra bolt for ${splitScriptPercent}% damage per cast.`,
    3,
    'M4 19 14 9m-4 0h4v4M10 21l10-10m-4 0h4v4M2 14 12 4M8 4h4v4',
  ],
  [
    'Quick Brush',
    `Cast bolts ${quickBrushPercent}% faster.`,
    5,
    'M4 8a9 9 0 1 1-1 7M12 7v5l5 2M1 3h7M1 7h4',
  ],
  [
    'Lunar Tide',
    `Pulse for ${lunarPower(1)} damage to nearby enemies.`,
    5,
    'M9 10a4 4 0 1 0 6 4M5 6a9 9 0 1 0 13 0M12 1l2 5-2 2-2-2z',
  ],
  ['Storm Thread', 'Bolts jump to one more enemy.', 4, 'm14 2-11 12h8l-1 8 11-13h-9z'],
  [
    'Spring Water',
    'Gain 25 max health and restore 45 health.',
    5,
    'M12 21 3 12C-2 4 8 1 12 7c4-6 14-3 9 5zM9 12h6m-3-3v6',
  ],
  [
    'Crane Stride',
    'Move 12% faster and shorten Veilstep’s cooldown.',
    4,
    'M2 8h11c6 0 4-8-1-5M2 12h17c5 0 4-7 0-5M5 16h10c5 0 3 8-1 5',
  ],
  [
    'Spirit Lure',
    'Increase crystal pickup range by 65%.',
    3,
    'M5 3v10a7 7 0 1 0 14 0V3h-5v10a2 2 0 1 1-4 0V3zM5 7h5m4 0h5',
  ],
  ['Paper Armor', 'Take 15% less damage.', 4, 'M12 2 3 6v6q0 6 9 10 9-4 9-10V6zM7 12l4 4 6-7'],
  [
    'Falling Sun',
    `Drop a burning sun every ${meteorDelay(1)}s for ${meteorPower(1)} area damage.`,
    5,
    'M20 3 10 5 5 9a6 6 0 1 0 10 10l4-5 2-6m-9 4 9-9M9 10l6-6M6 15a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
  ],
];
for (const id of spellIds) upgrades.push([spellName(id), '', 4]);

export { upgrades };
