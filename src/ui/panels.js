import { $ } from '../core/dom.js';
import { keys, release } from '../core/input.js';
import { changeMode } from '../core/session.js';
import { temporary } from '../game/progression.js';

function setMode(m) {
  changeMode(m);
  let home = ['menu', 'help', 'skills', 'mage', 'gear'].includes(m);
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
  return temporary
    ? '<p class="notice">Storage unavailable. Progress lasts until you close this page.</p>'
    : '';
}

// Talent artwork is ordered fire, nature, frost. Gear uses fire, frost, nature.
export const spellClass = (school) => 'school' + [0, 2, 1][school];

const iconArt = (n) =>
  '<i aria-hidden="true" class="paint" style="background-position:' +
  (n % 5) * 25 +
  '% ' +
  Math.floor(n / 5) * 20 +
  '%"></i>';

export { button, iconArt, panel, setMode, storageNote };
