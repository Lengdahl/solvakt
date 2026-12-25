import { TAU, sin, cos, rand, pick } from '../../core/math.js';
import { model, section, pillar, stone, gold } from '../geometry.js';
import { glow } from '../viewport.js';

function wisteria() {
  const tree = model(),
    bark = '#3a254a';
  section(tree, [0, 0, 0], [0.42, 1.9, 0], 0.47, 0.31, bark);
  section(tree, [0.42, 1.9, 0], [-0.15, 3.55, 0], 0.32, 0.19, bark);
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5,
      x = 1.36 * sin(a),
      z = 1.36 * cos(a),
      y = 3.45 + 0.32 * i;
    section(tree, [0.2, 2.4, 0], [x, y, z], 0.18, 0.1, bark, 5);
    stone(tree, x, y, z, 2.64, 1.44, 2.28, pick(['#8954d6', '#b373de', '#9046b5']), 6);
    for (let n = 0; n < 4; n++) {
      const u = a + n * 0.82 - 1.23,
        X = x + sin(u),
        Z = z + cos(u);
      section(
        tree,
        [X, y, Z],
        [X - 0.15, y - 0.98 - rand() * 1.08, Z],
        0.29,
        0.018,
        n % 2 ? '#d597fc' : '#9051d8',
        5,
      );
    }
  }
  return tree;
}
function moonGate() {
  const gate = model();
  for (let i = 0; i < 28; i++) {
    const point = (k, r) => [r * cos((TAU * k) / 28), 2.65 + r * sin((TAU * k) / 28), 0];
    for (const [r, w, c] of [
      [2.88, 0.31, '#255060'],
      [2.62, 0.066, '!#69ffe7'],
      [3.16, 0.06, gold],
    ]) {
      section(gate, point(i, r), point(i + 1, r), w, w, c, 6);
    }
    if (i % 4 === 0) stone(gate, ...point(i, 2.88), 0.48, 0.48, 0.72, gold, 5);
  }
  return gate;
}

function buildGarden(floor, props) {
  floor.width = floor.height = 2400;
  const c = floor.getContext('2d');
  c.translate(1200, 1200);
  c.scale(40, 40);
  c.fillStyle = '#182038';
  c.fillRect(-30, -30, 60, 60);
  // Concentric stone terraces with a jade inlay.
  for (let ring = 0; ring < 13; ring++) {
    const tiles = 6 * (ring + 1),
      step = TAU / tiles;
    for (let i = 0; i < tiles; i++) {
      const a = (i + 0.5 * (ring % 2)) * step;
      c.beginPath();
      c.arc(0, 0, ring * 2 + 1.98, a, a + step - 0.002);
      c.arc(0, 0, ring * 2 + 0.02, a + step - 0.002, a, true);
      c.closePath();
      c.fillStyle = pick(['#292743', '#332e52', '#293053', '#302744']);
      c.fill();
    }
  }
  for (const r of [2, 3.93, 4.07, 9.97, 10.06, 18.86, 19]) {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.strokeStyle = '#6be9ddab';
    c.lineWidth = 0.039;
    c.stroke();
  }
  c.save();
  for (let i = 0; i < 12; i++) {
    c.rotate(TAU / 12);
    c.beginPath();
    c.moveTo(0, 0.57);
    c.quadraticCurveTo(1.06, 2.3, 0, 3.92);
    c.quadraticCurveTo(-1.06, 2.3, 0, 0.57);
    c.stroke();
  }
  c.restore();
  for (let i = 0; i < 3000; i++) {
    const x = rand() * 44 - 22,
      z = rand() * 44 - 22;
    c.fillStyle = pick(['#bfa3ff77', '#70eece40', '#ff91ed66']);
    c.fillRect(x, z, 0.1, 0.049);
  }
  const trees = [wisteria(), wisteria(), wisteria()],
    portal = moonGate(),
    bud = model();
  pillar(bud, 0, 0, 0, 0.82, 0.39, 0.18, '#193b50', 6);
  pillar(bud, 0, 0.82, 0, 0.16, 0.29, 0.49, gold, 6);
  pillar(bud, 0, 0.98, 0, 0.57, 0.23, 0.015, '!#9cfff1', 5);
  function place(m, angle, r, s, t) {
    const x = r * sin(angle),
      z = -r * cos(angle);
    props.push({ m, x, z, a: -angle, s, t });
    glow(c, x, z, s * 1.5, t === 'light' ? '#43ead6' : '#100927', 0.49);
  }
  for (let i = 0; i < 28; i++) {
    const a = (i * TAU) / 28;
    if (i % 7 === 0) place(portal, a, 20.9, 1, 'gate');
    else place(trees[i % 3], a, 21.5, 1 + rand() * 0.45, 'tree');
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * TAU) / 8;
    place(trees[i % 3], a, 15.2, 0.89, 'tree');
    place(bud, a, 8.75, 1, 'light');
    place(bud, a + 0.35, 17, 0.74, 'light');
  }
}
export { buildGarden };
