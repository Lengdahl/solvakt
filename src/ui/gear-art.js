import { aspects, dyes, qualities } from '../game/gear.js';

// Silhouette and engraved trim for each of the twelve equipment slots.
const glyphs = [
  [
    'M4 23 10 18 14 7 24 4 19 10 24 19 29 23 22 26 9 26Z',
    'M10 18Q16 21 24 19M11 15Q16 18 22 16M14 23l2-2 2 2-2 2Z',
  ],
  ['M12 17 16 13 21 18 16 27 11 18Z', 'M12 17Q4 14 5 5M20 17Q28 14 27 5M9 10 6 12M23 10l3 2M16 17v6'],
  [
    'M3 19 5 11 10 7 16 11 22 7 27 11 29 19 22 24 16 19 10 24Z',
    'M4 16 10 19 16 14 22 19 28 16M10 7v6M22 7v6',
  ],
  [
    'M11 5Q16 2 21 5L27 25 21 24 16 28 10 24 4 25Z',
    'M11 5 16 11 21 5M13 13 10 24M19 13 21 24M14 19l2-3 2 3-2 3Z',
  ],
  [
    'M11 4 16 9 21 4 28 8 25 15 21 13 20 17 25 27 7 27 12 17 11 13 7 15 4 8Z',
    'M12 17h8M12 20h9M16 9v8M13 26l3-6 3 6',
  ],
  ['M5 9 18 3 27 22 15 28Z', 'M8 13 20 7M13 24l12-6M13 15l4-3 3 3-4 4Z'],
  [
    'M10 26 9 21 4 14Q3 10 7 11L11 14 9 6Q10 3 13 5L15 10 15 4Q17 2 19 4L20 10 21 5Q24 4 24 8L24 13Q28 8 28 12L25 20 24 26Z',
    'M10 21h15M15 16l2-3 3 3-3 3Z',
  ],
  [
    'M3 10Q16 15 29 10L28 21Q16 25 4 21Z',
    'M12 12 16 9 21 13 21 20 16 24 12 20ZM16 15v4M5 16l6 1M22 17l5-1',
  ],
  ['M9 4 23 4 26 26 18 27 16 15 14 27 6 26Z', 'M9 9h14M8 21l6 1M18 22l7-1M16 5v4'],
  ['M9 4 22 6 19 17 27 22 27 26 7 26 10 17Z', 'M9 9 21 11M10 17h9M8 23h18M14 12l2 2-2 2-2-2Z'],
  ['M5 26 18 12 16 5 21 9 26 9 27 4 29 12 21 15 8 29Z', 'M18 12l4 4M12 18l3 3M21 5l2-3 2 3-2 3Z'],
  ['M6 7 22 3 26 23 10 28 6 25Z', 'M10 26 7 22 25 18M10 6l3 14M14 12l3-4 4 3-3 5Z'],
];
export function gearIcon(slot, item) {
  const [shape, trim] = glyphs[slot];
  const gem = item ? dyes[item.aspect] : '#8ba1b5';
  return `<span aria-hidden="true" class="gearIcon" style="--dye:${gem}"><svg viewBox="0 0 32 32"><path d="${shape}"/><path d="${trim}"/></svg></span>`;
}
export function itemInfo(item) {
  return `<span class="itemInfo"><strong>${item.name}</strong><span>+${item.hp} HP · +${item.power}% ${aspects[item.aspect]}${item.aspect === 3 ? '' : ' damage'}</span></span>`;
}
export function lootLabel(item, duplicate) {
  return `<span class="lootLabel q${item.tier}">${gearIcon(item.slot, item)}<span>${qualities[item.tier]} · ${item.name}<small>${duplicate ? 'Already owned' : 'Added to Gear'}</small></span></span>`;
}
