import { aspects, dyes, qualities } from '../game/gear.js';

// Silhouette and engraved trim for each of the six equipment slots.
const glyphs = [
  ['M5 26 18 12 16 5 21 9 26 9 27 4 29 12 21 15 8 29Z', 'M18 12l4 4M12 18l3 3M21 5l2-3 2 3-2 3Z'],
  [
    'M4 23 10 18 14 7 24 4 19 10 24 19 29 23 22 26 9 26Z',
    'M10 18Q16 21 24 19M11 15Q16 18 22 16M14 23l2-2 2 2-2 2Z',
  ],
  [
    'M3 19 5 11 10 7 16 11 22 7 27 11 29 19 22 24 16 19 10 24Z',
    'M4 16 10 19 16 14 22 19 28 16M10 7v6M22 7v6',
  ],
  [
    'M11 4 16 9 21 4 28 8 25 15 21 13 20 17 25 27 7 27 12 17 11 13 7 15 4 8Z',
    'M12 17h8M12 20h9M16 9v8M13 26l3-6 3 6',
  ],
  [
    'M11 5Q16 2 21 5L27 25 21 24 16 28 10 24 4 25Z',
    'M11 5 16 11 21 5M13 13 10 24M19 13 21 24M14 19l2-3 2 3-2 3Z',
  ],
  [
    'M10 26 9 21 4 14Q3 10 7 11L11 14 9 6Q10 3 13 5L15 10 15 4Q17 2 19 4L20 10 21 5Q24 4 24 8L24 13Q28 8 28 12L25 20 24 26Z',
    'M10 21h15M15 16l2-3 3 3-3 3Z',
  ],
];
const ornate = {
  1: [
    'M5 15 3 4 11 11 16 6 21 11 29 4 27 15 25 25 20 28 20 19 16 21 12 19 12 28 7 25Z',
    'M6 13 16 18 26 13M10 15 16 10 22 15',
  ],
  4: [
    'M12 7 16 5 20 7 20 12 30 5 27 14 30 13 24 20 26 25 16 29 6 25 8 20 2 13 5 14 2 5 12 12Z',
    'M5 9 16 19 27 9M12 18 10 24 16 26 22 24 20 18',
  ],
};
// Place each jewel on the matching piece, from the staff's tip to the glove's cuff.
const jewels = [
  [21, 11],
  [17, 18],
  [16, 16],
  [16, 14],
  [16, 15],
  [17, 19],
];
function ornament(slot, tier) {
  if (!tier) return '';
  const [x, y] = jewels[slot];
  const wings = tier >= 2 ? '<path class="wings" d="M-1 0 -7 -4 -5 0 -2 2 0 5 2 2 5 0 7 -4 1 0Z"/>' : '';
  const rays = tier === 3 ? '<path class="rays" d="M0 -8V7M-8 0H8M-5 -5L5 5M-5 5L5 -5"/>' : '';
  return `<g transform="translate(${x} ${y})">${wings}${rays}<path class="jewel" d="M0 -4 3 0 0 4 -3 0Z"/></g>`;
}

export function gearIcon(slot, item) {
  const [shape, trim] = item?.tier >= 2 && ornate[slot] ? ornate[slot] : glyphs[slot];
  const gem = item ? dyes[item.aspect] : '#8ba1b5';
  return `<span aria-hidden="true" class="gearIcon" style="--dye:${gem}"><svg viewBox="0 0 32 32"><path d="${shape}"/><path d="${trim}"/>${ornament(slot, item?.tier)}</svg></span>`;
}
export function itemInfo(item) {
  return `<span class="itemInfo"><strong>${item.name}</strong><span>+${item.hp} HP · +${item.power}% ${aspects[item.aspect]}${item.aspect === 3 ? '' : ' damage'}</span></span>`;
}
export function lootLabel(item, duplicate) {
  return `<span class="lootLabel q${item.tier}">${gearIcon(item.slot, item)}<span>${qualities[item.tier]} · ${item.name}<small>${duplicate ? 'Already owned' : 'Added to Gear'}</small></span></span>`;
}
