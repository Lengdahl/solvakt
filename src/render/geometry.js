import { PI, TAU, cos, cross, diff, sin, unit } from '../core/math.js';

// Convex sections of a mesh, built around an arbitrary axis in world units.

function model() {
  return { p: [], f: [] };
}

export function face(m, ids, color) {
  const [i, j, k] = ids;
  const normal = unit(cross(diff(m.p[j], m.p[i]), diff(m.p[k], m.p[i])));
  m.f.push({ ids, normal, color });
}

// Assign a rigid joint to new vertices only. The body is shared by every pose.
export function joint(m, id, draw) {
  const start = m.p.length;
  draw();
  m.joints ??= [];
  for (let i = start; i < m.p.length; i++) m.joints[i] = id;
}
function section(m, a, b, r1, r2, color, n = 6, squash = 1, phi = 0) {
  const axis = unit(diff(b, a)),
    u = unit(cross(axis, Math.abs(axis[2]) < 0.94 ? [0, 0, 1] : [0, 1, 0])),
    v = cross(axis, u);
  let base = m.p.length;
  for (let h = 0; h < 2; h++)
    for (let j = 0; j < n; j++) {
      let t = (TAU * j) / n + phi,
        r = h ? r2 : r1;
      m.p.push((h ? b : a).map((w, k) => w + r * (cos(t) * u[k] + sin(t) * v[k] * squash)));
    }
  let top = [],
    bottom = [];
  for (let j = 0; j < n; j++) {
    let i = base + j,
      k = base + ((j + 1) % n);
    face(m, [i, k, k + n, i + n], color);
    bottom.unshift(i);
    top.push(i + n);
  }
  if (r1 > 0.015) face(m, bottom, color);
  if (r2 > 0.015) face(m, top, color);
}

function pillar(m, x, y, z, h, r, b, col, n = 6, sq = 1, phi = 0) {
  section(m, [x, y, z], [x, y + h, z], r, b, col, n, sq, phi);
}

function block(m, x, y, z, w, h, d, c) {
  pillar(m, x, y, z, h, w * 0.7071, w * 0.7071, c, 4, d / w, PI / 4);
}

function stone(m, x, y, z, w, h, d, c, n = 7) {
  pillar(m, x, y - h * 0.5, z, h * 0.52, w * 0.33, w * 0.52, c, n, d / w);
  pillar(m, x, y + h * 0.02, z, h * 0.48, w * 0.52, w * 0.28, c, n, d / w);
}
const white = '#fff1db',
  red = '#f53120',
  dark = '#151831',
  gold = '#ffb536';

export { block, dark, gold, model, pillar, red, section, stone, white };
