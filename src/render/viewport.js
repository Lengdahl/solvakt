import { $ } from '../core/dom.js';
import { TAU, clamp, cos, sin } from '../core/math.js';
import { camYaw, elevation, zoom } from './camera.js';

const cvs = $('screen'),
  ctx = cvs.getContext('2d', { alpha: true });

let W, H, dpr;

function resize(quality) {
  W = innerWidth;
  H = innerHeight;
  dpr = Math.min(
    (devicePixelRatio || 1) * (quality === 'HD' ? 1.25 : 1),
    quality === 'Lite' ? 1.35 : 2.5,
    Math.sqrt(4147200 / W / H),
  );
  cvs.width = Math.round(W * dpr);
  cvs.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function circ(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function glow(c, x, y, r, color, strength = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.globalAlpha = strength;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.globalAlpha = 1;
}

const screen3d = document.createElement('canvas'),
  out = screen3d.getContext('2d');

let pix,
  img,
  depth,
  RW,
  RH,
  scale,
  fl,
  X0,
  Y0,
  Z0,
  ca,
  sa,
  cp,
  sp,
  camOffset = 0;

function resetBuffers() {
  RW = 0;
}

function setupCamera(p, gpu, budget, frameGates = false) {
  let k = Math.min(dpr, Math.sqrt(budget / (W * H)));
  if (RW !== Math.round(W * k) || RH !== Math.round(H * k)) {
    RW = screen3d.width = Math.round(W * k);
    RH = screen3d.height = Math.round(H * k);
    scale = RW / W;
    if (!gpu) {
      img = out.createImageData(RW, RH);
      pix = new Uint32Array(img.data.buffer);
      depth = new Float32Array(RW * RH);
    }
  }
  fl = RH * clamp(0.65 + (0.16 * W) / H, 0.69, 0.925);
  // Fit both Riftfall gates at landing on narrow portrait screens.
  if (frameGates) fl = Math.min(fl, RW * 1.075);
  ca = cos(camYaw);
  sa = sin(camYaw);
  cp = cos(elevation);
  sp = sin(elevation);
  // Pull back a little on portrait displays to keep the staff on screen.
  const reach = zoom + clamp(0.74 - W / H, 0, 0.4) * 2;
  camOffset =
    Math.min(0.94, (clamp((0.15 * W) / H, 0.065, 0.115) * RW * reach) / fl) *
    clamp((6.4 - zoom) / 2.08, 0, 1);
  X0 = p.x - sa * reach + ca * camOffset;
  Z0 = p.z + ca * reach + sa * camOffset;
  Y0 = 1.16 + reach * Math.tan(elevation + 0.13) + 0.245 * Math.max(0, p.y) ** 2;
  if (!gpu) {
    pix.fill(0);
    depth.fill(0);
  }
}

function project(x, y, z) {
  let u = x - X0,
    v = z - Z0,
    h = Y0 - y,
    a = u * ca + v * sa,
    d = u * sa - v * ca,
    q = d * cp + h * sp;
  return [RW * 0.5 + (a * fl) / q, RH * 0.5 + ((h * cp - d * sp) * fl) / q, 1 / q];
}

export {
  H,
  RH,
  RW,
  W,
  X0,
  Y0,
  Z0,
  ca,
  camOffset,
  circ,
  cp,
  ctx,
  depth,
  fl,
  glow,
  img,
  out,
  pix,
  project,
  resetBuffers,
  resize,
  sa,
  scale,
  screen3d,
  setupCamera,
  sp,
};
