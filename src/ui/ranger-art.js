// Cells in reading order. Talents that grant spells share that spell's art.
const spells = [72, 110, 111, 75, 86, 87, 97, 96, 105, 106, 107, 108, 109, 80, 91, 102];
const talents = [
  112, 73, 74, 76, 77, 78, 79, 81, 82, 83, 84, 85, 113, 88, 89, 90, 92, 93, 94, 95, 98, 99, 100, 101,
  103,
];

export function rangerIcon(n) {
  const skill = spells.indexOf(n);
  const cell = skill >= 0 ? skill : talents.indexOf(n);
  const columns = skill >= 0 ? 4 : 5;
  const row = Math.floor(cell / columns);
  const step = 100 / (columns - 1);
  // The fourth row on the talent sheet is slightly shorter than the others.
  const shortRow = skill < 0 && row === 3;
  const x = (cell % columns) * step;
  const y = shortRow ? 73.8 : row * step;
  const art = skill >= 0 ? 'rangerSpell' : 'rangerTalent';
  return `<i class="paint ${art}" aria-hidden="true" style="background-position:${x}% ${y}%${shortRow ? ';background-size:500% 540%' : ''}"></i>`;
}
