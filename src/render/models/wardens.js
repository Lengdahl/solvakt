import { TAU, sin, cos } from '../../core/math.js';
import { model, joint } from '../geometry.js';
import { pillar, stone, section } from './boss-geometry.js';

// The two wardens share the Titan's brass trim. A flower mantle and a floating
// ice crown keep their silhouettes distinct even on a small screen.
const brass = '#eeb359',
  vine = '#169479',
  frost = '#419bef';
const thorn = model(),
  rime = model();
pillar(thorn, 0, 0, 0, 1.08, 0.44, 0.17, '#174252', 7);
pillar(thorn, 0, 0.8, 0, 0.28, 0.18, 0.43, brass, 7);
stone(thorn, 0, 1.15, 0.06, 0.6, 0.61, 0.58, '#123545');
for (let i = 0; i < 8; i++) {
  const a = (TAU * i) / 8;
  section(
    thorn,
    [0.23 * sin(a), 0.83, 0.23 * cos(a)],
    [0.6 * sin(a + 0.45), 0.09, 0.6 * cos(a + 0.45)],
    0.15,
    0.008,
    vine,
    5,
    0.62,
  );
}
for (const d of [-1, 1]) {
  section(thorn, [0, 1.14, 0.36], [d * 0.22, 1.2, 0.27], 0.056, 0.009, '!#ccff80');
  section(thorn, [d * 0.18, 1.28, 0], [d * 0.4, 1.67, -0.1], 0.11, 0.006, brass);
  joint(thorn, 'petal', () => {
    for (let i = 0; i < 4; i++) {
      const a = i * 0.55 - 0.68;
      const tip = [d * (0.32 + 0.83 * cos(a)), 1.04 + 0.72 * sin(a), -0.2];
      section(thorn, [d * 0.22, 1, -0.1], tip, 0.21, 0.01, i % 2 ? vine : '#87ec72', 5, 0.44);
      section(thorn, [d * 0.29, 1, 0], tip, 0.045, 0.009, '!#c1ff75', 4);
    }
  });
}
stone(thorn, 0, 0.83, 0.31, 0.32, 0.4, 0.27, '!#79ffad');

pillar(rime, 0, 0.09, 0, 1.06, 0.07, 0.53, '#284782', 7);
stone(rime, 0, 0.99, 0.1, 0.79, 0.64, 0.68, '#141f51');
pillar(rime, 0, 0.78, 0, 0.1, 0.49, 0.5, brass, 8);
for (const d of [-1, 1]) {
  stone(rime, d * 0.55, 0.85, 0, 0.59, 0.79, 0.74, frost);
  pillar(rime, d * 0.55, 0.61, 0, 0.12, 0.32, 0.32, brass, 6);
  pillar(rime, d * 0.55, 0.1, 0, 0.51, 0.02, 0.28, '#88dcff', 5);
  section(rime, [0, 1.01, 0.45], [d * 0.29, 1.08, 0.33], 0.06, 0.023, '!#71ffff', 5);
}
joint(rime, 'crown', () => {
  for (let i = 0; i < 7; i++) {
    const a = (TAU * i) / 7;
    section(
      rime,
      [0.37 * sin(a), 1.2, 0.37 * cos(a)],
      [0.54 * sin(a), 1.61 + 0.16 * (i % 2), 0.54 * cos(a)],
      0.122,
      0.004,
      i % 2 ? '!#99faff' : frost,
      5,
    );
  }
});
export const wardens = { Thornweaver: thorn, 'Rime Herald': rime };

export function wardenPose(w) {
  const m = wardens[w.name],
    t = w.motion;
  const angle = t * 1.6,
    c = cos(angle),
    s = sin(angle);
  const wind = w.cast ? Math.min(1, w.cast.time / w.cast.zones[0].at) : 0;
  return {
    guardian: true,
    y: 0.22 + 0.1 * sin(t * 3) + 0.21 * wind,
    vertex([x, y, z], i) {
      if (m.joints[i] === 'petal') return [x, y, z + Math.abs(x) * (0.25 * sin(t * 5) + wind * 0.39)];
      if (m.joints[i] === 'crown') return [x * c - z * s, y + 0.18 * wind, z * c + x * s];
      return [x, y, z];
    },
  };
}
