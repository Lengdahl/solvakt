import { PI, TAU, clamp, cos, hyp, sin } from '../core/math.js';
import { point } from './drawing.js';
import { quality } from './graphics.js';
import { ca, ctx, glow, sa } from './viewport.js';

function flare(x, y, r, color, alpha = 1, spin = 0) {
  if (r < 0.1 || alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  glow(ctx, 0, 0, r * 1.35, color, alpha * 0.67);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#edffff';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    let a = (i * PI) / 4,
      d = i % 2 ? r * 0.13 : r;
    ctx.lineTo(cos(a) * d, sin(a) * d * 0.74);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function arcRing(x, y, z, r, color, opacity, w = 0.035) {
  const path = [];
  for (let i = 0; i <= 52; i++) {
    let a = (i * TAU) / 52;
    path.push([x + r * sin(a), y, z + r * cos(a)]);
  }
  strand(path, color, w, opacity);
}

// World-space paths are projected anew when the player turns the camera.
// Stroke each continuous visible section in a single pass so joints never flare.

function strand(path, color, w, opacity = 1, taper = false) {
  if (opacity < 0.008 || path.length < 2) return;
  const pts = path.map((v) => point(...v));
  let count = 0,
    width = 0;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const q = pts[i];
    if (!q) continue;
    const prev = pts[i - 1],
      next = pts[i + 1];
    if (!prev) {
      ctx.moveTo(q[0], q[1]);
      continue;
    }
    if (next) ctx.quadraticCurveTo(q[0], q[1], (q[0] + next[0]) * 0.5, (q[1] + next[1]) * 0.5);
    else ctx.lineTo(q[0], q[1]);
    width += q[2];
    count++;
  }
  if (!count) return;
  width = clamp((w * width) / count, 0.75, 26);
  ctx.globalAlpha = opacity * 0.18;
  ctx.strokeStyle = color;
  ctx.lineWidth = width * 2.7;
  ctx.stroke();
  ctx.globalAlpha = opacity * 0.8;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.globalAlpha = opacity * 0.88;
  ctx.strokeStyle = '#edffff';
  if (taper) {
    // Draw only contiguous strips. Gaps can be caused by terrain or the mage.
    if (count === pts.length - 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let side of [-1, 1])
        for (let n = 0; n < pts.length; n++) {
          const i = side < 0 ? n : pts.length - 1 - n;
          const a = pts[Math.max(0, i - 1)],
            b = pts[Math.min(pts.length - 1, i + 1)];
          const dx = b[0] - a[0],
            dy = b[1] - a[1],
            k = (side * width * 0.34 * i) / (pts.length - 1) / (hyp(dx, dy) || 1);
          ctx.lineTo(pts[i][0] + dy * k, pts[i][1] - dx * k);
        }
      ctx.fillStyle = '#edffff';
      ctx.fill();
    }
  } else {
    ctx.lineWidth = Math.max(0.65, width * 0.32);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function sweep(x, y, z, r, angle, span, rise, c, width, opacity) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const f = i / 12,
      a = angle + f * span;
    pts.push([x + r * sin(a), y + rise * f, z + r * cos(a)]);
  }
  strand(pts, c, width, opacity, true);
  const q = point(...pts[12]);
  if (q) flare(q[0], q[1], 0.072 * q[2], c, opacity, angle);
}

function fragments(pos, u, color, count, extent) {
  if (u < 0 || u >= 1) return;
  const ease = 1 - (1 - u) ** 2;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4,
      r = extent * ease * (0.8 + 0.2 * cos(i * 8));
    let q = point(
      pos[0] + sin(a) * r,
      pos[1] + extent * (0.5 + sin(i * 4.2) * 0.44) * 4 * u * (1 - u),
      pos[2] + cos(a) * r,
    );
    if (!q) continue;
    const len = clamp(q[2] * extent * 0.115 * (1 - u), 1, 16);
    ctx.strokeStyle = color;
    ctx.globalAlpha = (1 - u) * 0.92;
    ctx.lineWidth = clamp(len * 0.24, 0.8, 3);
    ctx.beginPath();
    ctx.moveTo(q[0], q[1]);
    ctx.lineTo(q[0] - len * cos(a), q[1] + len * (1 - u * 2));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function boltTrail(b, t) {
  const tail = b.trail;
  strand(tail, '#147fee', 0.085, 0.84, true);
  if (tail.length < 3 || quality === 'Lite') return;
  const edge = [];
  for (let i = 0; i < tail.length; i++) {
    let a = t * 24 - i * 0.52 + b.index,
      pt = tail[i],
      r = 0.105 * sin((i / (tail.length - 1)) * PI);
    edge.push([pt[0] + r * cos(a) * ca, pt[1] + r * sin(a), pt[2] + r * cos(a) * sa]);
  }
  strand(edge, '#68eaff', 0.018, 0.72, true);
}

function ripplingHalo(e, u, color) {
  const r = e.radius * (1 - (1 - u) ** 2);
  for (let i = 0; i < 3; i++)
    sweep(
      e.x,
      0.05,
      e.z,
      r * 0.82,
      (i * TAU) / 3 + u * 3,
      1.66,
      0.47 * sin(PI * u),
      color,
      0.04,
      (1 - u) * 0.8,
    );
}

export { arcRing, boltTrail, flare, fragments, ripplingHalo, strand, sweep };
