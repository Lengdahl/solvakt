import { PI, TAU, sin, cos, cross, unit, diff } from '../../core/math.js';
import { section, pillar } from '../geometry.js';

// The two facets on each side catch different light. The tips are emissive.
const colors = [
  ['#961537', '#ff5127', '!#ff922c', '!#fff096'],
  ['#35339c', '#2879ef', '!#49dbff', '!#ddffff'],
  ['#075752', '#07ad75', '!#8eea48', '!#efffa1'],
  ['#a83f58', '#ed8957', '!#ffd780', '!#ffffed'],
  ['#391348', '#8039bd', '!#c668ff', '!#f9d5ff'],
];
const gold = '#ffc35a';
const trim = ['#bf7845', '#b4daf9', '#c5a5ff', gold];

// A curved, tapered ridge with a closed diamond cross section, mirrored across the mage.
function plume(m, d, aspect, start, end, width, bend = 0) {
  const [x, y, z] = start,
    [dx, dy, dz] = diff(end, start);
  const length = Math.hypot(dx, dy),
    nx = -dy / length,
    ny = dx / length;
  const palette = colors[aspect];
  const base = m.p.length;
  function point(t, lateral, depth) {
    const shift = bend * sin(PI * t) + lateral;
    m.p.push([d * (x + dx * t + nx * shift), y + dy * t + ny * shift, z + dz * t + depth]);
  }
  function face(ids, color) {
    const indices = ids.map((i) => base + i);
    if (d === 1) indices.reverse();
    const [a, b, c] = indices.map((i) => m.p[i]);
    m.f.push({ ids: indices, color, normal: unit(cross(diff(b, a), diff(c, a))) });
  }
  point(0, 0, 0);
  for (const [t, r] of [
    [0.35, width],
    [0.72, width * (aspect === 1 ? 0.65 : 0.73)],
  ]) {
    point(t, r, 0);
    point(t, 0, 0.55 * r);
    point(t, -r, 0);
    point(t, 0, -0.55 * r);
  }
  point(1, 0, 0);
  for (let i = 0; i < 4; i++) {
    const a = 1 + i,
      b = 1 + ((i + 1) % 4);
    const k = Number(i === 0 || i === 3);
    face([0, a, b], palette[k]);
    face([a, a + 4, b + 4, b], palette[k + 1]);
    face([a + 4, 9, b + 4], palette[k + 2]);
  }
}

export function mantleWings(m, { aspect, tier }) {
  if (tier < 2) return;
  m.wings = m.p.length;
  const legendary = tier === 3;
  // Feathered flames, ice lances, leaves, sun feathers or hooked shadow blades.
  const shapes = [
    [
      [0.942, 2.01, -0.19],
      [1.055, 1.57, -0.166],
      [1.028, 1.158, -0.143],
      [0.961, 0.73, -0.112],
    ],
    [
      [0.89, 2.035, 0],
      [1.1, 1.65, 0],
      [1.04, 1.21, 0],
      [0.91, 0.78, 0],
    ],
    [
      [0.744, 1.92, 0.096],
      [1.015, 1.563, 0.157],
      [1.068, 1.118, 0.145],
      [0.871, 0.647, 0.145],
    ],
    [
      [0.92, 1.98, -0.08],
      [1.086, 1.73, -0.048],
      [1.105, 1.43, -0.042],
      [1.045, 1.147, -0.048],
      [0.94, 0.88, -0.056],
    ],
    [
      [0.87, 2.12, -0.22],
      [1.13, 1.64, -0.2],
      [0.96, 1.26, -0.14],
      [1.05, 0.62, 0.18],
    ],
  ][aspect];
  for (const d of [-1, 1]) {
    for (let i = 0; i < (legendary ? shapes.length : 2); i++) {
      const [x, y, bend] = shapes[i];
      const size = legendary ? 1 : 0.78;
      const root = [0.185, 1.155 - i * 0.045, 0.485 + i * 0.01];
      const tip = [0.185 + (x - 0.185) * size, 1.14 + (y - 1.14) * size, 0.485 + i * 0.058];
      plume(m, d, aspect, root, tip, [0.104, 0.084, 0.13, 0.079, 0.095][aspect] * size, bend * size);
    }
    if (legendary) {
      for (const [x, y, z] of [
        [0.716, 1.922, 0.56],
        [1.022, 1.818, 0.52],
        [1.026, 0.926, 0.616],
      ]) {
        const h = aspect === 1 ? 0.071 : 0.044;
        pillar(m, x * d, y - h, z, h, 0, 0.026, colors[aspect][2], 4);
        pillar(m, x * d, y, z, h, 0.026, 0, colors[aspect][3], 4);
      }
      plume(m, d, aspect, [0.25, 1.18, 0.53], [0.76, 0.33, 0.78], 0.085, 0.084);
      plume(m, d, aspect, [0.34, 1.2, 0.53], [0.84, 1.36, 0.77], 0.082, -0.08);
    }
  }
  m.wingEnd = m.p.length;
}

