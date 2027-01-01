import { sin, cos, TAU, clamp, dist } from '../core/math.js';
import {
  islands,
  islandRadius,
  slashWidth,
  brandRadius,
  anchorRadius,
  gateRadius,
  waveWidth,
} from '../game/riftfall.js';
import { point, ring } from './drawing.js';
import { strand, arcRing, flare } from './particles.js';
import { ctx, project, scale, W, H, ca, sa, glow, circ } from './viewport.js';

const red = '#ff315c',
  blue = '#4deaff',
  gold = '#ffcf49';

export function abyss(t, color) {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#1d103766');
  gradient.addColorStop(0.28, '#431658a3');
  gradient.addColorStop(0.57, '#151337');
  gradient.addColorStop(1, '#060922');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
  glow(ctx, W * 0.5, H * 0.42, H * 0.51, color, 0.22);
  for (let i = 0; i < 130; i++) {
    const x = (W * (1.5 + sin(i * 13.7) + sa * 0.24)) % W;
    circ(
      ctx,
      x,
      H * (0.5 + 0.5 * cos(i * 27) + 0.01 * sin(t + i)),
      i % 6 === 0 ? 1.6 : 0.76,
      i % 4 ? '#dfd5ff9a' : color,
    );
  }
}

// Clip each warning stripe to a chord of the current island.
function cutEdge(c, l, offset, y) {
  const x = l.x - l.dz * offset,
    z = l.z + l.dx * offset;
  const mid = (c.x - x) * l.dx + (c.z - z) * l.dz;
  const half = Math.sqrt(Math.max(0, islandRadius ** 2 - ((c.x - x) * l.dz - (c.z - z) * l.dx) ** 2));
  return Array.from({ length: 25 }, (_, i) => {
    const u = mid + half * (i / 12 - 1);
    return [x + u * l.dx, y, z + u * l.dz];
  });
}
function cut(c, line, progress, hit = false) {
  const edge = (offset, y = 0.07) => cutEdge(c, line, offset, y);
  const a = edge(-slashWidth),
    b = edge(slashWidth);
  const corners = [a[0], a.at(-1), b.at(-1), b[0]].map((v) => project(...v));
  if (corners.every((q) => q[2] > 0 && q[2] < 1)) {
    ctx.beginPath();
    for (const [x, y] of corners) ctx.lineTo(x / scale, y / scale);
    ctx.closePath();
    ctx.fillStyle = hit ? '#ffab8b88' : '#ef123962';
    ctx.fill();
  }
  for (const path of [a, b]) strand(path, red, 0.063, 0.94);
  for (const s of [-1, 1])
    strand(edge(s * progress * slashWidth), hit ? '#ffd88a' : '#ffabba', 0.045, 0.75);
  strand(edge(0, hit ? progress * 1.6 : 0.11), red, hit ? 0.48 : 0.08, 0.91);
}

function portal(g, deck, t, open) {
  const { color } = islands[g.to];
  const a = deck.yaw;
  const at = (u, h) => [g.x + u * cos(a), h, g.z + u * sin(a)];
  const arc = (r, phase, amount) =>
    Array.from({ length: 34 }, (_, i) => {
      const angle = phase + (amount * i) / 33;
      return at(cos(angle) * r, 1.29 + 1.24 * sin(angle) * r);
    });
  ring(g.x, g.z, gateRadius, color, 0.065, open ? color + '56' : null);
  if (!open) return;
  strand(arc(0.99, 0, TAU), color, 0.093, 1);
  const q = point(...at(0, 1.27));
  if (q) glow(ctx, q[0], q[1], 1.46 * q[2], color, 0.64);
  for (let i = 0; i < 4; i++) {
    const angle = (i * TAU) / 4 + t * 2.7;
    const path = arc(0.74 + 0.14 * sin(t * 4 + i), angle, 1.13);
    strand(path, color, 0.06, 0.93, true);
    const spark = point(...path.at(-1));
    if (spark) flare(...spark.slice(0, 2), spark[2] * 0.13, color, 1, angle);
  }
  for (let i = 0; i < 3; i++)
    arcRing(g.x, 0.1 + ((t + i / 3) % 1) * 0.85, g.z, gateRadius, color, 0.4, 0.035);
}

