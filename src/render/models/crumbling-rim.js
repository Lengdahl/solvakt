import { TAU, sin, cos } from '../../core/math.js';
import { islands } from '../../game/riftfall.js';
import { model, face, joint, stone } from '../geometry.js';

// The original floor texture is immutable. Both renderers clip its three
// discs from the same world coordinates, without uploading it on each break.
const clips = new Float32Array(9);
export function islandClips(r) {
  if (!r) return null;
  for (let i = 0; i < islands.length; i++) {
    const shore = r.shores[i];
    clips[3 * i] = islands[i].x;
    clips[3 * i + 1] = islands[i].z;
    clips[3 * i + 2] = shore.radius ** 2;
  }
  return clips;
}

// All the slabs in one falling ring share a single mesh. Local z points
// out from the island. Each stone tumbles independently about its center.
export const slabsPerRing = 32;
function makeRim() {
  const m = model();
  for (let i = 0; i < slabsPerRing; i++)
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

export function rimPose(fall, t) {
  if (!fall || t < fall.at || t - fall.at > 2.05) return null;
  // Redistribute the same 32 stones over the whole core on its final
  // break. Six inner blocks, ten middle and sixteen outer tumble apart.
  const core = fall.to === 0;
  const width = (fall.from - fall.to) / (core ? 3 : 1);
  const pieces = [];
  for (let i = 0; i < slabsPerRing; i++) {
    const band = !core || i < 6 ? 0 : i < 16 ? 1 : 2;
    const count = core ? [6, 10, 16][band] : slabsPerRing;
    const start = fall.to + width * (band + 0.5);
    const a = (TAU * i) / count;
    const age = Math.max(0, t - fall.at - (core ? 0.06 : 0.18) * (1 + sin(7.7 * i)));
    const speed = (core ? 2.6 + band * 1.8 : 2.45) + sin(i * 4.8);
    const tilt = age * (1.9 + 1.4 * cos(11 * i));
    const roll = age * 1.65 * sin(i * 5.45);
    pieces.push({
      start,
      tangent: Math.tan(Math.PI / count),
      s: sin(a),
      c: cos(a),
      sn: sin(tilt),
      cs: cos(tilt),
      sr: sin(roll),
      cr: cos(roll),
      distance: start + speed * age,
      y: age * (core ? 2.6 * cos(i * 8.2) - 16 * age : 1.25 + 1.35 * cos(i * 8.2) - 7.2 * age),
      slide: age * cos(i * 5.3),
    });
  }
  return {
    guardian: true,
    vertex(v, i) {
      const piece = rim.joints[i],
        p = pieces[piece];
      const z = v[2] * width;
      const span = core ? Math.max(0.06, p.start + z) : p.start;
      const x = v[0] * span * p.tangent;
      const y = core ? v[1] * (3.4 - 1.4 * v[2]) : v[1];
      const h = (y + 0.25) * p.cs - z * p.sn;
      const d = p.distance + z * p.cs + (y + 0.25) * p.sn;
      const u = p.slide + x * p.cr - h * p.sr;
      return [p.c * u + p.s * d, p.y + h * p.cr + x * p.sr - 0.25, p.c * d - p.s * u];
    },
  };
}
