import { itemDye } from '../../game/gear.js';
import { joint, model, pillar, section, stone } from '../geometry.js';
const pine = '#125448',
  leaf = '#268261',
  coal = '#122333',
  copper = '#bb6636',
  gold = '#ffd379',
  light = '!#a5ffbe';
const rod = (m, a, b, r, t, c) => section(m, a, b, r, t, c, 6);

// Built on the shared leg rig. A short coat, feathered hood, diagonal quiver
// and recurved bow keep the archer identifiable from either camera angle.
export function outfit(m, items) {
  const rank = (i) => items[i]?.tier ?? -1;
  const gem = (i) => (items[i] ? '!' + itemDye(items[i]) : light);
  const dye = (i, fallback) =>
    items[i] ? ['#a62d32', '#285bb2', '#177756', '#b86b27'][items[i].aspect] : fallback;
  const trim = (i) => (rank(i) > 1 ? gold : '#dfa865');
  const arm = (key, fn) => {
    const a = m.p.length;
    fn();
    m[key] = [a, m.p.length];
  };
  m.ranger = true;
  m.staffLight = gem(0).slice(1);
  m.radiance = [
    [1, 0.36, 0.15],
    [0.16, 0.65, 1],
    [0.22, 0.95, 0.46],
    [1, 0.65, 0.16],
  ][items[0]?.aspect ?? 2];
  pillar(m, 0, 0.62, 0, 0.44, 0.385, 0.24, pine, 10, 0.79);
  pillar(m, 0, 0.62, 0, 0.045, 0.39, 0.39, trim(3), 10, 0.79);
  pillar(m, 0, 0.95, 0, 0.49, 0.263, 0.35, dye(3, leaf), 10, 0.8);
  pillar(m, 0, 0.899, 0, 0.138, 0.312, 0.301, '#713928', 10, 0.9);
  stone(m, 0, 0.97, -0.273, 0.19, 0.16, 0.07, trim(3));
  stone(m, 0, 0.97, -0.32, 0.08, 0.096, 0.055, gem(3));
  rod(m, [-0.28, 1.42, -0.19], [0.24, 0.98, -0.207], 0.069, 0.058, '#754232');
  for (const d of [-1, 1]) {
    for (let i = 0; i <= rank(3); i++)
      rod(
        m,
        [0, 1.03 + 0.086 * i, -0.26],
        [d * 0.25, 1.11 + 0.086 * i, -0.17],
        0.026,
        0.018,
        i === rank(3) ? gem(3) : gold,
      );
    const a = [d * 0.32, 1.37, 0],
      b = d === 1 ? [0.55, 1.22, -0.23] : [-0.5, 1.1, -0.28],
      hand = d === 1 ? [0.65, 1.27, -0.53] : [-0.13, 1.24, -0.53];
    arm(d === 1 ? 'right' : 'left', () => {
      rod(m, a, b, 0.143, 0.117, coal);
      rod(m, b, hand, 0.129, 0.079, dye(5, '#99532e'));
      stone(m, ...hand, 0.2, 0.17, 0.19, '#55282a');
      for (let i = 0; i < rank(5) + 2; i++) {
        const from = b.map((x, j) => x + (hand[j] - x) * (0.23 + i * 0.124));
        rod(
          m,
          from,
          from.map((x, j) => x + (hand[j] - b[j]) * 0.075),
          0.14 - i * 0.008,
          0.14 - i * 0.008,
          i === rank(5) + 1 && rank(5) >= 0 ? gem(5) : trim(5),
        );
      }
    });
    stone(m, d * 0.36, 1.39, 0, 0.395, 0.27, 0.54, dye(2, '#95472e'));
    for (let i = 0; i < rank(2) + 2; i++) {
      const h = 1.36 + i * 0.05;
      rod(
        m,
        [d * 0.31, h, -0.14],
        [d * (0.58 + i * 0.052), h + 0.02 + 0.05 * i, 0.13],
        0.108,
        0.005,
        i % 2 ? dye(2, leaf) : trim(2),
      );
      if (rank(2) >= 2)
        rod(m, [d * 0.42, h, -0.16], [d * (0.58 + i * 0.05), h + 0.055 * i, 0.14], 0.032, 0.002, gem(2));
    }
  }
  // Leather quiver and fletchings sit outside the moving cloak.
  const base = [0.18, 0.79, 0.43],
    rim = [-0.32, 1.53, 0.39];
  rod(m, base, rim, 0.117, 0.165, '#713b28');
  rod(m, [-0.27, 1.46, 0.39], rim, 0.169, 0.175, trim(0));
  for (let i = -1; i <= 1; i++) {
    const x = -0.55 + i * 0.108,
      y = 1.9 + 0.08 * (i % 2);
    rod(m, [x + 0.245, 1.51, 0.39], [x, y, 0.41], 0.018, 0.016, '#e7bd72');
    rod(m, [x + 0.08, y - 0.17, 0.41], [x, y, 0.41], 0.015, 0.057, i ? gold : gem(0));
  }
  m.scarf = m.p.length;
  for (let i = -2; i <= 2; i++) {
    const h = 0.29 + Math.abs(i) * 0.12;
    rod(
      m,
      [i * 0.103, 1.426, 0.235],
      [i * 0.168, h + 0.18, 0.64],
      0.126,
      0.157,
      dye(4, i % 2 ? '#0c5147' : '#136d57'),
    );
    rod(
      m,
      [i * 0.168, h + 0.18, 0.64],
      [i * 0.19, h, 0.71],
      0.157,
      0.006,
      rank(4) > 0 ? gem(4) : '#51ab76',
    );
    if (rank(4) >= 2) rod(m, [i * 0.12, 1.31, 0.385], [i * 0.184, h + 0.03, 0.768], 0.027, 0.007, gold);
  }
  m.head = m.p.length;
  pillar(m, 0, 1.405, 0, 0.156, 0.371, 0.305, '#c26c32', 10);
  stone(m, 0, 1.79, 0.058, 0.79, 0.746, 0.742, dye(1, pine), 10);
  rod(m, [0, 1.88, 0.066], [0.04, 2.18, 0.255], 0.312, 0.121, dye(1, leaf));
  rod(m, [0.04, 2.16, 0.255], [0.05, 2.186, 0.53], 0.134, 0.003, dye(1, leaf));
  stone(m, 0, 1.72, -0.15, 0.608, 0.533, 0.462, coal, 10);
  for (const d of [-1, 1]) {
    rod(m, [0, 1.99, -0.359], [d * 0.292, 1.81, -0.254], 0.093, 0.055, dye(1, leaf));
    rod(m, [0, 1.937, -0.417], [d * 0.283, 1.787, -0.297], 0.025, 0.018, trim(1));
    rod(m, [d * 0.283, 1.79, -0.289], [d * 0.226, 1.52, -0.213], 0.046, 0.029, trim(1));
    stone(m, d * 0.1, 1.738, -0.382, 0.098, 0.048, 0.045, light, 6);
    rod(m, [0, 1.55, -0.345], [d * 0.27, 1.63, -0.23], 0.078, 0.043, '#df8242');
    if (rank(1) >= 1)
      for (let i = 0; i < rank(1); i++) {
        rod(
          m,
          [d * 0.24, 1.84 + i * 0.072, -0.2],
          [d * (0.55 - i * 0.06), 2.02 + i * 0.145, 0.01],
          0.08,
          0.005,
          i % 2 ? gem(1) : gold,
        );
      }
  }
  stone(m, 0, 1.99, -0.432, 0.128, 0.21, 0.076, gem(1), 5);
  for (let i = 0; i < 3; i++)
    rod(
      m,
      [0.21, 1.98, 0.058],
      [0.58 - 0.108 * i, 2.27 + 0.11 * i, 0.16],
      0.092,
      0.004,
      [copper, gold, light][i],
    );
  m.staff = m.p.length;
  for (const d of [-1, 1]) {
    const point = (x, y) => [x, 1.27 + y * d, -0.55 + y * 0.11];
    const start = point(0.65, 0),
      bend = point(0.948, 0.388),
      tip = point(0.702, 0.977);
    rod(m, start, point(0.76, 0.19), 0.056, 0.065, copper);
    rod(m, point(0.76, 0.19), bend, 0.071, 0.053, trim(0));
    rod(m, bend, point(0.931, 0.6), 0.065, 0.047, dye(0, '#e89139'));
    rod(m, point(0.931, 0.6), point(0.678, 0.91), 0.049, 0.026, trim(0));
    rod(m, point(0.678, 0.91), point(0.786, 1.05), 0.036, 0.003, gem(0));
    rod(m, tip, [-0.13, 1.24, -0.53], 0.009, 0.009, '!#fff6b8');
    for (let i = 0; i <= rank(0); i++) {
      rod(
        m,
        point(0.85, 0.32 + 0.1 * i),
        point(1.122 - 0.052 * i, 0.395 + 0.153 * i),
        0.071,
        0.003,
        i % 2 ? gem(0) : trim(0),
      );
    }
    stone(m, ...bend, 0.095, 0.189, 0.115, gem(0), 5);
  }
  return m;
}

