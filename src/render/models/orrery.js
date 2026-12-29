import { TAU, sin, cos } from '../../core/math.js';
import { hubRadius } from '../../game/keeper.js';
import { model, pillar, section } from '../geometry.js';

export function buildOrrery(floor, props) {
  const c = floor.getContext('2d');
  floor.width = floor.height = 2400;
  c.translate(1200, 1200);
  c.scale(40, 40);
  c.fillStyle = '#0a122d';
  c.fillRect(-30, -30, 60, 60);
  const glow = c.createRadialGradient(0, 0, 1, 0, 0, 19);
  glow.addColorStop(0, '#386074');
  glow.addColorStop(0.52, '#17294a');
  glow.addColorStop(1, '#251d44');
  c.beginPath();
  c.arc(0, 0, 19, 0, TAU);
  c.fillStyle = glow;
  c.fill();
  const brass = '#bf9358',
    ice = '#5fbfc4';
  function orbit(x, y, r, width, color) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  for (let i = 0; i < 12; i++) {
    c.save();
    c.rotate((i * TAU) / 12);
    orbit(0, -6, 5.98, 0.025, '#82e5ee58');
    c.fillStyle = '#628da731';
    c.fillRect(-0.023, -18, 0.046, 16);
    c.beginPath();
    c.moveTo(-0.6, -4);
    c.lineTo(0, -9.6);
    c.lineTo(0.6, -4);
    c.lineTo(0, -2.36);
    c.closePath();
    c.fillStyle = '#68b8bb22';
    c.fill();
    c.strokeStyle = '#c1a07677';
    c.stroke();
    c.fillStyle = i % 3 ? '#d8b27e' : '#ffedb2';
    c.font = 'bold 1.65px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i], 0, -14.5);
    c.restore();
    // A ring of twelve floating, split hour markers beyond the playable rim.
    const a = (i * TAU) / 12,
      m = model();
    const h = i % 3 ? 2.45 : 4.2;
    pillar(m, 0, -0.8, 0, h, 0.96, 0.46, '#282449', 8);
    pillar(m, 0, h - 0.8, 0, 0.16, 0.6, 0.6, brass, 8);
    for (const s of [-1, 1]) {
      section(m, [0, h - 0.66, 0], [0.67 * s, h + 0.3, 0], 0.18, 0.124, '#db953b');
      section(m, [0.67 * s, h + 0.3, 0], [0.4 * s, h + 1.52, 0], 0.135, 0.002, '#ffdb8c');
    }
    pillar(m, 0, h - 0.19, 0, 0.56, 0.01, 0.295, '!#48ceee', 5);
    pillar(m, 0, h + 0.37, 0, 0.73, 0.295, 0.01, '!#a2fff5', 5);
    props.push({ m, t: 'tree', x: 21 * sin(a), z: 21 * cos(a), a, s: 1 });
  }
  for (let i = 0; i < 120; i++) {
    const major = i % 10 === 0,
      minor = i % 2;
    c.fillStyle = major ? '#ffcd76' : minor ? '#53768f' : ice;
    const w = major ? 0.18 : 0.06;
    c.fillRect(-w / 2, -18.54, w, major ? 1.54 : minor ? 0.36 : 0.87);
    c.rotate(TAU / 120);
  }
  for (const r of [3.98, 4.14, 9.65, 11.98, 12.31, 13.34, 16.58, 16.68, 18.55, 19, 19.5, 21]) {
    orbit(0, 0, r, r === 19 ? 0.145 : 0.043, r === 19 ? '#ffe091' : r > 13 ? brass : '#7dbaba88');
  }
  // Bake the hub into the floor so it stays behind characters in both renderers.
  orbit(0, 0, hubRadius, 0.13, '#ff624a');
  c.fillStyle = '#ca263e66';
  c.fill();
  orbit(0, 0, hubRadius - 0.18, 0.035, '#ffab6d');
}
