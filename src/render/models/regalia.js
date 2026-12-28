import { mantleWings, crest, staffBlades, hatPin, wristFins } from './aspects.js';
import { PI, sin, cos } from '../../core/math.js';
import { dyes } from '../../game/gear.js';
import { pillar, section } from '../geometry.js';

// Keep each attachment in the vertex range of the part it follows.
const gold = '#ffbd45',
  ink = '#191937';
const metal = ['#d69253', '#cedff7', '#b69bff', '#ffd267'];
const shade = ['#752332', '#223a7e', '#114854', '#83391d', '#301347'];
const light = ['!#ffb16e', '!#a1f7ff', '!#87ffb7', '!#fff4a8', '!#d795ff'];
const inlay = (m, a, b, r, c) => section(m, a, b, r, r, c, 4);
function gem(m, x, y, z, r, c) {
  pillar(m, x, y - 1.42 * r, z, 1.42 * r, 0, r, c, 4, 0.75);
  pillar(m, x, y, z, 1.42 * r, r, 0, c, 4, 0.75);
}

export function vestments(m, { tier, aspect }) {
  const rim = metal[tier],
    cloth = shade[aspect];
  // Front panels slope out from the waist to follow the flared skirt.
  section(m, [0, 0.4, -0.41], [0, 1.06, -0.29], 0.165, 0.112, cloth, 4, 0.16);
  for (const d of [-1, 1]) {
    inlay(m, [d * 0.154, 0.4, -0.412], [d * 0.11, 1.02, -0.293], 0.015, rim);
    if (tier >= 1) section(m, [0, 1, -0.308], [d * 0.24, 1.41, -0.216], 0.021, 0.069, rim, 4, 0.55);
  }
  if (tier >= 1) {
    gem(m, 0, 1, -0.323, 0.087, rim);
    gem(m, 0, 1, -0.362, 0.054, light[aspect]);
  }
  if (tier >= 2) {
    pillar(m, 0, 0.49, 0.035, 0.032, 0.468, 0.456, rim, 20, 0.87);
    gem(m, 0, 0.71, -0.391, 0.088, light[aspect]);
    for (const d of [-1, 1]) {
      section(m, [d * 0.36, 0.44, 0], [d * 0.24, 0.935, 0], 0.19, 0.095, cloth, 6, 1.55);
      section(m, [d * 0.36, 0.43, 0], [d * 0.35, 0.478, 0], 0.2, 0.189, rim, 6, 1.55);
    }
  }
  if (tier === 3) {
    for (const d of [-1, 1]) {
      inlay(m, [d * 0.24, 1.39, -0.253], [0, 1.22, -0.322], 0.022, ink);
      gem(m, d * 0.376, 0.62, 0.23, 0.052, light[aspect]);
      gem(m, d * 0.376, 0.62, -0.23, 0.052, light[aspect]);
    }
    for (const d of [-1, 1]) {
      inlay(m, [0, 0.568, -0.402], [0.121 * d, 0.73, -0.388], 0.012, rim);
      inlay(m, [0, 0.848, -0.361], [0.121 * d, 0.73, -0.388], 0.012, rim);
      section(m, [0.166 * d, 0.349, -0.401], [0.195 * d, 0.866, -0.263], 0.044, 0.023, rim, 4);
    }
    gem(m, 0, 1.225, -0.345, 0.081, light[aspect]);
    pillar(m, 0, 0.305, 0.035, 0.035, 0.497, 0.49, gold, 20, 0.87);
  }
}

export function gauntlet(m, { tier, aspect }, d, arm) {
  wristFins(m, { tier, aspect }, d, arm);
  const y = d > 0 ? 1.18 : 0.85;
  const at = (t) => [d * (0.49 + 0.12 * t), 1.05 + (y - 1.05) * t, arm - 0.19 * t];
  section(m, at(0.35), at(0.94), 0.158, 0.105, shade[aspect], 7);
  section(m, at(0.32), at(0.48), 0.167, 0.158, metal[tier], 7);
  if (tier >= 1) section(m, at(0.81), at(0.95), 0.133, 0.121, metal[tier], 7);
  if (tier >= 2) {
    const [, h, z] = at(0.58);
    gem(m, d * 0.688, h, z, 0.083, metal[tier]);
    gem(m, d * 0.727, h, z, 0.06, light[aspect]);
  }
  if (tier === 3) {
    section(m, [d * 0.661, y, arm - 0.195], [d * 0.79, 1.19, arm + 0.048], 0.064, 0, gold, 4);
    inlay(m, at(0.58), at(0.67), 0.153, light[aspect]);
  }
}

export function pauldrons(m, { tier, aspect }, d) {
  if (!tier) return;
  crest(m, { tier, aspect }, d);
  const rim = metal[tier],
    x = d * 0.45;
  pillar(m, x, 1.33, 0, 0.145, 0.25, 0.14, shade[aspect], 8, 1.08);
  pillar(m, x, 1.31, 0, 0.046, 0.263, 0.245, rim, 8, 1.08);
  for (const side of [-1, 1]) gem(m, x, 1.372, side * 0.233, 0.063, light[aspect]);
  if (tier >= 2) {
    section(m, [x, 1.4, 0], [d * 0.582, 1.28, 0], 0.13, 0.174, shade[aspect], 6, 1.37);
    pillar(m, d * 0.569, 1.246, 0, 0.05, 0.19, 0.178, rim, 6, 1.39);
  }
  if (tier === 3) {
    for (const side of [-1, 1]) {
      section(m, [d * 0.56, 1.38, side * 0.12], [d * 0.843, 1.508, side * 0.155], 0.082, 0, gold, 4);
      gem(m, d * 0.58, 1.322, side * 0.224, 0.051, light[aspect]);
    }
  }
}

