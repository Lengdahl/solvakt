import { PI, TAU, sin, cos, clamp, hyp } from '../core/math.js';
import { mesh, point } from './drawing.js';
import { model, section } from './geometry.js';
import { soulFire } from './models/soul-fire.js';
import { quality } from './graphics.js';
import { aura, fragments, shatter, strand, sweep } from './particles.js';
import { ctx, circ, glow, project, RW } from './viewport.js';

const ink = '#100a21',
  violet = '#b35dff',
  jade = '#42efbd',
  ember = '#ff5735',
  ruby = '#ff2862';
const sides = [-1, 1];
const lite = () => quality === 'Lite';
const fade = (u) => clamp((1 - u) * 3, 0, 1);

// Use solid, dark interiors beneath luminous edges. The rest of the spell
// pass uses additive light, so isolate every change to the blend mode.
function trace(path, color, width, alpha) {
  if (alpha < 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  let prev = null,
    scale = 0,
    n = 0;
  for (const p of path) {
    const q = point(...p);
    if (q) {
      if (prev) {
        ctx.lineTo(q[0], q[1]);
        scale += q[2];
        n++;
      } else ctx.moveTo(q[0], q[1]);
    }
    prev = q;
  }
  if (n) {
    const w = clamp((width * scale) / n, 1, 25);
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = color;
    ctx.lineWidth = w + 2;
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.restore();
}

function orbit(x, y, z, r, a) {
  return [x + r * sin(a), y, z + r * cos(a)];
}

// Six broken arcs and inward-pointing teeth leave the arena visible.
function seal(x, z, r, spin, color, alpha) {
  if (r < 0.05 || alpha < 0.02) return;
  for (let i = 0; i < 6; i++) {
    const a = spin + (i * PI) / 3;
    const points = [];
    for (let j = 0; j <= 5; j++) points.push(orbit(x, 0.07, z, r, a + 0.07 + j * 0.18));
    trace(points, color, 0.034, alpha);
    const tooth = [-1, 0, 1].map((d) => orbit(x, 0.09, z, r * (d ? 0.98 : 0.76), a + d * 0.11));
    strand(tooth, color, 0.028, alpha);
  }
}

// Reuse the same depth-tested geometry on both the GPU and software renderer.
const rib = model(),
  spear = model();
const joint = [0, 0.73, 0.16],
  hook = [0, 1.34, 0.025];
section(rib, [0, -0.15, 0], joint, 0.155, 0.11, '#746282', 6);
section(rib, joint, hook, 0.12, 0.085, '#cfc0ac', 6);
section(rib, hook, [0, 1.78, -0.42], 0.09, 0.002, '#fff2dc', 6);
section(rib, [0, 0.59, 0.13], [0, 0.78, 0.16], 0.14, 0.14, '#291838', 6);
section(rib, [0, 0.65, 0.14], [0, 0.7, 0.15], 0.145, 0.145, '!#c86dff', 6);
section(rib, joint, [0, 1.08, 0.43], 0.09, 0.002, '#9b7896', 5);
section(spear, [0, -0.2, 0], [0, 1.25, 0], 0.19, 0.135, '#482552', 5);
section(spear, [0, 1.25, 0], [0, 2.52, 0], 0.24, 0.002, '#e4d7bc', 5, 0.64);
for (const d of sides) {
  section(spear, [0, 0.56, 0], [d * 0.4, 1.52, 0], 0.12, 0.001, '#ac89ab', 5);
  section(spear, [0, 0.95, d * 0.15], [0, 2.34, d * 0.02], 0.043, 0.002, '!#cb69ff', 4);
}

export function drawBones(e, t) {
  const u = (t - e.start) / e.duration;
  const cage = e.kind === 'boneSpikes';
  const count = cage ? (lite() ? 8 : 12) : 3;
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count;
    const v = u - (cage ? 0.056 * (i % 3) : 0.07 * i);
    if (v <= 0 || v >= 1) continue;
    const [x, , z] = orbit(e.x, 0, e.z, cage ? e.r : i ? 0.45 : 0, a);
    const q = project(x, 0, z);
    if (q[2] <= 0 || q[2] > 0.46 || q[0] < -100 || q[0] > RW + 100) continue;
    const size = cage ? 1 + 0.13 * cos(i * PI) : i ? 0.55 : 1.13;
    const rise = (1 - Math.max(0, 1 - v * 4) ** 3) * fade(u);
    // Emerge from below ground, then sink as the energy leaves the bones.
    mesh(cage ? rib : spear, x, (rise - 1) * size * (cage ? 1.8 : 2.55), z, a, size);
  }
}

// A wraith's hood splits into ragged tails. The eyes stay visible against
// snow as well as against the night sky.
function wraith(pos, r, color, alpha, tilt) {
  const q = point(...pos);
  if (!q || alpha < 0.01) return;
  const size = Math.min(48, r * q[2]);
  ctx.save();
  ctx.translate(q[0], q[1]);
  ctx.scale(size, size);
  ctx.rotate(tilt);
  glow(ctx, 0, 0, 2.1, color, alpha * 0.55);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ink;
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  ctx.moveTo(0, -1.23);
  ctx.quadraticCurveTo(-0.72, -0.92, -0.76, -0.34);
  ctx.lineTo(-1.14, -1.04);
  ctx.quadraticCurveTo(-1.02, 0.13, -0.6, 0.4);
  ctx.lineTo(-0.84, 1.23);
  ctx.lineTo(-0.29, 0.72);
  ctx.lineTo(0, 1.65);
  ctx.lineTo(0.29, 0.72);
  ctx.lineTo(0.84, 1.23);
  ctx.lineTo(0.6, 0.4);
  ctx.quadraticCurveTo(1.02, 0.13, 1.14, -1.04);
  ctx.lineTo(0.76, -0.34);
  ctx.quadraticCurveTo(0.72, -0.92, 0, -1.23);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const d of sides) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(d * 0.34, 0, 0.27, 0.088, -0.5 * d, 0, TAU);
    ctx.fill();
    circ(ctx, d * 0.26, 0.04, 0.065, '#eefff9');
  }
  ctx.restore();
}

