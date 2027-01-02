import { armor } from './vanguard.js';
import { outfit } from './ranger.js';
import { deathCowl, boneFocus, hollowScythe, skull } from './undead.js';
import { headdress } from './aspects.js';
import { cloak, coronet, focus, gauntlet, pauldrons, vestments } from './regalia.js';
import { itemDye, classItem } from '../../game/gear.js';
import { PI, cos, sin } from '../../core/math.js';
import { model, pillar, red, section, stone } from '../geometry.js';

function wizard(worn = [], hero = 'mage') {
  const necro = hero !== 'mage' && hero !== 'ranger' && hero !== 'vanguard';
  const silk = necro
      ? hero === 'necromancer'
        ? '#243e68'
        : hero === 'gravecaller'
          ? '#155652'
          : '#63315e'
      : '#274dc6',
    navy = necro ? '#170f32' : '#151d55',
    edge = necro ? '#ded2b2' : '#ffc560',
    ice = necro
      ? hero === 'necromancer'
        ? '!#99ddff'
        : hero === 'gravecaller'
          ? '!#5cffd8'
          : '!#e790ff'
      : '!#67faff';
  const items = worn.map((id) => classItem(id, necro));
  const [weapon, hat, shoulders, chest, cape, hands] = items;
  const dye = (slot, base) => (items[slot] ? itemDye(items[slot]) : base);
  const glow = (slot) => (items[slot] ? '!' + itemDye(items[slot]) : ice);
  const fabric = (slot, base) => {
    const item = items[slot];
    if (!item) return base;
    if (necro)
      return item.minionPower ? '#10443f' : { 0: '#5d1830', 3: '#503044', 4: '#402262' }[item.aspect];
    return (
      item.tier >= 2
        ? ['#8d1733', '#203da2', '#165049', '#873047']
        : ['#b33625', '#3584ca', '#217f68', '#bf7a2c']
    )[item.aspect];
  };
  const m = model(),
    hem = 0.31;
  m.regal = hat?.tier === 3 || weapon?.tier >= 2 || cape?.tier === 3;
  if (necro) {
    m.staffLight = dye(0, ice.slice(1));
    m.radiance =
      hero === 'necromancer'
        ? [0.36, 0.71, 1]
        : hero === 'gravecaller'
          ? [0.15, 1, 0.65]
          : [0.85, 0.23, 1];
  }
  m.legs = [];
  const trim = (x, y, z, h, r, c) => pillar(m, x, y, z, h, r, r, c, 12);
  const rod = (a, b, r, t, c) => section(m, a, b, r, t, c, 7);
  for (let d of [-1, 1]) {
    const x = d * 0.165,
      leg = { d, start: m.p.length };
    rod([x, 0.76, 0], [x, 0.44, 0], 0.139, 0.107, '#262047');
    leg.shin = m.p.length;
    rod([x, 0.44, 0], [x, 0.115, 0], 0.11, 0.087, '#38243d');
    pillar(m, x, 0.205, 0, 0.065, 0.114, 0.112, edge, 10);
    leg.foot = m.p.length;
    stone(m, x, 0.115, -0.047, 0.24, 0.21, 0.4, '#352136', 9);
    pillar(m, x, 0.022, -0.055, 0.052, 0.122, 0.125, '#21152d', 10, 1.6);
    leg.end = m.p.length;
    m.legs.push(leg);
  }
  m.body = m.p.length;
  if (hero === 'vanguard') return armor(m, items);
  if (hero === 'ranger') return outfit(m, items);
  // Layered split robe, belt, back panel and star embroidery.
  pillar(m, 0, hem, 0.035, 0.65, 0.49, 0.263, navy, 20, 0.87);
  pillar(m, 0, hem + 0.09, 0.035, 0.6, 0.482, 0.27, fabric(3, silk), 20, 0.87);
  pillar(m, 0, hem + 0.08, 0.035, 0.046, 0.492, 0.48, edge, 20, 0.87);
  pillar(m, 0, 0.91, 0, 0.54, 0.245, 0.37, fabric(3, silk), 10, 0.79);
  pillar(m, 0, 0.91, 0, 0.16, 0.297, 0.29, '#602a21', 10);
  trim(0, 0.92, 0, 0.026, 0.307, edge);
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
      necro ? ice : '!#ffd16a',
    );
  }
  stone(m, 0, 0.69, 0.402, 0.075, 0.105, 0.06, ice);
  if (necro && chest) {
    for (const d of [-1, 1])
      for (let i = 0; i < 3 + chest.tier; i++) {
        rod(
          [0, 1.43 - i * 0.069, -0.29],
          [d * (0.33 - 0.013 * i), 1.34 - i * 0.064, -0.13],
          0.036,
          0.016,
          edge,
        );
      }
    skull(m, 0, 0.98, -0.297, 0.41, glow(3), -1);
  } else if (chest) vestments(m, chest);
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
    stone(m, d * 0.62, d > 0 ? 1.18 : 0.83, arm - 0.21, 0.17, 0.19, 0.2, dye(5, '#763f35'));
    if (necro && hands) {
      const y = d > 0 ? 1.18 : 0.83;
      for (let i = 0; i < 2 + hands.tier; i++) {
        const x = d * (0.57 + i * 0.034);
        rod(
          [x, y + 0.055, arm - 0.275],
          [x + d * 0.04, y - 0.14, arm - 0.33],
          0.034,
          0.003,
          i % 2 ? edge : glow(5),
        );
      }
    } else if (hands) gauntlet(m, hands, d, arm);
    m[d > 0 ? 'right' : 'left'] = [armStart, m.p.length];
    for (let i = 0; i < 2; i++) {
      let x = d * (0.42 - i * 0.046),
        y = 1.242 + i * 0.117;
      pillar(m, x, y, 0, 0.134, 0.21, 0.163, i ? dye(2, edge) : fabric(2, silk), 8, 1.14);
      pillar(m, x, y, 0, 0.035, 0.221, 0.209, edge, 8, 1.14);
    }
    stone(m, d * 0.4, 1.43, 0.167, 0.117, 0.13, 0.087, ice);
    if (necro) {
      rod([d * 0.446, 1.37, 0.13], [d * 0.615, 1.673, 0.168], 0.098, 0.004, edge);
      rod([d * 0.533, 1.29, 0.109], [d * 0.75, 1.51, 0.192], 0.076, 0.003, ice);
    }
    if (necro && shoulders) {
      skull(m, d * 0.49, 1.395, -0.13, 0.58, glow(2), -1);
      for (let i = 0; i <= shoulders.tier; i++)
        rod(
          [d * 0.52, 1.39, 0.12 - i * 0.066],
          [d * (0.82 - 0.04 * i), 1.55 + i * 0.064, 0.14 - i * 0.075],
          0.07,
          0.002,
          i % 2 ? glow(2) : edge,
        );
    } else if (shoulders) pauldrons(m, shoulders, d);
  }
  // Scarf, collar and wind-blown ends.
  pillar(m, 0, 1.436, 0, 0.14, 0.302, 0.266, fabric(4, necro ? navy : red), 10);
  m.scarf = m.p.length;
  if (cape) cloak(m, cape, fabric(4, necro ? navy : red));
  else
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
          i === 6
            ? edge
            : d
              ? dye(4, necro ? '#8639a7' : '#fa4e2d')
              : fabric(4, necro ? navy : '#c91b23'),
          7,
          0.33,
        );
      }
    }
  if (necro && cape) {
    skull(m, 0, 1.125, 0.48, 0.76, glow(4));
    for (let i = -1 - cape.tier; i <= 1 + cape.tier; i++) {
      const x = i * 0.14;
      rod([x, 0.58, 0.7], [x, 0.13 + Math.abs(i) * 0.055, 0.91], 0.075, 0.005, i % 2 ? glow(4) : navy);
    }
  }
  m.head = m.p.length;
  stone(m, 0, 1.698, -0.025, 0.47, 0.48, 0.455, '#231b40');
  for (let d of [-1, 1])
    stone(m, d * 0.089, 1.669, -0.236, 0.079, 0.049, 0.033, hat?.tier >= 2 ? '!' + itemDye(hat) : ice);
  if (necro) deathCowl(m, dye(1, edge), glow(1), fabric(1, navy), hat?.tier, hero);
  else if (hat?.tier >= 2) headdress(m, hat);
  else {
    pillar(m, 0, 1.764, 0, 0.048, 0.61, 0.618, edge, 28);
    pillar(m, 0, 1.809, 0, 0.088, 0.62, 0.34, fabric(1, silk), 28);
    pillar(m, 0, 1.882, 0, 0.152, 0.35, 0.29, navy, 12);
    pillar(m, 0, 1.896, 0, 0.057, 0.355, 0.331, dye(1, edge), 12);
    rod([0, 2, 0], [0.055, 2.287, 0.039], 0.3, 0.185, fabric(1, silk));
    rod([0.055, 2.275, 0.039], [-0.107, 2.51, 0.068], 0.19, 0.084, fabric(1, silk));
    rod([-0.107, 2.51, 0.068], [-0.32, 2.485, 0.084], 0.09, 0.004, edge);
    stone(m, 0, 1.956, 0.321, 0.122, 0.153, 0.095, ice, 5);
    if (hat) coronet(m, hat);
  }
  if (necro && hat)
    for (let i = -1 - hat.tier; i <= 1 + hat.tier; i++) {
      const a = i * 0.31;
      rod(
        [0.31 * sin(a), 1.95, -0.31 * cos(a)],
        [0.42 * sin(a), 2.37 - 0.04 * Math.abs(i), -0.36 * cos(a)],
        0.052,
        0.003,
        i % 2 ? edge : glow(1),
      );
    }
  // Crescent staff with a hovering crystal.
  m.staff = m.p.length;
  let h = 0,
    x = 0.713;
  rod([0.56, 0.078 + h, -0.4], [x, 1.88 + h, -0.389], 0.039, 0.046, fabric(0, '#925531'));
  rod([0.615, 0.67 + h, -0.4], [0.65, 1.03 + h, -0.389], 0.052, 0.049, edge);
  rod([x, 1.64 + h, -0.389], [x, 1.87 + h, -0.389], 0.084, 0.062, edge);
  if (necro && weapon) hollowScythe(m, x, glow(0), weapon.tier);
  else if (necro) boneFocus(m, x, ice);
  else {
    for (let d of [-1, 1]) {
      let t = [x + d * 0.16, 1.99 + h, -0.39];
      rod([x, 1.8 + h, -0.39], t, 0.045, 0.035, edge);
      rod(t, [x + d * 0.154, 2.18 + h, -0.39], 0.035, 0.004, edge);
    }
    pillar(m, x, 1.907 + h, -0.39, 0.18, 0.004, 0.105, worn[0] ? '!' + dye(0, ice) : '!#299eff', 5);
    pillar(m, x, 2.087 + h, -0.39, 0.192, 0.105, 0.004, worn[0] ? dye(0, ice) : ice, 5);
  }
  if (weapon && !necro) focus(m, weapon, x);
  return m;
}
const idleMage = wizard();

let lastKey = '',
  lastModel = idleMage;
function dressedMage(worn, hero = 'mage') {
  const key = hero + ':' + worn.join(',');
  if (key !== lastKey) {
    lastModel = hero !== 'mage' || worn.some(Boolean) ? wizard(worn, hero) : idleMage;
    lastKey = key;
  }
  return lastModel;
}
export { idleMage, dressedMage };
