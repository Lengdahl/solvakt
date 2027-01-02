import { sin, cos, TAU, clamp, dist } from '../core/math.js';
import {
  islands,
  windDirection,
  windSpeed,
  islandRadius,
  gatesOpen,
  breaking,
  exits,
  islandLabel,
  nextSeam,
  slashWidth,
  brandRadius,
  anchorRadius,
  gateRadius,
  waveWidth,
} from '../game/riftfall.js';
import { slabsPerRing } from './models/crumbling-rim.js';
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
function cutEdge(c, l, offset, y, radius) {
  const x = l.x - l.dz * offset,
    z = l.z + l.dx * offset;
  const mid = (c.x - x) * l.dx + (c.z - z) * l.dz;
  const half = Math.sqrt(Math.max(0, radius ** 2 - ((c.x - x) * l.dz - (c.z - z) * l.dx) ** 2));
  return Array.from({ length: 25 }, (_, i) => {
    const u = mid + half * (i / 12 - 1);
    return [x + u * l.dx, y, z + u * l.dz];
  });
}
function cut(c, line, radius, progress, hit = false) {
  const edge = (offset, y = 0.07) => cutEdge(c, line, offset, y, radius);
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
  // Keep the label above a visible portal even if the text is wider
  // than the space beside it on a phone.
  const off = behind || sx < 0 || sx > W;
  const left = behind ? sx > W / 2 : sx < W / 2;
  const x = off ? (left ? margin : W - margin) : clamp(sx, margin, W - margin);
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
// Leave a dark gap in the inlay on either side of the hot fracture.
function fissure(nodes, heat, width) {
  let visible = false,
    size = 0,
    count = 0;
  ctx.beginPath();
  for (const v of nodes) {
    const q = point(...v);
    if (q) {
      if (visible) ctx.lineTo(q[0], q[1]);
      else ctx.moveTo(q[0], q[1]);
      size += q[2];
      count++;
    }
    visible = !!q;
  }
  if (count < 2) return;
  const w = Math.max(0.9, (width * size) / count);
  ctx.strokeStyle = '#09051fe6';
  ctx.lineWidth = w * 2.4;
  ctx.stroke();
  ctx.strokeStyle = heat + '40';
  ctx.lineWidth = w * 3.2;
  ctx.stroke();
  ctx.strokeStyle = heat;
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.strokeStyle = '#ffe3a3';
  ctx.lineWidth = Math.max(0.6, w * 0.3);
  ctx.stroke();
}

// A bare core fractures all the way to its center. Bright radial cracks
// meet at the center as the countdown expires.
function coreWarning(deck, radius, t, remaining) {
  const heat = remaining < 0.33 ? '#ff244d' : '#ff573d';
  const progress = 1 - remaining;
  const pulse = (1 + sin(11 * t)) / 2;
  ring(deck.x, deck.z, radius, heat, 0.13, heat + '23');
  arcRing(deck.x, 0.08, deck.z, radius, heat, 0.95, 0.16 + 0.14 * pulse);
  const reach = 0.35 + progress * 0.65;
  ctx.save();
  ctx.lineJoin = 'bevel';
  for (let i = 0; i < 16; i++) {
    const angle = (TAU * (i + 0.5)) / 16;
    const at = (u, offset) => {
      const d = radius * (1 - u),
        a = angle + offset;
      return [deck.x + d * cos(a), 0.075, deck.z + d * sin(a)];
    };
    const nodes = [];
    for (let j = 0; j <= Math.ceil(reach * 10); j++) {
      const u = Math.min(reach, j / 10);
      nodes.push(at(u, 0.088 * sin(23 * u + 8.3 * i)));
    }
    fissure(nodes, heat, 0.073 + 0.063 * progress);
    const lift = (t + 0.37 * i) % 1;
    const [x, , z] = nodes.at(-1);
    const q = point(x, 0.2 + lift, z);
    if (q) flare(q[0], q[1], q[2] * 0.33, heat, 1 - lift, t + i);
  }
  ctx.restore();
}

// With rings left, the warning covers only the next strip of stone.
function fractureLines(deck, shore, t, remaining) {
  const radius = shore.radius;
  const inner = nextSeam(shore);
  const width = radius - inner;
  if (!inner) return coreWarning(deck, radius, t, remaining);
  const pulse = 0.5 + 0.5 * sin(t * 9);
  const spread = 1 - remaining;
  const heat = remaining < 0.25 ? '#ff3e36' : '#ff7935';
  arcRing(deck.x, 0.06, deck.z, inner + width * 0.5, heat, 0.19 + spread * 0.17, width * 0.75);
  arcRing(deck.x, 0.07, deck.z, inner, heat, 0.92, 0.13 + pulse * 0.052);
  arcRing(deck.x, 0.075, deck.z, radius, '#ffc25c', 0.93, 0.076);
  ctx.save();
  ctx.lineJoin = 'bevel';
  for (let i = 0; i < slabsPerRing; i++) {
    const angle = (TAU * (i + 0.5)) / slabsPerRing;
    const at = (depth, u, h = 0.06) => {
      const a = angle + u / radius;
      const d = radius - width * depth;
      return [deck.x + d * cos(a), h, deck.z + d * sin(a)];
    };
    const reach = Math.min(1, 0.34 + spread * (0.86 + 0.24 * sin(7.7 * i)));
    const side = i % 2 ? 1 : -1;
    const nodes = [
      at(0, 0),
      at(reach * 0.4, 0.18 * side),
      at(reach * 0.62, -0.02 * side),
      at(reach, 0.12 * side),
    ];
    fissure(nodes, heat, 0.068 + spread * 0.05);
    if (i % 2 === 0) fissure([nodes[1], at(0.35, 0.44), at(0.6, 0.57 + spread * 0.34)], heat, 0.05);
    const lift = (t * 1.45 + i * 0.73) % 1;
    const q = point(...at(0.45, 0.35 * sin(t + i), 0.15 + lift * 1.65));
    if (q) flare(q[0], q[1], q[2] * 0.21, heat, (1 - lift) * 0.95, i + t);
  }
  ctx.restore();
}

// A gust follows a chord across Moon, a ray from Sun's center, or a
// line from Star's rim to Nyra. Keep the vanes inside the remaining rock.
function windTrails(b, deck, radius, t) {
  const { island, moonWind } = b.rift;
  const span = radius - 0.4;
  const count = island === 1 ? 10 : 12;
  for (let i = 0; i < count; i++) {
    let start, end;
    if (island === 1) {
      const z = span * ((2 * (i + 0.5)) / count - 1);
      const x = moonWind * Math.sqrt(span * span - z * z);
      start = deck.at(-x, z);
      end = deck.at(x, z);
    } else {
      const a = (TAU * i) / count;
      const edge = deck.at(span * cos(a), span * sin(a));
      start = island === 0 ? deck : edge;
      end = island === 0 ? edge : b;
    }
    const length = dist(start, end);
    const dx = (end.x - start.x) / length,
      dz = (end.z - start.z) / length;
    const u = ((t * windSpeed * 2.5) / length + i * 0.618) % 1;
    const alpha = Math.min(1, u * 6, (1 - u) * 6) * (breaking(b.rift) ? 0.47 : 0.82);
    const head = 1.65 + u * (length - 1.8);
    const at = (back, side = 0) => {
      const curl = side + 0.125 * sin(t * 3 + i + back * 2);
      return [
        start.x + dx * (head - back) - dz * curl,
        0.15 + 0.08 * sin(i + t * 2 - back),
        start.z + dz * (head - back) + dx * curl,
      ];
    };
    strand([at(1.6), at(1.17), at(0.75), at(0.38), at(0)], deck.color, 0.065, alpha * 0.74, true);
    strand([at(0.39, -0.24), at(0), at(0.39, 0.24)], deck.color, 0.095, alpha);
  }
}

export function drawRift(b, p, t) {
  const r = b.rift,
    open = gatesOpen(r),
    deck = islands[r.island],
    progress = r.left / r.duration;
  ctx.save();
  const shore = r.shores[r.island],
    radius = shore.radius;
  if (!radius || p.fall) {
    ctx.restore();
    return;
  }
  windTrails(b, deck, radius, t);
  if (breaking(r)) fractureLines(deck, shore, t, progress);
  else if (radius < islandRadius) {
    arcRing(deck.x, 0.045, deck.z, radius - 0.08, '#ffb151', 0.98, 0.075);
    arcRing(deck.x, 0.05, deck.z, radius - 0.22, deck.color, 0.77, 0.034);
  }
  const gates = exits(r);
  for (const g of gates) portal(g, deck, t, open);
  const gap = radius - dist(p, deck);
  const age = r.pulse ? t - r.pulse.at : Infinity;
  if (age < 1.1) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1.1 - age) * 3);
    if (gap >= 0) label(p, '−' + r.pulse.damage + ' HP', '#ff8076', 2.95 + p.y + age * 0.8);
    if (age < 0.55) {
      const progress = age / 0.55;
      arcRing(deck.x, 0.09, deck.z, radius * (1 - progress), red, 1 - progress, 0.34);
    }
    ctx.restore();
  }
  if (gap < 1.55) {
    // The lip can be behind the camera when backpedaling.
    const pulse = 0.5 + 0.5 * sin(t * 11);
    arcRing(deck.x, 0.06, deck.z, radius, red, 1, 0.16 + 0.08 * pulse);
    if (age >= 1.1 || gap < 0) label(p, gap < 0 ? 'Steer back!' : 'Edge', '#ff9281', 2.95 + p.y);
  }
  for (const l of r.lines) cut(deck, l, radius, progress);
  if (r.strike && t - r.strike.at < 0.25)
    for (const l of r.strike.lines) cut(deck, l, radius, (t - r.strike.at) * 4, true);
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
  if (open) {
    let previous;
    for (const g of gates)
      previous = label(g, islandLabel(r, g.to), islands[g.to].color, 2.98, previous);
  }
  warp(deck.color, t - r.arrival);
  ctx.restore();
}