function dreadWave(e, u) {
  const count = lite() ? 5 : 9;
  seal(e.x, e.z, e.r * (1 - (1 - u) ** 3), u, jade, fade(u) * 0.82);
  for (let i = 0; i < count; i++) {
    const v = clamp((u - 0.045 * (i % 3)) / 0.9, 0, 1);
    if (v <= 0 || v >= 1) continue;
    const alpha = Math.min(1, v * 8, fade(v));
    const path = [];
    for (let j = 0; j <= 10; j++) {
      const a = Math.max(0, v - (10 - j) * 0.035);
      const angle = (TAU * i) / count + 0.62 * sin(a * PI);
      const r = 0.28 + (e.r - 0.28) * (1 - (1 - a) ** 3);
      const h = (e.y + 1.1) * (1 - a) + 0.4 + 0.32 * sin(a * 7 + i) + 3 * a ** 3;
      path.push(orbit(e.x, h, e.z, r, angle));
    }
    const color = i % 3 ? jade : violet;
    trace(path, color, 0.12, alpha * 0.85);
    strand(path, color, 0.039, alpha * 0.66, true);
    wraith(path[10], 0.19 + 0.12 * sin(PI * v), color, alpha, 0.35 * sin(i + v * 6));
  }
}
// A split green chevron stays over each living target while the damage bonus lasts.
function dreadMarks(game, t) {
  for (const f of game.foes) {
    if (!(f.dreadUntil > t) || f.hp <= 0 || f.wardens) continue;
    const y = (f.lift || 0) + 1.55 * f.s + 0.5 + 0.065 * sin(t * 6);
    const q = point(f.x, y, f.z);
    if (!q) continue;
    const [x, h, k] = q,
      r = Math.min(19, k * 0.14);
    const fade = Math.min(1, (f.dreadUntil - t) * 4);
    glow(ctx, x, h, r * 1.9, '#22eeaa', 0.45 * fade);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#7dffce';
    ctx.lineWidth = Math.max(1.5, k * 0.04);
    ctx.beginPath();
    for (const d of [-1, 1]) {
      ctx.moveTo(x + d * r, h - r);
      ctx.lineTo(x + d * 0.55 * r, h);
      ctx.lineTo(x, h + 0.55 * r);
    }
    ctx.stroke();
    ctx.restore();
  }
}

