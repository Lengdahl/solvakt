import { cos, sin, PI, TAU, clamp } from '../core/math.js';
import { titanPose } from './models/titan.js';
import { dragonPose } from './dragon-pose.js';
import { mesh, point } from './drawing.js';
import { ctx } from './viewport.js';
import { quality } from './graphics.js';
import { aura, flare, fragments, strand, sweep } from './particles.js';
import { palette } from './attack-art.js';
import { frostSpire, rocks, thorn, roseThorn, lotus, meteor, plume } from './models/strikes.js';

function guardianPose(b, body) {
  if (b.titan) return titanPose(b);
  if (b.name === 'Ash Tyrant') return dragonPose(b, body);
  const t = b.motion,
    c = b.cast,
    first = c?.zones[0];
  const wind = c ? clamp(c.time / first.at, 0, 1) * clamp(1 - (c.time - first.at) * 5, 0, 1) : 0;
  const rushing = first?.charge && c.time >= first.at && !first.done;
  const grounded = ['Oni King', 'Rime Stag', 'Cinder Bull', 'Rootbinder'].includes(b.name);
  const y = grounded ? 0.03 + (b.lift || 0) : 0.24 + 0.105 * sin(t * 4) + wind * 0.26;
  const flap = rushing ? -0.35 : 0.28 * sin(t * 6.4) + wind * 0.46;
  const stride = c || b.trial || b.exposed ? 0 : 0.18 * sin(t * 10);
  const tilt = b.exposed ? 0.28 : rushing ? 0.46 : wind * (b.name === 'Cinder Bull' ? 0.33 : -0.13);
  const clapper = sin(t * 6.5) * (0.13 + 0.33 * wind);
  const club = c ? -0.7 * wind + 1.35 * clamp((c.time - first.at + 0.14) * 6, 0, 1) : 0;
  return {
    y,
    guardian: true,
    vertex([x, h, z], i) {
      const part = body.joints?.[i];
      if (part === 'wing') {
        const d = Math.max(0, Math.abs(x) - 0.15);
        h += d * sin(flap);
        x = Math.sign(x) * (Math.abs(x) - d * (1 - cos(flap)));
        z -= d * (rushing ? 0.94 : 0.14);
      } else if (part === 'fore' || part === 'hind') {
        const step = stride * (part === 'fore' ? 1 : -1);
        z += step * (0.87 - h);
        h += Math.max(0, step) * 0.45;
      } else if (part === 'clapper') x += clapper;
      else if (part === 'shard') h += 0.15 * sin(t * 3 + Math.sign(x));
      else if (part === 'club') {
        const u = h - 0.72,
          v = z - 0.45;
        h = 0.72 + u * cos(club) - v * sin(club);
        z = 0.45 + u * sin(club) + v * cos(club);
      }
      const a = tilt * (grounded ? Math.min(h, 1) : 1);
      return [x, 0.9 + (h - 0.9) * cos(a) - z * sin(a), z * cos(a) + (h - 0.9) * sin(a)];
    },
  };
}

function at(z, a, d, side = 0) {
  return [z.x + d * sin(a) + side * cos(a), z.z + d * cos(a) - side * sin(a)];
}

function laneSpikes(z, c, dt, size) {
  const ice = c.name === 'Ice Talons';
  const pink = c.name === 'Thorn Waltz';
  const spike = ice ? frostSpire : pink ? roseThorn : thorn;
  const count = quality === 'Lite' ? 8 : 13;
  for (let i = 0; i < count; i++) {
    const d = (z.length * (i + 0.5)) / count;
    const offset = 0.4 * sin(i * 3.8 + z.angle);
    const [x, y] = at(z, z.angle, d, offset);
    const rise = clamp(1 + dt * 4.5 - i * 0.036, 0, 1);
    const f = size * rise * (0.72 + 0.25 * cos(i * 4.1));
    if (f < 0.025) continue;
    mesh(spike, x, 0.012, y, z.angle + i * 2.39, f);
    if (pink && i % 3 === 0) mesh(lotus, x, 0.48 * f, y, z.angle + c.time * 3, 0.42 * f);
  }
}

