import { $ } from '../core/dom.js';
import { bossCount, waveCount } from '../game/constants.js';
import { touch } from '../core/input.js';
import { clamp } from '../core/math.js';
import { game } from '../core/session.js';

function clock(t) {
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t) % 60).padStart(2, '0');
}

function ui(id, s) {
  let el = $(id);
  if (el.textContent !== String(s)) el.textContent = s;
}

function bar(id, n) {
  $(id).style.width = clamp(100 * n, 0, 100) + '%';
}

function updateHud() {
  let player = game.player;
  ui('level', 'Level ' + player.level);
  ui('health', player.hp + ' / ' + player.max);
  bar('hp', player.hp / player.max);
  bar('xp', player.xp / player.need);
  ui('timer', clock(game.time));
  ui(
    'wave',
    game.boss
      ? 'Boss ' + (game.bossesDown + 1) + ' / ' + bossCount
      : 'Wave ' + game.wave + ' / ' + waveCount,
  );
  ui('kills', game.kills);
  $('boss').hidden = !game.boss;
  if (game.boss) {
    ui('bossName', game.boss.name);
    bar('bossHP', game.boss.hp / game.boss.max);
  }
  const cast = game.boss?.cast;
  const active = cast && cast.time <= cast.end;
  ui('hint', active ? cast.name + ' · ' + cast.cue : game.hintText);
  $('hint').hidden = !active && game.hint <= 0;
  const hint = $('hint');
  if (active) {
    hint.style.setProperty('--cast-color', cast.color);
    hint.style.setProperty('--cast-progress', Math.min(1, cast.time / cast.zones[0].at));
  }
  hint.classList.toggle('casting', !!active);
  let cd = Math.max(0, player.dashCD);
  let frost = Math.max(0, player.novaCD);
  $('nova').style.opacity = frost ? 0.65 : 1;
  $('nova').querySelector('span').textContent = frost
    ? frost.toFixed(1) + ' s'
    : touch
      ? 'Winter Bell'
      : 'Q';
  $('dash').style.opacity = cd ? 0.6 : 1;
  $('dash').querySelector('span').textContent = cd ? cd.toFixed(1) + ' s' : touch ? 'Veilstep' : 'Shift';
  $('jump').setAttribute('data-air', String(player.jumpTime > 0));
  $('jump').querySelector('span').textContent = touch ? 'Jump' : 'Space';
}

export { clock, updateHud };
