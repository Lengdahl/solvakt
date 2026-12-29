import { TAU, sin, cos } from '../../core/math.js';
import { model, face, section, pillar, stone } from '../geometry.js';

// Closed faceted blades with a bent spine. Give each side a different tint
// so the silhouette survives the bright snow and the dark garden floor.
function blade(m, x, z, dx, dz, h, w, colors) {
  const base = m.p.length;
  const r = Math.hypot(dx, dz) || 1;
  const sx = (dz / r) * w,
    sz = (-dx / r) * w;
  m.p.push(
    [x, 0, z],
    [x + sx, h * 0.29, z + sz],
    [x + dx * 0.53, h * 0.23, z + dz * 0.53],
    [x - sx, h * 0.29, z - sz],
    [x - dx * 0.09, h * 0.38, z - dz * 0.09],
    [x + dx, h, z + dz],
  );
  for (let i = 0; i < 4; i++) {
    const a = base + 1 + i,
      b = base + 1 + ((i + 1) % 4);
    face(m, [base, a, b], colors[0]);
    face(m, [a, base + 5, b], colors[1 + (i % 3)]);
  }
}
function blades(colors) {
  const m = model();
  blade(m, 0, 0, 0.24, 0.14, 1.58, 0.22, colors);
  blade(m, -0.07, 0, -0.52, 0.23, 0.89, 0.16, colors);
  blade(m, 0.07, 0.07, 0.28, 0.52, 0.62, 0.14, colors);
  return m;
}
export const frostSpire = blades(['#323aa1', '#278ce9', '!#adffff', '!#45dcff']);
export const rocks = blades(['#471433', '#772338', '!#ff7728', '#a74930']);

function briar(pink) {
  const m = model();
  const base = pink ? '#4c1236' : '#063f3f',
    core = pink ? '#bc2165' : '#0c9d66';
  const bud = pink ? '!#ff74c2' : '!#90ef57';
  section(m, [0, -0.04, 0], [0.18, 0.54, 0], 0.22, 0.14, base, 6);
  section(m, [0.18, 0.54, 0], [0.14, 0.91, 0.11], 0.15, 0.095, core, 6);
  section(m, [0.14, 0.91, 0.11], [-0.12, 1.25, 0.25], 0.104, 0.006, bud, 6);
  section(m, [0.14, 0.57, 0], [0.51, 0.79, 0.02], 0.085, 0.005, bud, 5);
  const colors = [base, core, bud, core];
  blade(m, 0, 0, -0.56, 0.33, 0.51, 0.19, colors);
  blade(m, 0, 0.06, 0.47, -0.37, 0.38, 0.16, colors);
  return m;
}
export const thorn = briar(false),
  roseThorn = briar(true);

export const lotus = model();
for (let i = 0; i < 7; i++) {
  const a = (TAU * i) / 7;
  blade(lotus, 0, 0, 0.86 * sin(a), 0.86 * cos(a), 0.52, 0.29, [
    '#622586',
    '#ab39cb',
    '!#ff97fe',
    '!#da6ffb',
  ]);
  blade(lotus, 0, 0, 0.52 * sin(a + 0.45), 0.52 * cos(a + 0.45), 0.95, 0.18, [
    '#8c1f76',
    '#ed448c',
    '!#ffe3fd',
    '!#ff72c2',
  ]);
}
pillar(lotus, 0, 0.05, 0, 0.92, 0.17, 0.025, '!#fff593', 6);

export const meteor = model();
stone(meteor, 0, 0, 0, 0.88, 0.92, 0.88, '!#ff6e13', 7);
for (let i = 0; i < 7; i++) {
  const a = (i * TAU) / 7;
  const x = 0.35 * sin(a),
    z = 0.35 * cos(a);
  stone(meteor, x, 0.12 * sin(a * 3), z, 0.34, 0.61, 0.32, '#6e2531', 5);
  section(
    meteor,
    [x, 0.14, z],
    [x * 0.5, 0.92 + 0.42 * cos(a * 3), z * 0.5],
    0.15,
    0.003,
    '!#ff9416',
    5,
  );
}
export const plume = model();
for (const side of [-1, 0, 1]) {
  const h = side ? 0.71 + side * 0.13 : 1.28;
  blade(plume, 0.12 * side, 0, 0.24 * side + 0.09, -0.22, h, 0.22, [
    '!#ffcd46',
    '!#ff8622',
    '!#ff4312',
    '!#ffa916',
  ]);
}
pillar(plume, 0, 0, 0, 0.79, 0.19, 0.015, '!#ffef87', 5);

export const spirit = model();
pillar(spirit, 0, -0.22, 0, 0.22, 0.006, 0.2, '!#30dcab', 6);
pillar(spirit, 0, 0, 0, 0.32, 0.2, 0.004, '!#c6fff4', 6);
for (const side of [-1, 1]) {
  blade(spirit, 0, 0, 0.44 * side, 0.12, 0.19, 0.17, ['!#4096bc', '!#5ce0ee', '!#c1fff4', '!#30dcab']);
}
