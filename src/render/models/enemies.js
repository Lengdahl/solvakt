import { guardians } from './guardians.js';
import { dark, gold, model, pillar, red, section, stone } from '../geometry.js';

function enemyModel(type) {
  let m = model(),
    big = type >= 2,
    skin = ['#353055', '#583676', '#53223e'][type],
    mask = big ? '#ef432c' : '#d7cdea';
  pillar(m, 0, 0.1, 0, 0.6, 0.07, 0.45, skin, 7);
  pillar(m, 0, 0.7, 0, 0.44, 0.45, 0.28, skin, 7);
  if (big) {
    for (let d of [-1, 1]) {
      stone(m, d * 0.49, 0.67, 0, 0.48, 0.62, 0.66, skin);
      pillar(m, d * 0.5, 0.34, 0.07, 0.16, 0.225, 0.245, gold, 6);
      section(m, [d * 0.5, 0.82, 0.07], [d * 0.78, 1.16, 0.06], 0.14, 0.005, mask, 5);
    }
  }
  stone(m, 0, 0.93, 0.205, 0.83, 0.76, 0.59, mask, 6);
  for (let d of [-1, 1]) {
    section(m, [d * 0.24, 1.13, 0.15], [d * 0.43, 1.55, -0.06], 0.13, 0.006, big ? gold : skin, 5);
    section(m, [d * 0.07, 1.02, 0.52], [d * 0.29, 1.119, 0.4], 0.053, 0.026, dark, 5);
    section(
      m,
      [d * 0.09, 1.055, 0.535],
      [d * 0.24, 1.117, 0.46],
      0.028,
      0.018,
      big ? '!#fffa8a' : '!#ff374f',
      5,
    );
    if (type === 1)
      section(m, [d * 0.27, 0.9, 0], [d * 0.87, 1.21, -0.19], 0.22, 0.004, '#d966da', 5, 0.44);
  }
  stone(m, 0, 1.265, 0.28, 0.105, 0.13, 0.14, big ? gold : red, 4);
  return m;
}

// Model slots 0–2 are the roaming spirits. The last three are the guardians in encounter order.
const creatures = [0, 1, 2, 3].map((id) => {
  const models = [0, 1, 2].map(enemyModel);
  if (id !== 0)
    for (const m of models)
      for (const f of m.f) {
        if (['#353055', '#583676', '#53223e'].includes(f.color))
          f.color = ['', '#174580', '#482439', '#311950'][id];
        if (['#d7cdea', '#ef432c'].includes(f.color))
          f.color = ['', '#87e2fe', '#fb8143', '#d594ff'][id];
        if (f.color === gold) f.color = ['', '#daffff', '#ffd468', '#74e9d8'][id];
        if (f.color === '!#ff374f') f.color = ['', '!#36e8ff', '!#fff35b', '!#9dffea'][id];
      }
  return models.concat(guardians[id].map((build) => build()));
});
// The Tyrant's brood has a copper crest, pointed snout, tapered tail and webbed wings.
const hatchling = model();
stone(hatchling, 0, 0.72, 0, 0.86, 0.85, 1.35, '#9b2932');
stone(hatchling, 0, 1.11, 0.48, 0.85, 0.75, 0.76, '#ef5a20');
section(hatchling, [0, 1, 0.48], [0, 0.91, 1.11], 0.34, 0.17, '#ff9023', 6, 0.63);
section(hatchling, [0, 0.69, -0.5], [0, 0.99, -1.34], 0.23, 0.015, '#c5302c');
for (const d of [-1, 1]) {
  section(hatchling, [d * 0.2, 1.31, 0.42], [d * 0.39, 1.69, 0.15], 0.11, 0.01, gold);
  stone(hatchling, d * 0.28, 1.23, 0.73, 0.19, 0.11, 0.1, '!#fffa78');
  section(hatchling, [d * 0.29, 0.79, 0], [d * 1.28, 1.52, -0.54], 0.33, 0.01, '#f3521a', 5, 0.39);
  section(hatchling, [d * 0.34, 0.83, 0.2], [d * 0.91, 1.39, 0], 0.074, 0.041, gold);
  section(hatchling, [d * 0.91, 1.39, 0], [d * 1.28, 1.52, -0.54], 0.057, 0.01, gold);
}
export { creatures, hatchling };
