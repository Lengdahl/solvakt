import { triangle, tint } from './raster.js';
import { TAU, clamp, cos, sin } from '../core/math.js';
import { zoom } from './camera.js';
import { texture, floorRadiusSquared } from './environment.js';
import { gpu } from './graphics.js';
import { RH, RW, X0, Y0, Z0, ca, cp, ctx, depth, fl, pix, project, sa, scale, sp } from './viewport.js';

// Decode the same transparent floor layer as the WebGL pass. Blend the
// red/blue pair together and retain the terrain's opaque alpha.
function floorPixel(base, art, x, z) {
  const i = (x - art.x) / art.span + 0.5;
  const j = (z - art.z) / art.span + 0.5;
  if (i < 0 || j < 0 || i >= 1 || j >= 1) return base;
  const ink = art.pixels[((i * art.size) | 0) + ((j * art.size) | 0) * art.size];
  const a = ink >>> 24;
  if (!a) return base;
  const rb = (ink & 0xff00ff) * a + (base & 0xff00ff) * (256 - a);
  const g = (ink & 0xff00) * a + (base & 0xff00) * (256 - a);
  return 0xff000000 | ((rb >>> 8) & 0xff00ff) | ((g >>> 8) & 0xff00);
}

function onIsland(discs, x, z) {
  for (let i = 0; i < discs.length; i += 3) {
    const dx = x - discs[i],
      dz = z - discs[i + 1];
    if (dx * dx + dz * dz < discs[i + 2]) return true;
  }
  return false;
}
function terrain(art, discs) {
  const dmax = 68;
  const clip = floorRadiusSquared() * 40 ** 2;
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
      if (r > clip) continue;
      const base = texture[(v | 0) * 2400 + (u | 0)];
      if (base >>> 24 < 128) continue;
      if (discs && !onIsland(discs, u / 40 - 30, v / 40 - 30)) continue;
      pix[i] = art ? floorPixel(base, art, u / 40 - 30, v / 40 - 30) : base;
      depth[i] = 1 / q;
    }
  }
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
    for (let i = 2; i < ids.length; i++)
      triangle(pts[ids[0]], pts[ids[i - 1]], pts[ids[i]], c, RW, RH, depth, pix);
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