// A narrow violet eye opens on each tick of Withering Hex.
function hex(e, u, t) {
  const pulse = (1 - ((t - e.start) % 0.65) / 0.65) ** 3;
  const alpha = Math.min(1, (1 - u) * 7);
  for (const f of e.victims) {
    if (f.hp <= 0 || f.wardens) continue;
    const h = (f.lift || 0) + 1.55 * f.s + 0.12;
    const q = point(f.x, h + 0.085 * cos(t * 4), f.z);
    const r = 0.36 + 0.27 * f.s;
    for (const d of sides)
      sweep(
        f.x,
        0.12,
        f.z,
        r,
        t * 3 + (d * PI) / 2,
        2.4,
        0.5 + 0.44 * pulse,
        violet,
        0.026,
        alpha * 0.68,
      );
    if (!q) continue;
    const size = clamp(q[2] * 0.26, 5, 28);
    ctx.save();
    ctx.translate(q[0], q[1]);
    ctx.scale(size, size);
    glow(ctx, 0, 0, 2.2, violet, alpha * (0.32 + pulse * 0.45));
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ink;
    ctx.lineWidth = 0.09;
    ctx.strokeStyle = '#e99aff';
    ctx.beginPath();
    const lid = 0.83 + 0.52 * pulse;
    ctx.moveTo(-1.2, 0);
    ctx.quadraticCurveTo(0, -lid, 1.2, 0);
    ctx.quadraticCurveTo(0, lid, -1.2, 0);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.14 + 0.08 * pulse, 0.62 + 0.3 * pulse, 0, 0, TAU);
    ctx.fillStyle = '#ffbaff';
    ctx.fill();
    ctx.restore();
  }
}

function eclipse(e, u) {
  const alpha = Math.min(1, u * 10, fade(u));
  const q = point(e.x, e.height + 0.46 * sin(u * PI), e.z);
  if (!q || alpha <= 0) return;
  const r = Math.min(68, q[2] * 0.71) * (0.48 + 0.52 * alpha);
  ctx.save();
  ctx.translate(q[0], q[1]);
  ctx.scale(r, r);
  glow(ctx, 0, 0, 2.5, ruby, 0.76 * alpha);
  ctx.rotate(-0.4 + u * 0.7);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;
  circ(ctx, 0, 0, 1.02, '#ff4968');
  circ(ctx, 0, 0, 0.94, '#9b062b');
  circ(ctx, 0.15 - 0.42 * u, -0.13, 0.89, '#160923');
  ctx.strokeStyle = '#ffa480';
  ctx.lineWidth = 0.038;
  ctx.beginPath();
  ctx.arc(0, 0, 1.04, 0.6, 2.5);
  ctx.stroke();
  ctx.rotate(-u * 2);
  ctx.fillStyle = '#ff6c7d';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(PI / 6);
    ctx.beginPath();
    ctx.moveTo(-0.05, 1.12);
    ctx.lineTo(0, i % 3 ? 1.26 : 1.55);
    ctx.lineTo(0.05, 1.12);
    ctx.fill();
  }
  ctx.restore();
}

function bloodMoon(e, u) {
  const r = e.r * (1 - (1 - u) ** 5);
  seal(e.x, e.z, r, -u * 0.8, ruby, fade(u));
  const count = lite() ? 3 : 5;
  for (let i = 0; i < count && u < 0.9; i++) {
    const path = [];
    for (let j = 0; j <= 10; j++) {
      const v = clamp(u * 1.82 - 0.65 + j * 0.065, 0, 1);
      path.push(orbit(e.x, 0.12 + e.height * (1 - v) ** 2, e.z, r * v, (TAU * i) / count + v * 1.6 + u));
    }
    trace(path, ruby, 0.065, fade(u));
    strand(path, '#ff3857', 0.028, fade(u), true);
  }
  eclipse(e, u);
  shatter([e.x, 0.14, e.z], u, '#4e0935', ruby, e.r);
}

// Keep solid fire in the same depth pass as its caster and targets.
export function drawSkullFire(skull, t) {
  const { x, y, z, angle } = skull;
  mesh(soulFire(t * 1.36), x, y + 0.095, z, angle, 0.61 + 0.035 * sin(t * 7));
}

