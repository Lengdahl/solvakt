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

// Model slots 0–2 are the roaming spirits. The last three are the guardians in encounter order.
function guardian(rank, id) {
  const m = enemyModel(rank === 2 ? 3 : 2);
  const jewel = ['!#ffbb4a', '!#7bf8ff', '!#ff762e', '!#8cffe8'][id];
  for (let d of [-1, 1]) {
    if (rank === 0) {
      // A broad antler rack and paired stone hammers.
      section(m, [d * 0.27, 1.2, 0], [d * 1.03, 1.53, 0], 0.15, 0.095, gold, 6);
      for (let j = 0; j < 3; j++)
        section(
          m,
          [d * (0.53 + j * 0.21), 1.31 + j * 0.09, 0],
          [d * (0.61 + j * 0.24), 1.73 + 0.14 * j, -0.08],
          0.105,
          0.007,
          j === 2 ? jewel : gold,
          5,
        );
      stone(m, d * 0.76, 0.62, 0.16, 0.63, 0.89, 0.73, dark);
      pillar(m, d * 0.76, 0.58, 0.16, 0.105, 0.36, 0.36, jewel, 6);
    } else if (rank === 1) {
      for (let j = 0; j < 5; j++) {
        const tip = [d * (1.6 - 0.115 * j), 1.96 - 0.38 * j, -0.4];
        section(m, [d * 0.38, 0.86, 0.02], tip, 0.224, 0.003, j % 2 ? jewel : '#854eb2', 5);
      }
      for (let j = 0; j < 3; j++)
        section(
          m,
          [d * 0.31, 0.53, 0],
          [d * (0.45 + 0.21 * j), -0.25 + 0.08 * j, -0.45],
          0.16,
          0.008,
          gold,
          5,
        );
    } else {
      for (let j = 0; j < 3; j++)
        section(
          m,
          [d * j * 0.195, 1.37, -0.08],
          [d * j * 0.32, 2.33 - 0.22 * j, -0.21],
          0.12,
          0.004,
          j === 1 ? jewel : gold,
          5,
        );
      section(m, [d * 0.47, 0.88, 0], [d * 0.98, 1.69, -0.2], 0.235, 0.004, jewel, 6);
      if (id === 3)
        for (let k = 0; k < 5; k++)
          section(
            m,
            [d * 0.42, 0.65, -0.1],
            [d * (0.64 + k * 0.16), 0.15 + k * 0.37, -0.4],
            0.24,
            0.004,
            k % 2 ? jewel : '#d797ff',
            5,
          );
    }
  }
  return m;
}
const creatures = [0, 1, 2, 3].map((id) => {
  const models = [0, 1, 2].map(enemyModel).concat([0, 1, 2].map((rank) => guardian(rank, id)));
  if (id === 0) return models;
  for (const m of models)
    for (const f of m.f) {
      if (['#353055', '#583676', '#53223e', '#8f2032'].includes(f.color))
        f.color = ['', '#174580', '#482439', '#311950'][id];
      if (['#d7cdea', '#ef432c'].includes(f.color)) f.color = ['', '#87e2fe', '#fb8143', '#d594ff'][id];
      if (f.color === gold) f.color = ['', '#daffff', '#ffd468', '#74e9d8'][id];
      if (f.color === '!#ff374f') f.color = ['', '!#36e8ff', '!#fff35b', '!#9dffea'][id];
    }
  return models;
});
export { creatures };
