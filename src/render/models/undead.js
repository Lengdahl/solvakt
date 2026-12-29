import { PI, cos, sin } from '../../core/math.js';
import { block, joint, model, pillar, section, stone } from '../geometry.js';

const bone = '#ece1c4',
  shadow = '#16122e',
  soul = '!#5cffd8';
function skull(m, x, y, z, k, light, face = 1) {
  const piece = (a, b, c, w, h, d, col) =>
    stone(m, x + a * k, y + b * k, z + c * k * face, w * k, h * k, d * k, col, 7);
  piece(0, 0, 0, 0.53, 0.45, 0.44, bone);
  piece(0, -0.17, 0.08, 0.33, 0.2, 0.26, '#c7af91');
  for (const d of [-1, 1]) {
    piece(0.107 * d, -0.026, 0.196, 0.185, 0.15, 0.086, shadow);
    piece(0.107 * d, -0.036, 0.233, 0.091, 0.077, 0.04, light);
  }
  for (const d of [-1, 0, 1]) piece(d * 0.079, -0.181, 0.206, 0.052, 0.09, 0.04, bone);
}

// The crown replaces the wide hat, even on a fully geared caster.
export function deathCowl(m, trim, light, armor, tier, hero) {
  stone(m, 0, 1.8, 0.043, 0.675, 0.679, 0.68, armor, 10);
  pillar(m, 0, 1.45, 0.055, 0.34, 0.405, 0.324, armor, 10);
  pillar(m, 0, 1.5, 0.055, 0.04, 0.406, 0.4, trim, 10);
  pillar(m, 0, 1.956, 0.04, 0.078, 0.317, 0.3, trim, 10);
  stone(m, 0, 1.73, -0.227, 0.5, 0.5, 0.19, shadow, 9);
  skull(m, 0, 1.753, -0.264, 0.76, light, -1);
  for (const d of [-1, 1]) {
    if (hero === 'necromancer') {
      section(m, [d * 0.2, 1.98, 0.04], [d * 0.19, 2.185, 0.08], 0.075, 0.006, trim, 6);
      stone(m, d * 0.285, 2.08, 0.04, 0.07, 0.142, 0.08, light, 5);
    } else if (hero === 'hexbinder') {
      // An open crescent around a floating amethyst.
      const bend = [d * 0.342, 2.261, 0.07];
      section(m, [d * 0.207, 1.965, 0.04], bend, 0.092, 0.057, trim, 5);
      section(m, bend, [d * 0.216, 2.518, 0.045], 0.061, 0.004, light, 5);
      section(m, [d * 0.243, 1.85, 0.024], [d * 0.563, 2.059, 0.063], 0.089, 0.004, '#a94bc6', 5);
    } else {
      const bend = [d * 0.411, 2.035, 0.112];
      section(m, [d * 0.21, 1.88, 0.05], bend, 0.113, 0.076, trim, 6);
      section(m, bend, [d * 0.45, 2.265, 0.17], 0.079, 0.004, bone, 6);
    }
    section(m, [d * 0.246, 1.7, 0.252], [d * 0.091, 1.88, 0.342], 0.045, 0.019, trim, 5);
    section(m, [d * 0.246, 1.7, 0.252], [d * 0.091, 1.594, 0.36], 0.045, 0.019, trim, 5);
    if (tier >= 2) section(m, [d * 0.145, 2.01, 0.22], [d * 0.195, 2.27, 0.261], 0.065, 0.003, light, 5);
  }
  stone(m, 0, 1.741, 0.397, 0.131, 0.262, 0.074, light, 5);
  if (hero === 'hexbinder' || tier === 3) stone(m, 0, 2.285, 0.026, 0.13, 0.255, 0.13, light, 5);
}

export function boneFocus(m, x, light) {
  skull(m, x, 2.013, -0.39, 0.66, light, -1);
  for (const d of [-1, 1]) {
    section(m, [x + d * 0.11, 1.95, -0.39], [x + d * 0.205, 2.25, -0.36], 0.055, 0.002, bone, 5);
  }
  stone(m, x, 2.242, -0.39, 0.125, 0.211, 0.125, light, 5);
}

