import { section, pillar, stone, face } from '../geometry.js';
import { itemDye } from '../../game/gear.js';

// The shield and the blade move on separate arms. The shared legs use the same
// planted-foot animation as other heroes, including when strafing and jumping.
export function armor(m, items) {
  const dye = (i, base) => (items[i] ? itemDye(items[i]) : base);
  const rare = (i) => items[i]?.tier >= 1,
    epic = (i) => items[i]?.tier >= 2,
    legend = (i) => items[i]?.tier === 3;
  const steel = '#8ba3bb',
    light = '#d3e6ee',
    shadow = '#283950',
    dark = '#101d31',
    gold = '#ffbf4f',
    edge = '#fff2b0',
    cloth = dye(4, '#c32731'),
    gem = '!' + dye(0, '#52e9ff'),
    plate = dye(3, '#4e708d'),
    trim = epic(3) ? gold : '#bbd0e3';
  const rod = (a, b, r, t, c, n = 6, s = 1) => section(m, a, b, r, t, c, n, s);
  const ring = (y, h, r, b, c, s = 0.82) => pillar(m, 0, y, 0, h, r, b, c, 10, s);
  const jewel = (x, y, z, w, h, col) => stone(m, x, y, z, w, h, w * 0.66, col, 4);
  m.vanguard = true;
  m.regal = epic(1) || epic(0);
  m.staffLight = dye(0, '#ffb25d');
  m.radiance = [
    [1, 0.32, 0.06],
    [0.12, 0.7, 1],
    [0.12, 1, 0.48],
    [1, 0.65, 0.14],
  ][items[0]?.aspect ?? 0];
  // Layered tassets, breastplate and leather belt.
  ring(0.58, 0.4, 0.36, 0.25, shadow);
  ring(0.59, 0.045, 0.36, 0.36, gold);
  for (const d of [-1, 1]) {
    rod([d * 0.27, 0.66, 0], [d * 0.24, 0.96, 0], 0.16, 0.11, plate, 6, 1.4);
    rod([d * 0.28, 0.69, 0], [d * 0.28, 0.73, 0], 0.16, 0.16, trim, 6, 1.4);
  }
  ring(0.93, 0.52, 0.256, 0.395, plate);
  ring(1.38, 0.115, 0.39, 0.31, steel);
  ring(0.89, 0.14, 0.31, 0.29, '#60241b');
  ring(0.89, 0.035, 0.314, 0.312, gold);
  jewel(0, 0.965, -0.25, 0.17, 0.18, gold);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 2 + Number(rare(3)); i++)
      rod(
        [d * 0.33, 1.44 - i * 0.1, -0.15],
        [0, 1.28 - i * 0.09, -0.29 + i * 0.018],
        0.055,
        0.028,
        i === 0 ? gold : trim,
      );
  }
  jewel(0, 1.28, -0.31, 0.19, 0.3, gold);
  jewel(0, 1.28, -0.35, 0.105, 0.19, '!' + dye(3, '#76fcff'));
  // Separate cape panels let the split hem open on a run.
  m.scarf = m.p.length;
  const panel = (vertices, c) => {
    const k = m.p.length;
    m.p.push(...vertices);
    if (vertices[3][0] < 0) {
      face(m, [k, k + 2, k + 1], c);
      face(m, [k, k + 3, k + 2], c);
      return;
    }
    face(m, [k, k + 1, k + 2], c);
    face(m, [k, k + 2, k + 3], c);
  };
  const hem = items[4] ? 0.32 : 0.49;
  for (const d of [-1, 1]) {
    const point = (u, t, z = 0) => [
      d * (0.23 + u * 0.16) * t,
      1.49 - u * (1.49 - hem) + 0.09 * t * u,
      0.28 + u * 0.35 + z - 0.08 * t * t,
    ];
    const strip = (a, b, c, h, j, z) =>
      panel([point(a, c, z), point(b, c, z), point(b, h, z), point(a, h, z)], j);
    for (let i = 0; i < 3; i++) strip(i / 3, (i + 1) / 3, 0, 1, cloth, 0);
    strip(0, 1, 0.87, 0.96, gold, 0.013);
    strip(0.88, 0.94, 0, 0.96, edge, 0.019);
    strip(0.28, 0.54, 0.04, 0.68, epic(4) ? edge : gold, 0.025);
    if (rare(4)) strip(0.56, 0.64, 0.04, 0.48, gold, 0.025);
    if (legend(4)) strip(0.97, 1.1, 0.12, 0.25, '!' + cloth, 0);
  }
  jewel(0, 1.01, 0.471, 0.222, 0.42, gold);
  jewel(0, 1.01, 0.522, 0.128, 0.26, legend(4) ? '!' + cloth : '#163a5a');
  m.head = m.p.length;
  ring(1.43, 0.14, 0.36, 0.305, cloth, 1);
  ring(1.46, 0.04, 0.364, 0.36, gold, 1);
  // Closed fluted greathelm with a swept horsehair crest.
  ring(1.54, 0.48, 0.29, 0.357, shadow, 1);
  ring(1.97, 0.2, 0.356, 0.24, dye(1, steel), 1);
  ring(2.16, 0.075, 0.246, 0.115, light, 1);
  ring(1.946, 0.06, 0.37, 0.352, gold, 1);
  ring(1.57, 0.196, 0.302, 0.35, dye(1, steel), 1);
  ring(1.76, 0.05, 0.355, 0.32, light, 1);
  rod([0, 1.63, -0.315], [0, 2.07, -0.35], 0.049, 0.055, gold);
  rod([0, 1.61, 0.305], [0, 2.11, 0.313], 0.04, 0.07, gold);
  for (const d of [-1, 1]) {
    rod([d * 0.04, 1.84, -0.343], [d * 0.26, 1.88, -0.218], 0.022, 0.032, '!#8cffff');
    for (let i = 0; i < 3; i++)
      rod(
        [d * (0.08 + i * 0.054), 1.645, -0.306 + i * 0.022],
        [d * (0.08 + i * 0.054), 1.744, -0.33 + i * 0.022],
        0.013,
        0.015,
        dark,
        4,
      );
    jewel(0.321 * d, 1.876, 0, 0.112, 0.31, gold);
    if (rare(1))
      rod([d * 0.315, 1.91, 0], [d * 0.438, 2.21, 0.12], 0.084, 0.002, epic(1) ? gold : steel, 5);
    if (legend(1))
      rod([d * 0.343, 2, 0.05], [d * 0.49, 2.28, 0.25], 0.067, 0.002, '!' + dye(1, edge), 5);
  }
  const plume = dye(1, '#ed3840');
  ring(2.18, 0.13, 0.132, 0.095, gold, 1);
  rod([0, 2.26, 0], [0, 2.4, 0.175], 0.083, 0.136, plume);
  rod([0, 2.4, 0.175], [0, 2.31, 0.41], 0.136, 0.126, plume);
  rod([0, 2.31, 0.41], [0, 2.04, 0.596], 0.126, 0.008, plume);
  if (epic(1)) rod([0, 2.42, 0.16], [0, 2.29, 0.62], 0.097, 0.001, edge);
  for (const d of [-1, 1]) {
    const x = 0.415 * d;
    pillar(m, x, 1.218, 0, 0.245, 0.242, 0.198, dye(2, steel), 8, 1.17);
    pillar(m, x, 1.195, 0, 0.062, 0.243, 0.252, gold, 8, 1.17);
    pillar(m, x, 1.448, 0, 0.105, 0.207, 0.097, rare(2) ? gold : light, 8);
    jewel(x, 1.34, 0.265, 0.128, 0.211, epic(2) ? '!' + dye(2, edge) : shadow);
    if (rare(2))
      for (let i = 0; i < (legend(2) ? 3 : 1); i++) {
        const z = 0.14 - i * 0.14;
        rod(
          [d * 0.51, 1.405, z],
          [d * (0.72 - i * 0.034), 1.64 + i * 0.044, z + 0.062],
          0.075,
          0.001,
          i === 1 ? '!' + dye(2, light) : gold,
          4,
        );
      }
    const start = m.p.length;
    rod([x, 1.33, 0], [0.55 * d, 1.013, -0.118], 0.131, 0.102, shadow);
    rod([0.55 * d, 1.013, -0.118], [0.59 * d, 1.096, -0.438], 0.125, 0.105, dye(5, steel));
    rod([0.574 * d, 1.07, -0.321], [0.585 * d, 1.08, -0.376], 0.134, 0.124, gold);
    stone(m, 0.59 * d, 1.096, -0.443, 0.243, 0.242, 0.21, dark);
    if (rare(5)) jewel(0.694 * d, 1.08, -0.291, 0.092, 0.166, epic(5) ? '!' + dye(5, edge) : light);
    if (legend(5)) rod([d * 0.59, 1.149, -0.25], [d * 0.68, 1.29, -0.063], 0.063, 0.003, gold, 4);
    m[d === 1 ? 'right' : 'left'] = [start, m.p.length];
  }
  // A convex kite shield with a gilded boss, ribs, and an enamel sun motif.
  m.shield = m.p.length;
  const point = (x, y, z) => [-0.59 + x, 1.09 + y, -0.62 - 0.29 * x + z];
  const outline = [
    [0, 0.591],
    [0.415, 0.426],
    [0.378, -0.12],
    [0.265, -0.336],
    [0, -0.606],
    [-0.265, -0.336],
    [-0.378, -0.12],
    [-0.415, 0.426],
  ];
  for (const [scale, z, c] of [
    [1, 0.036, shadow],
    [1, 0, gold],
    [0.91, -0.025, shadow],
    [0.838, -0.042, dye(0, '#205373')],
  ]) {
    const k = m.p.length;
    m.p.push(point(0, 0, z - 0.071), ...outline.map(([x, y]) => point(scale * x, scale * y, z)));
    for (let i = 0; i < 8; i++) face(m, [k, k + i + 1, k + 1 + ((i + 1) % 8)], c);
  }
  // A separate rear surface keeps the buckler solid from the shoulder camera.
  const back = m.p.length;
  m.p.push(point(0, 0, 0.098), ...outline.map(([x, y]) => point(x, y, 0.036)));
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    face(m, [back, back + 1 + j, back + 1 + i], shadow);
    const k = m.p.length;
    m.p.push(
      ...[
        point(...outline[i], 0.036),
        point(...outline[j], 0.036),
        point(...outline[j], 0),
        point(...outline[i], 0),
      ],
    );
    face(m, [k, k + 1, k + 2, k + 3], gold);
  }
  for (const d of [-1, 1]) {
    rod(point(d * 0.316, 0.273, -0.08), point(0, 0.041, -0.137), 0.026, 0.061, gold, 4);
    rod(point(d * 0.274, 0.044, -0.08), point(0, -0.126, -0.137), 0.015, 0.042, gold, 4);
    if (rare(0))
      rod(
        point(d * 0.237, 0.435, -0.059),
        point(d * 0.439, 0.61, -0.04),
        0.073,
        0.003,
        legend(0) ? gem : gold,
        4,
      );
  }
  rod(point(0, -0.425, -0.084), point(0, 0.39, -0.105), 0.018, 0.046, gold);
  jewel(-0.59, 1.105, -0.776, 0.257, 0.451, gold);
  jewel(-0.59, 1.105, -0.829, 0.149, 0.315, gem);
  m.staff = m.p.length;
  // Diamond-section sword, full-length fuller and swept crossguard.
  const blade = (h, d = 0, z = 0) => [0.59 + 0.24 * h + d, 1.096 + h, -0.443 - 0.21 * h + z];
  const length = epic(0) ? 1.44 : 1.305;
  rod(blade(-0.282), blade(0.211), 0.044, 0.049, dark);
  jewel(...blade(-0.258), 0.134, 0.152, gold);
  for (const d of [-1, 1]) {
    rod(blade(0.212), blade(0.156, 0.217 * d), 0.066, 0.041, gold, 5);
    rod(blade(0.156, 0.217 * d), blade(0.28, 0.276 * d), 0.042, 0.002, edge, 5);
    if (epic(0)) rod(blade(0.226, 0.096 * d), blade(0.47, 0.183 * d), 0.048, 0.001, gold, 4);
  }
  rod(blade(0.226), blade(length - 0.23), 0.098, 0.088, light, 4, 0.48);
  rod(blade(length - 0.23), blade(length), 0.088, 0.001, edge, 4, 0.48);
  for (const d of [-1, 1])
    rod(
      blade(0.249, 0, 0.05 * d),
      blade(length - 0.14, 0, 0.029 * d),
      rare(0) ? 0.034 : 0.018,
      0.006,
      items[0] ? gem : steel,
      4,
    );
  if (legend(0))
    for (const d of [-1, 1])
      rod(blade(0.35, 0.114 * d), blade(length - 0.12, 0.089 * d), 0.02, 0.002, gem, 4);
  jewel(...blade(0.225, 0, -0.04), 0.165, 0.211, gem);
  m.bladeTip = blade(length);
  m.satellites = m.p.length;
  return m;
}
