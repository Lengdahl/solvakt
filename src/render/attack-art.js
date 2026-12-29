// Floor art is painted in meters. Local +Y on the canvas is the direction
// of travel, so a lane, its artwork and its collision share one transform.
import { PI, TAU, sin, cos, clamp } from '../core/math.js';

const fire = ['#7f1126', '#fa3d19', '#ffb538', '#fff3b3'];
const ice = ['#152d83', '#1767ec', '#4dedff', '#eaffff'];
const briar = ['#092d44', '#068462', '#39ef9a', '#dbffa2'];
const orchid = ['#431646', '#ae207b', '#fa6ca6', '#fff0e2'];
const moon = ['#290e62', '#8230da', '#cf82ff', '#ffeaff'];
const brass = ['#793015', '#e96e0f', '#ffc340', '#fffac2'];

export function palette(name) {
  switch (name) {
    case 'Ice Talons':
    case 'Hoarfrost':
    case 'Shatter':
    case 'Eye of Winter':
    case 'Icebreak':
      return ice;
    case 'Briar Cage':
    case 'Briar Cross':
      return briar;
    case 'Thorn Waltz':
    case 'Prism Rush':
      return orchid;
    case 'Royal Bloom':
    case 'Moon Snare':
      return moon;
    case 'Bronze Chime':
      return brass;
    default:
      return fire;
  }
}

function stroke(g, color, size) {
  g.strokeStyle = color;
  g.lineWidth = size;
  g.stroke();
}
function circle(g, r, color, size) {
  if (r <= 0) return;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  stroke(g, color, size);
}
function enamel(g, colors, size) {
  stroke(g, colors[0] + 'b0', size * 3.1);
  stroke(g, colors[2], size * 1.65);
  stroke(g, colors[3], size * 0.64);
}

// Folded, pointed petals. The two halves catch different amounts of light.
function leaf(g, x, y, dx, dy, w, colors) {
  const scale = w / Math.hypot(dx, dy);
  for (const side of [-1, 1]) {
    const a = side * scale;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dx * 0.42 + dy * a, y + dy * 0.42 - dx * a, x + dx, y + dy);
    g.closePath();
    g.fillStyle = side < 0 ? colors[1] : colors[2];
    g.fill();
  }
}
function flower(g, r, colors, turn) {
  g.save();
  g.rotate(turn);
  for (let i = 0; i < 6; i++) {
    g.rotate(TAU / 6);
    leaf(g, 0, r * 0.08, 0, r * 0.86, r * 0.38, colors);
    leaf(g, 0, r * 0.12, r * 0.29, r * 0.4, r * 0.13, orchid);
  }
  circle(g, r * 0.18, colors[3], r * 0.08);
  circle(g, r * 0.05, '#fff8a5', r * 0.09);
  g.restore();
}
function flake(g, r, turn) {
  g.save();
  g.rotate(turn);
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    g.rotate(TAU / 6);
    g.moveTo(0, 0);
    g.lineTo(0, r);
    for (const s of [-1, 1]) {
      g.moveTo(0, r * 0.63);
      g.lineTo(s * 0.19 * r, r * 0.8);
      g.moveTo(0, r * 0.45);
      g.lineTo(s * 0.25 * r, r * 0.29);
      g.lineTo(0, r * 0.12);
    }
  }
  enamel(g, ice, clamp(r * 0.052, 0.047, 0.12));
  g.restore();
}

// Branches grow in pairs from opposite sides, leaving the full silhouette
// clear as a warning even before the central thorns come up.
function vines(g, width, length, p, t, colors) {
  const pink = colors === orchid;
  const count = Math.ceil(length / 2.5);
  const step = length / count;
  for (const side of [-1, 1]) {
    const x = (d) => side * width * (0.49 + 0.32 * sin((PI * d) / step + t * 1.85));
    g.beginPath();
    for (let i = 0; i <= count * 8; i++) {
      const d = (length * i) / (count * 8);
      g.lineTo(x(d), d);
    }
    stroke(g, colors[0], 0.23);
    stroke(g, colors[1], 0.165);
    stroke(g, colors[2], 0.062);
    for (let i = 0; i < count * 2; i++) {
      const d = ((i + 0.45) * step) / 2;
      const f = clamp(1.7 * p - 0.7 * Math.abs((2 * d) / length - 1), 0, 1);
      const tip = side * (i % 2 ? 1 : -1) * (0.18 + 0.28 * f);
      leaf(g, x(d), d, tip, side * (0.33 + 0.31 * f), 0.22, colors);
      if (pink && i % 4 === 1) {
        g.save();
        g.translate(x(d), d);
        flower(g, 0.22 + f * 0.23, orchid, t * 0.75);
        g.restore();
      }
    }
  }
}

function talons(g, width, length, t) {
  // A break in the middle of each spear forms the ice bird's three claws.
  for (let d = ((t * 2) % 3) - 3; d < length; d += 3) {
    for (const s of [-1, 0, 1]) {
      const x = s * width * 0.55;
      const tip = d + (s ? 1.55 : 2.31);
      leaf(g, x, d, -x * 0.6, tip - d, s ? 0.24 : 0.31, ice);
      g.beginPath();
      g.moveTo(x, d + 0.25);
      g.lineTo(x * 0.4, tip);
      stroke(g, ice[3], 0.043);
    }
  }
}

