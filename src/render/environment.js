import { buildRiftfall } from './models/riftfall.js';
import { buildOrrery } from './models/orrery.js';
import { finale, orrery, riftfall } from '../game/constants.js';
import { buildSkyvault } from './models/skyvault.js';
import { buildGarden } from './models/garden.js';
import { PI, TAU, cos, hyp, pick, rand, sin } from '../core/math.js';
import { block, dark, gold, model, pillar, section, stone, white } from './geometry.js';
import { circ, glow } from './viewport.js';

function lantern() {
  let m = model();
  pillar(m, 0, 0, 0, 0.23, 0.47, 0.35, '#45495c', 6);
  pillar(m, 0, 0.22, 0, 0.68, 0.19, 0.15, '#596374');
  pillar(m, 0, 0.84, 0, 0.18, 0.41, 0.38, '#55526a');
  pillar(m, 0, 1, 0, 0.53, 0.27, 0.25, '!#ffd574', 6);
  for (let a = 0; a < 6; a++)
    pillar(m, 0.27 * cos((a * PI) / 3), 1, 0.27 * sin((a * PI) / 3), 0.54, 0.035, 0.035, '#5f2d24', 4);
  pillar(m, 0, 1.52, 0, 0.12, 0.52, 0.52, '#222035');
  pillar(m, 0, 1.64, 0, 0.27, 0.5, 0.1, '#515468');
  pillar(m, 0, 1.86, 0, 0.23, 0.13, 0.005, gold);
  return m;
}

function gate() {
  let m = model();
  for (let d of [-1, 1]) {
    let x = 2.45 * d;
    pillar(m, x, 0, 0, 4.7, 0.24, 0.2, '#d83a20', 9);
    pillar(m, x, 0, 0, 0.85, 0.29, 0.26, dark);
    pillar(m, x, 0.84, 0, 0.12, 0.26, 0.26, gold);
    block(m, x, 4.6, 0, 0.7, 0.26, 0.65, '#bf301c');
  }
  block(m, 0, 3.54, 0, 6.45, 0.29, 0.21, '#c9361d');
  block(m, 0, 4.82, 0, 7.36, 0.44, 0.43, '#de3920');
  block(m, 0, 5.25, 0, 7.83, 0.24, 0.76, dark);
  block(m, 0, 3.77, 0.16, 0.74, 1.14, 0.2, gold);
  block(m, 0, 3.85, 0.26, 0.61, 1, 0.15, dark);
  for (let d of [-1, 1]) section(m, [3.74 * d, 5.36, 0], [4.3 * d, 5.6, 0], 0.28, 0.03, dark, 4);
  for (let j = -5; j <= 5; j++) {
    let h = 3.02 + j * j * 0.016;
    section(m, [j * 0.4, h, 0], [(j + 1) * 0.4, 3.02 + (j + 1) ** 2 * 0.016, 0], 0.04, 0.04, gold, 4);
    if (j % 2 === 0) block(m, j * 0.4, h - 0.36, 0, 0.12, 0.37, 0.09, white);
  }
  return m;
}

function maple() {
  let m = model();
  section(m, [0, 0, 0], [0.25, 2.4, 0], 0.36, 0.21, '#372137');
  for (let i = 0; i < 6; i++) {
    let a = i * 2.39,
      x = cos(a) * 1.48,
      z = sin(a) * 1.48,
      y = 2.4 + i * 0.35;
    section(m, [0.2, 1.35 + i * 0.33, 0], [x, y, z], 0.16, 0.048, '#402233');
    for (let k = 0; k < 3; k++)
      stone(
        m,
        x + cos(k * 2) * 0.62,
        y + k * 0.3,
        z + sin(k * 2) * 0.62,
        2.4 - k * 0.35,
        1.15,
        2.1 - k * 0.22,
        pick(['#e33818', '#b52328', '#912137', '#f14c1c']),
        6,
      );
  }
  return m;
}

const props = [],
  floor = document.createElement('canvas'),
  maps = [maple(), maple()],
  lamp = lantern(),
  torii = gate();