// A staggered spiral sweeps out from the impact, then burns down in place.
// The solid pass and the ground light share the same world-space anchors.
function funeralPlumes(e, u, draw) {
  if (u <= 0 || u >= 1) return;
  const count = lite() ? 7 : 12;
  for (let i = 0; i < count; i++) {
    const radius = Math.sqrt((i + 0.4) / count);
    const v = (u - 0.24 * radius) / (0.65 + 0.1 * cos(4 * i));
    if (v <= 0 || v >= 1) continue;
    const rise = 1 - Math.max(0, 1 - v * 3.7) ** 3;
    const h = (1.1 + 0.33 * cos(7 * i)) * rise * (1 - v ** 2);
    const a = i * 2.4 + 0.51 * (1 - (1 - v) ** 3);
    const r = e.r * radius * (0.56 + 0.32 * rise);
    draw(e.x + r * sin(a), e.z + r * cos(a), a, h, i, r);
  }
}

export function drawFuneralFire(e, t) {
  funeralPlumes(e, (t - e.start) / e.duration, (x, z, a, h, i) => {
    const q = project(x, 0.35 * h, z);
    if (q[2] <= 0 || q[2] > 0.46 || q[0] < -120 || q[0] > RW + 120) return;
    mesh(soulFire(t * 1.65 + i * 0.38), x, 0, z, a + 1.1, h);
  });
}

function funeral(e, u) {
  seal(e.x, e.z, e.r, u, ember, fade(u));
  funeralPlumes(e, u, (x, z, a, h, i, r) => {
    const wake = [];
    for (let j = 5; j >= 0; j--) {
      const trail = j * 0.11;
      wake.push(orbit(e.x, 0.045, e.z, r * (1 - 0.68 * trail), a - trail));
    }
    strand(wake, i % 3 ? ember : violet, 0.085 * h, Math.min(0.82, h), true);
    aura([x, 0.16 * h, z], h * 0.86, '#ff4b1f', 0.4);
  });
  fragments([e.x, 0.3, e.z], u, '#ffb551', lite() ? 8 : 17, e.r);
}

// Draw only the wake behind the travelling coal. The skull fires along an
// arc, so an upright flame here would look stationary even in flight.
function pyreShot(at, u) {
  const alpha = fade(u);
  const travel = u / 0.8;
  const head = at(Math.min(1, travel));
  const tail = Array.from({ length: 8 }, (_, j) => at(clamp(travel - (7 - j) * 0.036, 0, 1)));
  strand(tail, '#a431da', 0.19, alpha * 0.36, true);
  strand(tail.slice(2), '#ff7821', 0.12, alpha, true);
  aura(head, 0.51, '#ff5b27', alpha * 0.78);
  const q = point(...head);
  if (q) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    const size = Math.min(20, q[2] * 0.12);
    circ(ctx, q[0], q[1], size, '#ff7626');
    circ(ctx, q[0], q[1], size * 0.74, '#fff3aa');
    ctx.restore();
  }
  if (u > 0.8) shatter(head, (u - 0.8) / 0.2, ember, '#ffd967', 0.74);
}

// The flattened alternating links twist along the projected chain.
function chain(path, alpha) {
  trace(path, '#751443', 0.045, alpha);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;
  let last;
  for (let i = 0; i < path.length; i++) {
    const q = point(...path[i]);
    if (q && last) {
      const dx = q[0] - last[0],
        dy = q[1] - last[1],
        r = hyp(dx, dy) * 0.63;
      if (r > 0.6) {
        ctx.beginPath();
        ctx.ellipse(
          q[0] - dx / 2,
          q[1] - dy / 2,
          r,
          r * (i % 2 ? 0.46 : 0.18),
          Math.atan2(dy, dx),
          0,
          TAU,
        );
        ctx.strokeStyle = ink;
        ctx.lineWidth = clamp(r * 0.48, 2, 7);
        ctx.stroke();
        ctx.lineWidth *= 0.42;
        ctx.strokeStyle = i % 2 ? '#ff6696' : '#bfa0fc';
        ctx.stroke();
      }
    }
    last = q;
  }
  ctx.restore();
}

function tether(e, u, t) {
  const { source, from, to } = e;
  const drain = source === 'Withering Hex' || source === 'Soul Rend';
  const links = source === 'Death Chain';
  const color = source === 'Withering Hex' ? violet : source === 'Marrow Spike' ? '#ffdbca' : jade;
  const count = links
    ? clamp(Math.round(hyp(to[0] - from[0], to[2] - from[2]) * 4), 6, lite() ? 16 : 32)
    : 12;
  const at = (v) => {
    const arch = sin(v * PI);
    return from.map(
      (a, k) =>
        a + (to[k] - a) * v + arch * (k === 1 ? (links ? -0.26 : 0.48) : 0.16 * sin(t * 12 + v * 7 + k)),
    );
  };
  if (source === 'Soul Pyre') return pyreShot(at, u);
  const path = Array.from({ length: count + 1 }, (_, i) => at(i / count));
  const alpha = fade(u);
  if (links) {
    chain(path, alpha);
    fragments(to, u, ruby, 5, 0.61);
    return;
  }
  const pos = at(drain ? 1 - u : u);
  trace(path, color, 0.075, alpha * 0.78);
  strand(path, color, 0.026, (1 - u) * 0.8, true);
  if (drain) {
    wraith(pos, 0.145, color, alpha, 0.36 * cos(t * 9));
  } else aura(pos, 0.29, color, alpha * 0.7);
}

