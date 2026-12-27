import { $ } from '../core/dom.js';
import { keys, release } from '../core/input.js';
import { changeMode } from '../core/session.js';
import { adminMode, temporary } from '../game/progression.js';

function setMode(m) {
  changeMode(m);
  let home = ['menu', 'help', 'skills', 'mage', 'gear', 'duel'].includes(m);
  $('home').hidden = $('art').hidden = !home;
  $('tools').hidden = m !== 'menu';
  $('hud').hidden = home;
  $('overlay').hidden = m === 'menu' || m === 'play';
  $('home').inert = m !== 'menu';
  $('hud').inert = m !== 'play';
  if (m !== 'play') {
    $('spellTip').hidden = true;
    keys.clear();
    release();
  }
}

function panel(m, title, html, top = '') {
  setMode(m);
  $('panel').className = m === 'level' ? 'cards' : '';
  $('panel').innerHTML =
    (top ? '<div class="over">' + top + '</div>' : '') + '<h2>' + title + '</h2>' + html;
  $('overlay').scrollTop = 0;
}

function button(text, id, second = false) {
  return '<button id="' + id + '" class="' + (second ? 'minor' : 'primary') + '">' + text + '</button>';
}

function storageNote() {
  if (adminMode) return '<p class="notice">Admin mode · Changes and results are temporary.</p>';
  return temporary
    ? '<p class="notice">Storage unavailable. Progress lasts until you close this page.</p>'
    : '';
}

// Talent artwork is ordered fire, nature, frost. Gear uses fire, frost, nature.
export const spellClass = (school) => 'school' + [0, 2, 1][school];