function pinions(g, width, length, t, colors) {
  for (let d = ((t * 4.4) % 2.9) - 2.9; d < length; d += 2.9) {
    for (let side of [-1, 1]) {
      const x = side * width * 0.87;
      g.beginPath();
      g.moveTo(0, d + 2.55);
      g.quadraticCurveTo(x * 0.53, d + 1.43, x, d + 0.88);
      g.quadraticCurveTo(x * 0.23, d + 1.33, 0, d + 1.8);
      g.fillStyle = colors[2];
      g.fill();
      for (let j = 0; j < 3; j++)
        leaf(g, 0, d + 1.72 - j * 0.34, x * (0.92 - j * 0.21), -0.78, 0.21, colors);
    }
    g.beginPath();
    g.moveTo(0, d + 0.8);
    g.lineTo(0, d + 2.46);
    stroke(g, colors[3], 0.08);
  }
}

function fissure(g, x, y, dx, dy, seed, colors) {
  g.beginPath();
  g.moveTo(x, y);
  for (let i = 1; i <= 8; i++) {
    const u = i / 8,
      k = sin(i * 4.79 + seed) * 0.076 * sin(PI * u);
    const a = x + dx * u + dy * k,
      b = y + dy * u - dx * k;
    g.lineTo(a, b);
    if (i === 3 || i === 6) {
      const f = i === 3 ? 0.105 : -0.105;
      g.lineTo(a + dx * 0.066 + dy * f, b + dy * 0.066 - dx * f);
      g.lineTo(a + dx * 0.12 + dy * f * 0.9, b + dy * 0.12 - dx * f * 0.9);
      g.moveTo(a, b);
    }
  }
  stroke(g, colors[0], 0.26);
  stroke(g, colors[1], 0.155);
  stroke(g, colors[2], 0.065);
}

function lane(g, z, c, progress, colors) {
  const w = z.width,
    len = z.length,
    t = c.time;
  const start = z.charge ? Math.max(0, len * clamp((t - z.at) / z.duration, 0, 1) - w) : 0;
  if (len <= start) return;
  g.beginPath();
  g.rect(-w, start, 2 * w, len - start);
  g.clip();
  const wash = g.createLinearGradient(-w, 0, w, 0);
  for (const stop of [0, 0.5, 1])
    wash.addColorStop(stop, stop === 0.5 ? colors[0] + '99' : colors[1] + 'ce');
  g.fillStyle = wash;
  g.fillRect(-w, start, 2 * w, len - start);
  if (colors === ice) talons(g, w, len, t);
  else if (!z.charge) vines(g, w, len, progress, t, colors);
  else if (c.name === 'Scorched Earth') {
    for (let d = 0; d < len; d += 2.35) {
      fissure(g, 0, d, 0, 2.4, d, fire);
      for (const s of [-1, 1]) fissure(g, 0, d + 0.3, s * w, 1.56, d, fire);
    }
  } else pinions(g, w, len, t, colors);

  // The travelling front brightens as the hit approaches. Keep the edges
  // continuous and narrow, including at the short ends of a charge.
  const flash = g.createLinearGradient(0, 0, 0, len);
  const u = progress;
  flash.addColorStop(0, colors[2] + '00');
  flash.addColorStop(Math.max(0, u - 0.22), colors[2] + '00');
  flash.addColorStop(u, colors[3] + '8a');
  flash.addColorStop(Math.min(1, u + 0.22), colors[2] + '00');
  flash.addColorStop(1, colors[2] + '00');
  g.fillStyle = flash;
  g.fillRect(-w, start, 2 * w, len - start);
  g.beginPath();
  g.rect(-w, start, w * 2, len - start);
  stroke(g, colors[2] + '42', 0.37);
  stroke(g, colors[2], 0.235);
  if (progress > 0.78) stroke(g, colors[3], 0.115);
  // Teeth, buds and burning sparks break up the sides.
  for (const s of [-1, 1])
    for (let i = 0; i < len; i += 0.76) {
      const q = 0.6 + 0.35 * sin(i * 5 + s + t * 4);
      leaf(g, w * s, i, -s * (0.12 + q * 0.17), 0.36, 0.1, colors);
    }
}

function cone(g, z, c, p, colors) {
  const r = z.r;
  g.beginPath();
  g.moveTo(0, 0);
  g.arc(0, 0, r, PI / 2 - z.half, PI / 2 + z.half);
  g.closePath();
  g.clip();
  const wash = g.createRadialGradient(0, 0, 0, 0, 0, r);
  wash.addColorStop(0, '#ffb23bba');
  wash.addColorStop(0.64, '#dc381884');
  wash.addColorStop(1, '#ff4a0cca');
  g.fillStyle = wash;
  g.fill();
  stroke(g, colors[2], 0.235);
  if (c.name === 'Iron Club') {
    for (let i = -3; i <= 3; i++) {
      const a = (i * z.half) / 3.5;
      fissure(g, 0, 0, r * sin(a), r * cos(a), i, fire);
    }
  } else {
    for (let i = -3; i <= 3; i++) {
      const a = (i * z.half) / 3.7;
      const d = r * (0.36 + 0.44 * ((c.time * 1.33 + 0.34 * i + 2) % 1));
      leaf(g, 0, 0, d * sin(a), d * cos(a), 0.18 + d * 0.06, fire);
    }
  }
  circle(g, r * p, colors[3], 0.09);
}