// The camera can rotate after landing. Project the wind onto the same
// axes as the radar so the arrow still points the way the player drifts.
function windCompass(b, p, size, color) {
  const wind = windDirection(b, p);
  if (!wind.x && !wind.z) return;
  const angle = Math.atan2(wind.z * ca - wind.x * sa, wind.x * ca + wind.z * sa);
  ctx.save();
  ctx.translate(0, size + 17);
  ctx.fillStyle = '#061329ec';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.roundRect(-38, -12, 76, 24, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff5db';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px DM, sans-serif';
  ctx.fillText(['Push', 'Wind', 'Pull'][b.rift.island], 10, 0.5);
  ctx.translate(-22, 0);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(7, 0);
  ctx.moveTo(1, -5);
  ctx.lineTo(7, 0);
  ctx.lineTo(1, 5);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}

export function riftRadar(b, p, size) {
  const r = b.rift,
    open = gatesOpen(r),
    deck = islands[r.island],
    radius = r.shores[r.island].radius,
    inner = nextSeam(r.shores[r.island]),
    k = (size - 3) / islandRadius;
  if (!radius) return;
  if (!p.fall) windCompass(b, p, size, deck.color);
  const xy = ({ x, z }) => [
    k * ((x - deck.x) * ca + (z - deck.z) * sa),
    k * ((z - deck.z) * ca - (x - deck.x) * sa),
  ];
  ctx.beginPath();
  ctx.arc(0, 0, k * radius, 0, TAU);
  const danger = breaking(r);
  ctx.strokeStyle = radius - dist(p, deck) < 1.55 ? red : danger ? '#ff8643' : deck.color;
  ctx.lineWidth = danger ? 2.75 : 1.2;
  ctx.stroke();
  ctx.clip();
  if (danger && inner < radius) {
    ctx.strokeStyle = !inner ? '#ff244d75' : r.left / r.duration < 0.25 ? '#ff493b' : '#ff9735';
    ctx.lineWidth = k * (radius - inner);
    ctx.beginPath();
    ctx.arc(0, 0, (k * (radius + inner)) / 2, 0, TAU);
    ctx.stroke();
  }
  ctx.lineWidth = 1.7;
  for (const l of r.lines) {
    const points = cutEdge(deck, l, 0, 0, radius);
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
  for (const g of exits(r)) {
    const color = islands[g.to].color;
    circ(ctx, ...xy(g), Math.max(5.5, k * gateRadius), open ? color : color + '55');
    ctx.fillStyle = open ? '#071626' : '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold ' + Math.max(10, k * 1.65) + 'px sans-serif';
    ctx.fillText(['☀', '☾', '✦'][g.to], ...xy(g));
  }
  circ(ctx, ...xy(b), 4.3, red);
  circ(ctx, ...xy(p), 4.4, '#102038');
  circ(ctx, ...xy(p), 3.1, '#fff');
}
