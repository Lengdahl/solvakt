import { PI, TAU, sin, cos } from '../../core/math.js';
import { face, model, section } from '../geometry.js';

// Hot at the root, cooling into the same violet as the Necromancer's magic.
const heat = ['!#fff2ac', '!#ffbc42', '!#ff7224', '!#fa3739', '!#c42166', '!#823bce'];
const sides = 5;
const rings = [
  [0, 0.14],
  [0.24, 0.25],
  [0.49, 0.15],
  [0.72, 0.085],
  [1, 0],
];

// Stagger the facets around each bend. The wave travels up the plume, so
// the base stays attached while the tip curls back and breaks into sparks.
function tongue(m, side, phase) {
  const scale = side ? 0.61 + side * 0.08 : 1;
  const height = scale * (1 + 0.12 * sin(phase * 2) + 0.08 * cos(phase * 3));
  const root = m.p.length;
  for (const [h, radius] of rings) {
    const wave = phase - 5 * h;
    const x = side * (0.14 + 0.2 * h) + scale * h * (0.15 * sin(wave) + 0.055 * cos(wave * 2));
    const z = (side ? 0.05 : 0) - scale * h * (0.27 + 0.13 * cos(wave));
    const r = scale * radius * (1 + (h ? 0.14 * sin(phase * 2 - h * 7) : 0));
    if (!r) {
      m.p.push([x, height, z]);
      break;
    }
    for (let j = 0; j < sides; j++) {
      const a = (TAU * j) / sides + 0.8 * h;
      const y = h ? h + 0.066 * sin(2 * a + phase) : 0;
      m.p.push([x + r * sin(a), height * y, z + r * cos(a)]);
    }
  }
  const tip = m.p.length - 1;
  for (let j = 0; j < sides; j++) {
    for (let row = 0; row < rings.length - 1; row++) {
      const i = root + sides * row + j;
      const next = root + sides * row + ((j + 1) % sides);
      const shade = row + (j % 2);
      if (row === rings.length - 2) {
        face(m, [i, next, tip], heat[shade + 1]);
      } else {
        face(m, [i, next, i + sides], heat[shade]);
        face(m, [next, next + sides, i + sides], heat[shade + 1]);
      }
    }
  }
}

function frame(phase) {
  const m = model();
  for (const side of [-1, 0, 1]) tongue(m, side, phase + side * 2.2);
  for (let i = 0; i < 4; i++) {
    const life = (phase / TAU + i * 0.25) % 1;
    const a = i * 2.4 + life;
    const r = 0.036 * sin(PI * life);
    if (r < 0.003) continue;
    const x = (0.15 + life * 0.26) * sin(a);
    const y = 0.26 + life * 1.07;
    const z = 0.21 * cos(a) - life * 0.36;
    section(m, [x, y - r, z], [x, y + 2.6 * r, z], r, 0.001, heat[i % 3], 4);
  }
  return m;
}

// Reuse a bounded set of static GPU buffers even with a full ring of flames.
const frames = new Array(40);
export function soulFire(cycles) {
  const i = Math.floor((cycles - Math.floor(cycles)) * frames.length);
  return (frames[i] ??= frame((i * TAU) / frames.length));
}
