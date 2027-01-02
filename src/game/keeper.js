import { game } from '../core/session.js';
import { clamp, cos, sin, hyp, TAU } from '../core/math.js';
import { playTone } from '../core/audio.js';
import { burst, hit, hurt, ripple } from './combat.js';

export const hubRadius = 2.45,
  handRadius = 0.59,
  inkRadius = 1.12;
export const windup = 1.5,
  recordTime = 3.2,
  dryTime = 1.15,
  burnTime = 5;
export const chimeDelay = 3.5,
  parryWindow = 0.5;
const finalPhaseHP = (b) => Math.round(b.max * 0.35);
export const lockLead = 2.5;
export const healLockDuration = 6;
const lockTimes = [recordTime - 0.2, recordTime + dryTime + 2.8];
const innerBand = { inner: true, min: hubRadius, max: 5.25 };
const outerBand = { inner: false, min: 7.55, max: 10.75 };
const sweeps = [
  { count: 3, speed: 1.15, direction: 1 },
  { count: 3, speed: 1.36, direction: -1 },
  { count: 4, speed: 1.48, direction: 1 },
];
const cycle = recordTime + dryTime + burnTime;

export function setupKeeper(b) {
  const max = 90000;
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
    outerFirst: false,
    hpFloor: Math.round(max * 0.7),
  });
  resetHands(b);
}

// Restart with the player in the middle of a gap, including after a reflection.
function resetHands(b) {
  const sweep = sweeps[b.phase - 1];
  b.dial = {
    ...sweep,
    angle: Math.atan2(game.player.z, game.player.x) + Math.PI / sweep.count,
    nextLock: 0,
    lock: null,
    time: -windup,
    trail: [],
    nextSample: 0,
    touching: false,
  };
}

function midnight(b) {
  const d = b.dial;
  d.trail.length = 0;
  d.lock = null;
  d.chime = game.time + chimeDelay;
  playTone(370, 140, 1.1, 0.07, 'triangle');
}

// Also called after projectile hits, so a burst cannot skip an entire phase.
export function syncKeeper(b) {
  if (!b?.keeper || b.hp <= 0 || b.hp > b.hpFloor) return;
  b.phase++;
  b.hpFloor = b.phase === 2 ? finalPhaseHP(b) : 0;
  b.outerFirst = false;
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
  if (p.blink?.start >= d.chime && p.blink.start < d.chime + parryWindow) {
    hit(b, 1800, 'Veilstep');
    burst(b.x, b.z, '#7cfff6', 22);
    b.reflected = game.time;
    b.from = { x: p.x, z: p.z };
    playTone(500, 1450, 0.55, 0.09, 'triangle');
  } else if (game.time >= d.chime + parryWindow) {
    // A block absorbs the blast, but only a timed Veilstep stops the rewind.
    const before = b.hp;
    b.hp = Math.min(finalPhaseHP(b), b.hp + b.max * 0.05);
    b.rewound = Math.round(b.hp - before);
    if (b.rewound) ripple(b, 4, '#69ffb5');
    hurt(88, { hazard: true });
    b.missed = game.time;
    ripple(p, 6, '#ff496c');
  } else return;
  resetHands(b);
}

export function inBand(lock, p) {
  const r = hyp(p.x, p.z);
  return r >= lock.min && r <= lock.max;
}

// The first lock resolves just before the trail stops recording. The second
// requires a different radius during the burn. Start the next trace in that
// same band so players never need to cross their hot trail to set up.
function updateLock(b, p) {
  const d = b.dial;
  const at = lockTimes[d.nextLock];
  if (at == null || d.time < at - lockLead) return;
  if (!d.lock) {
    const inner = d.nextLock === 0 ? !b.outerFirst : b.outerFirst;
    d.lock = { ...(inner ? innerBand : outerBand), at };
    playTone(inner ? 580 : 320, inner ? 320 : 580, 0.32, 0.045, 'triangle');
  }
  if (d.time < at) return;
  const safe = inBand(d.lock, p);
  // The damage can be blocked or dodged. Position decides the healing lock.
  b.healLockUntil = safe ? 0 : game.time + healLockDuration;
  if (!safe) hurt(56, { hazard: true });
  ripple(p, 1.35, safe ? '#65ffc4' : '#ff6045');
  playTone(safe ? 790 : 170, safe ? 1050 : 55, 0.18, 0.045, 'triangle');
  d.lock = null;
  d.nextLock++;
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
  if (d.time >= cycle) {
    if (b.phase >= 2) b.outerFirst = !b.outerFirst;
    if (b.phase === 3) return midnight(b);
    d.time -= cycle;
    d.nextLock = 0;
    d.trail = [];
    d.nextSample = 0;
  }
  updateLock(b, p);
  if (hyp(p.x, p.z) < hubRadius) hurt(48, { hazard: true });
  // A beam can hit once per crossing. Count airborne contacts too so
  // a correctly timed jump or dash stays safe through the trailing edge.
  d.angle += dt * d.direction * d.speed;
  const touching = handAngles(d).some(
    (a) => p.x * cos(a) + p.z * sin(a) > 0 && Math.abs(p.x * sin(a) - p.z * cos(a)) < handRadius,
  );
  if (touching && !d.touching && p.y < 0.56) hurt(46, { hazard: true });
  d.touching = touching;
  if (b.phase === 1) return;
  const state = inkState(d);
  if (state === 'record' && d.time >= d.nextSample) {
    d.trail.push({ x: p.x, z: p.z });
    d.nextSample = d.time + 0.072;
  } else if (state === 'burn' && onInk(p, d.trail)) hurt(42, { hazard: true });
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
  if (game.time - b.missed < 1.2)
    return [
      'Midnight',
      b.rewound ? 'Veyr healed ' + b.rewound + ' HP' : 'Missed the dash',
      '#ff866a',
      0,
    ];
  if (d.time < 0)
    return ['Clock Sweep · ' + seconds(-d.time), 'Jump the gold hands', '#ffd669', -d.time / windup];
  if (hyp(game.player.x, game.player.z) < hubRadius)
    return ['Clock Sweep', 'Leave the center!', '#ff765a', 1];
  if (d.lock) {
    const safe = inBand(d.lock, game.player);
    const move = safe
      ? 'Stay on green'
      : hyp(game.player.x, game.player.z) > d.lock.max
        ? 'Move IN'
        : 'Move OUT';
    const ink = b.phase === 1 ? '' : d.nextLock === 0 ? ' · Tracing' : ' · Avoid ink';
    const left = d.lock.at - d.time;
    return ['Hour Lock · ' + seconds(left), move + ink, safe ? '#7bffbd' : '#ffb060', left / lockLead];
  }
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