// Continuous wave crests and annular ice fields keep the eye transparent.
function band(g, z, c, p, colors) {
  const r = z.r,
    inner = z.inner,
    t = c.time;
  const center = (r + inner) * 0.5;
  const wash = g.createRadialGradient(0, 0, inner, 0, 0, r);
  wash.addColorStop(0, colors[2] + 'ed');
  wash.addColorStop(0.48, colors[1] + '9e');
  wash.addColorStop(1, colors[2] + 'ef');
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.moveTo(inner, 0);
  g.arc(0, 0, inner, 0, TAU, true);
  g.fillStyle = wash;
  g.fill('evenodd');
  g.clip('evenodd');
  const count = z.from == null ? Math.round(center * 3.35) : 24;
  const width = clamp(center / 6, 0.14, 1);
  g.rotate(t * (colors === moon ? -0.48 : 0.4));
  for (let i = 0; i < count; i++) {
    g.rotate(TAU / count);
    if (z.from == null) {
      leaf(g, 0, r, 0.28, -(r - inner) * (0.58 + 0.23 * cos(i * PI)), 0.72, ice);
      leaf(g, 0, inner, -0.26, (r - inner) * 0.32, 0.42, ice);
    } else {
      const d = (r - inner) * 0.37;
      if (colors === moon) {
        g.beginPath();
        g.moveTo(-0.55 * width, center);
        g.quadraticCurveTo(0, center - d * 1.9, 0.55 * width, center);
        g.quadraticCurveTo(0, center - d * 0.35, -0.55 * width, center);
        g.fillStyle = colors[3];
        g.fill();
      } else {
        leaf(g, 0, center - d, 0, d * 2, 0.36 * width, colors);
        g.beginPath();
        g.arc(0, center, 0.135 * width, 0, TAU);
        g.fillStyle = colors[3];
        g.fill();
      }
    }
  }
  circle(g, r, colors[3], 0.15);
  circle(g, inner, colors[3], 0.15);
  if (z.from == null) circle(g, inner + (r - inner) * p, colors[3], 0.07);
}

function disc(g, z, c, p, colors) {
  const r = z.r;
  const wash = g.createRadialGradient(0, 0, 0, 0, 0, r);
  wash.addColorStop(0, colors[2] + 'ae');
  wash.addColorStop(0.62, colors[0] + '90');
  wash.addColorStop(1, colors[1] + 'c9');
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fillStyle = wash;
  g.fill();
  if (colors === ice) flake(g, r * 0.83, 0.2 + c.time * 0.38);
  else if (colors === moon) flower(g, r * (0.61 + 0.28 * p), colors, c.time * 0.86);
  else if (z.leap) {
    for (let i = 0; i < 9; i++) {
      const a = (TAU * i) / 9;
      fissure(g, 0, 0, r * 0.96 * cos(a), r * 0.96 * sin(a), i, colors);
    }
  } else {
    g.save();
    g.rotate(-c.time * 2.35);
    g.scale(r, r);
    for (let i = 0; i < 3; i++) {
      g.rotate(TAU / 3);
      g.beginPath();
      g.moveTo(-0.05, 0.08);
      g.bezierCurveTo(0.75, 0.11, 0.86, -0.13, 0.53, -0.68);
      g.quadraticCurveTo(0.59, -0.41, 0.4, -0.33);
      g.lineTo(0.41, -0.49);
      g.quadraticCurveTo(0.21, -0.12, -0.05, 0.08);
      g.fillStyle = fire[1];
      g.fill();
      g.beginPath();
      g.moveTo(0.04, 0.04);
      g.quadraticCurveTo(0.42, 0.01, 0.58, -0.34);
      g.quadraticCurveTo(0.6, -0.05, 0.04, 0.04);
      g.fillStyle = fire[2];
      g.fill();
      leaf(g, 0.55, 0.09, 0.26, -0.21, 0.074, fire);
    }
    g.restore();
  }
  circle(g, r, colors[2], 0.12);
  circle(g, r * 0.93, colors[2] + 'aa', 0.034);
  circle(g, p * r, colors[3], 0.062);
  if (p > 0.82) circle(g, r, colors[3], 0.045);
}

export function paintZone(g, { zone: z, cast: c, progress, alpha }) {
  const colors = palette(c.name);
  g.save();
  g.translate(z.x, z.z);
  g.rotate(-(z.angle || 0));
  g.globalAlpha = alpha;
  if (z.length != null) lane(g, z, c, progress, colors);
  else if (z.half) cone(g, z, c, progress, colors);
  else if (z.inner > 0 || z.from != null) band(g, z, c, progress, colors);
  else disc(g, z, c, progress, colors);
  g.restore();
}
