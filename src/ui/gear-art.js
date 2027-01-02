import { legendaryPower } from '../game/legendary.js';
import { aspects, dyes, itemDye, minionDye, qualities } from '../game/gear.js';
import { formatValue } from '../game/spellbook.js';
import { rangerIcon } from './ranger-art.js';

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

const hollow = [
  [
    'M7 29 18 9 15 7 19 5 22 2 22 6Q31 12 27 25Q25 16 21 13L10 30Z',
    'M18 9L22 12M11 20l4 2M17 7Q28 9 27 21',
  ],
  [
    'M4 5L12 12 16 3 20 12 28 5 25 18 22 24 19 23 16 29 13 23 10 24 7 18Z',
    'M8 15L14 18 10 19ZM24 15L18 18 22 19ZM16 23V12',
  ],
  [
    'M2 5 10 11 13 5 16 13 20 5 23 11 30 5 28 21 21 28 16 20 11 28 4 21Z',
    'M4 15L10 19 14 15M28 15L22 19 18 15M7 21l3 2 3-2M25 21l-3 2-3-2',
  ],
  [
    'M3 5 10 3 16 10 22 3 29 5 25 14 22 12 24 23 16 30 8 23 10 12 7 14Z',
    'M16 10V27M8 10L16 15 24 10M10 15L16 19 22 15M10 20L16 24 22 20',
  ],
  [
    'M4 3 16 10 28 3 24 12 30 29 21 23 16 30 10 23 2 29 8 12Z',
    'M8 8L16 15 24 8M16 15V24M10 14L7 22M22 14L25 22',
  ],
  [
    'M9 29 7 18 3 9 10 14 9 3 15 12 17 2 20 12 25 4 24 15 30 10 25 21 23 29Z',
    'M9 22L16 25 24 22M10 14L16 20 24 15',
  ],
];
const field = [
  ['M3 4Q25 1 28 28L24 25Q20 9 6 8Z', 'M3 4L6 26L28 28M4 28L26 6M20 6L27 5 26 12M6 22L10 26'],
  ['M4 22 6 9 16 3 26 9 28 22 16 29Z', 'M6 20L11 12 16 10 21 12 26 20 16 25ZM11 19 14 20M21 19 18 20'],
  [
    'M2 5 12 9 16 15 20 9 30 5 27 15 30 12 25 23 18 23 16 19 14 23 7 23 2 12 5 15Z',
    'M4 9 13 19M28 9 19 19M3 15 10 22M29 15 22 22',
  ],
  ['M5 8 11 4 16 10 21 4 27 8 23 17 25 25 16 29 7 25 9 17Z', 'M8 8 23 22M24 8 9 22M8 20 16 24 24 20'],
  ['M10 5 16 9 22 5 29 26 22 23 16 30 10 23 3 26Z', 'M8 11 16 17 24 11M6 18 16 23 26 18'],
  ['M4 8 23 3 26 21 14 29Z', 'M7 13 23 8M12 24 25 16M10 11 21 18M12 21 21 10'],
];
export function gearIcon(slot, item, ranger = item?.ranger, steel = item?.vanguard) {
  const knight = [
    [
      'M4 23 10 17 7 14 9 12 12 15 23 3 29 3 28 9 16 19 18 21 16 23 13 20 7 27Z M20 15 26 13 30 16 29 24 24 29 19 24Z',
      'M13 18 26 6 M21 18 25 21 29 18 M25 21 24 26',
    ],
    ['M5 22 5 11 10 5 16 3 23 6 27 11 27 22 16 29Z', 'M6 13 14 16 14 25 M26 13 18 16 18 25 M16 4 16 13'],
    ['M2 19 4 9 11 6 16 14 22 6 29 9 31 19 22 24 16 21 10 24Z', 'M3 14 10 19 15 14 M17 14 22 19 30 14'],
    ['M4 7 10 4 16 9 22 4 28 7 24 19 25 24 16 29 7 24 8 19Z', 'M6 11 16 19 26 11 M8 18 16 24 24 18'],
    glyphs[4],
    field[5],
  ];
  const [shape, trim] = steel
    ? knight[slot]
    : ranger
      ? field[slot]
      : item?.hollow || item?.inherited
        ? hollow[slot]
        : item?.tier >= 2 && ornate[slot]
          ? ornate[slot]
          : glyphs[slot];
  const gem = item ? itemDye(item) : '#8ba1b5';
  return `<span aria-hidden="true" class="gearIcon" style="--dye:${gem}"><svg viewBox="0 0 32 32"><path d="${shape}"/><path d="${trim}"/>${ornament(slot, item?.tier)}</svg></span>`;
}
export function itemInfo(item, arrow = null) {
  const power = legendaryPower(item);
  const shot = arrow
    ? `<span class="bowHit" style="color:${dyes[arrow.school]}">${rangerIcon(arrow.icon)}${formatValue(arrow.normal)} ${aspects[arrow.school]} damage per arrow</span>`
    : '';
  return `<span class="itemInfo"><strong>${item.name}</strong>${item.hollow ? '<small class="setName">Hollow King · Necromancer</small>' : item.inherited ? '<small>Inherited · No set bonus</small>' : ''}
    <span>+${item.hp} HP · +${item.power}% ${aspects[item.aspect]}${item.aspect === 3 ? '' : ' damage'}</span>
    ${shot}${item.minionPower ? `<span style="color:${minionDye}">+${item.minionPower}% Minion Power</span>` : ''}
    ${power ? `<span class="powerNote">✦ <b>${power.name}</b> · ${power.text}</span>` : ''}</span>`;
}
export function lootLabel(item, duplicate) {
  return `<span class="lootLabel q${item.tier}">${gearIcon(item.slot, item)}<span>${qualities[item.tier]} · ${item.name}<small>${duplicate ? 'Already owned' : 'Added to Gear'}</small></span></span>`;
}
