import { chooseClass } from './ui/classes.js';
import { openSpellbook } from './ui/spellbook.js';
import { equipment } from './ui/equipment.js';
import { bindSound } from './core/audio.js';
import { $ } from './core/dom.js';
import { bindInput } from './core/input.js';
import { game, mode } from './core/session.js';
import { dash, jump } from './game/movement.js';
import { openRegion } from './game/progression.js';
import { tick } from './game/simulation.js';
import { nova } from './game/spells.js';
import { initGraphics, quality } from './render/graphics.js';
import { renderScene } from './render/scene.js';
import { resize } from './render/viewport.js';
import { updateHud } from './ui/hud.js';
import { levelUp } from './ui/level-up.js';
import { bindLobby, menu, menuFrame, previewMap } from './ui/lobby.js';
import { finish, pause, startRun, switchView } from './ui/run-screens.js';
import { mageMenu, skillMenu } from './ui/skill-tree.js';

let last = 0;

function redraw() {
  resize(quality);
  if (game) renderScene(game);
}

function startGame() {
  initGraphics();
  bindSound();
  bindLobby();
  bindInput({ jump, dash, nova, menu, pause, switchView, redraw });
  $('pause').onclick = pause;
  $('start').onclick = () => {
    if (mode === 'menu' && openRegion(previewMap)) startRun(previewMap);
  };
  $('openBook').onclick = () => openSpellbook(menu);
  $('gear').onclick = () => equipment(menu);
  $('mage').onclick = () => chooseClass(mageMenu, skillMenu);
  $('skills').onclick = () => skillMenu();
  requestAnimationFrame(frame);
}

function frame(now) {
  let dt = Math.min(0.09, (now - last) / 1000);
  last = now;
  if (mode === 'menu' || mode === 'help') menuFrame(now / 1000);
  else if (mode === 'play') {
    // Clamp each physics step so fast shots cannot skip their targets.
    while (dt > 0.000001 && mode === 'play') {
      let step = Math.min(1 / 45, dt);
      const result = tick(step);
      if (result === 'level') levelUp();
      else if (result) finish(result === 'victory');
      dt -= step;
    }
    updateHud();
    renderScene(game);
  }
  requestAnimationFrame(frame);
}

startGame();