// Mesh pass: prisms and brambles rise through their own markings. Only
// outlines and small buds are visible during the dodge window.
export function drawStrike({ zone: z, cast: c, dt, heat, alpha }) {
  if (z.charge || z.from != null || alpha <= 0) return;
  const live = clamp((dt + 0.025) * 11, 0, 1);
  const size = (0.19 * heat + live) * clamp((0.31 - dt) * 5, 0, 1);
  if (z.trackUntil != null && dt < 0) {
    mesh(meteor, z.x, 0.34 - 7 * dt, z.z, c.time * 6, 0.86);
  }
  if (size < 0.025) return;
  if (z.length != null) {
    laneSpikes(z, c, dt, size);
    return;
  }
  const fire = c.name === 'Fire Rain' || c.name === 'Scorched Earth' || c.name === 'Dragon Breath';
  const bloom = c.name === 'Royal Bloom';
  const earth = z.leap || c.name === 'Iron Club';
  if (bloom) mesh(lotus, z.x, 0.02, z.z, c.time * 2, size * z.r * 0.68);
  const count = quality === 'Lite' ? 4 : z.half ? 9 : z.r > 3 ? 14 : 6;
  for (let i = 0; i < count; i++) {
    const a = z.half ? z.angle + z.half * (i / (count - 1) - 0.5) * 1.78 : (i * TAU) / count;
    const r = z.inner || 0;
    const d = r + (z.r - r) * (0.61 + 0.2 * cos(i * 2.41));
    const [x, y] = at(z, a, d);
    let s = size * (0.78 + 0.22 * sin(i * 2.4));
    if (fire) s *= 0.82 + 0.2 * sin(i * 8 + c.time * 21);
    if (bloom) s *= 0.42;
    mesh(bloom ? roseThorn : earth ? rocks : fire ? plume : frostSpire, x, 0.01, y, a, s);
  }
}

function rush({ zone: z, cast: c, dt, boss: b }, colors) {
  const head = z.length * clamp(dt / z.duration, 0, 1);
  for (const s of [-1, 1]) {
    const path = [];
    for (let i = 0; i <= 10; i++) {
      const u = i * 0.1;
      const d = dt < 0 ? u * 2.35 - 1 : head - (1 - u) * Math.min(head, 4.6);
      const side = s * z.width * (dt < 0 ? 0.35 + 0.5 * sin(u * PI) : 0.8 + 0.28 * (1 - u));
      const [x, y] = at(z, z.angle, d, side);
      path.push([x, dt < 0 ? 0.18 + 0.59 * sin(PI * u) : 0.23 + u * b.s * 0.64, y]);
    }
    strand(path, colors[1], dt < 0 ? 0.09 : 0.26, 0.9, true);
    const [x, h, y] = path[10],
      q = point(x, h, y);
    if (q) flare(q[0], q[1], q[2] * 0.2, colors[2], 0.96, c.time * 6);
  }
}

// Gold and lunar crests travel with the damaging band; placing sparks
// inside its edges leaves the safe eye clean, even at full extension.
function crest({ zone: z, cast: c, alpha }, colors) {
  const r = (z.r + z.inner) * 0.5;
  const count = quality === 'Lite' ? 9 : 18;
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count + c.time * (z.to === 0 ? -0.44 : 0.38);
    const [x, y] = at(z, a, r);
    const q = point(x, 0.19 + 0.125 * sin(i * 2.1 + c.time * 8), y);
    if (!q) continue;
    const radius = clamp(q[2] * (0.09 + 0.05 * cos(3 * i + c.time * 6)), 1, 17);
    flare(q[0], q[1], radius, colors[2], alpha, a);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + c.time * (z.to === 0 ? -1 : 1);
    sweep(z.x, 0.07, z.z, r, a, 1.52, 0.23, colors[2], 0.075, alpha * 0.85);
  }
}

