import { cross, diff, unit } from '../../core/math.js';
import { joint, model } from '../geometry.js';
import { section, stone, block, horn } from './boss-geometry.js';

const basalt = '#362638',
  shell = '#682837',
  crimson = '#b52823',
  bone = '#ffce82',
  heat = '!#ff731b';
const rod = (m, a, b, r, c, end = r) => section(m, a, b, r, end, c, 6);

function wing(m, d) {
  // Scalloped sails are stretched between the fingers of the wing.
  const at = (x, y, z) => [d * x, y, z];
  const base = at(0.32, 1.05, -0.38),
    elbow = at(0.69, 1.65, -0.9),
    wrist = at(1.2, 2.08, -0.46);
  const tips = [
    at(2.48, 1.43, -1.12),
    at(2.12, 0.83, -1.58),
    at(1.61, 0.67, -1.93),
    at(1.05, 0.63, -1.99),
    at(0.37, 0.88, -1.34),
  ];
  function sail(a, b, c, color) {
    const i = m.p.length;
    m.p.push(a, b, c);
    const ids = d > 0 ? [i, i + 1, i + 2] : [i, i + 2, i + 1];
    const normal = unit(cross(diff(m.p[ids[1]], a), diff(m.p[ids[2]], a)));
    // A wing is a thin sheet. Both renderers cull back faces.
    m.f.push({ ids, normal, color });
    m.f.push({ ids: [ids[0], ids[2], ids[1]], normal: normal.map((n) => -n), color });
  }
  for (let i = 1; i < tips.length; i++) {
    const a = tips[i - 1],
      b = tips[i];
    const fold = a.map((v, k) => (v + b[k]) * 0.4 + wrist[k] * 0.2);
    sail(wrist, a, fold, '#d33a1f');
    sail(wrist, fold, b, '#932330');
    rod(m, fold, a, 0.022, heat, 0.006);
    rod(m, fold, b, 0.022, heat, 0.006);
  }
  sail(base, wrist, tips.at(-1), crimson);
  rod(m, base, elbow, 0.145, basalt, 0.105);
  rod(m, elbow, wrist, 0.11, shell, 0.081);
  rod(m, wrist, at(1.35, 2.37, -0.35), 0.091, bone, 0.003);
  for (const [i, tip] of tips.entries()) rod(m, wrist, tip, i ? 0.048 : 0.087, basalt, 0.014);
  stone(m, ...wrist, 0.22, 0.23, 0.21, crimson);
}

function leg(m, d, front) {
  const x = front ? 0.39 : 0.43,
    z = front ? -0.12 : -1.34;
  const at = (w, y, v) => [d * (x + w), y, z + v];
  const hip = at(0, 0.84, 0),
    knee = at(0.19, 0.48, front ? -0.19 : 0.22),
    ankle = at(0.27, 0.16, front ? 0.17 : -0.08);
  stone(m, ...hip, 0.5, front ? 0.59 : 0.77, front ? 0.57 : 0.74, shell);
  rod(m, hip, knee, front ? 0.2 : 0.28, basalt, 0.16);
  rod(m, knee, ankle, 0.175, crimson, 0.108);
  rod(m, knee, at(0.29, 0.68, -0.34), 0.095, basalt, 0.004);
  stone(m, ...ankle, 0.38, 0.27, 0.46, basalt);
  for (const i of [-1, 0, 1]) {
    const [x, y, z] = ankle;
    rod(
      m,
      [x + i * 0.09, y - 0.02, z + 0.1],
      [x + i * 0.16, 0.015, z + 0.41 - 0.065 * Math.abs(i)],
      0.076,
      bone,
      0.004,
    );
  }
}

