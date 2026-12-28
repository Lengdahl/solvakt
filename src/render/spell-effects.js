import { shadow } from '../game/classes.js';
import { meteorCore } from '../game/balance.js';
import { PI, TAU, clamp, cos, hyp, sin } from '../core/math.js';
import { spellColors } from '../game/constants.js';
import { mesh, point } from './drawing.js';
import { model, section } from './geometry.js';
import { quality } from './graphics.js';
import {
  aura,
  facet,
  shatter,
  arcRing,
  boltTrail,
  flare,
  fragments,
  ripplingHalo,
  strand,
  sweep,
} from './particles.js';
import { RW, circ, ctx, glow, project } from './viewport.js';

// Spell poses and effects share the combat clock so they pause with the game.

const spike = model();
section(spike, [0, 0, 0], [0, 0.24, 0], 0.098, 0.18, '#2ba5f7', 5);
section(spike, [0, 0.24, 0], [0, 1, 0.215], 0.18, 0.003, '#a1faff', 5);
section(spike, [0.035, 0.25, 0.145], [0, 0.93, 0.204], 0.04, 0.002, '!#f2ffff', 4);

function iceCrown(e, t) {
  const age = t - e.start;
  for (let i = 0; i < 32; i++) {
    const a = (TAU * i) / 32,
      delay = 0.19 + 0.07 * cos(i * 2.7),
      v = (age - delay) / 0.77;
    if (v <= 0 || v >= 1) continue;
    const r = 4.94 + 0.28 * sin(i * 2.7),
      x = e.x + sin(a) * r,
      z = e.z + cos(a) * r;
    const size = (0.78 + 0.34 * cos(i * 4.17)) * Math.min(1, v * 5, (1 - v) * 2.8);
    let q = project(x, 0, z);
    if (q[2] <= 0 || q[2] > 0.5 || q[0] < -70 || q[0] > RW + 70) continue;
    mesh(spike, x, -0.03, z, a, size);
  }
}

function frostSpell(e, age, u) {
  const a = clamp(age / 0.36, 0, 1),
    r = 5.15 * (1 - (1 - a) ** 2),
    fade = (1 - u) ** 1.25;
  shatter([e.x, 0.3, e.z], u, '#3281ff', '#92fcff', 4.4);
  arcRing(e.x, 0.12, e.z, r, '#48dcff', fade, 0.069);
  arcRing(e.x, 0.04, e.z, 0.92 * r, '#77afff', fade, 0.031);
  for (let i = 0; i < 3; i++)
    sweep(e.x, 0.12, e.z, r * 0.64, (i * TAU) / 3 + age * 4, 1.56, 1.1 * u, '#3fe5ff', 0.036, fade);
  // Six branches grow from the caster and break into airborne ice fragments.
  for (let i = 0; i < 6; i++) {
    const d = (i * TAU) / 6 + 0.19,
      v = sin(d),
      w = cos(d);
    const at = (length, offset = 0) => [
      e.x + r * (v * length + w * offset),
      0.055,
      e.z + r * (w * length - v * offset),
    ];
    strand([at(0.09), at(0.42), at(0.66), at(0.96)], '#68ebff', 0.041, fade);
    for (let k of [-1, 1])
      strand([at(0.85, k * 0.14), at(0.71), at(0.56, k * 0.14)], '#9fe9ff', 0.03, fade);
  }
  for (let i = 0; i < 32; i++) {
    const d = (i * TAU) / 32,
      rad = r * (0.89 + 0.12 * sin(7 * i)),
      h = 0.19 + (1.2 + 0.67 * cos(i * 3.8)) * sin(u * PI);
    let q = point(e.x + sin(d) * rad, h, e.z + cos(d) * rad);
    if (!q) continue;
    flare(q[0], q[1], q[2] * (0.06 + 0.056 * sin(i * 2)), '#4ddaff', fade, u * 3 + d);
  }
}

