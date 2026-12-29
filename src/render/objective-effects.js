import { sin, cos, TAU, clamp } from '../core/math.js';
import { spirit } from './models/strikes.js';
import { mesh, ring, point } from './drawing.js';
import { model, section, pillar, stone } from './geometry.js';
import { flare, strand, sweep, arcRing } from './particles.js';
import { ctx, glow } from './viewport.js';

const egg = model(),
  crystal = model(),
  bell = model();
pillar(egg, 0, 0, 0, 0.3, 0.29, 0.5, '#842342', 9);
pillar(egg, 0, 0.3, 0, 0.12, 0.5, 0.52, '!#ff951c', 9);
pillar(egg, 0, 0.42, 0, 0.51, 0.52, 0.34, '#ce3d22', 9);
pillar(egg, 0, 0.93, 0, 0.21, 0.34, 0.16, '#ffb133', 9);
for (let i = 0; i < 6; i++) {
  const a = (i * TAU) / 6;
  section(
    egg,
    [0.52 * sin(a), 0.36, 0.52 * cos(a)],
    [0.35 * sin(a + 0.29), 0.95, 0.35 * cos(a + 0.29)],
    0.06,
    0.01,
    '!#ffe884',
    4,
  );
}
pillar(crystal, 0, 0, 0, 0.7, 0.01, 0.4, '#2873ec', 5);
pillar(crystal, 0, 0.7, 0, 0.12, 0.42, 0.42, '!#ddffff', 5);
pillar(crystal, 0, 0.82, 0, 0.66, 0.4, 0.005, '#78f6ff', 5);
pillar(bell, 0, 0.14, 0, 0.13, 0.54, 0.47, '!#ffeb88', 10);
pillar(bell, 0, 0.27, 0, 0.54, 0.47, 0.27, '#ed8624', 10);
stone(bell, 0, 0.79, 0, 0.56, 0.32, 0.56, '#ffa733');
stone(bell, 0, 0.13, 0, 0.25, 0.26, 0.25, '!#fff69c');

const seed = model();
stone(seed, 0, 0.39, 0, 0.6, 0.89, 0.6, '!#c8ff6a');
for (let i = 0; i < 5; i++) {
  const a = (i * TAU) / 5;
  section(seed, [0, 0, 0], [0.61 * sin(a), 0.66, 0.61 * cos(a)], 0.22, 0.003, '#16d67b', 5, 0.48);
}

export function drawMarkers(t, time) {
  for (const o of t.marks) {
    if (o.done) continue;
    const a = time * 2 + o.startX;
    if (t.kind === 'seeds') {
      mesh(seed, o.x, 0.45 + 0.12 * sin(a), o.z, a, 1);
    } else if (t.kind === 'shelter') {
      for (let i = 0; i < 6; i++) {
        const angle = (i * TAU) / 6;
        mesh(crystal, o.x + t.radius * sin(angle), 0, o.z + t.radius * cos(angle), angle, 0.6);
      }
    } else if (t.kind === 'wisps') {
      mesh(spirit, o.x, 1.1 + 0.13 * sin(time * 4), o.z, a, 1);
    } else if (t.kind === 'eggs') mesh(egg, o.x, 0.04, o.z, a * 0.25, 1 + 0.045 * sin(a * 5));
    else if (t.kind === 'locks') mesh(crystal, o.x, 0.32 + sin(a) * 0.13, o.z, a, 1);
    else if (t.kind === 'seal') mesh(bell, o.x, 0.5 + sin(a) * 0.15, o.z, a, 1);
  }
}

function tether(source, target, color, t) {
  const path = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    path.push([
      source.x + (target.x - source.x) * u,
      1 + 0.16 * sin(t * 7 - u * 9) + 0.4 * sin(u * Math.PI),
      source.z + (target.z - source.z) * u,
    ]);
  }
  strand(path, color, 0.052, 0.78);
  const q = point(...path[Math.floor((t * 13) % 13)]);
  if (q) flare(q[0], q[1], 0.17 * q[2], color, 0.85, t * 3);
}

export function drawObjective(b, p, time) {
  const t = b.trial;
  if (!t && !b.exposed && !b.enraged) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const color = t?.color || (b.exposed ? '#ffe87b' : '#ff421c');
  if (b.exposed) {
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5 + time * 3;
      const q = point(b.x + sin(a) * b.s, 1.8 * b.s + 0.28 * cos(2 * a), b.z + cos(a) * b.s);
      if (q) flare(q[0], q[1], 0.22 * q[2], color, 0.95, a);
    }
    ctx.restore();
    return;
  }
  const r = b.s * 1.04;
  for (let i = 0; i < 3; i++) {
    const a = time * 1.8 + (i * TAU) / 3;
    sweep(b.x, 0.1, b.z, r, a, 1.8, 1.4 * b.s, color, 0.065, 0.78);
  }
  if (!t) {
    ctx.restore();
    return;
  }
  if (t.kind === 'tether') tether(p, b, color, time);
  if (t.kind === 'freeze') ring(b.x, b.z, 5.15, '#96edff', 0.052);
  if (t.kind === 'tether') ring(b.x, b.z, 9, color, 0.052);
  if (t.kind === 'dash') ring(b.x, b.z, 1.26 + b.s * 0.46, color, 0.07);
  if (t.kind === 'run' || t.kind === 'still') {
    arcRing(p.x, p.y + 0.15, p.z, 1, color, 0.4);
    sweep(p.x, p.y + 0.16, p.z, 1, 0, TAU * clamp(t.progress, 0.01, 1), 0, color, 0.1, 1);
  }
  for (const f of t.adds)
    if (f.hp > 0) {
      if (t.kind === 'court') tether(f, b, color, time);
      ring(f.x, f.z, f.s * 0.7, color, 0.045);
    }
  for (const o of t.marks) {
    if (o.done) continue;
    ring(o.x, o.z, t.radius, color, 0.045, color + '33');
    sweep(o.x, 0.09, o.z, t.radius, time * 3, 2.4, 0.11, color, 0.07, 1);
    const y = t.kind === 'wisps' ? 1.1 : t.kind === 'locks' ? 2.3 : 1.9;
    const q = point(o.x, y + 0.13 * sin(time * 4), o.z);
    if (q) {
      const size = clamp(q[2] * (t.kind === 'wisps' ? 0.28 : 0.19), 6, 34);
      glow(ctx, q[0], q[1], size * 1.9, color, 0.85);
      flare(q[0], q[1], size, color, 1, time);
    }
    if (t.kind === 'seeds') tether(o, b, color, time);
    if (t.kind === 'shelter') {
      arcRing(o.x, 0.08, o.z, t.radius + 7 * (1 - t.time / t.duration), color, 0.85, 0.055);
      sweep(o.x, 0.15, o.z, t.radius, time * 3, 5.9, 1.4, color, 0.045, 0.92);
    }
    if (t.kind === 'wisps') tether(o, b, color, time);
  }
  ctx.restore();
}
