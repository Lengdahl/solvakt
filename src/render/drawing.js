import { TAU, clamp, cos, sin } from '../core/math.js';
import { zoom } from './camera.js';
import { texture } from './environment.js';
import { gpu } from './graphics.js';
import { RH, RW, X0, Y0, Z0, ca, cp, ctx, depth, fl, pix, project, sa, scale, sp } from './viewport.js';

function terrain() {
  const dmax = 68;
  for (let y = Math.max(0, Math.floor(RH * 0.5 - (fl * sp) / cp)); y < RH; y++) {
    let down = (y - RH * 0.5) / fl,
      q = Y0 / (sp + cp * down);
    if (q <= 0 || q > dmax) continue;
    const forward = (q - Y0 * sp) / cp,
      step = (q / fl) * 40,
      du = ca * step,
      dv = sa * step;
    let u = (30 + X0 + forward * sa) * 40 - du * RW * 0.5,
      v = (30 + Z0 - forward * ca) * 40 - dv * RW * 0.5;
    let i = y * RW;
    for (let x = 0; x < RW; x++, u += du, v += dv, i++) {
      let r = (u - 1200) * (u - 1200) + (v - 1200) * (v - 1200);
      if (r > 910000) continue;
      pix[i] = texture[(v | 0) * 2400 + (u | 0)];
      depth[i] = 1 / q;
    }
  }
}
// Software Z-buffer. Inverse camera depth is linear across the projected triangle.

function triangle(a, b, c, col) {
  const x0 = a[0],
    y0 = a[1],
    x1 = b[0],
    y1 = b[1],
    x2 = c[0],
    y2 = c[1];
  let det = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  if (det >= -0.01 || a[2] < 0 || b[2] < 0 || c[2] < 0) return;
  let yl = Math.max(0, Math.ceil(Math.min(y0, y1, y2))),
    yh = Math.min(RH - 1, Math.floor(Math.max(y0, y1, y2)));
  let dzx = ((b[2] - a[2]) * (y2 - y0) - (c[2] - a[2]) * (y1 - y0)) / det,
    dzy = ((x1 - x0) * (c[2] - a[2]) - (x2 - x0) * (b[2] - a[2])) / det;
  for (let y = yl; y <= yh; y++) {
    let l, r;
    if (y0 <= y != y1 <= y) {
      l = x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
      r =
        y1 <= y != y2 <= y
          ? x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)
          : x2 + ((x0 - x2) * (y - y2)) / (y0 - y2);
    } else {
      if (y1 <= y === y2 <= y) continue;
      l = x1 + ((x2 - x1) * (y - y1)) / (y2 - y1);
      r = x2 + ((x0 - x2) * (y - y2)) / (y0 - y2);
    }
    if (l > r) {
      let t = l;
      l = r;
      r = t;
    }
    let x = Math.max(0, Math.ceil(l)),
      last = Math.min(RW - 1, Math.floor(r)),
      idx = y * RW + x,
      z = a[2] + (x - x0) * dzx + (y - y0) * dzy;
    for (; x <= last; x++, idx++, z += dzx)
      if (z > depth[idx]) {
        depth[idx] = z;
        pix[idx] = col;
      }
  }
}

function tint(col, lit, fog) {
  let glow = col[0] === '!',
    n = parseInt(col.slice(glow ? 2 : 1), 16);
  if (glow) lit = 1;
  let k = lit * (1 - fog);
  return (
    (255 << 24) |
    (Math.min(255, (n & 255) * k + fog * 111) << 16) |
    (Math.min(255, ((n >> 8) & 255) * k + fog * 61) << 8) |
    Math.min(255, (n >> 16) * k + fog * 26)
  );
}

function mesh(m, x, y, z, a, s = 1, flash = false, frozen = false, pose = null) {
  if (gpu) return gpu.draw(m, x, y, z, a, s, flash, frozen, pose);
  let u = cos(a),
    v = sin(a),
    fog = clamp(((x - X0) * sa - (z - Z0) * ca - 9) * 0.018, 0, 0.68);
  let pts = m.p.map((p, i) => {
    if (pose) p = pose.vertex(p, i);
    return project(x + (p[0] * u + p[2] * v) * s, y + p[1] * s, z + (p[2] * u - p[0] * v) * s);
  });
  for (let f of m.f) {
    let [i, j, k] = f.normal,
      nx = i * u + k * v,
      nz = k * u - i * v;
    let l = 0.59 + 0.59 * Math.max(0, -nx * 0.54 + j * 0.72 + nz * 0.43) + 0.13 * Math.max(0, j);
    let c = flash ? 0xffbeeeff : tint(frozen ? '#65ddff' : f.color, l, fog);
    if (pose && pose.blink > 0) c = tint(j > 0.35 ? '#d9b3ff' : '#8c53ef', l, 0);
    let ids = f.ids;
    for (let i = 2; i < ids.length; i++) triangle(pts[ids[0]], pts[ids[i - 1]], pts[ids[i]], c);
  }
}

function point(x, y, z) {
  let p = project(x, y, z);
  if (p[2] <= 0 || p[2] > 0.85 || p[0] < 0 || p[0] >= RW || p[1] < 0 || p[1] >= RH) return;
  let near = gpu ? gpu.near(p[0], p[1]) : depth[(p[1] | 0) * RW + (p[0] | 0)];
  if (near > p[2] * 1.14 + 0.005) return;
  return [p[0] / scale, p[1] / scale, (fl * p[2]) / scale];
}

function ring(x, z, r, col, width = 0.04, fill = null) {
  let n = r < 1 ? 18 : r > 9 ? 128 : 48;
  ctx.beginPath();
  let prev = false,
    skip = false;
  for (let i = 0; i <= n; i++) {
    const a = (i * TAU) / n,
      p = project(x + r * sin(a), 0.02, z + r * cos(a));
    if (p[2] < 0 || p[2] > 1) {
      skip = true;
      prev = false;
      continue;
    }
    if (prev) ctx.lineTo(p[0] / scale, p[1] / scale);
    else ctx.moveTo(p[0] / scale, p[1] / scale);
    prev = true;
  }
  if (fill && !skip) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (col) {
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1, (width * fl) / (scale * zoom));
    ctx.stroke();
  }
}

function seg(x, z, y, X, Z, Y, col, w) {
  let a = project(x, y, z),
    b = project(X, Y, Z);
  if (a[2] <= 0 || b[2] <= 0) return;
  ctx.lineWidth = (w * fl * a[2]) / scale;
  ctx.strokeStyle = col;
  ctx.beginPath();
  ctx.moveTo(a[0] / scale, a[1] / scale);
  ctx.lineTo(b[0] / scale, b[1] / scale);
  ctx.stroke();
}

function shadowAt(x, z, r) {
  if (gpu) return gpu.shadow(x, z, r);
  let q = project(x, 0.023, z);
  if (q[2] <= 0 || q[2] > 0.55) return;
  let w = Math.max(1, r * fl * q[2]),
    h = Math.max(1, w * q[2] * Y0);
  const last = Math.min(RH, Math.ceil(q[1] + h));
  for (let y = Math.max(0, Math.floor(q[1] - h)); y < last; y++) {
    let lim = w * Math.sqrt(Math.max(0, 1 - ((y - q[1]) / h) ** 2)),
      end = Math.min(RW, q[0] + lim);
    for (let i = Math.max(0, Math.floor(q[0] - lim)); i < end; i++) {
      let k = y * RW + i;
      pix[k] = 0xff000000 | ((pix[k] & 0xfefefe) >>> 1);
    }
  }
}

export { mesh, point, ring, seg, shadowAt, terrain };
