import { game } from '../core/session.js';
import { clamp, cos, sin, hyp, TAU } from '../core/math.js';
import { playTone } from '../core/audio.js';
import { burst, hit, hurt, ripple } from './combat.js';

export const hubRadius = 2.45,
  handRadius = 0.51,
  inkRadius = 0.84;
export const windup = 1.8,
  recordTime = 3.2,
  dryTime = 1.55,
  burnTime = 5;
export const chimeDelay = 4,
  parryWindow = 0.75;
const cycle = recordTime + dryTime + burnTime;

export function setupKeeper(b) {
  const max = 72000;
  Object.assign(b, {
    x: 0,
    z: 0,
    a: 0,
    s: 2.55,
    speed: 0,
    name: 'Veyr',
    keeper: true,
    hp: max,
    max,
    phase: 1,
    hpFloor: max * 0.7,
  });
  resetHands(b);
}

// Restart with the player in the middle of a gap, including after a reflection.
function resetHands(b) {
  const count = b.phase === 3 ? 3 : 2;
  b.dial = {
    angle: Math.atan2(game.player.z, game.player.x) + Math.PI / count,
    count,
    direction: b.phase === 2 ? -1 : 1,
    time: -windup,
    trail: [],
    nextSample: 0,
    touching: false,
  };
}

function midnight(b) {
  const d = b.dial;
  d.trail.length = 0;
  d.chime = game.time + chimeDelay;
  playTone(370, 140, 1.1, 0.07, 'triangle');
}

// Also called after projectile hits, so a burst cannot skip an entire phase.
export function syncKeeper(b) {
  if (!b?.keeper || b.hp <= 0 || b.hp > b.hpFloor) return;
  b.phase++;
  b.hpFloor = b.phase === 2 ? b.max * 0.35 : 0;
  resetHands(b);
  ripple(b, 8, '#75fbff');
  if (b.phase === 3) midnight(b);
  else playTone(250, 900, 0.65, 0.065, 'triangle');
}

export function handAngles(d) {
  return Array.from({ length: d.count }, (_, i) => d.angle + (i * TAU) / d.count);
}

export function inkState(d) {
  if (d.time < 0 || d.chime) return '';
  if (d.time < recordTime) return 'record';
  return d.time < recordTime + dryTime ? 'dry' : 'burn';
}

// Treat consecutive samples as capsules. Dashing during recording leaves
// a continuous line, even at a low frame rate.
function onInk(p, trail) {
  return trail.some((a, i) => {
    const b = trail[i + 1] || a;
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return hyp(p.x - a.x - t * dx, p.z - a.z - t * dz) < inkRadius;
  });
}

function updateMidnight(b) {
  const d = b.dial,
    p = game.player;
  if (game.time < d.chime) return;
  if (!d.open) {
    d.open = true;
    playTone(900, 1320, 0.22, 0.07, 'triangle');
    ripple(p, 3, '#77fff7');
  }
  // Require a fresh dash. Gear immunity still works but can't reflect the hit.
  if (p.blink?.start >= d.chime) {
    hit(b, 1800, 'Veilstep');
    burst(b.x, b.z, '#7cfff6', 22);
    b.reflected = game.time;
    b.from = { x: p.x, z: p.z };
    playTone(500, 1450, 0.55, 0.09, 'triangle');
  } else if (game.time >= d.chime + parryWindow) {
    hurt(68);
    b.missed = game.time;
    ripple(p, 6, '#ff496c');
  } else return;
  resetHands(b);
}

export function updateKeeper(b, dt) {
  if (b.hp <= 0) return;
  syncKeeper(b);
  const p = game.player,
    d = b.dial;
  b.motion += dt;
  b.flash -= dt;
  b.frozen = Math.max(0, b.frozen - dt);
  b.a = Math.atan2(p.x, p.z);
  if (d.chime) return updateMidnight(b);
  d.time += dt;
  if (d.time < 0) return;
  if (b.phase >= 2 && d.time >= cycle) {
    if (b.phase === 3) return midnight(b);
    d.time -= cycle;
    d.trail = [];
    d.nextSample = 0;
  }
  if (hyp(p.x, p.z) < hubRadius) hurt(36);
  // A beam can hit once per crossing. Count airborne contacts too so
  // a correctly timed jump or dash stays safe through the trailing edge.
  d.angle += dt * d.direction * [0, 1.02, 1.24, 1.32][b.phase];
  const touching = handAngles(d).some(
    (a) => p.x * cos(a) + p.z * sin(a) > 0 && Math.abs(p.x * sin(a) - p.z * cos(a)) < handRadius,
  );
  if (touching && !d.touching && p.y < 0.56) hurt(34);
  d.touching = touching;
  if (b.phase === 1) return;
  const state = inkState(d);
  if (state === 'record' && d.time >= d.nextSample) {
    d.trail.push({ x: p.x, z: p.z });
    d.nextSample = d.time + 0.072;
  } else if (state === 'burn' && onInk(p, d.trail)) hurt(31);
}

export function keeperCue(b) {
  const d = b.dial;
  const seconds = (t) => (Math.ceil(Math.max(0, t) * 10) / 10).toFixed(1) + 's';
  if (d.chime) {
    const t = d.chime - game.time;
    return t > 0
      ? ['Midnight · ' + seconds(t), 'Wait for the flash', '#ffe290', t / chimeDelay]
      : ['Midnight', 'Dash NOW to reflect!', '#75fff9', 1 + t / parryWindow];
  }
  if (game.time - b.reflected < 1.2) return ['Midnight', 'Reflected!', '#73fff0', 1];
  if (game.time - b.missed < 1.2) return ['Midnight', 'Missed the dash', '#ff866a', 0];
  if (d.time < 0)
    return ['Clock Sweep · ' + seconds(-d.time), 'Jump the gold hands', '#ffd669', -d.time / windup];
  if (hyp(game.player.x, game.player.z) < hubRadius)
    return ['Clock Sweep', 'Leave the center!', '#ff765a', 1];
  if (b.phase === 1) return ['Clock Sweep', 'Jump the gold hands', '#ffd669', 1];
  switch (inkState(d)) {
    case 'record':
      return [
        'Time Ink · ' + seconds(recordTime - d.time),
        'Your path is being traced',
        '#da9aff',
        1 - d.time / recordTime,
      ];
    case 'dry':
      return [
        'Time Ink · ' + seconds(recordTime + dryTime - d.time),
        'Leave the pink trail!',
        '#ff74be',
        (recordTime + dryTime - d.time) / dryTime,
      ];
    default:
      return [
        'Time Ink · ' + seconds(cycle - d.time),
        'Avoid the burning trail',
        '#ff5288',
        (cycle - d.time) / burnTime,
      ];
  }
}
