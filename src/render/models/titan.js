import { sin, cos, TAU, clamp } from '../../core/math.js';
import { joint, model } from '../geometry.js';
import { section, pillar, stone, horn } from './boss-geometry.js';

// The three lenses travel around the halo as one rigid ring. Two floating
// gauntlets rise independently, then slam down on the first fire pulse.
const brass = '#e69d45',
  gold = '!#ffe48a',
  black = '#13142f',
  plate = '#3e4879';
const colors = ['!#ff6023', '!#56ffa2', '!#60eaff'];
export const titan = model();
const m = titan;
pillar(m, 0, 0.07, 0, 0.46, 0.035, 0.35, black, 8);
pillar(m, 0, 0.53, 0, 0.58, 0.34, 0.64, plate, 8, 0.72);
pillar(m, 0, 1.11, 0, 0.14, 0.66, 0.48, brass, 8, 0.74);
for (let i = 0; i < 8; i++) {
  const a = (TAU * (i + 0.5)) / 8;
  section(
    m,
    [0.36 * sin(a), 0.67, 0.36 * cos(a)],
    [0.59 * sin(a), 0.08, 0.56 * cos(a)],
    0.16,
    0.01,
    plate,
    5,
    0.51,
  );
}
for (const d of [-1, 1]) {
  section(m, [0, 0.6, 0.31], [d * 0.68, 1.22, 0.26], 0.083, 0.145, brass, 5);
  section(m, [0, 0.65, 0.4], [d * 0.68, 1.27, 0.35], 0.022, 0.03, gold, 4);
  stone(m, d * 0.68, 1.14, 0, 0.62, 0.51, 0.61, plate);
  pillar(m, d * 0.68, 1.13, 0, 0.07, 0.35, 0.34, brass);
  const c = colors[d < 0 ? 2 : 0];
  for (let i = 0; i < 3; i++) {
    const x = d * (0.56 + i * 0.14);
    section(m, [x, 1.28, 0], [x + d * (0.15 + i * 0.06), 1.6 - i * 0.06, -0.16], 0.11, 0.006, c, 5);
  }
  joint(m, 'hand', () => {
    const x = d * 0.99;
    pillar(m, x, 0.45, 0.28, 0.39, 0.28, 0.19, black, 7);
    pillar(m, x, 0.44, 0.28, 0.1, 0.32, 0.32, brass, 7);
    pillar(m, x, 0.75, 0.28, 0.061, 0.24, 0.26, c, 7);
    stone(m, x, 0.34, 0.32, 0.6, 0.38, 0.58, plate);
    for (let i = -1; i <= 1; i++) {
      const u = x + i * 0.15;
      section(m, [u, 0.38, 0.52], [u, 0.146, 0.5], 0.092, 0.078, brass, 5);
      horn(m, [u, 0.17, 0.5], [u, 0.023, 0.47], [u, 0.065, 0.285], 0.08, c);
    }
    stone(m, x, 0.63, 0.515, 0.15, 0.17, 0.09, c);
  });
}
stone(m, 0, 1, 0.45, 0.52, 0.55, 0.16, black);
stone(m, 0, 1, 0.53, 0.27, 0.37, 0.135, colors[1]);
stone(m, 0, 1.51, 0.08, 0.68, 0.63, 0.6, black, 8);
for (const d of [-1, 1]) {
  section(m, [0, 1.52, 0.39], [0.27 * d, 1.59, 0.28], 0.042, 0.02, gold, 4);
  section(m, [0, 1.6, 0.34], [d * 0.46, 1.85, -0.11], 0.106, 0.06, brass, 5);
  horn(m, [d * 0.41, 1.814, -0.067], [d * 0.628, 1.948, -0.16], [d * 0.52, 2.17, -0.265], 0.074, gold);
  horn(m, [d * 0.04, 1.574, 0.408], [d * 0.23, 1.66, 0.379], [d * 0.38, 1.69, 0.13], 0.056, plate);
  horn(m, [d * 0.268, 1.415, 0.28], [d * 0.256, 1.276, 0.407], [d * 0.09, 1.217, 0.439], 0.043, brass);
  horn(m, [d * 0.884, 1.281, 0], [d * 1.189, 1.33, 0.092], [d * 1.214, 1.67, 0.04], 0.114, brass);
  section(m, [d * 0.32, 1.61, 0.2], [d * 0.14, 1.27, 0.36], 0.104, 0.022, plate, 4);
}
pillar(m, 0, 1.6, 0.32, 0.43, 0.1, 0.005, brass, 5);
joint(m, 'halo', () => {
  const at = (a, r) => [r * sin(a), 1.22 + r * cos(a), -0.42];
  for (let i = 0; i < 30; i++) {
    const a = (TAU * i) / 30;
    section(m, at(a, 0.97), at(a + TAU / 30, 0.97), 0.04, 0.04, brass, 5);
    if (i % 10 === 0) {
      stone(m, ...at(a, 0.97), 0.39, 0.39, 0.19, brass, 6);
      const [x, y] = at(a, 0.97);
      stone(m, x, y, -0.32, 0.27, 0.27, 0.12, colors[i / 10]);
    } else section(m, at(a, 1), at(a, i % 2 ? 1.12 : 1.19), 0.03, 0.004, gold, 4);
  }
});

export function titanPose(b) {
  const t = b.motion;
  const lane = b.cast?.zones[0];
  const rush = lane?.charge && !lane.done;
  const wind = rush ? clamp(b.cast.time / lane.at, 0, 1) : 0;
  const lunging = rush && b.cast.time >= lane.at;
  const up = b.flight
    ? 0.98 + 0.16 * sin(10 * t)
    : b.wardens?.length
      ? 0.85
      : lane?.charge
        ? wind * 0.48
        : b.trial
          ? 0.65
          : b.cast
            ? clamp(b.cast.time / 0.8, 0, 1) * clamp((1.1 - b.cast.time) * 7, 0, 1)
            : 0;
  const a = t * 0.48 + wind * TAU,
    c = cos(a),
    s = sin(a);
  return {
    guardian: true,
    y: (b.lift || 0) + 0.23 + 0.082 * sin(t * 2.8) - wind * 0.12,
    vertex([x, y, z], i) {
      if (rush) {
        z += (lunging ? 0.39 : -0.18 * wind) * y;
        if (m.joints[i] === 'hand') {
          x *= 1 - 0.38 * wind;
          z += lunging ? 0.72 : -0.32 * wind;
        }
      }
      if (m.joints[i] === 'halo') return [x * c + (y - 1.22) * s, 1.22 + (y - 1.22) * c - x * s, z];
      if (m.joints[i] === 'hand')
        return [x * (1 + 0.2 * up), y + up * 0.85 + 0.1 * sin(3 * t + 2 * x), z + 0.25 * up];
      if (b.exposed) {
        z += 0.18 * y;
        y *= 0.89;
      }
      return [x, y, z];
    },
  };
}
