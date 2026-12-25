import { $ } from '../core/dom.js';
import { rand, sin } from '../core/math.js';
import { mode, setRun } from '../core/session.js';
import { regions } from '../game/constants.js';
import { freePoints, openRegion, profile, saveProgress } from '../game/progression.js';
import { H, W, circ, ctx, glow } from '../render/viewport.js';
import { button, panel, setMode } from './panels.js';

// Previewing a locked destination never changes the last playable selection.
let previewMap = profile.map;
const trials = [
  ['Normal', 'Survive five waves in the maple grove. Dodge the glowing circles before they erupt.'],
  ['Hard', 'Survive five waves beneath the aurora. Escape the frost circles before they slow you.'],
  [
    'Expert',
    'Survive five waves under a burning eclipse. Evade the trail of eruptions that follows you.',
  ],
];
const symbolFor = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';

function showMap(i, remember = false) {
  if (!regions[i] || mode !== 'menu') return;
  const [difficulty, description] = trials[i],
    r = regions[i],
    locked = !openRegion(i);
  previewMap = i;
  if (remember && !locked && profile.map !== i) {
    profile.map = i;
    saveProgress();
  }
  const scenes = $('scenery').children;
  regions.forEach((_, n) => {
    scenes[n].classList.toggle('current', n === i);
    $('region' + n).setAttribute('aria-pressed', String(n === i));
  });
  const points = profile.scores[i];
  $('mapDetails').innerHTML =
    '<div class="eyebrow">Isle 0' +
    (i + 1) +
    '<i></i>' +
    difficulty +
    '</div>' +
    '<h2>' +
    r.name +
    '</h2><p>' +
    description +
    '</p><div class="mapStats">' +
    '<div>' +
    symbolFor('oni') +
    '<span><small>Boss</small>' +
    r.boss +
    '</span></div>' +
    '<div>' +
    symbolFor('cup') +
    '<span><small>Map best</small>' +
    (points ? points.toLocaleString('en-US') + ' pts' : '—') +
    '</span></div></div>';
  $('start').disabled = locked;
  $('start').innerHTML =
    symbolFor(locked ? 'lockIcon' : 'playIcon') +
    '<span>' +
    (locked ? 'Locked' : 'Start Run') +
    '</span>';
  $('requirement').hidden = !locked;
  $('start').setAttribute(
    'aria-label',
    locked ? 'Locked. Defeat the Oni King in Moonlit Shrine.' : 'Start Run in ' + r.name,
  );
}

function refreshLobby() {
  updateBadge();
  const count = regions.filter((_, i) => openRegion(i)).length;
  $('unlocked').textContent = count + ' / ' + regions.length + ' unlocked';
  $('mapList').innerHTML = regions
    .map((r, i) => {
      const locked = !openRegion(i),
        cleared = profile.clears[i];
      const status = locked ? 'Locked' : cleared ? 'Cleared' : 'Unlocked';
      return (
        '<button class="destination' +
        (locked ? ' closed' : '') +
        '" id="region' +
        i +
        '" aria-label="' +
        r.name +
        ', ' +
        status +
        ', ' +
        trials[i][0] +
        '">' +
        '<span class="caption">' +
        symbolFor(locked ? 'lockIcon' : cleared ? 'cup' : 'mapIcon') +
        r.name +
        '</span></button>'
      );
    })
    .join('');
  regions.forEach((r, i) => {
    const el = $('region' + i);
    el.onclick = () => showMap(i, true);
    el.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const n = regions.length,
        k =
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
      $('region' + k).focus();
      showMap(k, true);
    };
  });
  showMap(previewMap);
}

const sparks = Array.from({ length: 95 }, () => [rand(), rand(), rand(), rand()]);

function menuFrame(t) {
  ctx.clearRect(0, 0, W, H);
  for (let [x, y, a, b] of sparks) {
    let X = ((x + 0.02 * sin(a * 7 + t * 0.42) - 0.01 * t + Math.ceil(0.01 * t) + 1) % 1) * W,
      Y = ((y - (0.013 + b * 0.028) * t + Math.ceil(0.05 * t)) % 1) * H;
    let r = (1 + sin(t * 1.4 + a * 88)) * (0.3 + b * 0.75);
    glow(ctx, X, Y, r * 5 + 0.05, previewMap === 1 ? '#73dbff' : '#ff8923', 0.48);
    circ(ctx, X, Y, r, previewMap === 1 ? '#bcedff' : '#ffd57b');
  }
}

function updateBadge() {
  $('balance').textContent = freePoints();
  $('balance').hidden = freePoints() === 0;
}

function menu() {
  setRun(null);
  setMode('menu');
  refreshLobby();
}

function showHelp() {
  panel(
    'help',
    'Star Mage',
    '<div class="guide"><p>Survive five 30-second waves and defeat the boss. Beat the Oni King in Moonlit Shrine to unlock Frostspire and Emberfall. Your staff automatically fires <b>Foxfire Dart</b> at the nearest enemy, even behind you.</p><p><b>Move</b> with WASD. Drag the mouse or use the left and right arrow keys to turn. Scroll to zoom. Press <b>C</b> or open the pause menu to switch between shoulder and wide views. On mobile, drag on the left half to move and the right half to look around.</p><p><b>Winter Bell (Q)</b> freezes nearby enemies. <b>Veilstep (Shift)</b> dashes through enemies and damages them. <b>Jump (Space)</b> to clear low shots or a ground eruption. You can steer, cast and dash in midair. On mobile, tap the action buttons.</p><p>Choose <b>Falling Sun</b> at level 2 to automatically rain fire on groups of enemies. At level 3, choose or upgrade <b>Ashwing</b>, <b>Jade Tithe</b> or <b>Rime Needle</b>. All cast automatically.</p><p>In the <b>Skill Tree</b>, select a talent and press Learn. Follow the links to unlock starting spells, choose one specialization per branch and spend 5 points in a branch to reach its ultimate. Mix branches freely.</p><p><b>Collect blue crystals</b> for experience and green ones for health. Red dots on the radar mark enemies. Watch for warning arrows and dodge red circles and shots.</p></div>' +
      button('Back', 'back'),
    'How to Play',
  );
  $('back').onclick = menu;
}

function bindLobby() {
  if (!document.fullscreenEnabled) $('full').hidden = true;
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $('full').hidden = true;
    }
  };
  document.onfullscreenchange = () => {
    $('full').ariaLabel = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
  };
  $('help').onclick = showHelp;
  refreshLobby();
}

export { bindLobby, menu, menuFrame, previewMap };