// The first 30 icons use the original sprite sheet.
const masteryGlyphs = [
  ['M16 5 19 12 26 15 19 18 16 26 13 18 6 15 13 12Z', 'M6 5l4 4m12 0 4-4M5 25l5-5m12 0 5 5'],
  [
    'M16 28C6 27 3 19 8 11Q9 16 12 16Q10 10 18 3Q16 10 21 15L24 9Q30 24 16 28ZM16 26Q22 23 16 16Q10 23 16 26Z',
    'M5 9 7 6M25 25l3-4',
  ],
  [
    'M16 3 26 14 21 13 28 19 18 17 18 22 14 22 14 17 4 19 11 13 6 14Z',
    'M16 21v8m0-8-7 2-4 4m11-6 7 2 4 4m-11-6-5 7m5-7 5 7',
  ],
  ['M8 21Q4 10 27 4Q25 23 11 23L22 11Z', 'M4 28 17 16M5 11H2m4 5H3m14 11h7'],
  [
    'M22 4A13 13 0 1 0 28 23A12 12 0 0 1 22 4Z M22 9 24 13 28 15 24 16 22 20 20 16 16 15 20 13Z',
    'M5 7 8 4m18 22-4 2',
  ],
  [
    'M16 2 19 13 29 9 22 16 29 23 19 19 16 30 13 19 3 23 10 16 3 9 13 13Z',
    'M11 5l5 4 5-4m-10 22 5-4 5 4M4 14l4 2-4 2m24-4-4 2 4 2',
  ],
];
const graveGlyphs = [
  'M8 21Q3 18 5 11Q8 3 16 3Q27 3 27 14Q27 19 23 21L22 27H10ZM9 12Q8 20 15 15ZM23 12Q24 20 17 15ZM15 21h2l-1-3ZM12 24v4m4-4v4m4-4v4',
  'M16 30Q-1 24 8 10L10 15Q16 10 14 2Q23 6 22 15L26 11Q32 24 16 30ZM12 21Q10 26 15 25L19 25Q23 24 20 19L16 14Z',
  'M4 13L9 5L8 10L16 2L24 10L23 5L28 13L16 29ZM8 14Q16 5 24 14Q16 24 8 14ZM16 9L19 14L16 19L13 14Z',
  'M26 8A13 13 0 1 0 26 24A11 11 0 0 1 26 8ZM22 10Q12 23 22 23Q31 23 22 10Z',

  'M16 3C11 11 5 15 5 20A11 11 0 0 0 27 20Q27 14 16 3ZM16 10Q12 17 10 20Q10 26 16 25Q12 23 16 10Z',
  'M4 28 3 12 7 4 10 12 8 25 14 25 12 7 16 2 20 7 18 25 24 25 22 12 25 4 29 12 28 28Z',
  'M3 29 12 10 29 3 21 21ZM9 24 24 8 15 13Z',
  'M16 2Q27 12 24 17L29 12Q30 27 16 30Q3 28 3 14L10 19Q8 10 16 2ZM16 13Q8 24 16 27Q24 24 16 13Z',
  'M2 25 12 9 22 5 29 8 22 9 29 16 20 18 14 27 15 20ZM16 12 23 12 19 15Z',
  'M5 26Q0 21 6 16L13 9 16 12 8 20Q6 24 11 24L19 16 22 19 15 26Q10 31 5 26ZM27 6Q32 11 26 16L19 23 16 20 24 12Q26 8 21 8L13 16 10 13 17 6Q22 1 27 6Z',
  'M3 29 13 16 9 13 29 3 20 16 24 19ZM18 10 13 13 17 15Z',
  'M4 7 16 2 28 7 26 20 16 30 6 20ZM8 10 16 7 24 10 22 19 16 25 10 19ZM14 11H18V21H14Z',
  'M16 3 20 12 28 16 20 20 16 29 12 20 4 16 12 12ZM16 10 13 16 16 22 19 16Z',
  'M5 4H27V8H24V11L19 16 24 21V24H27V28H5V24H8V21L13 16 8 11V8H5ZM11 8V10L16 15 21 10V8ZM11 24H21L16 19Z',
  'M3 5 11 13 16 4 21 13 29 5 25 24H7ZM7 26H25V29H7ZM16 13 13 18 16 22 19 18Z',
  'M14 4H18V27H14ZM12 6 4 9 4 14 12 11ZM20 6 28 9 28 14 20 11ZM12 14 5 17 6 22 12 19ZM20 14 27 17 26 22 20 19ZM12 22 8 24 12 29ZM20 22 24 24 20 29Z',
  'M16 2A14 14 0 1 0 30 16A12 12 0 0 1 16 2ZM21 7 24 14 30 16 24 18 21 25 18 18 12 16 18 14Z',
  'M10 3H22V7H20V11L26 16 24 28H8L6 16 12 11V7H10ZM16 13 11 20 16 26 21 20Z',
  'M4 28Q8 23 5 15C2 4 14 0 21 4Q29 8 26 17L30 26L21 22L20 30L15 25L10 30L11 21ZM8 10Q8 19 14 14ZM23 10L17 14Q23 19 23 10ZM13 21L16 16L19 21Z',
];
function iconArt(n) {
  if (n >= 36)
    return `<i class="paint graveGlyph" aria-hidden="true" style="--soul:${['#6dffdb', '#ff9952', '#d696ff', '#ff5876', '#71efca', '#7ccffa', '#ceeaff', '#ff985e', '#86f4cb', '#ff719d', '#ddaeff', '#ebd6b7', '#83f4f3', '#c1abff', '#ffe8a4', '#ffe3cc', '#ff929b', '#c695ff', '#62ffd5'][n - 36]}"><svg viewBox="0 0 32 32"><path fill-rule="evenodd" d="${graveGlyphs[n - 36]}"/></svg></i>`;
  if (n >= 30) {
    const [shape, detail] = masteryGlyphs[n - 30];
    return `<i class="paint masteryArt" aria-hidden="true"><svg viewBox="0 0 32 32"><path fill-rule="evenodd" d="${shape}"/><path d="${detail}"/></svg></i>`;
  }
  return (
    '<i aria-hidden="true" class="paint" style="background-position:' +
    (n % 5) * 25 +
    '% ' +
    Math.floor(n / 5) * 20 +
    '%"></i>'
  );
}

export { button, iconArt, panel, setMode, storageNote };
