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
];
function iconArt(n) {
  if (n >= 36)
    return `<i class="paint graveGlyph" aria-hidden="true" style="--soul:${['#6dffdb', '#ff9952', '#d696ff', '#ff5876'][n - 36]}"><svg viewBox="0 0 32 32"><path fill-rule="evenodd" d="${graveGlyphs[n - 36]}"/></svg></i>`;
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