export const wolf = model(),
  hawk = model();
stone(wolf, 0, 0.49, 0, 0.54, 0.56, 1.09, '#24445c');
stone(wolf, 0, 0.63, 0.286, 0.63, 0.63, 0.66, '#5993a1');
stone(wolf, 0, 0.836, 0.48, 0.54, 0.53, 0.56, '#acded4');
stone(wolf, 0, 0.758, 0.733, 0.322, 0.265, 0.4, '#eaffdb');
stone(wolf, 0, 0.796, 0.91, 0.173, 0.12, 0.124, coal);
for (const d of [-1, 1]) {
  rod(wolf, [d * 0.151, 0.95, 0.426], [d * 0.228, 1.259, 0.37], 0.123, 0.006, coal);
  stone(wolf, d * 0.124, 0.864, 0.72, 0.084, 0.064, 0.057, light);
  rod(wolf, [d * 0.21, 0.76, 0.35], [d * 0.36, 0.62, -0.09], 0.133, 0.008, '#d0fff1');
  for (const k of [-1, 1])
    joint(wolf, d * k, () => {
      rod(wolf, [d * 0.16, 0.47, k * 0.291], [d * 0.15, 0.09, k * 0.305], 0.111, 0.048, '#1c344b');
      stone(wolf, d * 0.15, 0.081, k * 0.305 + 0.034, 0.143, 0.139, 0.223, '#a8e7db');
    });
  joint(hawk, 'wing', () => {
    for (let j = 0; j < 5; j++) {
      rod(
        hawk,
        [d * 0.074, 0, 0.095 - j * 0.069],
        [d * (1.027 - 0.103 * j), 0.28 - 0.038 * j, 0.26 - j * 0.188],
        0.112,
        0.004,
        j % 2 ? '#ec5d24' : '#ffaf31',
      );
      rod(
        hawk,
        [d * 0.075, 0.03, 0.095 - j * 0.069],
        [d * (0.681 - 0.069 * j), 0.238 - 0.023 * j, 0.19 - j * 0.131],
        0.093,
        0.006,
        j % 2 ? gold : '!#ffd97b',
      );
    }
  });
  rod(hawk, [0, 0, -0.17], [d * 0.18, 0, -0.6], 0.109, 0.002, copper);
}
rod(wolf, [0, 0.51, -0.39], [0, 0.733, -0.85], 0.103, 0.14, '#5e8e9d');
rod(wolf, [0, 0.733, -0.85], [0, 0.981, -1.08], 0.14, 0.005, light);
stone(hawk, 0, 0, 0, 0.312, 0.29, 0.728, '#c75522');
stone(hawk, 0, 0.096, 0.25, 0.304, 0.307, 0.33, '#fff5b4');
rod(hawk, [0, 0.079, 0.35], [0, 0.038, 0.552], 0.079, 0.001, '!#ff951c');