function blinkSpell(e, age, u) {
  let x = e.endX - e.x,
    z = e.endZ - e.z,
    len = hyp(x, z) || 1;
  const fade = (1 - u) ** 1.3,
    height = (f) => e.y + (e.endY - e.y) * f;
  for (let i = 0; i < 3; i++) {
    let f = clamp(age / 0.2 - i * 0.23, 0, 1);
    if (f > 0)
      sweep(
        e.x + x * f,
        0.12 + height(f),
        e.z + z * f,
        0.52 + i * 0.06,
        i * 2.3 + age * 7,
        4.6,
        1.52,
        '#9655ff',
        0.04,
        fade * 0.56,
      );
  }
  for (let j = 0; j < 3; j++) {
    const path = [];
    for (let i = 0; i <= 19; i++) {
      let f = i / 19,
        angle = TAU * f * 1.22 + (j * TAU) / 3 + age * 7;
      let r = (0.32 + 0.17 * sin(PI * f)) * (1 + 0.34 * u);
      let X = e.x + x * f + (z / len) * r * cos(angle),
        Y = 0.94 + height(f) + r * 1.3 * sin(angle),
        Z = e.z + z * f - (x / len) * r * cos(angle);
      path.push([X, Y, Z]);
      if (i % 4 === 0) {
        let q = point(X, Y + u * 0.88, Z);
        if (q) flare(q[0], q[1], q[2] * 0.075, '#ad66ff', fade, angle);
      }
    }
    strand(path, j === 0 ? '#64caff' : '#b764ff', 0.059, fade, true);
  }
  arcRing(e.x, 0.09 + u + e.y, e.z, 0.56 + u * 0.42, '#a45bff', fade);
  if (age > 0.18) {
    const f = (age - 0.18) / 0.46;
    arcRing(e.endX, 0.055 + e.endY, e.endZ, 0.42 + f * 1.09, '#c28cff', 1 - f);
    for (let i = 0; i < 12; i++) {
      let a = (i * TAU) / 12 + f,
        q = point(
          e.endX + 0.72 * sin(a),
          e.endY + 0.18 + f * (1.9 + 0.68 * sin(i * 4)),
          e.endZ + 0.72 * cos(a),
        );
      if (q) flare(q[0], q[1], q[2] * 0.093, '#b975ff', 1 - f, a);
    }
  }
}

function lance(e, u) {
  const fade = (1 - u) ** 1.5;
  const [x, y, z] = e.to;
  const angle = Math.atan2(x - e.from[0], z - e.from[2]);
  const dx = cos(angle),
    dz = -sin(angle);
  aura(e.to, 1.55, '#135dff', 0.82 * fade);
  shatter(e.to, u, '#3f68ff', '#47ffff', 1.8);
  const mid = e.from.map((v, k) => v * 0.28 + e.to[k] * 0.72);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + u * 2;
    const spread = 0.16 + u * 0.3;
    const ridge = [
      mid[0] + dx * spread * cos(a),
      mid[1] + spread * sin(a),
      mid[2] + dz * spread * cos(a),
    ];
    facet(e.from, ridge, e.to, i % 2 ? '#005bff' : '#02ffff', 0.69 * fade);
    strand([e.from, ridge, e.to], i % 2 ? '#65b6ff' : '#beffff', 0.052, fade);
  }
  // Two counter-rotating helices trace the path as the ice fractures.
  for (const side of [-1, 1]) {
    const path = [];
    for (let i = 0; i <= 18; i++) {
      const v = i / 18,
        a = v * TAU * 1.6 - u * 6,
        r = side * sin(PI * v) * (0.28 + u * 0.22);
      path.push([
        e.from[0] + v * (x - e.from[0]) + dx * r * cos(a),
        e.from[1] + v * (y - e.from[1]) + r * sin(a),
        e.from[2] + v * (z - e.from[2]) + dz * r * cos(a),
      ]);
    }
    strand(path, side === 1 ? '#5081ff' : '#3ffff6', 0.047, fade, true);
  }
  strand([e.from, e.to], '#74dcff', 0.118, fade, true);
  fragments(e.to, u, '#94ecff', 9, 0.75);
  const q = point(x, y, z);
  if (q) flare(q[0], q[1], q[2] * 0.46, '#83ecff', fade, u);
}

// The two support effects follow the mage through jumps and dashes.
function tailwind(p, age, u) {
  const fade = Math.min(1, age * 7, (1 - u) * 7);
  for (let side of [-1, 1]) {
    const path = [];
    for (let i = 0; i <= 10; i++) {
      const v = i / 10,
        a = age * 6 - v * 3;
      const back = v * (p.moving ? 1.55 : 0.5);
      const offset = side * (0.29 + 0.12 * sin(a) + v * 0.16);
      path.push([
        p.x + cos(p.a) * offset - sin(p.a) * back,
        p.y + 0.18 + v * (0.4 + 0.19 * cos(a)),
        p.z - sin(p.a) * offset - cos(p.a) * back,
      ]);
    }
    const edge = path.map(([x, y, z], i) => [x, y + 0.14 * sin((i * PI) / 10), z]);
    for (let i = 1; i < path.length; i++) {
      facet(path[i - 1], edge[i - 1], path[i], '#4c45ff', 0.65 * fade);
      facet(path[i], edge[i - 1], edge[i], '#14cdff', 0.72 * fade);
    }
    strand(edge, '#9141ff', 0.045, fade, true);
    strand(path, '#32edff', 0.061, 0.86 * fade, true);
    aura(path[3], 0.46, '#127aff', 0.65 * fade);
    sweep(p.x, p.y + 0.11, p.z, 0.54, age * 5 + (side * PI) / 2, 2.1, 0.35, '#b4ffff', 0.034, fade);
  }
}

