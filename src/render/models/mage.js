import { dyes, itemOf } from '../../game/gear.js';
import { PI, cos, sin } from '../../core/math.js';
import { block, model, pillar, red, section, stone } from '../geometry.js';

const silk = '#274dc6',
  navy = '#151d55',
  edge = '#ffc560',
  ice = '!#67faff';

function wizard(worn = []) {
  const dye = (slot, base) => (worn[slot] ? dyes[itemOf(worn[slot]).aspect] : base);
  const fabric = (slot, base) =>
    worn[slot] ? ['#b33625', '#3584ca', '#217f68', '#bf7a2c'][itemOf(worn[slot]).aspect] : base;
  const m = model(),
    hem = 0.31;
  m.legs = [];
  const trim = (x, y, z, h, r, c) => pillar(m, x, y, z, h, r, r, c, 12);
  const rod = (a, b, r, t, c) => section(m, a, b, r, t, c, 7);
  for (let d of [-1, 1]) {
    const x = d * 0.165,
      leg = { d, start: m.p.length };
    rod([x, 0.76, 0], [x, 0.44, 0], 0.139, 0.107, fabric(8, '#262047'));
    leg.shin = m.p.length;
    rod([x, 0.44, 0], [x, 0.115, 0], 0.11, 0.087, fabric(8, '#38243d'));
    pillar(m, x, 0.205, 0, 0.065, 0.114, 0.112, dye(9, edge), 10);
    leg.foot = m.p.length;
    stone(m, x, 0.115, -0.047, 0.24, 0.21, 0.4, fabric(9, '#352136'), 9);
    pillar(m, x, 0.022, -0.055, 0.052, 0.122, 0.125, '#21152d', 10, 1.6);
    leg.end = m.p.length;
    m.legs.push(leg);
  }
  m.body = m.p.length;
  // Layered split robe, belt, back panel and star embroidery.
  pillar(m, 0, hem, 0.035, 0.65, 0.49, 0.263, navy, 20, 0.87);
  pillar(m, 0, hem + 0.09, 0.035, 0.6, 0.482, 0.27, fabric(4, silk), 20, 0.87);
  pillar(m, 0, hem + 0.08, 0.035, 0.046, 0.492, 0.48, dye(8, edge), 20, 0.87);
  pillar(m, 0, 0.91, 0, 0.54, 0.245, 0.37, fabric(4, silk), 10, 0.79);
  pillar(m, 0, 0.91, 0, 0.16, 0.297, 0.29, fabric(7, '#602a21'), 10);
  trim(0, 0.92, 0, 0.026, 0.307, dye(7, edge));
  trim(0, 1.053, 0, 0.02, 0.305, edge);
  for (let d of [-1, 1]) {
    rod([d * 0.155, 1, 0.23], [d * 0.228, hem + 0.105, 0.425], 0.016, 0.025, edge);
    stone(m, d * 0.27, 1, 0.151, 0.093, 0.11, 0.09, edge);
  }
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4,
      l = i % 2 ? 0.105 : 0.174;
    rod(
      [0, 0.69, 0.377],
      [sin(a) * l, 0.69 + l * cos(a), 0.377 - 0.25 * l * cos(a)],
      0.046,
      0.003,
      '!#ffd16a',
    );
  }
  stone(m, 0, 0.69, 0.402, 0.075, 0.105, 0.06, ice);
  for (let d of [-1, 1]) {
    let armStart = m.p.length;
    let arm = d > 0 ? -0.18 : -0.015;
    rod([d * 0.32, 1.37, 0], [d * 0.5, 1.05, arm], 0.167, 0.137, navy);
    rod(
      [d * 0.49, 1.05, arm],
      [d * 0.61, d > 0 ? 1.18 : 0.85, arm - 0.19],
      0.146,
      0.092,
      fabric(5, silk),
    );
    stone(m, d * 0.62, d > 0 ? 1.18 : 0.83, arm - 0.21, 0.17, 0.19, 0.2, dye(6, '#763f35'));
    if (d < 0 && worn[11]) {
      block(m, -0.68, 0.74, -0.37, 0.32, 0.38, 0.085, fabric(11, navy));
      block(m, -0.68, 0.77, -0.411, 0.29, 0.32, 0.019, edge);
      stone(m, -0.68, 0.936, -0.428, 0.128, 0.18, 0.036, '!' + dye(11, ice), 4);
    }
    m[d > 0 ? 'right' : 'left'] = [armStart, m.p.length];
    for (let i = 0; i < 2; i++) {
      let x = d * (0.42 - i * 0.046),
        y = 1.242 + i * 0.117;
      pillar(m, x, y, 0, 0.134, 0.21, 0.163, i ? dye(2, edge) : fabric(2, silk), 8, 1.14);
      pillar(m, x, y, 0, 0.035, 0.221, 0.209, edge, 8, 1.14);
    }
    stone(m, d * 0.4, 1.43, 0.167, 0.117, 0.13, 0.087, ice);
  }
  // Scarf, collar and wind-blown ends.
  pillar(m, 0, 1.436, 0, 0.14, 0.302, 0.266, fabric(3, red), 10);
  if (worn[1]) {
    for (const d of [-1, 1]) rod([d * 0.21, 1.43, -0.19], [0, 1.251, -0.31], 0.017, 0.017, edge);
    stone(m, 0, 1.246, -0.318, 0.134, 0.176, 0.085, '!' + dye(1, ice), 5);
  }
  m.scarf = m.p.length;
  for (let d of [0, 1]) {
    const at = (t) => [
      -0.14 - (0.51 + d * 0.19) * t,
      1.5 - (0.6 - 0.19 * d) * t + 0.06 * sin(5 * t),
      0.201 + 0.67 * t,
    ];
    for (let i = 0; i < 8; i++) {
      let f = i / 8;
      section(
        m,
        at(f),
        at(f + 0.125),
        0.09 - 0.054 * f,
        0.093 - 0.055 * (f + 0.125),
        i === 6 ? edge : d ? dye(3, '#fa4e2d') : fabric(3, '#c91b23'),
        7,
        0.33,
      );
    }
  }
  m.head = m.p.length;
  stone(m, 0, 1.698, -0.025, 0.47, 0.48, 0.455, '#231b40');
  for (let d of [-1, 1]) stone(m, d * 0.089, 1.669, -0.236, 0.079, 0.049, 0.033, ice);
  pillar(m, 0, 1.764, 0, 0.048, 0.61, 0.618, edge, 28);
  pillar(m, 0, 1.809, 0, 0.088, 0.62, 0.34, fabric(0, silk), 28);
  pillar(m, 0, 1.882, 0, 0.152, 0.35, 0.29, navy, 12);
  pillar(m, 0, 1.896, 0, 0.057, 0.355, 0.331, dye(0, edge), 12);
  rod([0, 2, 0], [0.055, 2.287, 0.039], 0.3, 0.185, fabric(0, silk));
  rod([0.055, 2.275, 0.039], [-0.107, 2.51, 0.068], 0.19, 0.084, fabric(0, silk));
  rod([-0.107, 2.51, 0.068], [-0.32, 2.485, 0.084], 0.09, 0.004, edge);
  stone(m, 0, 1.956, 0.321, 0.122, 0.153, 0.095, ice, 5);
  // Crescent staff with a hovering crystal.
  m.staff = m.p.length;
  let h = 0,
    x = 0.713;
  rod([0.56, 0.078 + h, -0.4], [x, 1.88 + h, -0.389], 0.039, 0.046, fabric(10, '#925531'));
  rod([0.615, 0.67 + h, -0.4], [0.65, 1.03 + h, -0.389], 0.052, 0.049, edge);
  rod([x, 1.64 + h, -0.389], [x, 1.87 + h, -0.389], 0.084, 0.062, edge);
  for (let d of [-1, 1]) {
    let t = [x + d * 0.16, 1.99 + h, -0.39];
    rod([x, 1.8 + h, -0.39], t, 0.045, 0.035, edge);
    rod(t, [x + d * 0.154, 2.18 + h, -0.39], 0.035, 0.004, edge);
  }
  pillar(m, x, 1.907 + h, -0.39, 0.18, 0.004, 0.105, worn[10] ? '!' + dye(10, ice) : '!#299eff', 5);
  pillar(m, x, 2.087 + h, -0.39, 0.192, 0.105, 0.004, worn[10] ? dye(10, ice) : ice, 5);
  return m;
}
const idleMage = wizard();

let lastKey = '',
  lastModel = idleMage;
function dressedMage(worn) {
  const key = worn.join(',');
  if (key !== lastKey) {
    lastModel = worn.some(Boolean) ? wizard(worn) : idleMage;
    lastKey = key;
  }
  return lastModel;
}
export { idleMage, dressedMage };