export function cloak(m, { tier, aspect, minionPower }, cloth) {
  // Legion uses the green plume palette while its damage scales with Shadow.
  if (minionPower) aspect = 2;
  const rim = metal[tier],
    width = 0.46 + 0.035 * tier;
  // The pleats meet along the same seams so they stay closed as the cloth flutters.
  const point = (u, t) => [
    u * (0.255 + (width - 0.255) * t),
    1.47 - t * (1.09 + (tier ? 0.12 : 0) * (1 - Math.abs(u))),
    0.26 + 0.46 * t + (1 - Math.abs(u)) * 0.065 + 0.022 * cos(4 * PI * u),
  ];
  for (const d of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const left = (d * i) / 4,
        right = (d * (i + 1)) / 4,
        base = m.p.length;
      const clothColor = tier && (i === 0 || (tier >= 2 && i === 3)) ? shade[aspect] : cloth;
      m.p.push(point(left, 0), point(right, 0), point(right, 1), point(left, 1));
      const ids = [base, base + 1, base + 2, base + 3];
      if (d > 0) ids.reverse();
      const slope = d * (i % 2 === 0 ? 0.48 : -0.24);
      m.f.push({ ids, normal: [slope, 0.38, 0.9], color: clothColor });
      m.f.push({ ids: ids.slice().reverse(), normal: [-slope, -0.38, -0.9], color: shade[aspect] });
      if (tier) inlay(m, point(left, 1), point(right, 1), 0.019, rim);
    }
    inlay(m, point(d, 0), point(d, 1), 0.021, rim);
    if (tier === 3) inlay(m, point(d * 0.75, 0), point(d * 0.75, 1), 0.012, gold);
    if (tier >= 2) {
      const tip = [d * 0.632, 0.364, 0.779];
      section(m, tip, [d * 0.208, 1.4, 0.26], 0.06, 0.13, shade[aspect], 4, 0.36);
      gem(m, ...tip, 0.064, rim);
      for (let j = 0; j < 2; j++)
        section(
          m,
          [0, 0.8 - j * 0.123, 0.64 + j * 0.048],
          [d * (0.35 - j * 0.065), 1.134 - j * 0.18, 0.48 + j * 0.086],
          0.055,
          0,
          rim,
          4,
          0.36,
        );
    }
  }
  if (!tier) gem(m, 0, 1.192, 0.5, 0.067, light[aspect]);
  if (tier >= 1) {
    gem(m, 0, 0.87, 0.616, 0.149, rim);
    gem(m, 0, 0.87, 0.678, 0.098, light[aspect]);
  }
  if (tier === 3) {
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      section(
        m,
        [0, 0.87, 0.625],
        [sin(a) * 0.27, 0.87 + cos(a) * 0.388, 0.625 - cos(a) * 0.154],
        0.039,
        0,
        gold,
        4,
        0.48,
      );
    }
    gem(m, 0, 0.425, 0.776, 0.057, light[aspect]);
  }
  mantleWings(m, { aspect, tier });
}

export function coronet(m, { tier, aspect }) {
  hatPin(m, { tier, aspect });
  if (!tier) return;
  const rim = metal[tier];
  pillar(m, 0, 1.984, 0, 0.038, 0.321, 0.31, rim, 12);
  for (const d of [-1, 1]) {
    gem(m, 0, 1.983, d * 0.34, 0.113, rim);
    gem(m, 0, 1.983, d * 0.387, 0.074, light[aspect]);
  }
}

export function focus(m, { tier, aspect }, x) {
  staffBlades(m, { aspect, tier }, x);
  m.staffLight = dyes[aspect];
  const rgb = parseInt(m.staffLight.slice(1), 16);
  m.radiance = [rgb >> 16, (rgb >> 8) & 255, rgb & 255].map((n) => (n / 255) ** 2);
  section(m, [0.673, 1.184, -0.39], [0.709, 1.526, -0.39], 0.057, 0.051, light[aspect], 6);
  if (!tier) return;
  const rim = metal[tier],
    z = -0.39;
  const at = (i, r) => [x + r * sin((i * PI) / 4), 2.087 + r * cos((i * PI) / 4), z];
  gem(m, 0.56, 0.091, z, 0.063, rim);
  for (let d of [-1, 1]) {
    section(m, [x, 1.592, z], [x + d * 0.125, 1.834, z], 0.052, 0, rim, 4);
    gem(m, x + d * 0.155, 2.164, z, 0.054, light[aspect]);
  }
  if (tier >= 2) {
    for (let i = 0; i < 8; i++)
      if (aspect === 3 || (i >= 2 && i <= 5)) inlay(m, at(i, 0.218), at(i + 1, 0.218), 0.019, rim);
    if (aspect !== 1) gem(m, x, 2.378, z, 0.067, light[aspect]);
  }
  if (tier === 3) {
    if (aspect === 3)
      for (let i = 0; i < 8; i++) section(m, at(i, 0.188), at(i, 0.343), 0.046, 0, gold, 4);
    m.satellites = m.p.length;
    for (let d of [-1, 1]) gem(m, x + d * 0.31, 2.087, z, 0.051, light[aspect]);
  }
}