function bloom(p, age, u) {
  const beat = age % 1;
  const fade = Math.min(1, age * 5, (1 - u) * 6);
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5 + age * 0.78;
    const petal = (offset, r, h) => [p.x + sin(a + offset) * r, p.y + h, p.z + cos(a + offset) * r];
    const tip = petal(0, 0.73 + 0.15 * sin(beat * PI), 0.38 + 0.14 * sin(beat * PI));
    const stem = petal(0, 0.15, 0.08);
    facet(stem, petal(-0.3, 0.57, 0.13), tip, '#08d987', fade * 0.88);
    facet(stem, petal(0.3, 0.57, 0.13), tip, '#b9ff33', fade * 0.76);
    aura(tip, 0.41, '#05f986', fade * 0.48);
    if (i === 0)
      arcRing(
        p.x,
        p.y + 0.1 + beat * 1.6,
        p.z,
        0.56 + sin(beat * PI) * 0.18,
        '#56ffbf',
        fade * (1 - beat),
        0.05,
      );
    strand(
      [stem, petal(-0.3, 0.57, 0.13), tip, petal(0.3, 0.57, 0.13), stem],
      '#67ffaf',
      0.036,
      fade * 0.78,
    );
    const q = point(...petal(beat * 0.65, 0.69 - 0.42 * beat, 0.44 + beat * 1.5));
    if (q) flare(q[0], q[1], q[2] * 0.09, '#dbff80', fade * sin(beat * PI), a);
  }
}
function brand(e, age, u) {
  const r = e.target.s * 0.52,
    h = (e.target.lift || 0) + 0.4 * e.target.s;
  const pulse = 1 - ((age * 2) % 1);
  const alpha = Math.min(1, (1 - u) * 7);
  const origin = [e.x, h + r, e.z];
  aura(origin, 2 * r, '#ff3105', alpha * (0.28 + pulse * 0.36));
  shatter(origin, 1 - pulse, '#ff3524', '#ffcb29', r * 1.75);
  for (let i = 0; i < 7; i++) {
    const a = (TAU * i) / 7 + age * 1.9;
    const at = (w, y, k) => [e.x + r * k * sin(a + w), h + y * r, e.z + r * k * cos(a + w)];
    const base = at(0, 0.2, 1.16),
      tip = at(0.36, 1.1 + pulse * 0.85 + 0.29 * sin(i * 7 + age * 12), 0.9);
    facet(base, at(-0.2, 0.6, 1.22), tip, '#ff2921', alpha * 0.84);
    facet(base, at(0.14, 0.54, 1.24), tip, '#ff960e', alpha * 0.87);
  }
  for (let i = 0; i < 3; i++) {
    const a = age * 5 + (i * TAU) / 3;
    sweep(e.x, h, e.z, r, a, 2.7, r * (1.6 + pulse), '#ff572a', 0.065, alpha);
  }
  arcRing(e.x, h + 0.12, e.z, r * (1.4 - 0.4 * pulse), '#ffb438', alpha * pulse);
  const q = point(e.x, h + 1.65 * r, e.z);
  if (q) flare(q[0], q[1], q[2] * r * (0.22 + 0.45 * pulse), '#ff6428', alpha, age);
}
function briars(e, u) {
  const rise = Math.min(1, u * 5),
    fade = Math.min(1, 2.5 * (1 - u));
  arcRing(e.x, 0.09, e.z, e.radius * rise, '#7effad', fade, 0.046);
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10,
      r = e.radius * (0.77 + 0.21 * sin(i * 7)),
      h = rise * (1.2 + 0.42 * sin(i * 3.5));
    const at = (d, f, y) => [e.x + r * f * sin(a + d), 0.05 + h * y, e.z + r * f * cos(a + d)];
    const tip = at(0.25, 0.7, 1);
    facet(at(0, 1, 0), at(0.19, 1, 0.55), tip, '#00b576', fade * 0.83);
    facet(at(0.15, 1, 0.5), at(0.36, 1.1, 0.67), tip, '#c3ff40', fade * 0.88);
    aura(tip, 0.54, '#2eff7a', 0.48 * fade);
    if (i % 2 === 0) shatter(tip, u, '#ff418e', '#ffbd4f', 0.52);
    strand([at(0, 0.25, 0), at(0, 1, 0), at(0.19, 1, 0.55), tip], '#42df83', 0.075, fade);
    strand([at(0.21, 0.9, 0.57), at(0.32, 1, 0.72), at(0.22, 0.86, 0.68)], '#c0fa62', 0.061, fade);
    const q = point(...tip);
    if (q) flare(q[0], q[1], q[2] * 0.095, '#95ff7a', fade, a);
  }
}