function voidOrb(pos, r, color, alpha) {
  const q = point(...pos);
  if (!q) return;
  const [x, y, k] = q,
    size = Math.min(38, r * k);
  glow(ctx, x, y, size * 2.9, color, 0.68 * alpha);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;
  circ(ctx, x, y, size, color);
  circ(ctx, x, y, size * 0.83, ink);
  circ(ctx, x, y, size * 0.29, '#ffe9ff');
  ctx.restore();
}

export function drawSoulBolt(b, t, school) {
  const color = school === 0 ? ember : violet;
  trace(b.trail, color, 0.145, 0.88);
  for (const side of sides) {
    const path = b.trail.map(([x, y, z], i) => {
      const a = i * 0.72 + t * 17;
      const r = side * 0.15 * sin((PI * i) / b.trail.length);
      return [x + r * cos(a), y + r * sin(a), z + r * cos(a)];
    });
    strand(path, side < 0 || school === 0 ? color : jade, 0.032, 0.77, true);
  }
  voidOrb(b.trail.at(-1), 0.15, color, 1);
}

export function drawSoulImpact(e, u, school) {
  const color = school === 0 ? ember : violet;
  trace(e.trail, color, 0.09, Math.max(0, 1 - 3 * u));
  shatter(e.hitPoint, u, ink, color, 0.9);
  voidOrb(e.hitPoint, 0.33 * (1 - u), color, fade(u));
}

export function drawFamiliars(game) {
  const { time: t, player: p, skull } = game;
  dreadMarks(game, t);
  if (p.windUntil > t) {
    const alpha = Math.min(1, (p.windUntil - t) * 3);
    const n = lite() ? 3 : 5;
    for (let i = 0; i < n; i++) {
      const path = [];
      for (let j = 0; j <= 8; j++) {
        const v = j / 8;
        path.push(
          orbit(
            p.x,
            p.y + 0.07 + v * (0.62 + 0.16 * sin(t * 5 + i)),
            p.z,
            0.68 - 0.18 * v,
            (i * TAU) / n + t * 4 + v * 1.6,
          ),
        );
      }
      trace(path, violet, 0.09, 0.56 * alpha);
      strand(path, jade, 0.022, alpha * 0.52, true);
    }
  }
  for (const m of game.minions) {
    sweep(m.x, 0.075, m.z, 0.34, t * 3, 5.3, 0.04, jade, 0.023, 0.58);
    if (m.swing <= 0) continue;
    const slash = [];
    for (let i = 0; i <= 10; i++) {
      const v = i / 10;
      slash.push(orbit(m.x, 1.21 - 0.61 * v, m.z, 0.88, m.angle - 1.6 + m.swing * 4 + 1.9 * v));
    }
    trace(slash, jade, 0.11, m.swing * 2.6);
    strand(slash, jade, 0.055, m.swing * 2.3, true);
  }
  if (skull) {
    aura([skull.x, skull.y + 0.3, skull.z], 0.56, ember, 0.31 + 0.06 * sin(t * 12));
  }
}

export function drawGraveMagic(e, u, t) {
  switch (e.kind) {
    case 'dread':
      return dreadWave(e, u);
    case 'soulLink':
      return tether(e, u, t);
    case 'hex':
      return hex(e, u, t);
    case 'bloodMoon':
      return bloodMoon(e, u);
    case 'pyreRing':
      return funeral(e, u);
    case 'boneSpikes':
      seal(e.x, e.z, e.r, 0, violet, fade(u));
      return fragments([e.x, 0.1, e.z], u, violet, lite() ? 6 : 14, e.r);
    case 'marrowSpike':
      return shatter([e.x, 0.42, e.z], u, '#4e1766', '#ffe9d0', 1.25);
  }
}