function breath({ boss: b, zone: z, cast: c, dt, alpha }) {
  const [mx, my, mz] = dragonPose(b).mouth;
  aura([mx, my, mz], 1.22, '#ff630d', alpha);
  if (dt < 0) return;
  const count = quality === 'Lite' ? 5 : 9;
  for (let i = 0; i < count; i++) {
    const a = z.angle + ((2 * i) / (count - 1) - 1) * z.half * 0.94;
    const [x, y] = at(z, a, z.r);
    const path = [];
    const travel = 0.64 + 0.36 * sin(c.time * 17 + i * 1.6) ** 2;
    for (let j = 0; j <= 10; j++) {
      const u = j * travel * 0.1;
      const curl = 0.27 * sin(c.time * 25 + i * 1.74 - u * 11) * sin(PI * u);
      path.push([
        mx + (x - mx) * u + curl * cos(a),
        0.12 + my * (1 - u) + curl,
        mz + (y - mz) * u - curl * sin(a),
      ]);
    }
    strand(path, '#ff4216', 0.4, alpha * 0.67, true);
    strand(path.slice(0, 7), '#ffb326', 0.18, alpha * 0.78, true);
    aura(path[10], 0.97, '#ff5b12', alpha * 0.69);
  }
}

function fallingStone({ zone: z, dt, cast: c }) {
  const h = 0.34 - 7 * dt;
  for (let i = 0; i < 3; i++) {
    const path = [];
    for (let j = 0; j <= 8; j++) {
      const a = (i * TAU) / 3 + c.time * 9 + j * 0.44;
      const r = 0.41 - 0.027 * j;
      path.push([z.x + sin(a) * r, h + 0.3 * j, z.z + cos(a) * r]);
    }
    strand(path, '#ff641c', 0.19, 0.88, true);
  }
  aura([z.x, h, z.z], 1.12, '#ffab2b', 0.78);
}

function strikeSparks(mark, colors) {
  const { zone: z, cast: c, dt, alpha, heat } = mark;
  if (z.trackUntil != null && dt < 0) fallingStone(mark);
  if (z.length == null && dt >= 0 && !z.inner && !z.half) {
    fragments([z.x, 0.08, z.z], dt / 0.3, colors[3], 12, z.r * 0.94);
    aura([z.x, 0.34, z.z], z.r * 0.84, colors[2], alpha * 0.75);
  }
  if (z.half && dt >= 0) {
    sweep(z.x, 0.14, z.z, z.r * 0.76, z.angle - z.half, z.half * 2, 0.4, colors[2], 0.18, alpha);
  }
  const count = quality === 'Lite' ? 4 : z.length ? 16 : 9;
  for (let i = 0; i < count; i++) {
    const f = (i * 0.618 + c.time * 0.91) % 1;
    const a = z.half ? z.angle + ((2 * i) / count - 1) * z.half : i * 2.4 + c.time * 0.65;
    const [x, y] = z.length
      ? at(z, z.angle, ((i + 0.5) / count) * z.length, z.width * 0.72 * sin(i * 3.57))
      : at(z, a, (z.inner || 0) + (z.r - (z.inner || 0)) * (0.82 + 0.13 * cos(i * 2.8)));
    const q = point(x, 0.055 + f * (0.36 + heat * 1.1), y);
    if (!q) continue;
    const size = clamp(q[2] * (0.05 + heat * 0.054) * sin(PI * f), 0.25, 15);
    flare(q[0], q[1], size, colors[2], alpha, i + f * PI);
  }
}

function drawAttack(marks) {
  if (!marks.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const mark of marks) {
    if (mark.alpha <= 0) continue;
    const colors = palette(mark.cast.name);
    if (mark.zone.charge) rush(mark, colors);
    else if (mark.zone.from != null) crest(mark, colors);
    else if (mark.cast.name === 'Dragon Breath') {
      if (mark.dt >= -0.27) breath(mark);
    } else strikeSparks(mark, colors);
  }
  ctx.restore();
}
export { guardianPose, drawAttack };
