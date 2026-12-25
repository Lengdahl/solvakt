import { dark, gold, model, pillar, red, section, stone } from '../geometry.js';

function enemyModel(type) {
  let m = model(),
    boss = type === 3,
    big = type >= 2,
    skin = ['#353055', '#583676', '#53223e', '#8f2032'][type],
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
    section(
      m,
      [d * 0.24, 1.13, 0.15],
      [d * 0.43, boss ? 1.95 : 1.55, -0.06],
      0.13,
      0.006,
      big ? gold : skin,
      5,
    );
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
  if (boss) {
    pillar(m, 0, 1.25, 0, 0.31, 0.32, 0.4, gold, 7);
    pillar(m, 0, 1.53, 0, 0.33, 0.2, 0.004, red, 5);
  }
  stone(m, 0, 1.265, 0.28, 0.105, 0.13, 0.14, big ? gold : red, 4);
  return m;
}
const monsters = [0, 1, 2, 3].map(enemyModel);

const creatures = [monsters];
for (let id of [1, 2]) {
  const frost = id === 1;
  const variants = [0, 1, 2, 3].map((type) => {
    let m = enemyModel(type);
    for (let f of m.f) {
      if (['#353055', '#583676', '#53223e', '#8f2032'].includes(f.color))
        f.color = frost ? '#174580' : '#482439';
      if (f.color === '#d7cdea' || f.color === '#ef432c') f.color = frost ? '#87e2fe' : '#fb8143';
      if (f.color === gold) f.color = frost ? '#daffff' : '#ffd468';
      if (f.color === '!#ff374f') f.color = frost ? '!#36e8ff' : '!#fff35b';
    }
    if (type === 3) {
      for (let j = -2; j <= 2; j++) {
        let d = j * 0.19;
        section(
          m,
          [d, 1.34, -0.1],
          [d * 1.52, 2.4 - Math.abs(d) * 1.3, -0.24],
          0.13,
          0.002,
          frost ? '#43d2ff' : '#fa5422',
          5,
        );
      }
      for (let d of [-1, 1])
        section(
          m,
          [d * 0.62, 0.84, 0],
          [d * 1.05, 1.61, -0.3],
          0.24,
          0.006,
          frost ? '#73dbff' : '#de4324',
          5,
        );
    }
    return m;
  });
  creatures.push(variants);
}

export { creatures };