const guard = model();
skull(guard, 0, 1.12, 0, 1, soul);
pillar(guard, 0, 0.43, 0, 0.56, 0.056, 0.055, bone, 5);
pillar(guard, 0, 0.36, 0, 0.19, 0.235, 0.164, shadow, 7);
pillar(guard, 0, 0.493, 0, 0.043, 0.202, 0.191, soul, 7);
for (let i = 0; i < 3; i++) {
  const y = 0.61 + i * 0.078;
  pillar(guard, 0, y, 0, 0.04, 0.14 + i * 0.031, 0.14 + i * 0.031, bone, 7, 0.68);
}
stone(guard, 0, 0.76, 0.14, 0.088, 0.153, 0.069, soul, 5);
for (const d of [-1, 1]) {
  const x = d * 0.114;
  joint(guard, d, () => {
    section(guard, [x, 0.42, 0], [x, 0.223, 0.042], 0.054, 0.049, bone, 5);
    section(guard, [x, 0.223, 0.042], [x, 0.08, 0], 0.052, 0.043, bone, 5);
    block(guard, x, 0.054, 0.03, 0.13, 0.086, 0.2, shadow);
  });
  joint(guard, d > 0 ? 'blade' : 'shield', () => {
    stone(guard, d * 0.234, 0.833, 0, 0.253, 0.195, 0.303, '#35405b', 6);
    pillar(guard, d * 0.234, 0.82, 0, 0.034, 0.14, 0.14, soul);
    section(guard, [d * 0.23, 0.81, 0], [d * 0.355, 0.608, 0.025], 0.057, 0.05, bone, 5);
    section(guard, [d * 0.355, 0.608, 0.025], [d * 0.359, 0.686, 0.241], 0.048, 0.041, bone, 5);
    if (d > 0) {
      section(guard, [0.359, 0.57, 0.181], [0.359, 0.812, 0.304], 0.043, 0.036, shadow, 5);
      block(guard, 0.359, 0.795, 0.293, 0.276, 0.047, 0.079, bone);
      section(guard, [0.359, 0.805, 0.303], [0.37, 1.34, 0.544], 0.081, 0.002, soul, 4, 0.45);
    } else {
      stone(guard, -0.359, 0.65, 0.318, 0.418, 0.542, 0.12, '#293151', 6);
      stone(guard, -0.359, 0.65, 0.376, 0.204, 0.323, 0.064, soul, 4);
      stone(guard, -0.359, 0.65, 0.408, 0.112, 0.23, 0.033, shadow, 4);
    }
  });
}
const pyre = model();
skull(pyre, 0, 0, 0, 1, '!#ff5b27');
export { guard, pyre };

export function guardPose(m) {
  const stride = m.moving ? 0.59 * sin(m.stride) : 0;
  const slash = sin((PI * m.swing) / 0.36);
  return {
    guardian: true,
    vertex([x, y, z], i) {
      const part = guard.joints[i];
      if (!part) return [x, y, z];
      const leg = typeof part === 'number';
      const a = leg ? stride * part : part === 'blade' ? 1.87 * slash - 0.33 * stride : 0.29 * stride;
      const h = leg ? 0.42 : 0.83;
      return [x, h + (y - h) * cos(a) - z * sin(a), z * cos(a) + (y - h) * sin(a)];
    },
  };
}

export { skull };
export function hollowScythe(m, x, light, tier) {
  // Scale the crescent and its glowing spines around the skull socket. Keep
  // the grip and spell origin fixed through the existing casting animation.
  const scale = 1.22;
  const arc = (t, r) => [x + scale * (r * sin(t) - 0.17), 2.14 + scale * (r * cos(t) - 0.49), -0.39];
  section(m, [x, 1.85, -0.39], [x, 2.14, -0.39], 0.061, 0.085, bone, 6);
  for (let i = 0; i < 10; i++) {
    const t = 0.1 + 0.18 * i;
    section(
      m,
      arc(t, 0.58),
      arc(t + 0.18, 0.58),
      scale * (0.097 - i * 0.009),
      scale * (0.088 - i * 0.009),
      bone,
      5,
    );
    section(m, arc(t, 0.69 - i * 0.01), arc(t + 0.18, 0.68 - i * 0.01), 0.03, 0.028, light, 5);
  }
  for (let i = 0; i < tier; i++)
    section(m, arc(0.42 + i * 0.26, 0.6), arc(0.55 + i * 0.26, 0.85), 0.076, 0.003, light, 5);
  skull(m, x, 2.14, -0.43, 0.74, light, -1);
  skull(m, x, 2.14, -0.34, 0.74, light);
}
