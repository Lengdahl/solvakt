import { PI, TAU, sin, cos, clamp } from '../core/math.js';
import { strand, sweep, facet, arcRing, fragments, aura } from './particles.js';

const gold = '#ffc663',
  ice = '#63edff',
  white = '#fff4c2';
function cut(e, u) {
  const a = e.index === 1 ? -1 : 1,
    span = e.halfArc,
    reach = e.radius * (0.55 + 0.45 * sin(u * PI * 0.85));
  const head = Math.min(1, u * 1.72),
    tail = Math.max(0, 1.56 * u - 0.56);
  const alpha = sin(PI * u) ** 0.6;
  const edge = [],
    inner = [];
  for (let i = 0; i <= 18; i++) {
    const t = tail + ((head - tail) * i) / 18;
    const angle = e.angle + (1 - 2 * t) * a * span;
    const y = e.y + 0.98 + (e.index === 2 ? 0.07 : 0.36) * (t * 2 - 1) * a;
    const at = (r) => [e.x + sin(angle) * r, y, e.z + cos(angle) * r];
    edge.push(at(reach));
    inner.push(at(reach - (e.index === 2 ? 0.59 : 0.35) * sin((i * PI) / 18)));
    if (i) {
      facet(edge[i - 1], edge[i], inner[i], e.color, alpha * 0.42);
      facet(inner[i - 1], edge[i - 1], inner[i], e.color, alpha * 0.42);
    }
  }
  strand(edge, e.color, 0.085, alpha * 0.9);
  strand(edge, white, 0.026, alpha);
  strand(inner, gold, 0.022, alpha * 0.64);
  aura(edge[18], 0.34, e.color, alpha * 0.7);
}
function disc(e, u) {
  const at = (t) => {
    const k = sin(PI * t),
      curl = sin(t * TAU) * (0.78 + e.bend);
    return [
      e.x + (e.tx - e.x) * k + curl,
      1.04 + e.y + (e.ty - 1.04 - e.y) * k + 0.28 * sin(TAU * t),
      e.z + (e.tz - e.z) * k + 0.45 * curl,
    ];
  };
  const path = Array.from({ length: 10 }, (_, i) => at(Math.max(0, u - 0.014 * (9 - i))));
  const center = at(u),
    [x, y, z] = center;
  strand(path, e.color, 0.089, 0.72, true);
  const rim = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i * PI) / 4 + u * 14;
    rim.push([x + 0.39 * cos(a), y + 0.34 * sin(a) * cos(8 * u), z + 0.34 * sin(a) * sin(8 * u)]);
    if (i) facet(rim[i - 1], rim[i], center, i % 2 ? e.color : gold, 0.64);
  }
  strand(rim, white, 0.038, 0.99);
  aura(center, 0.45, e.color, 0.56);
}
export function drawVanguard(game) {
  const { player: p, time: t } = game;
  if (p.guardUntil > t) {
    const k = clamp((p.guardUntil - t) * 7, 0, 1);
    for (let i = 0; i < 2; i++)
      sweep(p.x, p.y + 0.35 + i * 0.48, p.z, 1.06, t * 6 + i * PI, 4.7, 0.45, ice, 0.055, k * 0.85);
    arcRing(p.x, p.y + 0.08, p.z, 1.17, ice, k * 0.9);
  }
  for (const e of game.spells) {
    if (e.kind !== 'steel') continue;
    const u = clamp((t - e.start) / e.duration, 0, 1),
      fade = 1 - u,
      c = e.color;
    const x = e.x,
      z = e.z,
      r = e.radius;
    const point = (a, d, h) => [x + sin(a) * d, h, z + cos(a) * d];
    if (e.type === 'cut') cut(e, u);
    if (e.type === 'disc') disc(e, u);
    if (e.type === 'thrust') {
      const tip = point(e.angle, r * (1 - fade ** 4), 1.1);
      for (const d of [-1, 1])
        facet(point(e.angle + d * 0.12, 1, 0.85), point(e.angle, 1, 1.23), tip, c, fade);
      strand([point(e.angle, 0.45, 1.15), tip], gold, 0.095, fade);
      fragments(tip, u, c, 7, 0.54);
    }
    if (e.type === 'wind' || e.type === 'mend') {
      const wind = e.type === 'wind';
      for (let i = 0; i < 3; i++)
        sweep(
          p.x,
          p.y + 0.18 + (wind ? 0 : u),
          p.z,
          wind ? 0.52 : 0.83 - 0.38 * u,
          t * 7 + (i * TAU) / 3,
          1.69,
          wind ? 0.22 : 0.42,
          c,
          0.038,
          wind ? 0.63 : fade,
        );
    }
    if (e.type === 'banner') {
      const h = 2.53 + 0.12 * sin(6 * t);
      strand(
        [
          [x, 0.1, z],
          [x, h, z],
        ],
        gold,
        0.055,
        fade,
      );
      facet(
        [x, h, z],
        [x, h - 1, z],
        [x + 1.25, h - 0.22, z + 0.45 * sin(5 * t)],
        '#ff4a26',
        fade * 0.96,
      );
      aura([x, h, z], 0.55, white, fade);
      for (const foe of game.foes) if (foe.bannerUntil > t) arcRing(foe.x, 0.13, foe.z, 0.54, c, 0.65);
    }
    if (e.type === 'halo' || e.type === 'bash') {
      const radius = r * (1 - fade ** 3);
      for (let i = 0; i < 5; i++) {
        const a = (TAU * i) / 5 + u * 4.4;
        sweep(x, 0.47, z, radius, a, 0.95, 0.45, c, 0.094, fade);
        facet(
          point(a, radius, 0.52),
          point(a, radius - 0.6, 1.08),
          point(a + 0.3, radius + 0.16, 0.5),
          e.type === 'halo' ? gold : ice,
          fade * 0.9,
        );
      }
      arcRing(x, 0.08, z, radius, white, fade);
    }
    if (e.type === 'ice' || e.type === 'sun') {
      const frost = e.type === 'ice';
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12,
          d = r * (0.44 + 0.5 * u),
          h = (0.8 + 0.45 * sin(i * 3.86)) * sin(PI * u);
        const top = point(a, d + 0.4, 1.65 * h);
        facet(point(a - 0.15, d, 0.09), point(a, d - 0.28, 0.12), top, frost ? ice : gold, fade * 0.88);
        facet(point(a + 0.15, d, 0.09), point(a, d - 0.28, 0.12), top, c, fade * 0.87);
      }
      if (!frost)
        strand(
          [
            [x, 3.8, z],
            [x, 0.25, z],
          ],
          gold,
          0.21,
          fade ** 3,
        );
      aura([x, 0.43, z], r * 0.72, c, fade * 0.58);
      fragments([x, 0.68, z], u, c, 10, r * 0.66);
    }
  }
}
