import { equipment, runLoot } from './equipment.js';
import { enableAudio, muted, playTone } from '../core/audio.js';
import { $ } from '../core/dom.js';
import { touch } from '../core/input.js';
import { game, hint, mode } from '../core/session.js';
import { damageReport } from './damage-report.js';
import { regions, bossCount, waveCount } from '../game/constants.js';
import {
  adminMode,
  best,
  branchOf,
  iconOf,
  lanes,
  openRegion,
  recordRun,
  setBest,
  spellName,
} from '../game/progression.js';
import { beginRun } from '../game/run.js';
import { learnedSpells, spellLimit } from '../game/upgrades.js';
import { resetCamera, setView, wideView } from '../render/camera.js';
import { loadRegion } from '../render/environment.js';
import { changeQuality, quality } from '../render/graphics.js';
import { renderScene } from '../render/scene.js';
import { clock, updateHud } from './hud.js';
import { menu } from './lobby.js';
import { button, iconArt, spellClass, panel, setMode, storageNote } from './panels.js';
import { skillMenu } from './skill-tree.js';

function score(win = false) {
  return Math.floor(game.time) * 2 + game.kills * 10 + (win ? 1000 : 0);
}

function summary() {
  return (
    '<p>' +
    clock(game.time) +
    ' &nbsp; · &nbsp; ' +
    game.kills +
    ' defeated &nbsp; · &nbsp; Level ' +
    game.player.level +
    '</p>'
  );
}

function spellSummary() {
  const learned = learnedSpells(game.player.spellRanks);
  const spells = learned.map((s) => ({
    name: s.name,
    icon: s.icon,
    style: spellClass(s.school),
    label: `${s.role} · ${game.player.spellRanks[s.name]}/${s.max}`,
  }));
  for (const lane of lanes) {
    const ult = lane[8];
    if (game.stats[ult])
      spells.push({
        name: spellName(ult),
        icon: iconOf(ult),
        style: 'school' + branchOf(ult),
        label: 'Ultimate',
      });
  }
  if (!spells.length) return '';
  return (
    `<div class="slotCount">Spells ${learned.length}/${spellLimit}</div><div class="spellList">` +
    spells
      .map(
        ({ name, icon, style, label }) =>
          `<div class="${style}">${iconArt(icon)}<span>${name}<small>${label}</small></span></div>`,
      )
      .join('') +
    '</div>'
  );
}

function pause() {
  if (mode === 'pause') {
    setMode('play');
    return;
  }
  if (mode !== 'play') return;
  panel(
    'pause',
    adminMode ? 'Paused · Admin' : 'Paused',
    (adminMode ? '<p>Test run · Progress is not saved</p>' : '') +
      '<b>' +
      regions[game.region].name +
      '</b>' +
      summary() +
      spellSummary() +
      button('Resume', 'go') +
      button(wideView ? 'Shoulder View' : 'Wide View', 'camera', true) +
      button('Graphics · ' + quality, 'quality', true) +
      button(muted ? 'Unmute' : 'Mute', 'audioBtn', true) +
      button('Main Menu', 'exit', true),
  );
  $('quality').onclick = () => {
    changeQuality();
    renderScene(game);
    $('quality').textContent = 'Graphics · ' + quality;
  };
  $('camera').onclick = () => {
    switchView();
    $('camera').textContent = wideView ? 'Shoulder View' : 'Wide View';
  };
  $('go').onclick = pause;
  $('exit').onclick = menu;
  $('audioBtn').onclick = () => {
    $('sound').click();
    $('audioBtn').textContent = muted ? 'Unmute' : 'Mute';
  };
}

function finish(win) {
  let n = score(win),
    record = !adminMode && n > best;
  if (record) {
    setBest(n);
  }
  playTone(win ? 330 : 190, win ? 1100 : 45, 0.85, 0.1, 'triangle');
  const wasOpen = openRegion(game.region + 1);
  const first = recordRun(win, n),
    region = regions[game.region],
    id = game.region;
  const reward = game.earned
    ? '<p class="points">✦ +' +
      game.earned +
      ' skill point' +
      (game.earned === 1 ? '' : 's') +
      ' this run</p>'
    : '';
  const unlocked = first && !wasOpen && openRegion(id + 1);
  const unlock = unlocked
    ? '<p><b>' + regions[id + 1].name + ' unlocked!</b></p>'
    : first && id === regions.length - 1
      ? '<p><b>Veilgarden conquered!</b></p>'
      : '';
  // Opening the backpack and returning must not grant rewards a second time.
  function showResult() {
    const progress =
      region.name +
      ' · ' +
      game.bossesDown +
      ' / ' +
      bossCount +
      ' bosses' +
      (win ? '' : ' · Wave ' + game.wave + ' / ' + waveCount);
    panel(
      'end',
      win ? 'Victory' : 'Defeat',
      '<div class="over">' +
        progress +
        '</div>' +
        summary() +
        '<p><b>' +
        n +
        ' points</b>' +
        (record ? ' &nbsp; · &nbsp; New high score!' : '') +
        '</p>' +
        reward +
        unlock +
        runLoot(game.loot) +
        damageReport(game) +
        storageNote() +
        '<div class="reportActions">' +
        button(win ? 'Atlas' : 'Play Again', 'retry') +
        button('Gear', 'gearEnd', true) +
        button('Skill Tree', 'treeEnd', true) +
        (win ? '' : button('Atlas', 'exit', true)) +
        '</div>',
    );
    $('panel').classList.add('report', win ? 'victory' : 'defeat');
    $('retry').onclick = win ? menu : () => startRun(id);
    $('gearEnd').onclick = () => equipment(showResult, null, 'Results');
    $('panel')
      .querySelectorAll('[data-loot]')
      .forEach((btn) => (btn.onclick = () => equipment(showResult, btn.dataset.loot, 'Results')));
    $('treeEnd').onclick = () => skillMenu();
    if (!win) $('exit').onclick = menu;
  }
  showResult();
}

function startRun(region = 0) {
  if (!openRegion(region)) return;
  loadRegion(region);

  resetCamera();
  enableAudio();
  playTone(250, 780, 0.39, 0.066);
  setMode('play');
  beginRun(region);
  hint(
    touch ? 'Left side to move · Right side to look' : 'WASD to move · Space to jump · Shift to dash',
    4,
  );
  updateHud();
  renderScene(game);
}

function switchView() {
  setView(!wideView, mode === 'pause');
  try {
    localStorage.solvaktView = wideView ? 'wide' : 'shoulder';
  } catch {}
  if (mode === 'play') hint(wideView ? 'Wide view' : 'Shoulder view', 1.25);
  else if (mode === 'pause') renderScene(game);
}

export { finish, pause, startRun, switchView };