export function headdress(m, { aspect, tier }) {
  const rim = trim[tier],
    core = colors[aspect][3];
  // An armored hood leaves the glowing eyes and shoulders clear.
  pillar(m, 0, 1.58, 0.085, 0.38, 0.298, 0.335, '#191536', 10, 0.79);
  pillar(m, 0, 1.924, 0.042, 0.248, 0.34, 0.177, colors[aspect][0], 10, 0.835);
  pillar(m, 0, 2.161, 0.042, 0.089, 0.185, 0.032, colors[aspect][1], 10, 0.835);
  // Segmented nape and cheek guards frame the face and the back of the hood.
  pillar(m, 0, 1.524, 0.127, 0.125, 0.275, 0.312, colors[aspect][0], 9, 0.91);
  pillar(m, 0, 1.586, 0.126, 0.032, 0.312, 0.314, rim, 9, 0.91);
  pillar(m, 0, 1.815, 0.04, 0.052, 0.353, 0.35, rim, 10, 0.93);
  for (const d of [-1, 1]) {
    section(m, [d * 0.25, 1.57, -0.134], [d * 0.284, 1.893, -0.13], 0.052, 0.113, rim, 5);
    section(m, [0, 1.782, -0.27], [d * 0.26, 1.897, -0.175], 0.03, 0.05, rim, 4);
    section(m, [0, 1.58, 0.418], [d * 0.268, 1.808, 0.249], 0.017, 0.029, rim, 4);
    // A gemstone hangs from each ear guard. The inset stripe wraps to the nape.
    section(
      m,
      [d * 0.324, 1.66, -0.085],
      [d * 0.359, 1.884, -0.067],
      0.022,
      0.036,
      colors[aspect][2],
      5,
    );
    pillar(m, d * 0.332, 1.534, -0.086, 0.114, 0, 0.044, core, 5);
    pillar(m, d * 0.332, 1.648, -0.086, 0.052, 0.044, 0, colors[aspect][2], 5);
    section(m, [0, 1.603, 0.427], [d * 0.21, 1.804, 0.309], 0.012, 0.016, colors[aspect][1], 4);
    if (aspect === 2) {
      const fork = [d * 0.415, 2.193, 0];
      section(m, [d * 0.18, 1.88, 0], fork, 0.103, 0.05, rim, 6);
      section(m, fork, [d * 0.335, 2.49, 0], 0.054, 0, rim, 5);
      section(m, fork, [d * 0.581, 2.347, 0], 0.041, 0, rim, 5);
      plume(m, d, aspect, [0.399, 2.17, 0.021], [0.239, 2.337, 0.075], 0.059, 0.024);
    } else {
      const height = [2.534, 2.42, 0, 2.392][aspect];
      plume(
        m,
        d,
        aspect,
        [0.144, 1.861, 0.033],
        [0.454, height, 0],
        0.126,
        aspect === 0 ? -0.071 : 0.015,
      );
    }
    if (tier === 3) plume(m, d, aspect, [0.192, 1.902, 0.047], [0.56, 2.154, 0.023], 0.075, -0.064);
    for (const side of [-1, 1]) {
      const z = side < 0 ? -0.268 : 0.37;
      section(m, [0, 1.864, z], [d * 0.256, 2.088, z * 0.61], 0.048, 0.017, rim, 4);
    }
  }
  for (const z of [-0.281, 0.391]) {
    pillar(m, 0, 1.797, z, 0.14, 0, 0.087, core, 4, 0.6);
    pillar(m, 0, 1.937, z, 0.16, 0.087, 0, colors[aspect][2], 4, 0.6);
  }
  if (aspect === 1) {
    pillar(m, 0, 2.15, 0.04, 0.351, 0.111, 0, core, 5);
  } else if (aspect === 0) {
    plume(m, 1, aspect, [0, 1.983, 0.033], [0.036, 2.376, 0.026], 0.084, 0.057);
  } else if (aspect === 3) {
    for (const d of [-1, 1])
      plume(m, d, aspect, [0.082, 2.09, 0.04], [0.219, 2.504, 0.006], 0.061, -0.015);
  }
  if (tier === 3) {
    // Broken sun disc behind the crown, with a bright keystone above it.
    const at = (i) => [0.52 * sin((TAU * i) / 24), 2.108 + 0.524 * cos((TAU * i) / 24), 0.31];
    for (let i = -8; i < 8; i++) {
      if (i === -1 || i === 0) continue;
      section(m, at(i), at(i + 1), 0.02, 0.02, '!#ffe093', 4);
    }
    for (const i of [-6, -3, 0, 3, 6]) {
      const [x, y, z] = at(i),
        r = i === 0 ? 0.058 : 0.032;
      pillar(m, x, y - 1.55 * r, z, 1.55 * r, 0, r, core, 4);
      pillar(m, x, y, z, 1.55 * r, r, 0, colors[aspect][2], 4);
    }
  }
}