// Both destinations have text as well as color, including off-screen gates.
// During Recall neither the compass nor the label gives away the second hop.
function label(target, text, color, height, previous) {
  const q = project(target.x, height, target.z);
  const size = H < 510 || W < 560 ? 12 : 15;
  ctx.save();
  ctx.font = 'bold ' + size + 'px DM, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 29;
  const sx = q[0] / scale;
  const margin = w / 2 + 8;
  const behind = q[2] < 0;
  const off = behind || sx < margin || sx > W - margin;
  const left = behind ? sx > W / 2 : sx < W / 2;
  const x = off ? (left ? margin : W - margin) : sx;
  let y = off ? H * 0.48 : clamp(q[1] / scale, H * 0.26, H * 0.69);
  if (
    previous &&
    Math.abs(x - previous.x) < (w + previous.w) / 2 + 4 &&
    Math.abs(y - previous.y) < size * 2.15
  ) {
    y = previous.y + (previous.y > H * 0.56 ? -1 : 1) * size * 2.15;
  }
  ctx.fillStyle = '#061022ed';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - size * 0.88, w, size * 1.76, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(off ? (left ? '‹ ' + text : text + ' ›') : text, x, y + 1);
  ctx.restore();
  return { x, y, w };
}

function warp(color, t) {
  if (!(t >= 0 && t < 0.57)) return;
  const a = 1 - t / 0.57;
  ctx.globalAlpha = 0.23 * a;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a * 0.8;
  for (let i = 0; i < 48; i++) {
    const angle = (TAU * i) / 48,
      d = 0.14 + 0.38 * (1 - a) + 0.07 * sin(i * 8);
    ctx.strokeStyle = i % 2 ? color : '#fff7ed';
    ctx.lineWidth = i % 4 ? 1 : 3;
    ctx.beginPath();
    for (const r of [d, d + 0.26 * a])
      ctx.lineTo(W * (0.5 + r * cos(angle)), H * (0.51 + r * sin(angle)));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
export function drawRift(b, p, t) {
  const r = b.rift,
    deck = islands[r.island],
    progress = r.left / r.duration;
  ctx.save();
  for (const g of deck.gates) portal(g, deck, t, r.route.length);
  if (r.island === 2) {
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        rad = islandRadius - 1 - ((t * 1.8 + i * 1.4) % (islandRadius - 2));
      const at = (d, u) => [deck.x + d * cos(a) - u * sin(a), 0.07, deck.z + d * sin(a) + u * cos(a)];
      strand([at(rad + 0.42, -0.23), at(rad, 0), at(rad + 0.42, 0.23)], deck.color, 0.073, 0.75);
    }
  }
  for (const l of r.lines) cut(deck, l, progress);
  if (r.strike && t - r.strike.at < 0.25)
    for (const l of r.strike.lines) cut(deck, l, (t - r.strike.at) * 4, true);
  if (r.sealed && !b.exposed) {
    for (const h of [0.26, 1.32, 2.38])
      arcRing(b.x, h + 0.16 * cos(t * 4 + h), b.z, 1.61, gold, 0.74, 0.05);
  }
  const q = point(b.x + sin(b.a) * 0.98, 2.18, b.z + cos(b.a) * 0.98);
  if (q)
    glow(ctx, q[0], q[1], q[2] * 1.18, b.flash > 0 ? '#ff9b40' : deck.color, b.flash > 0 ? 0.61 : 0.22);
  if (r.anchor) {
    const { x, z } = r.anchor;
    const aligned = dist(r.anchor, p) <= anchorRadius;
    const ink = aligned ? '#71ffbf' : gold;
    ring(x, z, anchorRadius, ink, 0.085, ink + '55');
    arcRing(x, 0.19, z, anchorRadius * 0.84, ink, 0.93, 0.07);
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6 + t;
      const at = (h) => [x + cos(a) * 1.13, h, z + sin(a) * 1.13];
      strand([at(0.08), at(0.55 + 0.28 * sin(t * 5 + i))], ink, 0.068, 0.76);
    }
    const pos = r.brand || p;
    const path = Array.from({ length: 23 }, (_, i) => {
      const u = i / 22;
      return [
        b.x + (pos.x - b.x) * u,
        2.7 * (1 - u) + 0.12 + 1.2 * sin(Math.PI * u),
        b.z + (pos.z - b.z) * u,
      ];
    });
    strand(path, r.brand ? red : gold, 0.08, 0.85);
    if (r.brand) {
      ring(pos.x, pos.z, brandRadius, red, 0.082, '#ff315d70');
      arcRing(pos.x, 0.1, pos.z, brandRadius * progress, '#ffe099', 0.96, 0.095);
    } else if (!aligned) label(r.anchor, 'Anchor', gold, 1.12);
  }
  if (r.kind === 'rise') {
    arcRing(b.x, 0.3, b.z, 0.6 + progress * 1.9, blue, 0.98, 0.11);
  } else if (r.kind === 'wave') {
    for (const side of [-1, 1])
      arcRing(b.x, 0.08, b.z, Math.max(0.03, r.radius + side * waveWidth), blue, 0.94, 0.052);
    arcRing(b.x, 0.32, b.z, r.radius, blue, 0.93, 0.28);
    arcRing(b.x, 0.43, b.z, r.radius, '#e1ffff', 1, 0.052);
  }
  if (r.route.length) {
    let previous;
    for (const g of deck.gates)
      previous = label(g, islands[g.to].name, islands[g.to].color, 2.98, previous);
  }
  warp(deck.color, t - r.arrival);
  ctx.restore();
}

