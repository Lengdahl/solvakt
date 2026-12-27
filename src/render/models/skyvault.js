import { TAU, sin, cos } from '../../core/math.js';
import { model, pillar, section } from '../geometry.js';

export function buildSkyvault(floor, props) {
  const c = floor.getContext('2d');
  floor.width = floor.height = 2400;
  c.translate(1200, 1200);
  c.scale(40, 40);
  c.fillStyle = '#14162c';
  c.fillRect(-30, -30, 60, 60);
  const hues = ['#ff7137', '#41ebab', '#65cdff'];
  // Inlaid brass on a dark, open floor keeps the encounter markers legible.
  for (let j = 0; j < 6; j++) {
    const r = (19 * j) / 6;
    for (let i = 0; i < 36; i++) {
      const a = (TAU * (i + j * 0.5)) / 36;
      c.beginPath();
      c.arc(0, 0, r + 3.13, a, a + TAU / 36 - 0.003);
      c.arc(0, 0, r, a + TAU / 36 - 0.003, a, true);
      c.closePath();
      c.fillStyle = ['#243258', '#202e52', '#21294c'][(i + j) % 3];
      c.fill();
    }
  }
  for (const r of [2.4, 2.55, 6.32, 12.65, 18.55, 19]) {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.strokeStyle = '#c3975c';
    c.lineWidth = r > 18 ? 0.085 : 0.032;
    c.stroke();
  }
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24;
    c.save();
    c.rotate(a);
    const color = hues[Math.floor(i / 8)];
    c.beginPath();
    c.moveTo(0, 2.55);
    c.lineTo(0.55, 4);
    c.lineTo(0, i % 2 ? 6.26 : 9.4);
    c.lineTo(-0.55, 4);
    c.closePath();
    c.strokeStyle = color + '77';
    c.lineWidth = 0.047;
    c.stroke();
    c.fillStyle = color;
    c.fillRect(-0.26, 18.62, 0.52, 0.3);
    c.restore();
    const m = model();
    pillar(m, 0, -0.3, 0, 0.9, 1.12, 0.8, '#393861', 8);
    pillar(m, 0, 0.6, 0, 0.17, 0.81, 0.82, '#e1a158');
    const height = i % 2 ? 3.9 : 1.35;
    pillar(m, 0, 0.77, 0, height, 0.73, 0.36, '#1a2543', 6);
    pillar(m, 0, height + 0.77, 0, 0.23, 0.45, 0.6, '#edb75a');
    section(m, [0, height + 1.25, 0], [0, height + 1.8, 0], 0.01, 0.36, '!' + color, 5);
    pillar(m, 0, height + 1.8, 0, 0.91, 0.36, 0.01, '!' + color, 5);
    props.push({ m, t: 'tree', x: 20.9 * sin(a), z: 20.9 * cos(a), a, s: 1 });
  }
}
