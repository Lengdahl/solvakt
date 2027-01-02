import { TAU, sin, cos } from '../../core/math.js';
import { islands } from '../../game/riftfall.js';
import { model, face, joint, pillar, stone } from '../geometry.js';

// On a timeout the abandoned core briefly drops below the floor plane.
// It resurfaces before the next gate can open, still missing its broken rim.
export function sinkDepth(shore, t) {
  const fall = shore.collapse;
  if (!fall?.missed) return 0;
  const age = t - fall.departed;
  return age >= 2.8 ? 0 : 7 * sin((Math.PI * age) / 2.8) ** 2;
}

// The original floor texture is immutable. Both renderers clip its three
// discs from the same world coordinates, without uploading it on each break.
const clips = new Float32Array(9);
export function islandClips(r, t) {
  if (!r) return null;
  for (let i = 0; i < islands.length; i++) {
    const shore = r.shores[i];
    clips[3 * i] = islands[i].x;
    clips[3 * i + 1] = islands[i].z;
    clips[3 * i + 2] = sinkDepth(shore, t) > 0 ? 0 : shore.radius ** 2;
  }
  return clips;
}

// A sinking island leaves the textured ground plane. Expose tilted shards
// of rock over a glowing fault until the island rises back into place.
function makeFault() {
  const m = model();
  pillar(m, 0, -0.07, 0, 0.04, 1, 0.995, '!#ef5736', 48);
  const at = (i, outer, inset, y) => {
    const a = (TAU * i) / 24 + inset + (outer ? 0 : 0.064 * sin(i * 3.7));
    const r = outer ? 0.99 : 0.52 + 0.11 * sin(i * 5.2);
    return [sin(a) * r, y, cos(a) * r];
  };
  for (let i = 0; i < 24; i++) {
    const k = m.p.length;
    const h = 0.022 * cos(i * 4);
    m.p.push([0, 0, 0], at(i, false, 0.014, h), at(i + 1, false, -0.014, -h));
    m.p.push(at(i, true, 0.009, -h), at(i + 1, true, -0.009, h));
    face(m, [k, k + 1, k + 2], i % 2 ? '#251b37' : '#352742');
    face(m, [k + 1, k + 3, k + 4], '#302440');
    face(m, [k + 1, k + 4, k + 2], '#423052');
  }
  return m;
}
export const fault = makeFault();

// All the slabs in one falling ring share a single mesh. Local z points
// out from the island. Each stone tumbles independently about its center.
const count = 32;
function makeRim() {
  const m = model();
  for (let i = 0; i < count; i++)
    joint(m, i, () => {
      const depth = 0.56 + 0.22 * sin(i * 7.3);
      const start = m.p.length;
      for (const y of [0, -depth]) {
        const w = y === 0 ? 0.98 : 0.66;
        m.p.push([-w, y, -0.5], [-w, y, 0.5], [w, y, 0.5], [w, y, -0.5]);
      }
      const side = (ids, color) =>
        face(
          m,
          ids.map((j) => start + j),
          color,
        );
      side([0, 1, 2, 3], i % 3 ? '#5c5269' : '#8c6b64');
      side([7, 6, 5, 4], '#171029');
      side([0, 4, 5, 1], '!#fc623a');
      side([1, 5, 6, 2], '#bb794d');
      side([2, 6, 7, 3], '#a63931');
      side([3, 7, 4, 0], '!#ffad50');
      stone(m, 0.12, -0.05, 0.46, 0.15, 0.26, 0.35, '!#ffdc81', 4);
    });
  return m;
}
export const rim = makeRim();

export function rimPose(fall, exit, t) {
  const at = exit ? fall?.departed : fall?.split;
  if (at == null || t < at || t - at > 2.05) return null;
  const width = Math.max(0.27, (fall.from - fall.to) / 2);
  const start = fall.from === fall.to ? fall.from + 0.12 : fall.from - width * (exit ? 1.5 : 0.5);
  const pieces = [];
  for (let i = 0; i < count; i++) {
    const a = (TAU * (i + (exit ? 0.5 : 0))) / count;
    const age = Math.max(0, t - at - 0.18 * (1 + sin(7.7 * i)));
    const speed = 1.6 + sin(i * 4.8) + (exit ? 0.85 : 0);
    const tilt = age * (1.9 + 1.4 * cos(11 * i));
    const roll = age * 1.65 * sin(i * 5.45);
    pieces.push({
      s: sin(a),
      c: cos(a),
      sn: sin(tilt),
      cs: cos(tilt),
      sr: sin(roll),
      cr: cos(roll),
      distance: start + speed * age,
      y: age * (1.25 + 1.35 * cos(i * 8.2) - 7.2 * age),
      slide: age * cos(i * 5.3),
    });
  }
  return {
    guardian: true,
    vertex(v, i) {
      const piece = rim.joints[i],
        p = pieces[piece];
      const x = v[0] * start * Math.tan(Math.PI / count);
      const z = v[2] * width;
      const h = (v[1] + 0.25) * p.cs - z * p.sn;
      const d = p.distance + z * p.cs + (v[1] + 0.25) * p.sn;
      const u = p.slide + x * p.cr - h * p.sr;
      return [p.c * u + p.s * d, p.y + h * p.cr + x * p.sr - 0.25, p.c * d - p.s * u];
    },
  };
}
