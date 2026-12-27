import { PI, TAU, cos, sin, diff, cross, unit, hyp } from '../../core/math.js';

// Bosses are large on screen. Build their curved parts from continuous rings,
// sharing vertices along the skin but keeping caps and separate plates sharp.
function face(m, ids, color, smooth = true) {
  const [a, b, c] = ids;
  const normal = unit(cross(diff(m.p[b], m.p[a]), diff(m.p[c], m.p[a])));
  m.f.push({ ids, normal, color, smooth });
}
function rings(m, color, steps, sides, point, base = true, top = true) {
  m.rounded = true;
  const start = m.p.length;
  for (let i = 0; i < steps; i++) {
    const row = m.p.length;
    for (let j = 0; j < sides; j++) m.p.push(point(i, j));
    if (i === 0) continue;
    for (let j = 0; j < sides; j++) {
      const left = row + j,
        right = row + ((j + 1) % sides);
      face(m, [left - sides, right - sides, right, left], color);
    }
  }
  if (base)
    face(
      m,
      Array.from({ length: sides }, (_, j) => start + sides - 1 - j),
      color,
      false,
    );
  if (top)
    face(
      m,
      Array.from({ length: sides }, (_, j) => m.p.length - sides + j),
      color,
      false,
    );
}

// Larger parts get more contour detail than studs and accents.
export function stone(m, x, y, z, w, h, d, color, n = 7) {
  const large = Math.max(w, h, d) > 0.32;
  const sides = large ? Math.max(14, n * 2) : Math.max(8, n);
  const rows = large ? 8 : 5;
  rings(m, color, rows, sides, (i, j) => {
    const a = (TAU * j) / sides,
      latitude = PI * ((i + 0.5) / rows - 0.5);
    const r = 0.52 * cos(latitude);
    return [x + w * r * sin(a), y + 0.51 * h * sin(latitude), z + d * r * cos(a)];
  });
}

// Rounded rectangle with a rolled upper and lower lip for armor and jaws.
export function block(m, x, y, z, w, h, d, color) {
  const edge = Math.min(w, d) * 0.24,
    bevel = Math.min(edge * 0.55, h * 0.23);
  const profile = [
    [0, bevel],
    [bevel, 0],
    [h - bevel, 0],
    [h, bevel],
  ];
  rings(m, color, 4, 16, (i, j) => {
    const corner = Math.floor(j / 4);
    const a = ((corner + (j % 4) / 3) * PI) / 2;
    const [rise, inset] = profile[i],
      r = edge - inset;
    return [
      x + (corner < 2 ? 1 : -1) * (w / 2 - edge) + r * sin(a),
      y + rise,
      z + (corner === 0 || corner === 3 ? 1 : -1) * (d / 2 - edge) + r * cos(a),
    ];
  });
}

export function section(m, a, b, r1, r2, color, n = 6, squash = 1, phi = 0) {
  const delta = diff(b, a),
    axis = unit(delta);
  const u = unit(cross(axis, Math.abs(axis[2]) < 0.94 ? [0, 0, 1] : [0, 1, 0])),
    v = cross(axis, u);
  const size = Math.max(r1, r2);
  const sides = size > 0.27 ? Math.max(16, n * 2) : size > 0.09 ? Math.max(10, n) : Math.max(6, n);
  const length = hyp(...delta);
  const bevel = Math.min(length * 0.21, Math.min(r1, r2) * 0.14);
  const profile =
    bevel > 0.014
      ? [
          [0, r1 - bevel],
          [bevel / length, r1],
          [1 - bevel / length, r2],
          [1, r2 - bevel],
        ]
      : [
          [0, r1],
          [1, r2],
        ];
  rings(
    m,
    color,
    profile.length,
    sides,
    (i, j) => {
      const [t, r] = profile[i],
        theta = (TAU * j) / sides + phi;
      return a.map((q, k) => q + delta[k] * t + r * (cos(theta) * u[k] + sin(theta) * squash * v[k]));
    },
    r1 > 0.015,
    r2 > 0.015,
  );
}

export function pillar(m, x, y, z, h, r, b, color, n = 6, squash = 1, phi = 0) {
  section(m, [x, y, z], [x, y + h, z], r, b, color, n, squash, phi);
}

// Follow a quadratic centerline with tapering cross-sections, keeping a hooked tip.
export function horn(m, root, bend, tip, radius, color) {
  const binormal = unit(cross(diff(bend, root), diff(tip, bend)));
  const rows = 9,
    sides = 10;
  rings(
    m,
    color,
    rows,
    sides,
    (i, j) => {
      const t = i / (rows - 1),
        s = 1 - t,
        theta = (TAU * j) / sides;
      const tangent = unit(root.map((v, k) => (bend[k] - v) * s + (tip[k] - bend[k]) * t));
      const lateral = cross(tangent, binormal);
      const width = radius * (0.016 + 0.984 * s ** 0.78);
      return root.map(
        (v, k) =>
          s * s * v +
          2 * t * s * bend[k] +
          t * t * tip[k] +
          width * (cos(theta) * binormal[k] + sin(theta) * lateral[k]),
      );
    },
    true,
    false,
  );
}
