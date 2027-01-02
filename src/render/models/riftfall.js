import { TAU, sin, cos } from '../../core/math.js';
import { islands, islandRadius, ringRadii, coreRadius } from '../../game/riftfall.js';
import { slabsPerRing } from './crumbling-rim.js';
import { model, section, pillar, stone } from '../geometry.js';

// Decorative inlays use the original drawing coordinates. Scale them
// with the deck, but keep the arches aligned with the actual gate hitboxes.
const decorScale = islandRadius / 6.65;
const brass = '#bb763e',
  edge = '#ffe5a0',
  basalt = '#242145';
function base(color) {
  const m = model();
  pillar(m, 0, -4.4, 0, 3.8, islandRadius * 0.3, islandRadius - 0.12, basalt, 24);
  pillar(m, 0, -0.65, 0, 0.6, islandRadius - 0.15, islandRadius, brass, 48);
  pillar(m, 0, -0.47, 0, 0.34, islandRadius - 0.02, islandRadius + 0.01, '#30284c', 48);
  pillar(m, 0, -0.29, 0, 0.058, islandRadius + 0.02, islandRadius + 0.02, '!' + color, 48);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    pillar(
      m,
      (islandRadius - 1.15) * cos(a),
      -2.55 - 0.64 * cos(i * 4),
      (islandRadius - 1.15) * sin(a),
      2.28 + 0.64 * cos(i * 4),
      0.018,
      0.54,
      basalt,
      5,
    );
  }
  return m;
}
function arch(color) {
  const m = model();
  // Keep the pad with the arch so both vanish when its destination falls.
  pillar(m, 0, 0, 0, 0.022, 1.49, 1.49, '!' + color, 32);
  pillar(m, 0, 0.022, 0, 0.019, 1.42, 1.42, '#061325', 32);
  for (const s of [-1, 1]) {
    pillar(m, s * 1.16, 0, 0, 0.39, 0.32, 0.21, brass);
    pillar(m, s * 1.16, 0.38, 0, 1.03, 0.215, 0.127, basalt);
    pillar(m, s * 1.16, 1.41, 0, 0.18, 0.17, 0.19, edge);
    section(m, [s * 1.16, 1.59, 0], [s * 0.89, 2.24, 0], 0.19, 0.105, brass);
    section(m, [s * 0.89, 2.24, 0], [s * 0.12, 2.73, 0], 0.15, 0.01, edge);
    section(m, [s * 1.1, 1.5, 0], [s * 1.49, 2.09, 0], 0.13, 0.01, '!' + color);
  }
  stone(m, 0, 2.71, 0, 0.34, 0.65, 0.3, '!' + color, 4);
  return m;
}
function spire(color) {
  const m = model();
  pillar(m, 0, -1.7, 0, 3.9, 0.83, 0.28, basalt);
  pillar(m, 0, 2.15, 0, 0.17, 0.36, 0.41, brass);
  pillar(m, 0, 2.34, 0, 0.57, 0.37, 0.01, edge);
  stone(m, 0, 3.42, 0, 0.45, 0.95, 0.45, '!' + color, 5);
  return m;
}
export function buildRiftfall(floor, props) {
  const c = floor.getContext('2d');
  floor.width = floor.height = 2400;
  c.translate(1200, 1200);
  c.scale(40, 40);
  // The unpainted part of the texture is sky, with the depths of the rock
  // islands visible through it in both the GPU and software renderers.
  for (const [id, deck] of islands.entries()) {
    const { color, x, z } = deck;
    props.push({ m: base(color), t: 'isle', id, x, z, s: 1, a: 0 });
    c.save();
    c.translate(x, z);
    c.rotate(deck.yaw);
    const circle = (r, w, col) => {
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke();
    };
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, islandRadius);
    grad.addColorStop(0, '#434768');
    grad.addColorStop(0.7, '#24233f');
    grad.addColorStop(1, '#111936');
    circle(islandRadius - 0.04, 0.085, color);
    c.fillStyle = grad;
    c.fill();
    c.save();
    c.scale(decorScale, decorScale);
    c.save();
    for (let i = 0; i < 24; i++) {
      c.rotate(TAU / 24);
      c.fillStyle = i % 2 ? '#ffffff05' : '#090b1e33';
      c.strokeStyle = '#00071e88';
      c.lineWidth = 0.024;
      c.beginPath();
      c.arc(0, 0, 5.97, 0, TAU / 24);
      c.arc(0, 0, 2.26, TAU / 24, 0, true);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = color + '48';
      c.beginPath();
      c.moveTo(0, -1.35);
      c.lineTo(0.29, -3.69);
      c.lineTo(0, -(i % 2 ? 4.13 : 5.82));
      c.lineTo(-0.29, -3.69);
      c.closePath();
      c.stroke();
      c.fillStyle = color + '8a';
      c.fillRect(-0.045, -6.45, 0.09, 0.33);
    }
    c.restore();
    for (const rad of [0.83, 1.33, 1.43, 2.26, 3.7]) circle(rad, 0.036, color + '7c');
    for (let i = 0; i < 6; i++) {
      c.save();
      c.rotate((i * TAU) / 6);
      c.translate(0, 0.64);
      circle(0.64, 0.028, color + 'ab');
      c.restore();
    }
    c.restore();
    // The stone bands match the floor clip and the falling blocks. Leave
    // the star inlay and both gates inside the unbreakable circle.
    c.rotate(-deck.yaw);
    for (let j = 0; j < ringRadii.length - 1; j++) {
      const outer = ringRadii[j],
        inner = ringRadii[j + 1];
      const step = TAU / slabsPerRing;
      for (let i = 0; i < slabsPerRing; i++) {
        const a = (i - 0.5) * step;
        c.fillStyle = (i + j) % 2 ? '#202641' : '#2c2d4d';
        c.strokeStyle = '#090e23';
        c.lineWidth = 0.055;
        c.beginPath();
        c.arc(0, 0, outer, a, a + step);
        c.arc(0, 0, inner, a + step, a, true);
        c.closePath();
        c.fill();
        c.stroke();
        if (i % 4 === 0) {
          c.save();
          c.rotate(i * step);
          c.translate(0, (outer + inner) * 0.5);
          c.rotate(Math.PI / 4);
          const w = (outer - inner) * 0.3;
          c.fillStyle = color;
          c.fillRect(-w / 2, -w / 2, w, w);
          c.restore();
        }
      }
      circle(outer - 0.07, 0.043, j === 0 ? edge : color + '95');
    }
    circle(coreRadius - 0.08, 0.07, edge);
    circle(coreRadius - 0.22, 0.04, color);
    c.restore();
    for (const g of deck.gates) {
      const hue = islands[g.to].color;
      props.push({ m: arch(hue), t: 'portal', id, to: g.to, x: g.x, z: g.z, a: -deck.yaw, s: 1 });
    }
    for (const s of [-1, 1]) {
      props.push({
        m: spire(color),
        t: 'tree',
        id,
        ...deck.at(4.5 * s * decorScale, -4.84 * decorScale),
        s: 1,
        a: 0,
      });
      props.push({
        m: spire(color),
        t: 'tree',
        id,
        ...deck.at(6.14 * s * decorScale, 2.45 * decorScale),
        s: 0.68,
        a: 0,
      });
    }
  }
}
