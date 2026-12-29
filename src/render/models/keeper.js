import { sin, cos, TAU } from '../../core/math.js';
import { joint, model, section, stone } from '../geometry.js';

const brass = '#e4973d',
  edge = '#ffda7a',
  indigo = '#282549',
  slate = '#45467d',
  dark = '#100f2d',
  teal = '#148890',
  light = '!#67fff6',
  ivory = '!#fff5b2';

function makeKeeper() {
  const m = model();
  const disk = (x, y, z, r, c, n = 12) => section(m, [x, y, z - 0.058], [x, y, z], r * 1.07, r, c, n);
  const blade = (a, b, r, c, depth = 0.46) => section(m, a, b, r, 0.003, c, 5, depth);

  // The brass clock in the breastplate has two independently driven hands.
  stone(m, 0, 0.91, 0, 1.08, 1.32, 0.93, indigo, 10);
  stone(m, 0, 1.27, 0, 1.23, 0.38, 0.96, brass, 10);
  disk(0, 0.88, 0.45, 0.388, brass, 16);
  disk(0, 0.88, 0.493, 0.333, edge, 16);
  disk(0, 0.88, 0.534, 0.3, dark, 16);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    disk(0.256 * cos(a), 0.88 + 0.256 * sin(a), 0.561, i % 3 ? 0.012 : 0.025, light, 4);
  }
  for (const id of ['minute', 'hour']) {
    joint(m, id, () =>
      blade(
        [0, 0.88, 0.591],
        [0, id === 'minute' ? 1.145 : 1.07, 0.591],
        id === 'minute' ? 0.026 : 0.038,
        id === 'minute' ? ivory : light,
      ),
    );
  }
  disk(0, 0.88, 0.638, 0.048, brass, 8);

  stone(m, 0, 1.664, 0, 1.34, 0.86, 0.96, slate, 10);
  for (const s of [-1, 1]) {
    // Ear tufts, eye sockets, luminous irises and overhanging brows.
    blade([0.39 * s, 1.82, -0.04], [0.76 * s, 2.38, -0.16], 0.208, brass, 0.79);
    blade([0.39 * s, 1.86, 0.11], [0.72 * s, 2.26, 0.04], 0.137, teal);
    blade([0.47 * s, 1.68, 0.04], [0.79 * s, 1.32, 0.1], 0.215, indigo, 0.83);
    blade([0.46 * s, 1.62, 0.14], [0.67 * s, 1.21, 0.17], 0.146, edge);
    const x = 0.279 * s;
    disk(x, 1.68, 0.441, 0.315, brass);
    disk(x, 1.68, 0.489, 0.262, edge);
    disk(x, 1.68, 0.536, 0.235, dark);
    disk(x, 1.665, 0.573, 0.158, teal);
    disk(x, 1.66, 0.606, 0.121, light);
    disk(0.267 * s, 1.66, 0.641, 0.068, dark, 8);
    disk(0.25 * s, 1.691, 0.66, 0.024, ivory, 6);
    blade([0.048 * s, 1.777, 0.657], [0.734 * s, 2.08, 0.378], 0.119, edge, 0.74);
    blade([0.12 * s, 1.84, 0.591], [0.816 * s, 2.19, 0.228], 0.075, brass);
    // Claws and split tail fan.
    stone(m, 0.26 * s, 0.41, 0.068, 0.37, 0.31, 0.48, brass);
    for (let i = -1; i <= 1; i++)
      blade([(0.26 + i * 0.089) * s, 0.42, 0.224], [(0.3 + i * 0.126) * s, 0.145, 0.41], 0.075, edge, 1);
    blade([s * 0.19, 0.68, -0.226], [s * 0.52, 0.016, -0.69], 0.248, teal);
    // Splayed flight feathers with a bright cutting edge on each tip.
    joint(m, s, () => {
      for (let j = 0; j < 7; j++) {
        const x = 1.09 + j * 0.19,
          y = 0.24 + j * 0.205 + 0.014 * j * j;
        const start = [s * (0.46 + j * 0.09), 1.1 + j * 0.068, -0.16];
        const end = [s * x, y, -0.47 + j * 0.055];
        blade(start, end, 0.233, j % 2 ? indigo : slate, 0.46);
        blade([s * (x * 0.71), 1.23 + (y - 1.23) * 0.46, 0.012], end, 0.119, j % 2 ? teal : brass);
        blade([s * (x * 0.79), 1.3 + (y - 1.3) * 0.65, 0.014], end, 0.042, j % 2 ? light : edge);
      }
      section(m, [s * 0.46, 1.23, 0.01], [s * 1.04, 1.713, 0.025], 0.218, 0.17, brass, 7);
      blade([s * 1.02, 1.696, 0.032], [s * 2.35, 2.132, 0.015], 0.183, edge);
      blade([s * 1.02, 1.73, 0.124], [s * 1.64, 2.18, 0.066], 0.12, teal);
      disk(s * 1.04, 1.69, 0.2, 0.17, brass, 8);
      disk(s * 1.04, 1.69, 0.245, 0.097, light, 4);
    });
  }
  blade([0, 1.633, 0.56], [0, 1.287, 0.63], 0.148, brass, 1);
  blade([0, 1.622, 0.678], [0, 1.327, 0.65], 0.083, edge, 1);
  blade([0, 1.79, 0.478], [0, 2.285, 0.315], 0.14, brass, 0.79);
  disk(0, 1.975, 0.538, 0.078, light, 4);
  return m;
}
export const keeper = makeKeeper();

export function keeperPose(b) {
  const t = b.motion,
    d = b.dial;
  const angle = (b.phase - 2) * 0.138 + (d.chime ? 0.31 : 0) + 0.158 * sin(t * 3);
  const wingCos = cos(angle),
    wingSin = sin(angle);
  const minute = d.chime ? 0 : -d.angle,
    hour = d.chime ? 0 : -d.angle / 8 - 1.4;
  return {
    guardian: true,
    y: 0.38 + 0.14 * sin(t * 3 - 0.73),
    vertex(v, i) {
      const j = keeper.joints[i];
      if (!j) return v;
      const [x, y, z] = v;
      if (j === 'hour' || j === 'minute') {
        const a = j === 'hour' ? hour : minute;
        return [(y - 0.88) * sin(a) + x * cos(a), 0.88 + (y - 0.88) * cos(a) - x * sin(a), z];
      }
      const u = j * x - 0.48,
        h = y - 1.23;
      return [
        j * (0.48 + u * wingCos - h * wingSin),
        1.23 + h * wingCos + u * wingSin,
        z + 0.12 * u * cos(t * 3),
      ];
    },
  };
}
