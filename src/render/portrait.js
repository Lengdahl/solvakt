import { PI, sin, cos } from '../core/math.js';
import { dressedMage } from './models/mage.js';
import { triangle, tint } from './raster.js';

// A separate orthographic view lets the player inspect gear without touching the arena camera.
export function portrait(canvas, worn, angle, hero) {
  const m = dressedMage(worn, hero);
  const k = canvas.height / (m.wings ? 3.46 : m.regal ? 3.11 : 2.95);
  const scythe = hero !== 'mage' && hero !== 'ranger' && hero !== 'vanguard' && worn[0];
  if (scythe) {
    // Keep the entire blade visible even when rotated to its widest angle.
    const reach = Math.max(...m.p.slice(m.staff).map(([x, , z]) => Math.hypot(x, z)));
    canvas.width = Math.max(canvas.width, Math.ceil(2 * k * reach) + 8);
    canvas.classList.add('scythe');
  }
  const { width: w, height: h } = canvas,
    ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h),
    pixels = new Uint32Array(img.data.buffer),
    depth = new Float32Array(w * h);
  function paint() {
    const a = PI + angle.value,
      c = cos(a),
      s = sin(a);
    depth.fill(0);
    pixels.fill(0);
    const points = m.p.map(([x, y, z]) => {
      const front = z * c - x * s;
      return [
        w / 2 + k * (x * c + z * s),
        h * (m.wings && !scythe ? 0.886 : 0.935) - k * (y - 0.055 * front),
        3 + front + 0.055 * y,
      ];
    });
    for (const f of m.f) {
      const [x, y, z] = f.normal;
      const light =
        0.63 + 0.62 * Math.max(0, y * 0.69 + (z * c - x * s) * 0.56 - (x * c + z * s) * 0.44);
      const color = tint(f.color, light, 0);
      const ids = f.ids;
      for (let j = 2; j < ids.length; j++)
        triangle(points[ids[0]], points[ids[j - 1]], points[ids[j]], color, w, h, depth, pixels);
    }
    ctx.putImageData(img, 0, 0);
  }
  paint();
  let start, rotation;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    start = e.clientX;
    rotation = angle.value;
  };
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    angle.value = rotation + (e.clientX - start) * 0.02;
    paint();
  };
  canvas.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    angle.value += e.key === 'ArrowRight' ? 0.36 : -0.36;
    paint();
  };
}