// Use the same school palette from launch through impact.
const boltColors = {
  [shadow]: { halo: '#6321ca', core: '#bd52ff', edge: '#f8cfff' },
  0: { halo: '#fa2714', core: '#ffad28', edge: '#fff38a' },
  1: { halo: '#353bff', core: '#16cfff', edge: '#bafdff' },
  2: { halo: '#00934d', core: '#3aff91', edge: '#dcff68' },
};

// Spirits arc out from the caster, then lift away. Each trail follows the same
// world-space path as its mask, even when the camera turns mid-cast.
function dreadWave(e, u) {
  const count = quality === 'Lite' ? 6 : 10;
  for (let i = 0; i < count; i++) {
    const v = clamp((u - 0.045 * (i % 3)) / 0.9, 0, 1);
    if (v <= 0 || v >= 1) continue;
    const alpha = Math.min(1, v * 8, (1 - v) * 3);
    const path = [];
    for (let j = 0; j <= 10; j++) {
      const a = Math.max(0, v - (10 - j) * 0.035);
      const angle = (TAU * i) / count + 0.62 * sin(a * PI);
      const r = 0.28 + (e.r - 0.28) * (1 - (1 - a) ** 3);
      const h = (e.y + 1.1) * (1 - a) + 0.4 + 0.32 * sin(a * 7 + i) + 3 * a ** 3;
      path.push([e.x + sin(angle) * r, h, e.z + cos(angle) * r]);
    }
    strand(path, '#5541db', 0.19, alpha * 0.38);
    strand(path, '#34ffc7', 0.056, alpha * 0.7, true);
    const q = point(...path[10]);
    if (!q) continue;
    const [x, y, k] = q;
    const size = k * (0.2 + 0.12 * sin(PI * v));
    glow(ctx, x, y, size * 2.35, '#0ef8bc', 0.4 * alpha);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.rotate(0.35 * sin(i + v * 6));
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#beffea';
    ctx.beginPath();
    ctx.arc(0, 0, 0.86, 0, TAU);
    ctx.fill();
    ctx.fillRect(-0.44, 0.48, 0.88, 0.72);
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(d * 0.56, -0.48);
      ctx.lineTo(d * 0.96, -1.23);
      ctx.lineTo(d * 0.81, -0.12);
      ctx.fill();
    }
    for (const d of [-1, 1]) {
      ctx.fillStyle = '#1c1647';
      ctx.beginPath();
      ctx.ellipse(d * 0.34, 0.1, 0.29, 0.185, -0.52 * d, 0, TAU);
      ctx.fill();
      circ(ctx, d * 0.34, 0.1, 0.086, '#46ffe2');
    }
    ctx.fillStyle = '#2d205a';
    ctx.beginPath();
    ctx.ellipse(0, 0.79, 0.24, 0.35 + 0.07 * sin(13 * v), 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

// A split green chevron stays over each living target while the damage bonus lasts.
function dreadMarks(game, t) {
  for (const f of game.foes) {
    if (!(f.dreadUntil > t) || f.hp <= 0 || f.wardens) continue;
    const y = (f.lift || 0) + 1.55 * f.s + 0.5 + 0.065 * sin(t * 6);
    const q = point(f.x, y, f.z);
    if (!q) continue;
    const [x, h, k] = q,
      r = Math.min(19, k * 0.14);
    const fade = Math.min(1, (f.dreadUntil - t) * 4);
    glow(ctx, x, h, r * 1.9, '#22eeaa', 0.45 * fade);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#7dffce';
    ctx.lineWidth = Math.max(1.5, k * 0.04);
    ctx.beginPath();
    for (const d of [-1, 1]) {
      ctx.moveTo(x + d * r, h - r);
      ctx.lineTo(x + d * 0.55 * r, h);
      ctx.lineTo(x, h + 0.55 * r);
    }
    ctx.stroke();
    ctx.restore();
  }
}
function graveEffects(e, u, t) {
  if (e.kind === 'dread') dreadWave(e, u);
  else if (e.kind === 'soulLink') {
    const path = [];
    for (let i = 0; i <= 10; i++) {
      const v = i / 10,
        arch = sin(PI * v);
      path.push(
        e.from.map(
          (n, k) => n + (e.to[k] - n) * v + arch * (k === 1 ? 0.37 : 0.105 * sin(v * 8 + t * 12 + k)),
        ),
      );
    }
    strand(path, e.color, 0.085, (1 - u) * 0.74);
    strand(path, '#fffada', 0.018, 1 - u);
    aura(path[Math.round(10 * (e.drain ? 1 - u : u))], 0.32, e.color, 0.84);
  } else if (e.kind === 'hex') {
    for (const f of e.victims) {
      if (f.hp <= 0 || f.wardens) continue;
      const y = (f.lift || 0) + 0.21,
        r = 0.37 + 0.29 * f.s;
      const alpha = Math.min(1, (1 - u) * 6);
      for (const d of [-1, 1])
        sweep(f.x, y, f.z, r, t * 4 + (d * PI) / 2, 2.4, 0.51, '#c477ff', 0.037, alpha);
      const h = y + 1.4 * f.s + 0.08 * cos(t * 4);
      const a = [f.x, h + 0.22, f.z],
        b = [f.x, h - 0.22, f.z];
      for (const d of [-1, 1]) strand([a, [f.x + 0.25 * d, h, f.z], b], '#f4baff', 0.035, alpha);
      aura([f.x, h, f.z], 0.34, '#b122ff', alpha);
    }
  } else if (e.kind === 'boneSpikes') {
    const h = sin(PI * u) ** 0.5;
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5,
        x = e.x + e.r * cos(a),
        z = e.z + e.r * sin(a);
      const tip = [x - 0.22 * cos(a), h * (1.55 + 0.33 * (i % 2)), z - 0.22 * sin(a)];
      strand([[x, 0.03, z], tip], '#76caff', 0.15 * (1 - u), 1 - u);
      strand([[x, 0.03, z], tip], '#ecffff', 0.05, 1 - u);
    }
    sweep(e.x, 0.12, e.z, e.r, t, 6.28, 0, '#83deff', 0.05, 1 - u);
  } else if (e.kind === 'pyreRing') {
    shatter([e.x, 0.48, e.z], u, '#e13428', '#ffea79', e.r);
    for (let i = 0; i < 3; i++)
      sweep(
        e.x,
        0.16 + 0.28 * i,
        e.z,
        e.r * (1 - u * 0.4),
        t * 4 + i * 2,
        4.2,
        0.6,
        '#ff9348',
        0.09,
        1 - u,
      );
  } else if (e.kind === 'bloodMoon') {
    const r = e.r * (1 - (1 - u) ** 5);
    for (let j = 0; j < 4; j++)
      sweep(e.x, 0.12, e.z, r, t * 3 + (j * PI) / 2, 1.42, 0.4, '#ff315b', 0.07, 1 - u);
    shatter([e.x, 0.48, e.z], u, '#bb1245', '#ffaca3', e.r);
    aura([e.x, 0.61, e.z], r, '#fa1448', 0.52 * (1 - u));
  }
}

function drawMagic(game, pose) {
  const bolt = boltColors[game.staff.school];
  const { time: t, shots, spells } = game;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let q = point(...pose.tip);
  if (q) {
    let [x, y, k] = q,
      power = pose.release + 0.45 * pose.charge + pose.frost * 0.65 + pose.dread,
      col = pose.blink ? '#bd61ff' : pose.dread > 0.1 ? '#42ffb2' : pose.m.staffLight || '#21beff';
    glow(ctx, x, y, k * (0.31 + 0.25 * power + 0.023 * sin(t * 6)), col, 0.55);
    flare(x, y, k * (0.087 + 0.19 * power), col, 0.78, t * 0.83);
    if (power > 0.08)
      sweep(
        pose.tip[0],
        pose.tip[1] - 0.12,
        pose.tip[2],
        0.24 - 0.08 * pose.charge,
        t * 9,
        4.4,
        0.31,
        col,
        0.021,
        Math.min(0.86, power),
      );
    for (let i = 0; i < 4; i++) {
      let a = (i * PI) / 2 + t * 4,
        r = k * (0.145 + 0.088 * power);
      circ(ctx, x + r * cos(a), y + r * sin(a) * 0.56, Math.max(1, 0.011 * k), '#abfaff');
    }
  }
  if (game.soul) dreadMarks(game, t);
  for (const m of game.minions) {
    sweep(m.x, 0.075, m.z, 0.34, t * 3, 5.3, 0.04, '#45ffc4', 0.023, 0.7);
    if (m.swing > 0)
      sweep(
        m.x,
        0.92,
        m.z,
        0.75,
        m.angle - 1.6 + m.swing * 4,
        2.08,
        0.24,
        '#57ffeb',
        0.067,
        m.swing * 2,
      );
  }
  if (game.skull)
    aura([game.skull.x, game.skull.y + 0.18, game.skull.z], 0.4, '#ff7032', 0.5 + 0.25 * sin(t * 9));
  for (let b of shots) {
    if (!b.trail.length) continue;
    boltTrail(b, t, bolt);
    let q = point(...b.trail[b.trail.length - 1]);
    if (!q) continue;
    let [x, y, k] = q;
    glow(ctx, x, y, k * 0.4, bolt.core, 0.78);
    flare(x, y, k * 0.164, bolt.edge, 1, t * 8);
    circ(ctx, x, y, k * 0.056, '#f4ffff');
  }
  for (let e of spells) {
    const age = t - e.start,
      u = clamp(age / e.duration, 0, 1);
    if (game.hero !== 'mage') graveEffects(e, u, t);
    if (e.kind === 'brand' && e.target.hp > 0) brand(e, age, u);
    if (e.kind === 'wind') tailwind(game.player, age, u);
    if (e.kind === 'bloom') bloom(game.player, age, u);
    if (e.kind === 'briars') briars(e, u);
    if (e.magic) drawTalentSpell(e, age, u, game.player);
    if (e.kind === 'meteor') drawMeteor(e, age);
    if (e.kind === 'frost') frostSpell(e, age, u);
    if (e.kind === 'blink') blinkSpell(e, age, u);
    if (e.kind === 'lance') lance(e, u);
    if (e.kind === 'impact') {
      aura(e.hitPoint, 0.74, bolt.halo, 1 - u);
      shatter(e.hitPoint, u, bolt.halo, bolt.core, 0.68);
      fragments(e.hitPoint, u, bolt.edge, quality === 'Lite' ? 4 : 9, 0.58);
      strand(e.trail, bolt.core, 0.055, Math.max(0, 1 - 3 * u), true);
      let q = point(...e.hitPoint);
      if (q) flare(q[0], q[1], q[2] * (0.25 + 0.27 * u), bolt.core, 1 - u, u + 0.18);
    }
  }
  ctx.restore();
}

function drawTalentSpell(e, t, u, p) {
  const { x, z, j, r } = e,
    c = spellColors[j],
    opacity = Math.min(1, (1 - u) * 6);
  function spark(pos, size, spin = 0) {
    const q = point(...pos);
    if (q) flare(q[0], q[1], q[2] * size, c, opacity, spin);
  }
  if (e.kind === 'pierce') {
    const pos = (d, w = 0, h = 0) => [x + e.dx * d + e.dz * w, 1.12 + h, z + e.dz * d - e.dx * w],
      d = e.travel;
    if (j === 0) {
      // A downstroke travels from shoulder to wing tip, with trailing feathers.
      const beat = t * 18,
        body = 0.11 * sin(beat - 0.55);
      for (const side of [-1, 1]) {
        const wing = (f) =>
          pos(d - 0.21 - 0.68 * f * f, side * 1.1 * f, body + f * (0.17 + 0.54 * sin(beat - 1.6 * f)));
        const lead = [];
        for (let i = 0; i <= 6; i++) {
          let f = i / 6,
            tip = wing(f);
          lead.push(tip);
          if (!i) continue;
          let feather = pos(
            d - 0.63 - f * f * 1.04,
            side * (f + 0.07),
            tip[1] - 1.12 + 0.09 * sin(beat - 2 * f),
          );
          facet(feather, tip, wing(f - 0.18), i % 2 ? '#ff4800' : '#ffb000', opacity * 0.96);
          facet(feather, wing(f - 0.18), pos(d - 0.7, side * 0.13, body), '#ff2209', opacity * 0.72);
          aura(tip, 0.34, '#ff4103', 0.46 * opacity);
          strand(
            [feather, tip, wing(f - 0.16)],
            i % 2 ? '#ff6020' : '#ffb32a',
            0.087,
            opacity * 0.69,
            true,
          );
        }
        strand(lead, '#ffc540', 0.066, opacity);
        strand(
          [
            pos(d - 2.6, 0.38 * side, 0.23 * sin(beat)),
            pos(d - 1.35, 0.2 * side, -0.13),
            pos(d, 0, body),
          ],
          c,
          0.1,
          opacity,
          true,
        );
      }
      for (let i = -1; i <= 1; i++) {
        const end = pos(d - 3.1 + 0.5 * Math.abs(i), i * 0.61, 0.31 * cos(beat + i));
        facet(
          end,
          pos(d - 0.46, i * 0.22 - 0.13, body),
          pos(d - 0.46, i * 0.22 + 0.13, body),
          '#ff5600',
          opacity * 0.91,
        );
        strand(
          [end, pos(d - 1.6, i * 0.32, 0.28 * sin(beat + i)), pos(d, 0, body)],
          '#ffb81e',
          0.064,
          opacity,
          true,
        );
      }
      aura(pos(d - 0.4, 0, body), 0.91, '#ff5300', opacity * 0.78);
      spark(pos(d, 0, body), 0.33, beat);
    } else {
      // Spinning facets around the piercing ice core.
      for (let k = 0; k < 4; k++) {
        let a = (k * PI) / 2 + t * 13;
        const ridge = pos(d - 0.92, 0.3 * cos(a), 0.3 * sin(a));
        facet(pos(d - 2), ridge, pos(d), k % 2 ? '#1774ff' : '#28edff', opacity * 0.87);
        strand(
          [pos(d - 2.2, 0.41 * cos(a), 0.41 * sin(a)), ridge, pos(d)],
          '#486fff',
          0.056,
          opacity * 0.87,
          true,
        );
        strand(
          [pos(d - 1.55), pos(d - 0.92, 0.21 * cos(a), 0.21 * sin(a)), pos(d)],
          k % 2 ? c : '#c2fcff',
          0.047,
          opacity * 0.87,
        );
      }
      aura(pos(d - 0.42), 0.76, '#00ceff', opacity * 0.72);
      spark(pos(d), 0.28, t * 6);
    }
    strand([pos(d - 2.45), pos(d)], c, 0.116, opacity, true);
  } else if (e.kind === 'thread') {
    const path = [];
    for (let k = 0; k < 10; k++) {
      let f = Math.max(0, u - k * 0.028),
        v = f * f * (3 - 2 * f),
        h = sin(v * PI),
        a = f * 7 + x * 3 + z;
      path.unshift([
        x + (p.x - x) * v + 0.49 * h * cos(a),
        1 + p.y * v + h * (0.8 + 0.37 * sin(a)),
        z + (p.z - z) * v + 0.49 * h * sin(a),
      ]);
    }
    aura(path[9], 0.56, '#31ff44', opacity * 0.62);
    strand(path, '#00da93', 0.135, opacity * 0.44, true);
    strand(path, c, 0.052, opacity, true);
    spark(path[9], 0.135, u * 9);
  } else if (e.kind === 'drain') {
    shatter([p.x, p.y + 0.87, p.z], clamp((u - 0.45) * 2, 0, 1), '#05ff88', '#b4ff44', 1.1);
    arcRing(x, 0.15, z, r * (1 - u), c, opacity, 0.038);
    for (let k = 0; k < 4; k++)
      sweep(x, 0.11 + u * 0.88, z, r * (1 - u), u * 5 + (k * PI) / 2, 1.12, 0.34, c, 0.038, opacity);
  } else if (e.kind === 'field') {
    const power = Math.min(1, t * 5, opacity);
    arcRing(x, 0.1, z, r, c, 0.59 * power, 0.039);
    if (quality !== 'Lite')
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 + t * (j === 2 ? 1.67 : 0.65);
        aura(
          [x + r * 0.84 * sin(a), 0.34 + 0.22 * cos(4 * t + i), z + r * 0.84 * cos(a)],
          0.72,
          c,
          power * 0.48,
        );
      }
    if (j === 1 && e.follow) {
      // Keep the mage visible inside a moving grove.
      for (let k = 0; k < 5; k++) {
        const a = (k * TAU) / 5 + t * 2;
        const h = 0.85 + 0.48 * sin(a * 2 + t);
        sweep(x, h, z, 1.24, a, 0.82, 0.24, c, 0.038, power);
        spark([x + 1.24 * sin(a), h, z + 1.24 * cos(a)], 0.16, a);
      }
      arcRing(x, 0.12, z, r * (t % 1), c, (1 - (t % 1)) * power, 0.045);
    } else if (j === 1) {
      const growth = 1 - (1 - Math.min(1, t / 0.83)) ** 3;
      strand(
        [
          [x, 0.1, z],
          [x, 2.52 * growth, z],
        ],
        '#ceaf66',
        0.13,
        opacity,
      );
      for (let k = 0; k < 11; k++) {
        const a = k * 2.4,
          w = (1.34 - 0.078 * k) * growth,
          h = (1.1 + k * 0.13) * growth;
        const b = [x + sin(a) * w, h + 0.19 + 0.086 * sin(t * 3 + k), z + cos(a) * w];
        strand(
          [[x, h - 0.4, z], [x + 0.6 * w * sin(a), h - 0.23, z + 0.6 * w * cos(a)], b],
          c,
          0.046,
          opacity,
        );
        spark(b, 0.26 + 0.076 * cos(k + t * 3), a + t);
      }
      sweep(x, 0.14, z, r * (t % 1), t * 4, 5.7, 0.18, c, 0.031, (1 - (t % 1)) * power);
    } else if (j === 0) {
      // The eruption pulses on the same half-second beat as the damage.
      let f = clamp((t - 0.15) * 2, 0, 5) % 1;
      arcRing(x, 0.09, z, r * f, '#ffb04c', power * (1 - f), 0.064);
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4,
          h = sin(PI * f) * (1.6 + 0.7 * sin(k)),
          b = 0.7 + k * 0.27;
        const tip = [x + b * sin(a), 0.15 + h, z + b * cos(a)];
        strand(
          [[x + 0.41 * b * sin(a), 0.09, z + 0.41 * b * cos(a)], tip],
          c,
          0.094,
          opacity * (1 - f),
          true,
        );
      }
    } else {
      for (let i = 0; i < 4; i++)
        sweep(
          x,
          0.18 + i * 0.32,
          z,
          r * (0.72 + 0.08 * i),
          i * 1.91 + t * 2.65,
          2.06,
          0.53,
          c,
          0.036,
          power * 0.74,
        );
    }
    for (let k = 0; k < (quality === 'Lite' ? 9 : 18); k++) {
      let a = k * 2.4 + t * (j === 2 ? 3 : 0.6),
        v = (k * 0.37 + t * (j === 0 ? 1.9 : 0.8)) % 1;
      let b = r * (j === 2 ? 0.55 + v * 0.45 : 0.1 + (0.9 * (k % 7)) / 7);
      let pos = [
        x + b * sin(a),
        0.12 + (j === 0 ? 1.75 * sin(v * PI) : j === 1 ? v : 2.6 * (1 - v)),
        z + b * cos(a),
      ];
      if (j === 2)
        strand(
          [[x + b * sin(a - 0.29), pos[1] + 0.3, z + b * cos(a - 0.29)], pos],
          c,
          0.038,
          opacity * 0.65,
        );
      spark(pos, j === 0 ? 0.19 : 0.106, a);
    }
  }
}