function buildArena() {
  let c = floor.getContext('2d');
  floor.width = floor.height = 2400;
  c.translate(1200, 1200);
  c.scale(40, 40);
  c.fillStyle = '#0c2437';
  c.fillRect(-30, -30, 60, 60);
  function path(a, color, w = 0) {
    c.beginPath();
    for (let pt of a) c.lineTo(...pt);
    c.closePath();
    if (w) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function band(r, w, col) {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  for (let i = 0; i < 800; i++)
    circ(
      c,
      rand() * 60 - 30,
      rand() * 60 - 30,
      rand() * 2,
      pick(['#153647', '#113b47', '#142e45', '#11404b']),
    );
  for (let j = -13; j <= 13; j++)
    for (let i = -13; i <= 13; i++) {
      let x = i * 1.6 + (j % 2) * 0.8,
        z = j * 1.21,
        d = hyp(x, z);
      if (
        d > 19.65 ||
        (d > 5.5 && Math.abs(z) > 1.65 && Math.abs(x) > 2.1 && Math.abs(d - 13) > 1.1 && rand() > 0.09)
      )
        continue;
      let a = rand() * 0.28 + 0.06,
        b = rand() * 0.2 + 0.04;
      path(
        [
          [x - 0.78 + a, z - 0.586],
          [x + 0.75 - b, z - 0.586],
          [x + 0.78, z - 0.58 + b],
          [x + 0.78, z + 0.51],
          [x + 0.62, z + 0.58],
          [x - 0.78 + b, z + 0.58],
          [x - 0.78, z + 0.58 - b],
          [x - 0.78, z - 0.58 + a],
        ],
        pick(['#284457', '#253e54', '#223d53', '#294357', '#293e54']),
      );
    }
  for (let i = 0; i < 9500; i++) {
    let x = rand() * 50 - 25,
      z = rand() * 50 - 25,
      d = hyp(x, z);
    if (
      d < 5.35 ||
      ((Math.abs(z) < 1.9 || Math.abs(x) < 2.1 || Math.abs(d - 13) < 1.4) && rand() > 0.025)
    )
      continue;
    c.save();
    c.translate(x, z);
    c.rotate(rand() * TAU);
    for (let j = 0; j < 4; j++)
      path(
        [
          [0, 0],
          [0.09 * j - 0.16, 0.12 + rand() * 0.23],
          [0.066 * j - 0.17, 0.04],
        ],
        pick(['#216062', '#1c545d', '#0d263b', '#327676']),
      );
    c.restore();
  }
  for (let i = 0; i < 40000; i++) {
    c.fillStyle = pick(['#05132624', '#77c1d118']);
    c.fillRect(rand() * 46 - 23, rand() * 46 - 23, 0.03 + rand() * 0.08, 0.03 + rand() * 0.06);
  }
  let pattern = '#adb69269';
  for (let r of [2.28, 4.71, 4.96, 5.25, 18.9, 19.35]) band(r, 0.046, pattern);
  for (let j = 0; j < 12; j++) {
    c.rotate(TAU / 12);
    path(
      [
        [0, 1.34],
        [0.5, 2.7],
        [0, 4.34],
        [-0.5, 2.7],
      ],
      pattern,
      0.038,
    );
    path(
      [
        [0, 3.98],
        [-0.16, 3.19],
        [0, 2.82],
        [0.16, 3.19],
      ],
      pattern,
    );
    path(
      [
        [-0.17, 4.83],
        [0, 4.64],
        [0.17, 4.83],
        [0, 5.02],
      ],
      '#ebbc687f',
    );
  }
  for (let i = 0; i < 2000; i++) {
    let a = rand() * TAU,
      r = rand() * 21;
    if (r < 5 && rand() > 0.05) continue;
    c.save();
    c.translate(cos(a) * r, sin(a) * r);
    c.rotate(rand() * TAU);
    c.scale(0.45 + rand(), 0.45 + rand());
    path(
      [
        [-0.13, 0],
        [0, -0.038],
        [-0.05, -0.094],
        [0.06, -0.035],
        [0.15, 0],
        [0.035, 0.035],
        [-0.04, 0.094],
        [-0.02, 0.04],
      ],
      pick(['#e25131', '#923343', '#ae3927', '#e79942', '#811f32']),
    );
    c.restore();
  }
  function prop(m, x, z, a, s, t) {
    props.push({ m, x, z, a, s, t });
  }
  for (let i = 0; i < 60; i++) {
    let a = (i / 60) * TAU,
      r = 21.5 + rand() * 2,
      x = cos(a) * r,
      z = sin(a) * r;
    if (Math.abs(x) < 3.8) continue;
    let m = model();
    stone(m, 0, 0.4, 0, 3, 1 + rand() * 2, 2.6, '#28374a', 6);
    prop(m, x, z, a, 1, 'rock');
    if (i % 2 === 0 && Math.abs(x) > 8) prop(pick(maps), x, z, a, 0.72 + rand() * 0.46, 'tree');
  }
  prop(torii, 0, -18.7, 0, 1, 'gate');
  prop(torii, 0, 20, 0, 1, 'gate');
  for (let s of [-1, 1])
    for (let t of [-1, 1]) {
      for (let [X, Z] of [
        [5, 4.5],
        [3.3, 14.4],
        [13, 3.5],
        [9.8, 11],
      ]) {
        let x = X * s,
          z = Z * t;
        prop(lamp, x, z, 0.2, 0.91, 'light');
        glow(c, x, z, 2.65, '#fe8c30', 0.44);
        glow(c, x, z, 1.24, '#ffb335', 0.45);
      }
      prop(pick(maps), s * 10.4, t * 7, s, 1, 'tree');
      prop(pick(maps), s * 8.6, t * 16, s, 0.84, 'tree');
      let m = model();
      stone(m, 0, 0.35, 0, 1.7, 1.23, 1.47, '#3f495a');
      stone(m, 0.76, 0.14, 0.49, 1, 0.69, 0.8, '#525e68');
      prop(m, s * 7.9, t * 8.15, t, 0.96, 'rock');
    }
  for (let o of props) {
    glow(c, o.x, o.z, o.t === 'light' ? 0.7 : 2, '#03091c', 0.68);
  }
}
buildArena();

let regionId = 0;

let texture = new Uint32Array(floor.getContext('2d').getImageData(0, 0, 2400, 2400).data.buffer);

function spire(frost, short) {
  let m = model();
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5,
      x = i ? 0.49 * sin(a) : 0,
      z = i ? 0.49 * cos(a) : 0;
    let h = (i === 0 ? 4.6 : 1.55 + 1.6 * rand()) * (short ? 0.53 : 1),
      r = i ? 0.34 : 0.53;
    let base = [x, -0.15, z],
      mid = [x * 1.47, h * 0.68, z * 1.47],
      tip = [x * 1.9, h, z * 1.9];
    section(m, base, mid, r, r * 0.79, frost ? '#397ab1' : '#392538', 5);
    section(m, mid, tip, r * 0.79, 0.008, frost ? '#84eafa' : '#84313b', 5);
    section(
      m,
      [x, 0.14, z + 0.88 * r],
      [mid[0], mid[1], mid[2] + 0.61 * r],
      0.035,
      0.013,
      frost ? '!#8eeeff' : '!#ff6336',
      4,
    );
  }
  return m;
}

function beacon(frost) {
  const m = model();
  pillar(m, 0, 0, 0, 0.24, 0.53, 0.42, '#242339', 6);
  pillar(m, 0, 0.24, 0, 0.56, 0.29, 0.2, frost ? '#47759b' : '#623044');
  pillar(m, 0, 0.8, 0, 0.13, 0.28, 0.45, '#c38b54');
  for (let i = 0; i < 3; i++) {
    const x = 0.14 * (i - 1),
      y = i === 1 ? 1.99 : 1.59,
      c = frost ? '!#b6faff' : '!#ffb235';
    section(m, [x, 0.92, 0], [x, 1.3, 0], 0.085, 0.137, c, 5);
    section(m, [x, 1.3, 0], [x * 1.9, y, 0], 0.137, 0.003, frost ? '#69e7ff' : '#ff6119', 5);
  }
  return m;
}

function buildWilds(frost) {
  const c = floor.getContext('2d');
  floor.width = floor.height = 2400;
  c.translate(1200, 1200);
  c.scale(40, 40);
  c.fillStyle = frost ? '#4487a2' : '#94352c';
  c.fillRect(-30, -30, 60, 60);
  function line(points, color, w) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    for (let [x, z] of points) c.lineTo(x, z);
    c.stroke();
  }
  // Staggered hexagonal floes or cooled volcanic rock.
  const radius = frost ? 1.76 : 1.19;
  const palette = frost
    ? ['#255976', '#2c6686', '#336d89', '#35678a', '#29516e']
    : ['#33212f', '#392433', '#432a39', '#332235', '#472f3b'];
  for (let i = -16; i <= 16; i++)
    for (let j = -16; j <= 16; j++) {
      const x = 1.5 * i * radius,
        z = (j + (i % 2) * 0.5) * Math.sqrt(3) * radius;
      c.beginPath();
      for (let k = 0; k < 6; k++) {
        let a = (k * TAU) / 6;
        c.lineTo(x + radius * 0.993 * cos(a), z + radius * 0.993 * sin(a));
      }
      c.closePath();
      c.fillStyle = pick(palette);
      c.fill();
    }
  for (let i = 0; i < 240; i++) {
    let a = rand() * TAU,
      r = 5 + rand() * 19,
      x = r * sin(a),
      z = r * cos(a),
      points = [[x, z]];
    for (let j = 0; j < 5; j++) {
      x += rand() * 0.9 - 0.45;
      z += rand() * 0.95 - 0.4;
      points.push([x, z]);
    }
    line(points, frost ? '#75dbff36' : '#e339174a', 0.128);
    line(points, frost ? '#cdfaff72' : '#ff813083', 0.031);
  }
  for (let i = 0; i < 18000; i++) {
    c.fillStyle = pick(['#04101e26', '#fff8e217']);
    c.fillRect(rand() * 46 - 23, rand() * 46 - 23, rand() * 0.13, rand() * 0.074);
  }
  let accent = frost ? '#95faffb8' : '#ffad629e';
  for (let r of [2.4, 4.35, 4.56, 18.86, 19.17]) {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.strokeStyle = accent;
    c.lineWidth = 0.043;
    c.stroke();
  }
  for (let i = 0; i < 8; i++) {
    c.rotate(TAU / 8);
    line(
      [
        [0, 1.25],
        [0.64, 2.52],
        [0, 4.23],
        [-0.64, 2.52],
        [0, 1.25],
      ],
      accent,
      0.047,
    );
    line(
      [
        [-0.83, 3.8],
        [0, 3.08],
        [0.83, 3.8],
      ],
      accent,
      0.038,
    );
  }
  const formations = [spire(frost, false), spire(frost, false), spire(frost, true)],
    light = beacon(frost);
  function add(m, r, a, s, t) {
    const x = sin(a) * r,
      z = -cos(a) * r;
    props.push({ m, x, z, a, s, t });
    glow(c, x, z, s * 1.65, '#031022', 0.62);
    if (t === 'light') glow(c, x, z, 2.3, frost ? '#62faff' : '#ff6728', 0.5);
  }
  for (let i = 0; i < 42; i++) {
    const a = (TAU * i) / 42;
    if (i > 1 && i < 41) add(pick(formations), 21.55 + rand(), a, 0.55 + 0.75 * rand(), 'tree');
    let m = model();
    stone(m, 0, 0.18, 0, 4, 0.9 + rand(), 3.6, frost ? '#5394b0' : '#382737', 5);
    add(m, 22, a, 1, 'rock');
  }
  for (let i = 0; i < (frost ? 6 : 8); i++) {
    const a = ((i + 0.5) * TAU) / (frost ? 6 : 8);
    add(light, frost ? 7.2 : 8.6, a, 0.88, 'light');
    add(formations[i % 3], frost ? 14.4 : 15.9, a, frost ? 1.3 : 0.96, 'tree');
    add(light, 17.4, a + 0.26, 0.73, 'light');
  }
  if (!frost) for (let i = 0; i < 5; i++) add(formations[2], 11.32, (TAU * i) / 5 + 0.47, 0.74, 'tree');
}

// Squared world-space clip radius shared by the GPU and CPU floor passes.
// Riftfall uses the outer portion of the 60-unit transparent terrain texture.
export const floorRadiusSquared = () => (regionId === riftfall ? 29 ** 2 : 568.75);

function loadRegion(id) {
  if (regionId === id) return;
  regionId = id;
  props.length = 0;
  if (id === 0) buildArena();
  else if (id === riftfall) buildRiftfall(floor, props);
  else if (id === orrery) buildOrrery(floor, props);
  else if (id === finale) buildSkyvault(floor, props);
  else if (id === 3) buildGarden(floor, props);
  else buildWilds(id === 1);
  texture = new Uint32Array(floor.getContext('2d').getImageData(0, 0, 2400, 2400).data.buffer);
}

export { floor, loadRegion, props, regionId, texture };
