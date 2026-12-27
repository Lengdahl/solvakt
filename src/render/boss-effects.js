import { cos, sin, TAU, clamp } from '../core/math.js';
import { titanPose } from './models/titan.js';
import { dragonPose } from './dragon-pose.js';
import { ring, seg } from './drawing.js';
import { ctx, project, scale } from './viewport.js';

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

// Clip warning polygons against the near plane before perspective division.
// Lines often extend behind the camera when the mage is inside a charge.
function floorShape(points, fill, edge, width = 2) {
  const depth = ([x, z]) => 1 / project(x, 0.04, z)[2];
  ctx.beginPath();
  let prev = points[points.length - 1],
    q = depth(prev);
  function vertex([x, z]) {
    const [u, v] = project(x, 0.04, z);
    ctx.lineTo(u / scale, v / scale);
  }
  for (const p of points) {
    const d = depth(p);
    if (d > 0.6 !== q > 0.6) {
      const u = (0.6 - q) / (d - q);
      vertex([prev[0] + u * (p[0] - prev[0]), prev[1] + u * (p[1] - prev[1])]);
    }
    if (d > 0.6) vertex(p);
    prev = p;
    q = d;
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill('evenodd');
  ctx.lineWidth = width;
  ctx.strokeStyle = edge;
  ctx.stroke();
}

function lane(z, c, color, fill) {
  const dx = sin(z.angle),
    dz = cos(z.angle),
    w = z.width;
  const at = (d, k) => [z.x + d * dx + k * dz, z.z + d * dz - k * dx];
  const start = z.charge ? Math.max(0, z.length * clamp((c.time - z.at) / z.duration, 0, 1) - w) : 0;
  floorShape([at(start, w), at(z.length, w), at(z.length, -w), at(start, -w)], fill, color, 2.4);
  if (z.charge) {
    for (let d = start + 0.8 + ((c.time * 3) % 1.65); d < z.length; d += 1.65) {
      floorShape(
        [at(d - 0.55, -0.56), at(d, 0), at(d - 0.55, 0.56), at(d - 0.36, 0)],
        '#fff3cbcd',
        '#ffca87',
        1,
      );
    }
  } else if (z.done) {
    for (let d = 0.2; d < z.length; d += 0.59) {
      const [x, y] = at(d, 0.33 * sin(d * 6));
      seg(x, y, 0.04, x + 0.24, y, 0.79 + 0.23 * sin(d * 7), color, 0.115);
    }
  }
}

function arc(z, start, end, r) {
  return Array.from({ length: 49 }, (_, i) => {
    const a = start + ((end - start) * i) / 48;
    return [z.x + sin(a) * r, z.z + cos(a) * r];
  });
}
function drawAttack(b) {
  const c = b.cast;
  const [mx, my, mz] = b.name === 'Ash Tyrant' ? dragonPose(b).mouth : [b.x, 1.24, b.z];
  for (const z of c.zones) {
    const t = c.time - z.at;
    if (b.titan && t < -1.05) continue;
    if (c.time < z.trackUntil || t > (z.duration || 0) + 0.23 || (t > 0 && z.charge && z.done)) continue;
    const active = t >= 0;
    const bright = t > -0.27;
    const col = active ? '#fff5cd' : c.color;
    const fill = c.color + (active ? '96' : bright ? '64' : '2e');
    if (z.length != null) lane(z, c, col, fill);
    else if (z.half) {
      floorShape([[z.x, z.z], ...arc(z, z.angle - z.half, z.angle + z.half, z.r)], fill, col);
      if (active) {
        for (let i = 0; i < 11; i++) {
          const a = z.angle - z.half + (2 * z.half * i) / 10;
          const x = z.x + sin(a) * z.r,
            end = z.z + cos(a) * z.r;
          if (b.name !== 'Ash Tyrant') {
            seg(mx, mz, my, x, end, 0.06, c.color, 0.1);
            continue;
          }
          // Stagger the flame fronts so the outline of the cone stays legible.
          const f = 0.25 + 0.74 * ((t * 4.25 + i * 0.37) % 1);
          const px = mx + (x - mx) * f,
            pz = mz + (end - mz) * f,
            py = my * (1 - f);
          ctx.globalAlpha = 0.36;
          seg(mx, mz, my, x, end, 0.06, '#ff4014', 0.32);
          ctx.globalAlpha = 0.74;
          seg(mx, mz, my, px, pz, py, '#ffad29', 0.17);
          ctx.globalAlpha = 1;
          seg(px, pz, py, px + 0.12 * sin(i), pz, py + 0.22 + 0.18 * cos(i + t * 34), '#fff692', 0.078);
        }
      }
    } else if (z.inner > 0) {
      floorShape([...arc(z, 0, TAU, z.r), ...arc(z, TAU, 0, z.inner)], fill, col);
      ring(z.x, z.z, z.inner, c.color, 0.056);
      ring(z.x, z.z, z.r, c.color, 0.056);
      if (b.titan) {
        const radius = z.r - 0.44;
        ring(z.x, z.z, radius, '#ffc347', 0.085);
        for (let i = 0; i < 40; i++) {
          const a = (i * TAU) / 40 + c.time;
          const x = z.x + radius * sin(a),
            y = z.z + radius * cos(a);
          seg(x, y, 0.07, x, y, 0.31 + 0.14 * sin(23 * a + c.time * 9), '#ff7327', 0.09);
        }
      }
    } else {
      ring(z.x, z.z, z.r, col, 0.045, fill);
      const u = 1 + Math.min(0, t) / (z.at - (z.trackUntil || 0));
      if (!active) ring(z.x, z.z, z.r * u, '#fff4c4', 0.023);
      if (z.trackUntil != null && !active) {
        const h = 7 * (1 - u);
        seg(z.x, z.z, h, z.x, z.z, h + 1.38, c.color, 0.22);
        seg(z.x, z.z, h, z.x, z.z, h + 0.67, '#fffac2', 0.14);
      }
    }
  }
}
export { guardianPose, drawAttack };
