import { TAU, sin, cos, clamp } from '../core/math.js';
import { arena } from '../game/constants.js';
import {
  handAngles,
  handRadius,
  hubRadius,
  inkRadius,
  inkState,
  chimeDelay,
  lockLead,
  inBand,
} from '../game/keeper.js';
import { point, ring } from './drawing.js';
import { strand, arcRing, flare } from './particles.js';
import { ctx, circ, glow, ca, sa, W, H, project, scale } from './viewport.js';

// Project the actual safe annulus in small segments so the part behind
// the camera never fills the viewport. The countdown converges on its center.
function drawLock(d, p, t) {
  const { min, max, at } = d.lock;
  const left = clamp((at - d.time) / lockLead, 0, 1);
  const mid = (min + max) / 2;
  const edge = (a, r) => project(cos(a) * r, 0.025, sin(a) * r);
  const green = '#64ffaf';
  const safe = inBand(d.lock, p);
  ctx.save();
  ctx.beginPath();
  let inner = edge(0, min),
    outer = edge(0, max);
  for (let i = 1; i <= 96; i++) {
    const a = (TAU * i) / 96,
      nextInner = edge(a, min),
      nextOuter = edge(a, max);
    if ([inner, outer, nextOuter, nextInner].every((q) => q[2] > 0 && q[2] < 1)) {
      ctx.moveTo(inner[0] / scale, inner[1] / scale);
      for (const q of [outer, nextOuter, nextInner]) ctx.lineTo(q[0] / scale, q[1] / scale);
      ctx.closePath();
    }
    inner = nextInner;
    outer = nextOuter;
  }
  ctx.fillStyle = safe ? '#23ff9b30' : '#23ff9b4a';
  ctx.fill();
  for (const r of [min, max]) {
    arcRing(0, 0.06, 0, r, green, 0.95, 0.087);
    arcRing(0, 0.045, 0, mid + (r - mid) * left, green, 0.5, 0.035);
  }
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16;
    const mark = (r, side) => [r * cos(a) - side * sin(a), 0.095, r * sin(a) + side * cos(a)];
    for (const dir of [-1, 1]) {
      const r = mid + dir * (0.47 + 0.13 * cos(t * 7));
      strand([mark(r, -0.19), mark(r - dir * 0.26, 0), mark(r, 0.19)], green, 0.066, 0.93);
    }
  }
  ctx.restore();
}

function drawHands(d, t) {
  const active = d.time >= 0;
  for (const a of handAngles(d)) {
    const x = cos(a),
      z = sin(a);
    const line = (r, side = 0, y = 0.27) => [x * r - z * side, y, z * r + x * side];
    const path = (side, y) => Array.from({ length: 39 }, (_, i) => line(i * 0.5, side, y));
    const opacity = active ? 1 : 0.45 + 0.24 * cos(t * 9);
    // Two floor edges bracket the actual collision width.
    for (const side of [-1, 1]) {
      strand(path(side * handRadius, 0.04), '#ff923f', 0.045, opacity * 0.8);
    }
    const beam = path(0, 0.27);
    strand(beam, '#f97510', 0.38, opacity * 0.65);
    strand(beam, '#ffc01b', 0.15, opacity);
    for (let i = 3; i < 19; i += 2) {
      const offset = d.direction * (0.84 + 0.11 * sin(t * 9));
      strand(
        [line(i - 0.31, 0.4 * d.direction), line(i, offset), line(i + 0.31, 0.4 * d.direction)],
        '#ffcc39',
        0.09,
        opacity,
      );
      const q = point(...line(i));
      if (q) flare(q[0], q[1], q[2] * 0.21, '#ffb62e', opacity, t);
    }
  }
}

function drawTrail(d, t) {
  const state = inkState(d);
  const burn = state === 'burn',
    warning = state === 'dry';
  const color = burn ? '#ff205f' : warning ? '#ff64ab' : '#c269fc';
  const path = d.trail.map(({ x, z }) => [x, 0.09, z]);
  if (!path.length) return;
  // Even a stationary player leaves one visible, dangerous pool.
  ctx.save();
  ctx.beginPath();
  const dots = d.trail.filter(({ x, z }, i) => !i || x !== d.trail[i - 1].x || z !== d.trail[i - 1].z);
  for (const [i, p] of dots.entries()) {
    if (i === 0 || i === dots.length - 1 || i % 2 === 0) {
      ring(p.x, p.z, inkRadius, null, 0.04, burn ? '#fb12574a' : '#e852da23');
    }
    if (i % 3) continue;
    if (burn) {
      const h = 0.68 + 0.28 * cos(i + t * 13);
      strand(
        [
          [p.x, 0.09, p.z],
          [p.x + 0.12 * sin(t * 6 + i), h, p.z],
          [p.x, h + 0.22, p.z],
        ],
        color,
        0.17,
        0.95,
        true,
      );
    } else ring(p.x, p.z, inkRadius, color, 0.025);
  }
  strand(path, color, burn ? 0.48 : 0.16, warning ? 0.6 + 0.39 * cos(t * 14) : 0.92);
  ctx.restore();
}