function head(m) {
  rod(m, [0, 1.01, 0], [0, 1.53, 0.32], 0.37, shell, 0.265);
  for (let i = 0; i < 4; i++) {
    const y = 1 + i * 0.112,
      z = 0.25 + i * 0.066;
    stone(m, 0, y, z, 0.55 - i * 0.028, 0.155, 0.23, i % 2 ? heat : '#ffad3d');
  }
  stone(m, 0, 1.58, 0.51, 0.93, 0.68, 0.91, basalt, 8);
  block(m, 0, 1.415, 0.91, 0.58, 0.19, 0.64, shell);
  block(m, 0, 1.35, 0.91, 0.52, 0.073, 0.6, heat);
  for (const d of [-1, 1]) {
    const at = (x, y, z) => [d * x, y, z];
    rod(m, at(0.24, 1.77, 0.37), at(0.54, 2.04, -0.06), 0.155, crimson, 0.085);
    horn(m, at(0.5, 2, -0.01), at(0.74, 2.173, -0.26), at(0.592, 2.368, -0.56), 0.095, bone);
    horn(m, at(0.287, 1.398, 1.026), at(0.316, 1.244, 1.154), at(0.231, 1.134, 1.08), 0.067, bone);
    for (let i = 0; i < 3; i++)
      rod(
        m,
        at(0.32, 1.38 + 0.14 * i, 0.39),
        at(0.67 + 0.07 * i, 1.33 + 0.23 * i, -0.03),
        0.128,
        shell,
        0.005,
      );
    rod(m, at(0.09, 1.595, 0.987), at(0.392, 1.726, 0.808), 0.061, '!#ffe82e', 0.034);
    stone(m, ...at(0.203, 1.634, 0.978), 0.038, 0.106, 0.045, basalt);
    horn(m, at(0.043, 1.671, 0.988), at(0.246, 1.811, 0.942), at(0.51, 1.898, 0.55), 0.072, crimson);
    stone(m, ...at(0.159, 1.581, 1.2), 0.102, 0.079, 0.147, basalt);
    for (let i = 0; i < 3; i++)
      rod(
        m,
        at(0.244, 1.422, 1.17 - i * 0.15),
        at(0.229, 1.22 + i * 0.04, 1.19 - i * 0.15),
        0.059,
        bone,
        0.003,
      );
  }
  joint(m, 'jaw', () => {
    block(m, 0, 1.24, 0.896, 0.54, 0.1, 0.647, basalt);
    block(m, 0, 1.336, 0.888, 0.47, 0.025, 0.6, '!#ff4116');
  });
}

export function tyrant() {
  const m = model();
  stone(m, 0, 0.9, -0.72, 1.06, 1.01, 1.93, basalt, 10);
  stone(m, 0, 0.96, -0.17, 1.11, 1.04, 0.98, shell, 9);
  for (let i = 0; i < 6; i++) {
    const z = -0.16 - i * 0.22,
      y = 1.39 - i * 0.024;
    rod(m, [0, y, z], [0, y + 0.38 - i * 0.026, z - 0.24], 0.118, i % 2 ? crimson : heat, 0.003);
  }
  for (const d of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      rod(m, [0.44 * d, 1.15, -0.33 - i * 0.24], [0.46 * d, 0.7, -0.58 - i * 0.24], 0.052, heat, 0.014);
    joint(m, 'sail', () => wing(m, d));
    for (const front of [true, false]) joint(m, front ? 'claw' : 'haunch', () => leg(m, d, front));
  }
  joint(m, 'tail', () => {
    const path = [
      [0, 0.88, -1.35],
      [0.14, 0.65, -1.92],
      [0.42, 0.41, -2.39],
      [0.97, 0.26, -2.76],
      [1.64, 0.23, -2.84],
      [2.18, 0.39, -2.52],
      [2.39, 0.65, -2.12],
    ];
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i],
        b = path[i + 1],
        r = 0.322 - 0.045 * i;
      rod(m, a, b, r, i % 2 ? shell : basalt, r - 0.035);
      rod(m, a, [a[0], a[1] + r + 0.23, a[2] - 0.18], r * 0.47, crimson, 0.004);
    }
    rod(m, path.at(-1), [2.54, 0.79, -1.88], 0.108, heat, 0.17);
    rod(m, [2.54, 0.79, -1.88], [2.55, 0.98, -1.5], 0.17, heat, 0.003);
  });
  const start = m.p.length;
  head(m);
  for (let i = start; i < m.p.length; i++) m.joints[i] ??= 'neck';
  return m;
}
