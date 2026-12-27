import { $ } from '../core/dom.js';
import { rand, sin } from '../core/math.js';
import { mode, setRun } from '../core/session.js';
import { stages, finale } from '../game/constants.js';
import { adminMode, freePoints, openRegion, profile, saveProgress } from '../game/progression.js';
import { H, W, circ, ctx, glow } from '../render/viewport.js';
import { button, panel, setMode } from './panels.js';

// Previewing a locked destination never changes the last playable selection.
let previewMap = profile.map;

function testStatus() {
  const count = profile.gear.worn.filter(Boolean).length;
  return `<div class="mapStats testStatus"><div><span><small>Admin mode</small>${count} / ${profile.gear.worn.length} Legendary</span></div>
    <button id="leaveTest">Exit Admin</button></div>`;
}

const symbolFor = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';

function showMap(i, remember = false) {
  if (!stages[i] || mode !== 'menu') return;
  const r = stages[i],
    { difficulty, info: description } = r,
    locked = !openRegion(i);
  previewMap = i;
  if (remember && !locked && profile.map !== i) {
    profile.map = i;
    saveProgress();
  }
  const scenes = $('scenery').children;
  stages.forEach((_, n) => {
    scenes[n].classList.toggle('current', n === i);
    $('region' + n).setAttribute('aria-pressed', String(n === i));
  });
  const points = profile.scores[i];
  $('mapDetails').innerHTML =
    '<div class="eyebrow">' +
    (i === finale ? 'Final duel' : 'Isle 0' + (i + 1)) +
    '<i></i>' +
    difficulty +
    '</div>' +
    '<h2>' +
    r.name +
    '</h2><p>' +
    (i === finale ? '' : 'Six waves · Three bosses. ') +
    description +
    '</p>' +
    (adminMode
      ? testStatus()
      : '<div class="mapStats">' +
        '<div>' +
        symbolFor('oni') +
        '<span><small>Final boss</small>' +
        r.bosses.at(-1) +
        '</span></div>' +
        '<div>' +
        symbolFor('cup') +
        '<span><small>Map best</small>' +
        (points ? points.toLocaleString('en-US') + ' pts' : '—') +
        '</span></div></div>');
  if (adminMode)
    $('leaveTest').onclick = () => {
      const url = new URL(location.href);
      url.searchParams.delete('admin');
      location.replace(url.href);
    };
  $('start').disabled = locked;
  $('start').innerHTML =
    symbolFor(locked ? 'lockIcon' : 'playIcon') +
    '<span>' +
    (locked ? 'Locked' : adminMode ? 'Start Test' : 'Start Run') +
    '</span>';
  const requirement = !locked
    ? ''
    : i === finale
      ? 'Clear all four islands first.'
      : 'Clear ' + stages[i - 1].name + ' first.';
  $('requirement').textContent = requirement;
  $('requirement').hidden = !locked;
  $('start').setAttribute(
    'aria-label',
    locked ? 'Locked. ' + requirement : (adminMode ? 'Start Test in ' : 'Start Run in ') + r.name,
  );
}

function refreshLobby() {
  updateBadge();
  const count = stages.filter((_, i) => openRegion(i)).length;
  $('unlocked').textContent = adminMode
    ? 'Test only · No progress saved'
    : count + ' / ' + stages.length + ' unlocked';
  $('mapList').innerHTML = stages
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
        r.difficulty +
        '">' +
        '<span class="caption">' +
        symbolFor(locked ? 'lockIcon' : cleared ? 'cup' : 'mapIcon') +
        r.name +
        '</span></button>'
      );
    })
    .join('');
  stages.forEach((r, i) => {
    const el = $('region' + i);
    el.onclick = () => showMap(i, true);
    el.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const n = stages.length,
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
  const gearHelp = adminMode
    ? 'Admin mode gives you a temporary Legendary set. Choose a preset or swap individual pieces in Gear. Test runs skip boss loot, skill point rewards, unlocks and records. Select Exit Admin on the atlas to return to your save.'
    : '<b>Gear</b> is saved after every island boss, even on a lost run. Equip items after the round or from the atlas. Select a slot to find its bosses. Later islands and final bosses have better odds of rare gear.';
  panel(
    'help',
    'Star Mage',
    '<div class="guide"><p>On each island, survive six 30-second waves. A boss arrives after every pair. The first two victories grant a level and restore 22 HP before healing bonuses. Defeat all three to unlock the next island. Clear all four islands to enter Skyvault. Choose five max-rank spells and defeat the Prism Titan for a guaranteed Legendary and a bonus Epic or Legendary. At two-thirds health each island boss starts a timed challenge. The Titan charges down a pink lane between elemental attacks. Sidestep or dash out of its path. Below half health, expect faster charges, three fire rings, three seeds and a smaller frost shelter. At 65% HP he flies and fires for 15 seconds. At 30%, kill the two wardens to break his shield. Each heals him for 216 HP per second. Leave the green cross and jump the blue wave. Follow the prompt and the bright markers on your radar. Success staggers the boss for 3 seconds and increases your damage by 35%. Your staff automatically targets the strongest enemy in range, even behind you. Fire, Frost and Nature staves make bolts use the matching damage bonus. Single-target spells prioritize bosses.</p><p><b>Move</b> with WASD. Drag the mouse or use the left and right arrow keys to turn. Scroll to zoom. Press <b>C</b> or open the pause menu to switch between shoulder and wide views. On mobile, drag on the left half to move and the right half to look around.</p><p><b>Winter Bell (Q)</b> freezes nearby enemies. <b>Veilstep (Shift)</b> dashes through enemies and damages them. <b>Jump (Space)</b> to clear a shockwave or ground eruption. You can steer, cast and dash in midair. On mobile, tap the action buttons.</p><p>Hover over a spell on the bottom bar to see its damage and bonuses. On a touchscreen, tap an automatic spell to inspect it. The numbers count down in seconds.</p><p>Choose up to <b>five spells</b> per run. Starting Pact spells count toward the five. Once your slots are full, level up the spells you chose. Staff attacks, controls, passives and ultimates are separate. Pair <b>Glacial Lance</b> with a freeze for extra damage. <b>Spirit Bloom</b> heals you even away from enemies. <b>Windstride</b> gives a burst of speed while moving. Gear and talents improve your basic attack between runs.</p><p>In the <b>Skill Tree</b>, select a talent and press Learn. Follow the links to unlock starting spells, choose one specialization per branch and spend 5 points in a branch to reach its ultimate. Spend one more point below an ultimate to choose one of two upgrades. Mix branches freely within the 18-point limit. Refunds are free.</p><p><b>Collect blue crystals</b> for experience and green ones for health. Red dots on the radar mark enemies. Watch for warning arrows and dodge marked attacks.</p><p>' +
      gearHelp +
      '</p></div>' +
      button('Back', 'back'),
    'How to Play',
  );
  $('back').onclick = menu;
}

function bindLobby() {
  if (adminMode) {
    document.title = 'Admin · ' + document.title;
    $('life').querySelector('header').textContent = 'Admin test';
  }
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