function drawChime(d, p, t) {
  const fraction = clamp((d.chime - t) / chimeDelay, 0, 1);
  const color = d.open ? '#62fff3' : '#ffd97e';
  const r = 1 + fraction * 4;
  arcRing(p.x, 0.16, p.z, r, color, 1, 0.085);
  arcRing(p.x, 0.18, p.z, 1, '#64fff4', 0.9, 0.052);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    const x = p.x + cos(a) * r,
      z = p.z + sin(a) * r;
    const q = point(x, 0.22, z);
    if (q) flare(q[0], q[1], q[2] * (d.open ? 0.38 : 0.2), color, 1, a);
  }
  if (d.open) {
    // Visible even with Veyr behind the camera.
    ctx.fillStyle = '#56fdee22';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#7dfff8';
    ctx.lineWidth = 12;
    ctx.strokeRect(0, 0, W, H);
  }
}

export function drawKeeper(b, p, t) {
  ctx.save();
  const d = b.dial;
  if (d.chime) drawChime(d, p, t);
  else {
    if (d.lock) drawLock(d, p, t);
    drawTrail(d, t);
    drawHands(d, t);
  }
  const q = point(1.63 * sin(b.a), b.s * 0.88 + 0.38 + 0.14 * sin(t * 3 - 0.73), 1.63 * cos(b.a));
  if (q)
    glow(
      ctx,
      q[0],
      q[1],
      q[2] * (d.chime ? 1.9 : 1.04),
      b.flash > 0 ? '#ffb836' : '#3ffffe',
      d.chime ? 0.83 : 0.4,
    );
  if (t - b.reflected < 0.58) {
    const path = Array.from({ length: 19 }, (_, i) => {
      const u = i / 18;
      return [(1 - u) * b.from.x, 1 + 1.65 * u + sin(u * Math.PI), (1 - u) * b.from.z];
    });
    strand(path, '#47fff0', 0.29, 1 - (t - b.reflected) / 0.58);
  }
  ctx.restore();
}

// Show the entire dial so hands behind the player are always readable.
export function keeperRadar(game, size) {
  const d = game.boss.dial,
    k = size / arena;
  const xy = (x, z) => [k * (x * ca + z * sa), k * (z * ca - x * sa)];
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    circ(ctx, ...xy(17.6 * cos(a), 17.6 * sin(a)), 1.18, '#f9d19299');
  }
  if (d.chime) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = d.open ? '#6cfff4' : '#ffd069';
    ctx.beginPath();
    const remaining = d.open ? 1 : (d.chime - game.time) / chimeDelay;
    ctx.arc(0, 0, size * 0.9, -Math.PI / 2, TAU * remaining - Math.PI / 2);
    ctx.stroke();
  } else {
    if (d.lock) {
      const { min, max } = d.lock;
      ctx.beginPath();
      ctx.arc(0, 0, ((min + max) * k) / 2, 0, TAU);
      ctx.lineWidth = (max - min) * k;
      ctx.strokeStyle = inBand(d.lock, game.player) ? '#57ffafaa' : '#57ffaf78';
      ctx.stroke();
    }
    ctx.beginPath();
    for (const p of d.trail) ctx.lineTo(...xy(p.x, p.z));
    ctx.lineWidth = inkRadius * 2 * k;
    ctx.strokeStyle = inkState(d) === 'burn' ? '#ff3672' : '#cf81eb';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = d.time < 0 ? '#ffdd9199' : '#ffb735';
    for (const a of handAngles(d)) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(...xy(arena * cos(a), arena * sin(a)));
      ctx.stroke();
    }
  }
  circ(ctx, 0, 0, k * hubRadius, '#ff6656');
  circ(ctx, 0, 0, 2, '#ffc972');
  const pos = xy(game.player.x, game.player.z);
  circ(ctx, ...pos, 5, '#030823');
  circ(ctx, ...pos, 3.55, '#acffff');
}