export function riftRadar(b, p, size) {
  const r = b.rift,
    deck = islands[r.island],
    k = (size - 3) / islandRadius;
  const xy = ({ x, z }) => [
    k * ((x - deck.x) * ca + (z - deck.z) * sa),
    k * ((z - deck.z) * ca - (x - deck.x) * sa),
  ];
  ctx.beginPath();
  ctx.arc(0, 0, size - 1, 0, TAU);
  ctx.clip();
  ctx.lineWidth = 1.7;
  for (const l of r.lines) {
    const points = cutEdge(deck, l, 0, 0);
    ctx.strokeStyle = red;
    ctx.lineWidth = k * slashWidth * 2;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    for (const [x, , z] of points) ctx.lineTo(...xy({ x, z }));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (r.kind === 'wave') {
    ctx.beginPath();
    ctx.arc(...xy(b), r.radius * k, 0, TAU);
    ctx.strokeStyle = blue;
    ctx.stroke();
  }
  if (r.brand) circ(ctx, ...xy(r.brand), brandRadius * k, '#ff214f99');
  if (r.anchor) circ(ctx, ...xy(r.anchor), anchorRadius * k, gold);
  for (const g of deck.gates) {
    const color = islands[g.to].color;
    circ(ctx, ...xy(g), Math.max(5.5, k * gateRadius), r.route.length ? color : color + '55');
    ctx.fillStyle = r.route.length ? '#071626' : '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + Math.max(10, k * 1.65) + 'px sans-serif';
    ctx.fillText(['☀', '☾', '✦'][g.to], ...xy(g));
  }
  circ(ctx, ...xy(b), 4.3, red);
  circ(ctx, ...xy(p), 4.4, '#102038');
  circ(ctx, ...xy(p), 3.1, '#fff');
}
