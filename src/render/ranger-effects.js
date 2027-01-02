import { PI, TAU, sin, cos, clamp } from '../core/math.js';
import { wolf, hawk } from './models/ranger.js';
import { mesh, point } from './drawing.js';
import { quality } from './graphics.js';
import { flare, strand, sweep, facet, arcRing, fragments, aura } from './particles.js';

const leaf = '#63ff91',
  sun = '#ff922c',
  frost = '#5addee',
  thorn = '#c2ff57';
export function drawPack(game, groundY = 0) {
  const t = game.time;
  for (const w of game.wolves || []) {
    const stride = w.running ? sin(w.step) : 0;
    const leap = sin(PI * clamp((t - w.bite) / 0.28, 0, 1));
    mesh(
      wolf,
      w.x,
      groundY + 0.07 * Math.abs(stride) + 0.23 * leap,
      w.z,
      w.a,
      w.giant ? 1.26 : 0.9,
      false,
      false,
      {
        guardian: true,
        vertex([x, y, z], i) {
          const leg = wolf.joints[i];
          if (leg) z += leg * stride * Math.max(0, 0.5 - y) * 0.68;
          else if (z < -0.57) x += 0.105 * sin(t * 9);
          return [x, y, z + 0.23 * leap];
        },
      },
    );
  }
  const b = game.bird;
  if (b)
    mesh(hawk, b.x, b.y, b.z, b.a, 0.83, false, false, {
      guardian: true,
      vertex([x, y, z], i) {
        if (hawk.joints[i]) y += Math.abs(x) * sin(11 * t) * (b.dive ? 0.16 : 0.46);
        return [x, y, z];
      },
    });
}
function glint(pos, size, color, opacity, spin = 0) {
  const q = point(...pos);
  if (q) flare(q[0], q[1], size * q[2], color, opacity, spin);
}
function arrows(game, bolt) {
  for (const b of game.shots) {
    if (!b.arrow || b.trail.length < 2) continue;
    const [x, y, z] = b.trail.at(-1),
      [x0, y0, z0] = b.trail.at(-2);
    const d = Math.hypot(x - x0, y - y0, z - z0) || 1,
      dx = (x - x0) / d,
      dy = (y - y0) / d,
      dz = (z - z0) / d;
    const at = (s, h = 0) => [x + dx * s + dz * h, y + dy * s, z + dz * s - dx * h];
    // Keep the bow's element visible on crits, with gold only on the glint.
    strand(b.trail, bolt.halo, 0.092, 0.58, true);
    strand(b.trail, bolt.core, 0.043, 0.7, true);
    strand([at(-0.96), at(0.06)], bolt.core, 0.052);
    for (const k of [-1, 1]) {
      facet(at(0.15), at(-0.23, 0.119 * k), at(-0.13), bolt.edge, 1);
      facet(at(-0.6), at(-0.97, 0.112 * k), at(-0.88), bolt.core, 0.86);
    }
    glint(at(0), b.critical ? 0.36 : 0.128, b.critical ? '#ffc348' : bolt.edge, 1, 0.75);
  }
}
function brambles(e, u) {
  const fade = 1 - u ** 2,
    rad = e.radius * (1 - (1 - u) ** 4),
    h = sin(PI * u);
  const count = quality === 'Lite' ? 9 : 15;
  arcRing(e.x, 0.08, e.z, rad, leaf, fade, 0.052);
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count;
    const at = (r, y, w = 0) => [
      e.x + rad * r * sin(a) + w * cos(a),
      y,
      e.z + rad * r * cos(a) - w * sin(a),
    ];
    const tip = at(0.91, h * (1.17 + 0.54 * sin(8 * i)), 0.2);
    strand([at(0.16, 0.055), at(0.74, 0.09, -0.25), at(0.92, h * 0.27), tip], leaf, 0.045, fade, true);
    facet(at(0.82, 0.06, -0.035), at(0.99, 0.1, 0.09), tip, thorn, 0.56 * fade);
    facet(at(0.84, h * 0.18), at(0.91, h * 0.44), at(0.78, h * 0.83, -0.35), leaf, 0.7 * fade);
    if (i % 2) glint(tip, 0.14, thorn, fade, a + u);
  }
}
function sleet(e, age, u) {
  const { x, z, v } = e,
    r = v.radius;
  const phase = (age % 0.4) / 0.4;
  const fade = Math.min(1, (1 - u) * 6);
  if (age < 0.4 * v.hits) {
    for (let i = 0; i < (quality === 'Lite' ? 9 : 17); i++) {
      const a = 2.4 * i + Math.floor(age / 0.4),
        d = r * Math.sqrt((i + 0.5) / 17);
      const y = (1 - phase) * (4 + sin(i) * 2),
        X = x + d * sin(a),
        Z = z + d * cos(a);
      strand(
        [
          [X - 0.26 * (y + 1), y + 1, Z],
          [X - 0.26 * y, y, Z],
        ],
        frost,
        0.05,
        fade,
        true,
      );
      glint([X - 0.26 * y, y, Z], 0.13, frost, fade, 0.24);
    }
  }
  if (age >= 0.4) {
    arcRing(x, 0.08, z, r * (0.75 + 0.25 * phase), frost, fade * (1 - phase), 0.055);
    fragments([x, 0.11, z], phase, frost, 9, r);
  }
}
export function drawRanger(game, bolt) {
  const { time: t, player: p, bird } = game;
  arrows(game, bolt);
  for (const f of game.foes)
    if (f.markUntil > t) {
      const y = 2.19 * f.s + (f.lift || 0) + 0.16 + 0.06 * sin(t * 6);
      const opacity = Math.min(1, (f.markUntil - t) * 3);
      const q = point(f.x, y, f.z);
      if (q) flare(q[0], q[1], q[2] * 0.196, thorn, opacity, PI * 0.25);
    }
  if (bird?.dive) {
    const { startX, startY, startZ, x, z } = bird.dive;
    const from = bird.dive.hit ? [x, 0.58, z] : [startX, startY, startZ];
    strand([from, [bird.x, bird.y, bird.z]], sun, 0.09, 0.63, true);
    aura([bird.x, bird.y, bird.z], 0.67, sun, 0.55);
  }
  for (const e of game.spells) {
    const { kind, x, z, v, target } = e,
      age = t - e.start,
      u = clamp(age / e.duration, 0, 1),
      fade = 1 - u;
    if (kind === 'bramble') brambles(e, u);
    if (kind === 'impact' && e.critical) fragments(e.hitPoint, u, '#ffb72c', 12, 1.34);
    if (kind === 'sleet') sleet(e, age, u);
    if (kind === 'comet') {
      const at = (s, k) => [x + e.dx * s + e.dz * k, 1.03, z + e.dz * s - e.dx * k];
      const r = sin(PI * u) * e.width;
      for (const k of [-1, 1]) {
        strand([at(0, 0), at(7, k * r), at(16, 0)], frost, 0.06, fade, true);
        facet(at(0, 0), at(8, k * r), at(16, 0), frost, 0.24 * fade);
      }
      strand([at(0, 0), at(16, 0)], frost, 0.12, fade);
      glint(at(16 * Math.min(1, u * 2), 0), 0.38, frost, fade, t);
    }
    if (kind === 'mine' && !e.spent) {
      const r = 0.4 + 0.2 * sin(t * 8);
      arcRing(x, 0.07, z, 1.45, thorn, 0.52);
      for (let i = 0; i < 6; i++) {
        const a = (TAU * i) / 6 + t;
        facet(
          [x, 0.18, z],
          [x + r * sin(a), 0.78, z + r * cos(a)],
          [x + 0.33 * sin(a + 1), 0.12, z + 0.33 * cos(a + 1)],
          leaf,
          0.8,
        );
      }
      glint([x, 0.4, z], 0.23, thorn, 0.95, t);
    }
    if (kind === 'sunburst') {
      const r = e.radius * (1 - fade ** 3);
      for (let i = 0; i < 5; i++)
        sweep(x, 0.1, z, r, t * 4 + (i * TAU) / 5, 1.23, 0.69, sun, 0.092, fade);
      fragments([x, 0.3, z], u, '#ffca42', 12, r);
    }
    if (kind === 'fang')
      for (let k = -1; k <= 1; k++) {
        const h = 1 + k * 0.18;
        strand(
          [
            [x - 0.51, h + 0.49, z],
            [x, h, z + 0.39],
            [x + 0.5, h - 0.6, z],
          ],
          '#7affcb',
          0.073,
          fade,
          true,
        );
      }
    if (kind === 'venom' && target.hp > 0) {
      const phase = (age * 2) % 1;
      sweep(target.x, 0.17, target.z, 0.56 * target.s, t * 6, 5.7, 1.12 * target.s, thorn, 0.04, 0.74);
      fragments([target.x, 0.32, target.z], phase, thorn, 5, 0.67);
    }
    if (kind === 'flint') {
      strand([[x, 1.36, z], e.to], sun, 0.078, fade, true);
      fragments(e.to, u, sun, 6, 0.71);
    }
    if (kind === 'balm' || kind === 'gale') {
      const heal = kind === 'balm',
        c = heal ? leaf : frost;
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + (i * TAU) / 3,
          r = 0.71;
        sweep(p.x, p.y + 0.13, p.z, r, a, 2.4, heal ? 1.13 : 0.35, c, 0.035, Math.min(1, fade * 3));
        if (heal)
          glint([p.x + r * sin(a), p.y + (age % 1) * 1.6, p.z + r * cos(a)], 0.155, c, 1 - (age % 1));
      }
    }
  }
}