function drawMeteor(e, age) {
  if (age < 0.58) {
    const u = age / 0.58,
      trail = [];
    arcRing(e.x, 0.055, e.z, e.radius, '#ff8b38', 0.52, 0.028);
    arcRing(e.x, 0.058, e.z, e.radius * meteorCore, '#ffdb72', 0.88, 0.045);
    for (let i = 0; i <= 12; i++) {
      let h = 8.5 * (1 - Math.pow(Math.max(0, u - (12 - i) * 0.024), 1.48));
      trail.push([e.x + 0.31 * h, 0.22 + h, e.z - 0.13 * h]);
    }
    strand(trail, '#ff5e16', 0.33, 0.95, true);
    for (let side of [-1, 1]) {
      const ribbon = trail.map(([x, y, z], i) => {
        let a = age * 14 - i * 0.49,
          r = side * (0.35 - 0.015 * i);
        return [x + r * sin(a), y, z + r * cos(a)];
      });
      strand(ribbon, '#ffae43', 0.069, 0.78, true);
    }
    aura(trail[12], 1.28, '#ff4905', 0.85);
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6 + age * 5;
      const [x, y, z] = trail[12];
      const tip = [x + 0.56 * sin(a), y + 0.35, z + 0.56 * cos(a)];
      facet(trail[0], tip, trail[12], i % 2 ? '#ff3500' : '#ff9800', 0.68);
    }
    const q = point(...trail[12]);
    if (q) {
      const [x, y, k] = q;
      glow(ctx, x, y, 0.81 * k, '#ff6b10', 0.94);
      circ(ctx, x, y, k * 0.235, '#ffa02e');
      flare(x, y, 0.37 * k, '#ffd168', 0.95, age * 6);
    }
  } else {
    let u = (age - 0.58) / 0.57,
      r = e.radius * (1 - (1 - u) ** 3);
    arcRing(e.x, 0.08, e.z, r, '#ff7925', 1 - u, 0.114);
    aura([e.x, 0.43, e.z], 1.8, '#ff6300', 0.83 * (1 - u));
    shatter([e.x, 0.14, e.z], u, '#ff2b0b', '#ffb924', e.radius);
    fragments([e.x, 0.13, e.z], u, '#ff9b39', 24, e.radius * 0.8);
    ripplingHalo(e, u, '#ff752e');
    for (let i = 0; i < 16; i++) {
      let a = (TAU * i) / 16,
        q = point(e.x + r * sin(a), 0.12 + sin(PI * u) * (0.58 + 0.42 * cos(i * 4)), e.z + r * cos(a));
      if (q) flare(q[0], q[1], q[2] * 0.16, '#ff9434', 1 - u, a + u);
    }
  }
}

export { drawMagic, iceCrown };
