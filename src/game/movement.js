import { applyWind, checkFooting } from './riftfall.js';
import { ripple, targetable } from './combat.js';
import { dashDelay } from './balance.js';
import { playTone } from '../core/audio.js';
import { direction, keys, stickX } from '../core/input.js';
import { TAU, cos, hyp, sin, dist } from '../core/math.js';
import { game, mode } from '../core/session.js';
import { airTime, arena, jumpHeight } from './constants.js';
import { advanceGait } from '../render/animation.js';
import { camYaw, follow, turnCamera } from '../render/camera.js';

function jumpDust(player, land) {
  const count = land ? 10 : 6;
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count,
      r = land ? 1.9 : 1;
    game.fx.push({
      x: player.x + 0.23 * cos(a),
      z: player.z + 0.23 * sin(a),
      y: 0.05,
      vx: r * cos(a),
      vz: r * sin(a),
      vy: land ? 1.18 : 1.75,
      color: i % 2 ? '#ffcd76' : '#fff4c4',
      life: land ? 0.22 : 0.32,
      size: 0.026,
    });
  }
}

function advanceJump(player, dt) {
  player.landing = Math.max(0, player.landing - dt);
  if (!player.jumpTime) return;
  // Solve the ballistic arc from game time so pause and frame rate cannot change its height.
  player.jumpTime = Math.max(0, player.jumpTime - dt);
  const t = player.jumpTime / airTime;
  player.y = 4 * jumpHeight * t * (1 - t);
  return player.jumpTime === 0;
}

function jump() {
  if (mode !== 'play' || game.player.fall || game.player.jumpTime > 0) return;
  const player = game.player;
  player.jumpTime = airTime;
  if (game.time < 4) game.hint = 0;
  jumpDust(player, false);
  playTone(260, 620, 0.14, 0.026, 'triangle');
}

function dash() {
  if (mode !== 'play' || game.player.fall || game.player.dashCD > 0) return;
  let player = game.player,
    [dx, dz, v] = direction();
  player.dx = v ? dx : sin(camYaw);
  player.dz = v ? dz : -cos(camYaw);
  if (game.time < 4) game.hint = 0;
  player.blink = {
    kind: 'blink',
    x: player.x,
    y: player.y,
    z: player.z,
    endX: player.x,
    endY: player.y,
    endZ: player.z,
    start: game.time,
    duration: 0.64,
  };
  game.spells.push(player.blink);
  if (game.powers?.blink || game.powers?.haunt) {
    ripple(player, 3.8, game.soul ? '#a55bfe' : '#7ae8ff');
    for (const f of game.foes) {
      if (!targetable(f) || dist(f, player) > 3.8) continue;
      if (game.powers.blink) f.frozen = Math.max(f.frozen || 0, f.type === 3 ? 0.33 : 1.5);
      if (game.powers.haunt) f.dreadUntil = game.time + 3;
    }
  }
  if (game.vanguard?.[24]) player.pursuitUntil = game.time + 2.2;
  player.dash = 0.2;
  player.immune = Math.max(player.immune, 0.4);
  player.dashCD = dashDelay(game.stats);
  player.touched = new Set();
  playTone(650, 65, 0.27, 0.078, 'triangle');
}

function movePlayer(dt) {
  const player = game.player;
  follow(dt, game.boss?.flight ? game.boss.lift : 0);
  turnCamera(dt * 2.35 * (Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))));
  player.lean +=
    (0.38 * (Number(keys.has('KeyA')) - Number(keys.has('KeyD')) - stickX) - player.lean) * dt * 10;
  let [dx, dz, v] = direction(),
    speed = v * 4.35 * (1 + 0.06 * game.stats[6]) * (player.chillUntil > game.time ? 0.61 : 1);
  if (game.time < player.pursuitUntil) speed *= 1.25;
  if (game.time <= player.windUntil) speed *= 1 + player.windSpeed / 100;
  if (player.dash > 0) {
    dx = player.dx;
    dz = player.dz;
    speed = 20;
  }
  const startX = player.x,
    startZ = player.z;
  player.moving = speed > 0;
  if (player.moving && game.time < 4) game.hint = 0;
  if (player.moving) {
    player.a = Math.atan2(dx, dz);
    player.x += dx * speed * dt;
    player.z += dz * speed * dt;
  }
  let len = hyp(player.x, player.z);
  const rift = game.boss?.rift;
  if (rift) applyWind(game.boss, player, dt);
  else if (len > arena) {
    player.x *= arena / len;
    player.z *= arena / len;
  }
  const landed = advanceJump(player, dt);
  if (rift) checkFooting(rift);
  if (player.fall) return;
  if (landed) {
    player.landing = 0.17;
    jumpDust(player, true);
    playTone(137, 58, 0.09, 0.024, 'triangle');
  }
  if (game.vanguard) {
    const from = player.steelYaw ?? -camYaw;
    const goal = player.cut && game.time - player.cut.time < 0.53 ? player.cut.angle + Math.PI : -camYaw;
    const d = goal - from;
    player.steelYaw = from + Math.atan2(sin(d), cos(d)) * (1 - Math.exp(-dt * 20));
  }
  advanceGait(player, player.x - startX, player.z - startZ, dt);
  if (player.dash > 0) {
    player.blink.endX = player.x;
    player.blink.endY = player.y;
    player.blink.endZ = player.z;
  }
}

export { dash, jump, movePlayer };
