import { PI, TAU, sin, cos } from '../../core/math.js';
import { block, dark, gold, model, pillar, red, section, stone, white } from '../geometry.js';

const sides = [-1, 1],
  brass = '#bd7028',
  cyan = '!#70fbff',
  frost = '#adeaff',
  ink = '#1c1332',
  fire = '!#ff8b21',
  coal = '#3e2536',
  jade = '!#59ffcc',
  plum = '#7627a8',
  pink = '!#ffabd9';

// Assign a rigid joint to new vertices only. The body is shared by every pose.
function joint(m, id, draw) {
  const start = m.p.length;
  draw();
  m.joints ??= [];
  for (let i = start; i < m.p.length; i++) m.joints[i] = id;
}
function rod(m, a, b, r, c, end = r, squash = 1) {
  section(m, a, b, r, end, c, 6, squash);
}
function eye(m, x, y, z, r, c) {
  stone(m, x, y, z, r * 1.52, r * 1.45, r * 0.69, ink, 8);
  stone(m, x, y, z + r * 0.24, r, r, r * 0.65, c, 8);
  stone(m, x, y, z + r * 0.53, r * 0.35, r * 0.77, r * 0.24, dark, 5);
}
function bell() {
  const m = model();
  // Bronze temple bell, jade patina, rope loop and swinging clapper.
  pillar(m, 0, 0.4, 0, 0.91, 0.72, 0.44, '#248c82', 12);
  pillar(m, 0, 1.31, 0, 0.26, 0.44, 0.17, brass, 12);
  for (const [y, r] of [
    [0.33, 0.82],
    [0.49, 0.72],
    [1.18, 0.52],
    [1.32, 0.48],
  ])
    pillar(m, 0, y, 0, 0.09, r, r * 0.96, gold, 12);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    stone(m, 0.66 * sin(a), 0.64, 0.66 * cos(a), 0.1, 0.1, 0.1, gold, 5);
    rod(
      m,
      [0.22 * sin(a), 1.69 + 0.22 * cos(a), 0],
      [0.22 * sin(a + PI / 6), 1.69 + 0.22 * cos(a + PI / 6), 0],
      0.053,
      gold,
    );
  }
  eye(m, 0, 0.93, 0.58, 0.34, '!#fff596');
  joint(m, 'clapper', () => stone(m, 0, 0.25, 0, 0.37, 0.45, 0.37, gold));
  for (const d of sides) {
    rod(m, [0.38 * d, 1.17, 0], [0.87 * d, 1.06, 0], 0.068, red);
    pillar(m, 0.87 * d, 0.76, 0, 0.36, 0.065, 0.037, gold);
    pillar(m, 0.87 * d, 0.47, 0, 0.33, 0.13, 0.048, red);
  }
  return m;
}
function redwing() {
  const m = model();
  stone(m, 0, 0.84, 0, 0.62, 0.7, 1.3, '#a71829');
  stone(m, 0, 1.09, 0.49, 0.5, 0.5, 0.6, red);
  rod(m, [0, 1.05, 0.66], [0, 0.91, 1.22], 0.19, gold, 0.013);
  for (const d of sides) {
    rod(m, [d * 0.055, 1.14, 0.77], [d * 0.25, 1.22, 0.55], 0.048, '!#fff489', 0.036);
    rod(m, [d * 0.09, 1.23, 0.48], [d * 0.3, 1.55, -0.26], 0.114, fire, 0.006);
    rod(m, [d * 0.08, 0.84, -0.32], [d * 0.58, 0.15, -1.62], 0.15, red, 0.008, 0.53);
    rod(m, [d * 0.12, 0.69, 0.15], [d * 0.2, 0.36, 0.44], 0.052, gold, 0.013);
    joint(m, 'wing', () => {
      rod(m, [d * 0.17, 0.86, 0.06], [d * 0.92, 1.18, -0.05], 0.225, red, 0.158);
      for (let j = 0; j < 7; j++) {
        const root = [d * (0.29 + j * 0.094), 0.78 + 0.059 * j, -0.07];
        const tip = [d * (0.81 + 0.191 * j), 0.28 + j * 0.253, -0.75 + 0.078 * j];
        rod(m, root, tip, 0.164, j % 2 ? '#de2337' : '#ff602a', 0.008, 0.48);
        rod(
          m,
          [d * (0.55 + 0.14 * j), 0.53 + 0.15 * j, -0.345],
          tip,
          0.071,
          j % 2 ? gold : fire,
          0.007,
          0.47,
        );
      }
    });
  }
  return m;
}
function oni() {
  const m = model();
  pillar(m, 0, 0.23, 0, 0.92, 0.44, 0.55, '#521a32', 8, 0.69);
  for (let i = 0; i < 3; i++)
    pillar(m, 0, 0.38 + i * 0.14, 0, 0.11, 0.47, 0.42, i === 2 ? gold : dark, 8, 0.93);
  stone(m, 0, 1.32, 0.04, 0.94, 0.87, 0.88, '#351631');
  stone(m, 0, 1.29, 0.34, 0.82, 0.71, 0.56, red);
  block(m, 0, 1.08, 0.617, 0.38, 0.096, 0.065, ink);
  for (const d of sides) {
    block(m, d * 0.25, 0, 0.04, 0.32, 0.37, 0.44, ink);
    stone(m, d * 0.61, 0.99, 0.02, 0.56, 0.63, 0.72, red);
    for (let i = 0; i < 3; i++)
      block(m, d * (0.63 - i * 0.027), 1 + i * 0.11, 0, 0.57, 0.091, 0.75, i === 2 ? brass : dark);
    rod(m, [d * 0.09, 1.35, 0.648], [d * 0.31, 1.438, 0.523], 0.05, '!#ffe276', 0.027);
    rod(m, [d * 0.18, 1.05, 0.644], [d * 0.209, 1.25, 0.693], 0.055, white, 0.006);
    rod(m, [d * 0.27, 1.5, 0.2], [d * 0.45, 1.97, 0.28], 0.133, gold, 0.005);
    stone(m, d * 0.68, 0.726, 0.36, 0.49, 0.47, 0.54, red);
  }
  joint(m, 'club', () => {
    rod(m, [0.54, 0.56, 0.53], [1.23, 1.93, 0.44], 0.07, brass);
    rod(m, [0.88, 1.24, 0.49], [1.29, 2.01, 0.44], 0.16, ink, 0.23);
    for (let i = 0; i < 4; i++) {
      const x = 0.91 + i * 0.113,
        y = 1.3 + 0.21 * i;
      rod(m, [x, y, 0.49], [x + 0.027, y + 0.055, 0.485], 0.19 + i * 0.018, gold);
      rod(m, [x, y, 0.53], [x, y, 0.85], 0.09, white, 0.01);
    }
  });
  return m;
}
function stag() {
  const m = model();
  stone(m, 0, 0.85, -0.13, 0.58, 0.61, 1.27, '#287ca5');
  rod(m, [0, 0.78, 0.28], [0, 1.44, 0.59], 0.31, frost, 0.18);
  stone(m, 0, 1.45, 0.63, 0.46, 0.49, 0.58, white);
  stone(m, 0, 1.34, 0.9, 0.28, 0.21, 0.33, '#285389');
  for (const d of sides) {
    eye(m, d * 0.158, 1.51, 0.806, 0.079, cyan);
    rod(m, [d * 0.18, 1.53, 0.52], [d * 0.51, 1.68, 0.37], 0.093, frost, 0.01, 0.46);
    rod(m, [d * 0.12, 1.56, 0.54], [d * 1.07, 2.08, 0.1], 0.094, '#549bdd', 0.049);
    for (let i = 0; i < 4; i++) {
      let x = 0.34 + i * 0.226;
      rod(
        m,
        [d * x, 1.68 + 0.12 * i, 0.44 - 0.1 * i],
        [d * (x + 0.13), 2.02 + 0.14 * i, 0.41 - 0.14 * i],
        0.068,
        i % 2 ? cyan : frost,
        0.009,
      );
    }
    for (const k of sides)
      joint(m, d * k > 0 ? 'fore' : 'hind', () => {
        rod(m, [d * 0.18, 0.85, k * 0.36 - 0.1], [d * 0.249, 0.1, k * 0.45 - 0.1], 0.12, frost, 0.046);
        pillar(m, d * 0.249, 0, k * 0.45 - 0.1, 0.15, 0.084, 0.057, '#153e79');
      });
  }
  return m;
}
function harrier() {
  const m = model();
  stone(m, 0, 0.83, 0, 0.91, 1.17, 0.76, '#5279b9');
  stone(m, 0, 0.78, 0.16, 0.68, 0.94, 0.55, frost);
  stone(m, 0, 1.25, 0.12, 1.03, 0.72, 0.84, '#36509b');
  rod(m, [0, 1.22, 0.49], [0, 1.02, 0.71], 0.106, gold, 0.006);
  for (const d of sides) {
    stone(m, d * 0.204, 1.26, 0.438, 0.46, 0.5, 0.23, white);
    eye(m, d * 0.2, 1.275, 0.556, 0.183, cyan);
    rod(m, [d * 0.29, 1.45, 0.15], [d * 0.54, 1.83, -0.06], 0.138, frost, 0.004);
    for (let j = 0; j < 3; j++)
      rod(m, [d * (0.1 + 0.08 * j), 0.41, 0.2], [d * (0.08 + 0.105 * j), 0.18, 0.44], 0.04, gold, 0.005);
    joint(m, 'wing', () => {
      for (let j = 0; j < 6; j++) {
        const x = 0.64 + j * 0.151;
        rod(
          m,
          [d * 0.31, 1.17, 0],
          [d * x, 0.12 + 0.098 * j, -0.21],
          0.175,
          j % 2 ? frost : '#708ae2',
          0.024,
          0.57,
        );
        rod(m, [d * 0.32, 1.16, 0.031], [d * x, 0.65 + 0.063 * j, -0.04], 0.113, white, 0.027, 0.69);
      }
    });
  }
  return m;
}
function warden() {
  const m = model();
  // Broken glacial monoliths float around a suspended crystal.
  pillar(m, 0, 0.07, 0, 0.49, 0.09, 0.455, '#2564a6', 5);
  pillar(m, 0, 0.56, 0, 0.15, 0.455, 0.28, frost, 5);
  stone(m, 0, 1, 0, 0.52, 0.7, 0.52, cyan, 5);
  pillar(m, 0, 1.31, 0, 0.47, 0.485, 0.31, '#255491', 5);
  pillar(m, 0, 1.77, 0, 0.52, 0.31, 0.006, '#8ebeff', 5);
  block(m, 0, 1.47, 0.36, 0.48, 0.082, 0.08, cyan);
  for (const d of sides) {
    joint(m, 'shard', () => {
      for (let i = 0; i < 3; i++) {
        const x = d * (0.49 + i * 0.262);
        pillar(m, x, 0.39 + 0.25 * i, 0, 0.82 - 0.16 * i, 0.015, 0.22, '#328ecc', 5);
        pillar(m, x, 1.21 + 0.09 * i, 0, 0.86 - 0.097 * i, 0.22, 0.006, i === 1 ? cyan : frost, 5);
      }
      stone(m, d * 0.876, 0.5, 0.39, 0.61, 0.8, 0.58, '#6bcaff', 5);
      pillar(m, d * 0.876, 0.42, 0.39, 0.09, 0.341, 0.341, cyan, 5);
    });
  }
  return m;
}
function bull() {
  const m = model();
  stone(m, 0, 0.84, -0.16, 1.26, 1.21, 1.51, coal);
  stone(m, 0, 0.76, 0.53, 0.98, 0.92, 0.76, '#713143');
  stone(m, 0, 0.57, 0.92, 0.78, 0.46, 0.4, dark);
  for (const d of sides) {
    rod(m, [d * 0.08, 0.87, 0.91], [d * 0.38, 0.98, 0.817], 0.059, fire, 0.034);
    stone(m, d * 0.145, 0.61, 1.094, 0.12, 0.08, 0.092, fire);
    rod(m, [d * 0.36, 0.99, 0.58], [d * 0.94, 1.09, 0.73], 0.2, brass, 0.123);
    rod(m, [d * 0.94, 1.09, 0.73], [d * 1.16, 1.62, 0.91], 0.129, gold, 0.006);
    for (const k of sides)
      joint(m, d * k > 0 ? 'fore' : 'hind', () => {
        pillar(m, d * 0.38, 0, k * 0.51 - 0.13, 0.68, 0.154, 0.227, coal);
        pillar(m, d * 0.38, 0.085, k * 0.51 - 0.13, 0.092, 0.169, 0.175, fire);
      });
    for (let j = 0; j < 4; j++)
      rod(
        m,
        [d * 0.23, 1.26, 0.16 - j * 0.23],
        [d * 0.33, 1.8 - j * 0.09, -0.24 - j * 0.23],
        0.147,
        j % 2 ? red : fire,
        0.005,
      );
  }
  return m;
}
function kite() {
  const m = model();
  // A living diamond war kite with a streaming, segmented tail.
  for (const d of sides) {
    joint(m, 'wing', () => {
      for (let j = 0; j < 5; j++)
        rod(
          m,
          [0, 0.55 + j * 0.27, 0],
          [d * 1.49, 1.39, -0.18],
          0.187,
          j % 2 ? '#bb1934' : '#fa5d21',
          0.018,
          0.33,
        );
      rod(m, [0, 1.78, 0], [d * 1.58, 1.39, -0.18], 0.039, gold);
      rod(m, [0, 0.43, 0], [d * 1.58, 1.39, -0.18], 0.039, ink);
      rod(m, [d * 1.47, 1.39, -0.18], [d * 1.67, 0.75, -0.53], 0.057, fire, 0.01);
    });
    for (let i = 0; i < 4; i++)
      rod(
        m,
        [d * (0.16 + 0.11 * i), 0.64 - i * 0.149, -i * 0.25],
        [d * (0.29 + 0.11 * i), 0.46 - i * 0.15, -0.28 - i * 0.25],
        0.087,
        i % 2 ? gold : red,
        0.053,
        0.5,
      );
  }
  pillar(m, 0, 0.38, 0, 0.89, 0.02, 0.38, ink, 4);
  pillar(m, 0, 1.27, 0, 0.62, 0.38, 0.015, brass, 4);
  eye(m, 0, 1.19, 0.33, 0.34, fire);
  return m;
}
function tyrant() {
  const m = model();
  // Coiled lava wyrm, long jaw and swept obsidian spines.
  for (let i = 0; i < 12; i++) {
    const at = (j) => [0.65 * sin((j * TAU) / 12), 0.22 + j * 0.018, 0.58 * cos((j * TAU) / 12) - 0.27];
    rod(m, at(i), at(i + 1), 0.23, i % 3 === 0 ? red : coal, 0.248);
  }
  rod(m, [0, 0.21, -0.37], [0, 1.33, -0.28], 0.462, coal, 0.33);
  for (let i = 0; i < 5; i++)
    pillar(
      m,
      0,
      0.48 + i * 0.171,
      -0.185,
      0.104,
      0.424 - i * 0.025,
      0.381 - i * 0.025,
      i % 2 ? brass : fire,
    );
  stone(m, 0, 1.46, 0.08, 0.92, 0.71, 1.09, coal);
  block(m, 0, 1.31, 0.61, 0.64, 0.19, 0.82, '#762d2d');
  block(m, 0, 1.24, 0.66, 0.58, 0.093, 0.78, fire);
  block(m, 0, 1.11, 0.63, 0.647, 0.123, 0.832, coal);
  for (const d of sides) {
    rod(m, [d * 0.105, 1.57, 0.654], [d * 0.385, 1.71, 0.415], 0.077, fire, 0.044);
    stone(m, d * 0.16, 1.467, 1.017, 0.106, 0.079, 0.062, ink);
    rod(m, [d * 0.243, 1.34, 1.04], [d * 0.219, 1.084, 1.12], 0.069, white, 0.004);
    rod(m, [d * 0.28, 1.65, 0.029], [d * 0.67, 2.15, -0.64], 0.158, gold, 0.007);
    for (let j = 0; j < 3; j++) {
      rod(m, [d * 0.289, 1.35, 0.95 - j * 0.19], [d * 0.323, 1.14, 0.95 - j * 0.19], 0.06, white, 0.007);
      rod(
        m,
        [d * 0.29, 1.13 + j * 0.16, -0.18],
        [d * (1.14 - 0.13 * j), 1.34 + 0.227 * j, -0.66],
        0.18,
        red,
        0.005,
      );
    }
  }
  return m;
}
function tree() {
  const m = model();
  pillar(m, 0, 0.07, 0, 1.37, 0.627, 0.318, '#733d38', 8);
  for (let i = 0; i < 7; i++) {
    const a = (TAU * i) / 7;
    rod(m, [0, 0.57, 0], [sin(a) * 0.95, 0.016, cos(a) * 0.95], 0.27, '#4e283a', 0.045);
  }
  for (const d of sides) {
    rod(m, [d * 0.067, 1, 0.48], [d * 0.327, 1.13, 0.29], 0.063, jade, 0.034);
    rod(m, [d * 0.22, 0.59, 0], [d * 1.03, 1.37, 0.04], 0.18, '#733d38', 0.09);
    rod(m, [d * 0.94, 1.29, 0.04], [d * 1.27, 1.48, 0.06], 0.082, '#733d38', 0.01);
    for (let i = 0; i < 3; i++)
      pillar(m, d * (0.46 + 0.28 * i), 0.96 + i * 0.12, 0, 0.69 - 0.087 * i, 0.013, 0.045, jade, 5);
    stone(m, d * 0.59, 1.56, 0, 1.12, 0.54, 0.91, '#168369');
  }
  stone(m, 0, 1.88, 0, 1.48, 0.77, 1.15, '#57bb78');
  stone(m, 0, 0.71, 0.511, 0.154, 0.34, 0.16, jade, 5);
  return m;
}
function moth() {
  const m = model();
  stone(m, 0, 0.91, 0, 0.37, 1.17, 0.49, ink);
  stone(m, 0, 1.21, 0.1, 0.47, 0.47, 0.39, '#efd3ff');
  for (const d of sides) {
    eye(m, d * 0.129, 1.25, 0.273, 0.129, jade);
    rod(m, [d * 0.07, 1.35, 0], [d * 0.43, 1.84, 0.01], 0.026, pink, 0.012);
    stone(m, d * 0.43, 1.84, 0.01, 0.104, 0.104, 0.104, jade);
    joint(m, 'wing', () => {
      for (const k of sides) {
        const x = d * (k === 1 ? 0.975 : 0.718),
          y = 1.02 + k * 0.467;
        rod(m, [d * 0.083, 0.937, 0], [x, y, -0.09], 0.145, plum, 0.478, 0.29);
        stone(m, x, y, -0.123, 1.21, 1.03, 0.234, plum, 9);
        stone(m, x, y, 0.005, 0.914, 0.843, 0.107, '#cc65da', 9);
        eye(m, x, y, 0.087, k === 1 ? 0.32 : 0.2, k === 1 ? jade : pink);
      }
      rod(m, [d * 0.67, 0.39, 0], [d * 1.05, -0.068, -0.313], 0.16, pink, 0.004, 0.52);
    });
  }
  return m;
}
function empress() {
  const m = model();
  pillar(m, 0, 0.028, 0, 1.09, 0.59, 0.16, plum, 10);
  pillar(m, 0, 0.87, 0, 0.53, 0.18, 0.343, '#3e175f', 8);
  pillar(m, 0, 1, 0, 0.069, 0.254, 0.273, gold, 8);
  stone(m, 0, 1.648, -0.08, 0.676, 0.737, 0.575, ink);
  stone(m, 0, 1.6, 0.15, 0.467, 0.537, 0.415, '#fbd0c5');
  for (let i = 0; i < 13; i++) {
    const a = (i - 6) * 0.31;
    const edge = [1.43 * sin(a), 1.23 + 1.18 * cos(a), -0.43];
    rod(m, [0, 1.07, -0.335], edge, 0.212, i % 2 ? '#b238b3' : plum, 0.007, 0.53);
    stone(m, ...edge, 0.085, 0.118, 0.098, i % 2 ? jade : pink);
  }
  for (const d of sides) {
    rod(m, [d * 0.03, 1.633, 0.391], [d * 0.185, 1.684, 0.3], 0.023, ink, 0.015);
    rod(m, [d * 0.2, 1.237, 0], [d * 0.668, 1.061, 0.12], 0.11, plum, 0.2);
    pillar(m, d * 0.668, 0.396, 0.12, 0.687, 0.098, 0.189, '#e28cd6', 6);
    stone(m, d * 0.699, 1.348, 0.15, 0.165, 0.252, 0.165, jade, 5);
    rod(m, [d * 0.07, 1.78, 0.19], [d * 0.32, 2.112, 0.16], 0.071, gold, 0.007);
    for (let j = 0; j < 3; j++)
      rod(
        m,
        [d * 0.104, 1, 0.112],
        [d * (0.14 + 0.24 * j), 0.054, 0.574 - j * 0.14],
        0.114,
        j % 2 ? pink : '#b75cbf',
        0.02,
        0.54,
      );
  }
  pillar(m, 0, 1.782, 0.276, 0.44, 0.083, 0.004, gold, 5);
  return m;
}

export const guardians = [
  [bell, redwing, oni],
  [stag, harrier, warden],
  [bull, kite, tyrant],
  [tree, moth, empress],
];
