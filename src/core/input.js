import { $ } from './dom.js';
import { cos, hyp, sin } from './math.js';
import { mode } from './session.js';
import { camYaw, scrollZoom, turnCamera } from '../render/camera.js';

const keys = new Set();
let control = null,
  look = null,
  stickX = 0,
  stickZ = 0;

const touch =
  globalThis.matchMedia?.('(pointer:coarse)').matches || globalThis.navigator?.maxTouchPoints > 0;

function release() {
  look = null;
  resetMove();
}

function resetMove() {
  control = null;
  stickX = stickZ = 0;
  $('stick').style.cssText = '';
  $('stick').firstChild.style.transform = '';
}

function direction() {
  let x = stickX + Number(keys.has('KeyD')) - Number(keys.has('KeyA')),
    z =
      stickZ +
      Number(keys.has('KeyS') || keys.has('ArrowDown')) -
      Number(keys.has('KeyW') || keys.has('ArrowUp')),
    n = hyp(x, z);
  return n > 0.09
    ? [
        (x * cos(camYaw) - z * sin(camYaw)) / n,
        (x * sin(camYaw) + z * cos(camYaw)) / n,
        Math.min(1, n * 1.35),
      ]
    : [0, 0, 0];
}

function bindInput({ jump, dash, nova, menu, pause, switchView, redraw }) {
  const cvs = $('screen');
  $('jump').onpointerdown = (e) => {
    e.preventDefault();
    jump();
  };
  $('jump').onclick = (e) => {
    if (!e.detail) jump();
  };
  $('dash').onpointerdown = (e) => {
    e.preventDefault();
    dash();
  };
  $('dash').onclick = (e) => {
    if (!e.detail) dash();
  };
  $('nova').onpointerdown = (e) => {
    e.preventDefault();
    nova();
  };
  $('nova').onclick = (e) => {
    if (!e.detail) nova();
  };
  cvs.oncontextmenu = (e) => e.preventDefault();
  cvs.onwheel = (e) => {
    if (mode === 'play') {
      e.preventDefault();
      scrollZoom(e.deltaY);
    }
  };
  cvs.onpointerdown = (e) => {
    if (mode !== 'play') return;
    cvs.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse' || e.clientX > innerWidth * 0.5) {
      if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
      return;
    }
    if (control) return;
    control = { id: e.pointerId, x: e.clientX, y: e.clientY };
    Object.assign($('stick').style, {
      left: e.clientX + 'px',
      top: e.clientY + 'px',
      bottom: 'auto',
      display: 'block',
      transform: 'translate(-50%,-50%)',
    });
  };
  cvs.onpointermove = (e) => {
    if (look?.id === e.pointerId) {
      let speed = e.pointerType === 'mouse' ? 0.006 : 4.7 / innerWidth;
      turnCamera((e.clientX - look.x) * speed, (e.clientY - look.y) * 0.003);
      look.x = e.clientX;
      look.y = e.clientY;
      return;
    }
    if (control?.id !== e.pointerId) return;
    let x = e.clientX - control.x,
      z = e.clientY - control.y,
      d = Math.max(36, hyp(x, z));
    stickX = x / d;
    stickZ = z / d;
    $('stick').firstChild.style.transform = 'translate(' + stickX * 25 + 'px,' + stickZ * 25 + 'px)';
  };
  cvs.onpointerup =
    cvs.onpointercancel =
    cvs.onlostpointercapture =
      (e) => {
        if (control?.id === e.pointerId) resetMove();
        if (look?.id === e.pointerId) look = null;
      };
  window.onkeydown = (e) => {
    let code = e.code;
    if (code === 'Escape' || code === 'KeyP') {
      if (!e.repeat) {
        if (mode === 'spellbook' || mode === 'pausedBook') $('leaveBook').click();
        else if (mode === 'gear') $('leaveGear').click();
        else if (['help', 'skills', 'mage', 'duel'].includes(mode)) menu();
        else pause();
      }
      return;
    }
    if (mode === 'level' && code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      $('reroll')?.click();
      return;
    }
    if (mode === 'level' && /^Digit[1-3]$/.test(code) && !e.repeat) {
      $('choice' + (Number(e.key) - 1))?.click();
      return;
    }
    if (mode !== 'play') return;
    if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
    keys.add(code);
    if (e.repeat) return;
    if (code === 'KeyC') switchView();
    if (code === 'Space') jump();
    if (code === 'ShiftLeft' || code === 'ShiftRight') dash();
    if (code === 'KeyQ') nova();
  };
  window.onkeyup = (e) => keys.delete(e.code);
  window.onblur = () => {
    keys.clear();
    release();
    if (mode === 'play') pause();
  };
  document.onvisibilitychange = () => {
    if (document.hidden && mode === 'play') pause();
  };
  window.onresize = () => {
    redraw();
  };
}

export { bindInput, direction, keys, release, stickX, touch };
