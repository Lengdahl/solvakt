// Ability IDs in reading order on the 4 × 4 painted sheet. Passive talents
// keep the engraved symbols so starting skills and ultimates stand out.
const painted = [72, 110, 111, 75, 86, 87, 97, 96, 105, 106, 107, 108, 109, 80, 91, 102];
const arrow = 'M4 28 20 9 15 9 29 3 23 17 23 12 7 28 7 25Z';
const wolf =
  'M3 4 12 10 16 8 20 10 29 4 26 17 28 19 22 22 16 30 10 22 4 19 6 17ZM8 14 14 16 13 19ZM24 14 18 16 19 19ZM13 23H19L16 26Z';
const feather = 'M4 29 14 16 8 20 10 12 18 5 29 3 26 13 19 16 24 16 17 22 11 22 6 30ZM12 20 25 7 16 18Z';
const leaf = 'M4 28Q5 8 29 3Q27 25 9 25L6 30ZM8 23 24 8 12 23Z';
const heart = 'M16 28 4 16Q0 5 10 5L16 10 22 5Q32 5 28 16Z';
const thorn = 'M3 25 4 11 11 20 9 7 16 15 23 7 21 20 28 11 29 25 16 29ZM12 22 16 26 20 22 16 17Z';
const star = 'M16 2 19 12 29 16 19 20 16 30 13 20 3 16 13 12Z';
const symbols = {
  73: 'M2 16Q16-2 30 16Q16 34 2 16ZM8 16 16 22 24 16 16 10ZM13 16 16 13 19 16 16 19Z',
  74: 'M4 3Q36 16 4 29L15 18H9V14H15ZM7 15 26 15 24 11 31 16 24 21 26 17H7Z',
  76: 'M3 24 12 3 12 16 26 3 18 19 28 14 20 29 21 22 10 27 15 16Z',
  77: arrow + 'M3 16 14 4 8 15ZM16 29 27 18 21 28Z',
  78: feather,
  79: star + 'M3 4 12 9 10 11ZM29 4 20 9 22 11ZM3 28 12 23 10 21ZM29 28 20 23 22 21Z',
  81: 'M3 27 9 12 5 13 12 3 16 13 13 12 8 27ZM15 25 23 12 19 13 28 5 29 18 26 14 20 29Z',
  82: arrow,
  83: 'M4 7 16 3 28 7 25 22 16 30 7 22ZM10 12 16 24 22 12 16 16Z',
  84: 'M6 22Q16 3 26 22Q28 29 16 26Q4 29 6 22ZM3 9Q10 7 8 15Q3 18 3 9ZM10 4Q17 2 14 11Q10 12 10 4ZM22 4Q15 2 18 11Q22 12 22 4ZM29 9Q22 7 24 15Q29 18 29 9Z',
  85: 'M2 6 12 13 16 4 20 13 30 6 25 23 16 30 7 23ZM9 15 16 25 23 15 16 19Z',
  88: 'M2 24 10 8 21 5 11 10 8 17ZM10 27 16 12 26 7 19 15 16 24ZM19 28 25 15 30 13 25 25Z',
  89: heart + 'M13 10H19V14H23V19H19V23H13V19H9V14H13Z',
  90: 'M17 2Q32 15 22 26L16 30Q-3 24 8 9L11 15ZM11 21 16 26 21 21 17 13 16 19Z',
  92: wolf,
  93: heart,
  94: leaf,
  95: feather,
  98: 'M16 3 25 14 16 29 7 14ZM16 9 13 15 16 22 19 15ZM1 9 6 16 4 22ZM31 9 26 16 28 22Z',
  99: 'M2 23 6 11 9 20 14 4 17 20 25 7 24 21 30 16 25 27 7 27Z',
  100: 'M7 25 16 17 24 24 28 21 25 17 16 11 8 18 5 15 8 11 16 5 30 14 30 23 24 30 16 23 11 28 3 27 2 20Z',
  101: 'M16 2Q-8 29 16 29Q40 29 16 2ZM8 21 14 24 9 16Z',
  103: star,
  104: heart,
};
const palettes = [
  ['#86efff', '#1953b0'],
  ['#ffda78', '#a54322'],
  ['#96ffad', '#0a7f64'],
  ['#ff9968', '#b4192a'],
];
export function rangerIcon(n) {
  const cell = painted.indexOf(n);
  if (cell >= 0) {
    const x = ((cell % 4) * 100) / 3,
      y = (Math.floor(cell / 4) * 100) / 3;
    return `<i class="paint rangerSpell" aria-hidden="true" style="background-position:${x}% ${y}%"></i>`;
  }
  const school = [90, 103].includes(n) ? 3 : n < 83 ? 0 : n < 94 ? 1 : 2;
  const [light, deep] = palettes[school];
  return `<i class="paint rangerArt" aria-hidden="true" style="--shine:${light};--deep:${deep}"><svg viewBox="0 0 32 32"><path d="M1 22 16 1 4 18 30 2 12 24 31 10 14 31 19 22Z" opacity=".23" fill="${light}"/><path fill-rule="evenodd" d="${symbols[n]}"/><path fill="${light}" d="M5 2 6 5 9 6 6 7 5 10 4 7 1 6 4 5ZM25 20 26 24 30 25 26 26 25 30 24 26 20 25 24 24Z"/></svg></i>`;
}