export function crest(m, { tier, aspect }, d) {
  if (tier < 1) return;
  const x = tier === 1 ? 0.68 : tier === 2 ? 0.742 : 0.813;
  plume(m, d, aspect, [0.383, 1.324, 0], [x, 1.67, 0.015], 0.103, aspect === 1 ? 0 : -0.056);
  if (tier >= 2) plume(m, d, aspect, [0.467, 1.318, -0.04], [x + 0.063, 1.474, -0.07], 0.079, -0.04);
  if (tier === 3) plume(m, d, aspect, [0.457, 1.36, 0.033], [0.615, 1.807, 0.115], 0.074, 0.03);
}

export function staffBlades(m, { tier, aspect }, x) {
  if (tier < 2) return;
  const z = -0.392;
  for (const d of [-1, 1]) {
    // Plumes mirror about the center of the staff instead of the body.
    const start = m.p.length;
    const [rise, bend] = [
      [2.534, -0.098],
      [2.348, 0],
      [2.424, -0.16],
      [2.246, -0.096],
    ][aspect];
    if (aspect !== 3)
      plume(
        m,
        d,
        aspect,
        [0, 1.828, z],
        [aspect === 1 ? 0.255 : aspect === 2 ? 0.036 : 0.135, rise, z],
        0.061,
        bend,
      );
    if (aspect === 1) plume(m, d, aspect, [0, 2.072, z], [0.065, 2.583, z], 0.06, 0.004);
    if (aspect === 2) plume(m, d, aspect, [0, 1.719, z], [0.303, 1.89, z], 0.074, 0.054);
    if (tier === 3 && aspect !== 2)
      plume(m, d, aspect, [0.12, 2.034, z], [0.302, aspect === 3 ? 2.135 : 1.885, z], 0.046, 0.042);
    for (let i = start; i < m.p.length; i++) m.p[i][0] += x;
  }
}

// Small accents let lower tiers show their aspect while keeping the pointed hat.
export function hatPin(m, { tier, aspect }) {
  plume(m, -1, aspect, [0.236, 1.948, 0.118], [0.432, 2.273, 0.18], 0.058, -0.041);
  if (tier === 1) plume(m, -1, aspect, [0.234, 1.933, 0.102], [0.526, 2.113, 0.166], 0.051, -0.035);
}

export function wristFins(m, { tier, aspect }, d, arm) {
  const y = d > 0 ? 1.128 : 0.932;
  const x = 0.742 + 0.036 * tier;
  plume(
    m,
    d,
    aspect,
    [0.585, y, arm - 0.123],
    [x, y + 0.184, arm + 0.048],
    0.036 + 0.008 * tier,
    -0.016,
  );
  if (tier >= 2)
    plume(m, d, aspect, [0.616, y, arm - 0.109], [x + 0.038, y + 0.045, arm + 0.03], 0.044, 0.016);
}
