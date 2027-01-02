import { gatesOpen } from '../../game/riftfall.js';
import { sin, cos, TAU } from '../../core/math.js';
import { joint, model, section, pillar, stone } from '../geometry.js';

const night = '#201435',
  plum = '#702357',
  silk = '#c33862',
  gilt = '#ec9c42',
  rim = '#ffe397',
  ivory = '#fff4d8',
  shadow = '#160e27',
  eye = '!#ff456c',
  star = '!#86fffc';

// A fox mask, four articulated arms and a broken sun halo suspended on silk.
function gateweaver() {
  const m = model();
  const rod = (a, b, r, c, tip = r, sq = 1) => section(m, a, b, r, tip, c, 6, sq);
  const blade = (a, b, w, c) => rod(a, b, w, c, 0.004, 0.5);
  const jewel = (x, y, z, s, c) => stone(m, x, y, z, s, s * 1.52, s * 0.68, c, 5);
  joint(m, 'halo', () => {
    const at = (t, r) => [cos(t) * r, 1.53 + sin(t) * r, -0.36];
    for (let i = 0; i < 24; i++) {
      const a = (i * TAU) / 24;
      rod(at(a, 1.07), at(a + 0.236, 1.07), 0.041, gilt);
      if (i % 2 === 0) {
        blade(at(a, 1.02), at(a, i % 6 === 0 ? 1.54 : 1.32), 0.089, rim);
        jewel(...at(a, 0.94), 0.095, star);
      }
    }
  });
  // Layered bell-shaped coat and flaring tails.
  pillar(m, 0, 0.09, 0, 0.9, 0.58, 0.23, night, 10, 0.76);
  pillar(m, 0, 0.1, 0, 0.08, 0.6, 0.57, gilt, 10, 0.76);
  pillar(m, 0, 0.88, 0, 0.49, 0.24, 0.47, plum, 8, 0.66);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const end = [s * (1.16 + i * 0.27), 0.03 + i * 0.32, -0.47 - i * 0.15];
      const mid = [s * (0.63 + 0.21 * i), 0.23 + 0.09 * i, -0.27 - 0.1 * i];
      joint(m, s * (i + 3), () => {
        rod([0, 0.94, 0], mid, 0.086, i === 1 ? silk : plum, 0.19, 0.57);
        blade(mid, end, 0.19, i === 1 ? gilt : silk);
        blade([mid[0], mid[1] + 0.08, mid[2] + 0.078], end, 0.043, eye);
      });
    }
    blade([0.155 * s, 0.98, 0.18], [s * 0.66, -0.06, 0.33], 0.183, silk);
    blade([0.12 * s, 0.94, 0.28], [s * 0.49, 0.03, 0.405], 0.043, rim);
    blade([s * 0.43, 1.4, 0.1], [0, 0.87, 0.26], 0.112, gilt);
    // Upper hands hold turquoise needles, lower hands carry rose blades.
    for (const level of [1, 2]) {
      const high = level === 1,
        shoulder = [s * 0.33, high ? 1.34 : 1.08, -0.04],
        elbow = [s * (high ? 0.98 : 0.72), high ? 1.25 : 0.68, 0.02],
        fist = [s * (high ? 1.31 : 1.04), high ? 1.76 : 0.95, 0.35];
      joint(m, level * s, () => {
        rod(shoulder, elbow, 0.18, night, 0.095);
        blade([s * 0.47, shoulder[1], 0], [s * 1.01, shoulder[1] + 0.25, -0.18], 0.16, gilt);
        rod(elbow, fist, 0.11, plum, 0.16);
        rod(elbow, [fist[0], fist[1], fist[2] + 0.08], 0.056, gilt, 0.096);
        jewel(...fist, 0.224, rim);
        const end = [fist[0] + s * (high ? 0.28 : 0.55), fist[1] + (high ? 0.72 : -0.68), 0.5];
        blade(fist, end, 0.12, gilt);
        blade([fist[0], fist[1], 0.45], end, 0.083, high ? star : eye);
        for (let i = 0; i < 3; i++)
          blade(
            [fist[0] + s * 0.05 * i, fist[1], 0.41],
            [fist[0] - s * (0.15 - 0.09 * i), fist[1] + 0.19 - 0.05 * i, 0.64],
            0.05,
            ivory,
          );
      });
    }
  }
  pillar(m, 0, 0.87, 0, 0.14, 0.307, 0.3, gilt, 8, 0.89);
  jewel(0, 0.93, 0.31, 0.195, star);
  jewel(0, 0.56, 0.39, 0.14, rim);
  stone(m, 0, 1.76, 0, 1.04, 0.93, 0.88, night, 9);
  stone(m, 0, 1.79, 0.25, 0.97, 0.74, 0.57, ivory, 8);
  blade([0, 1.77, 0.383], [0, 1.29, 0.58], 0.32, ivory);
  for (const s of [-1, 1]) {
    blade([s * 0.31, 1.93, 0.03], [s * 0.7, 2.64, -0.13], 0.235, gilt);
    blade([s * 0.31, 1.95, 0.15], [s * 0.66, 2.55, 0.036], 0.195, ivory);
    blade([s * 0.35, 1.99, 0.24], [s * 0.622, 2.44, 0.138], 0.112, silk);
    blade([s * 0.11, 1.72, 0.542], [s * 0.56, 1.97, 0.34], 0.114, shadow);
    blade([s * 0.135, 1.722, 0.603], [s * 0.42, 1.857, 0.454], 0.048, eye);
    blade([s * 0.345, 1.65, 0.42], [s * 0.095, 1.401, 0.57], 0.068, silk);
    blade([s * 0.34, 1.6, 0.2], [s * 0.708, 1.085, 0.225], 0.162, ivory);
    jewel(s * 0.514, 1.51, 0.34, 0.112, star);
  }
  jewel(0, 2.074, 0.44, 0.2, gilt);
  jewel(0, 2.063, 0.502, 0.122, eye);
  jewel(0, 1.47, 0.586, 0.091, night);
  return m;
}
export const nyra = gateweaver();
export function nyraPose(b) {
  const t = b.motion,
    r = b.rift;
  const raised = gatesOpen(r)
    ? 0.54
    : r.kind === 'brand'
      ? 0.34
      : r.lines.length
        ? 0.4 * (1 - r.left / r.duration)
        : 0;
  const angles = {};
  for (const id of [-2, -1, 1, 2]) {
    const a = 0.16 * sin(t * 2 + id) + (Math.abs(id) === 1 ? raised : -raised * 0.6);
    angles[id] = [sin(a), cos(a)];
  }
  const a = t * (b.phase + 1) * 0.19;
  angles.halo = [sin(a), cos(a)];
  return {
    guardian: true,
    y: 0.32 + 0.12 * sin(t * 2.35) + 0.4 * raised,
    vertex(v, i) {
      const id = nyra.joints[i];
      if (!id) return v;
      const [x, y, z] = v;
      if (Math.abs(id) > 2)
        return [x, y + 0.135 * Math.abs(x) * sin(3 * t + id + x), z + 0.09 * cos(id + 4 * t)];
      const halo = id === 'halo',
        s = halo ? 1 : Math.sign(id),
        pivot = halo ? 0 : 0.33,
        h = halo ? 1.53 : Math.abs(id) === 1 ? 1.34 : 1.08;
      const u = x * s - pivot,
        dy = y - h,
        [sn, cs] = angles[id];
      return [s * (pivot + u * cs - dy * sn), h + u * sn + dy * cs, z];
    },
  };
}
