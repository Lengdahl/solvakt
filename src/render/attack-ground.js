import { clamp, cos, sin } from '../core/math.js';
import { paintZone } from './attack-art.js';

// Derive both passes from the same clock. A freeze stops the wind-up,
// fire trail and atmospheric effects together. Never advance gameplay here.
export function attackFrame(game) {
  const marks = [];
  function append(boss) {
    const cast = boss.cast;
    for (const zone of cast.zones) {
      const dt = cast.time - zone.at;
      if (cast.time < (zone.trackUntil ?? 0) || (boss.titan && dt < -1.05)) continue;
      if (zone.charge && zone.done) continue;
      const after = dt - (zone.duration || 0);
      if (after >= 0.27) continue;
      const progress = clamp(1 + dt / (zone.at - (zone.trackUntil || 0)), 0, 1);
      const heat = clamp(1 + dt / 0.36, 0, 1);
      const fade = 1 - clamp(after / 0.27, 0, 1);
      let alpha = fade * (0.69 + 0.14 * progress + 0.17 * heat);
      // Layer overlapping warnings by urgency. The Bull's embers light
      // along the charging path as its hooves reach them.
      if (cast.name === 'Scorched Earth' && !zone.charge) {
        const first = cast.zones[0];
        const distance = (zone.x - first.x) * sin(first.angle) + (zone.z - first.z) * cos(first.angle);
        const passed = ((cast.time - first.at) * first.length) / first.duration - distance;
        alpha *= 0.24 + 0.76 * clamp(passed + 1, 0, 1);
      } else if (zone.at > cast.zones[0].at && dt < 0) {
        alpha *= 0.68 + 0.32 * clamp(1 + dt / 0.75, 0, 1);
      }
      marks.push({ boss, cast, zone, dt, progress, heat, alpha });
    }
  }
  if (game.boss?.cast) append(game.boss);
  // The main guardian also holds a reference to its echo on Ascension.
  for (const foe of game.foes)
    if (foe !== game.boss && (foe.echo || foe.warden) && foe.cast) append(foe);
  return marks.sort((a, b) => a.dt - b.dt);
}

// One small transparent texture shared by all current telegraphs. Fit it
// around their world bounds instead of redrawing the entire arena texture.
let canvas, brush;
export function attackGround(marks, quality, software) {
  if (!marks.length) return null;
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const { zone: z } of marks) {
    const len = (z.length ?? 0) * 0.5;
    const dx = sin(z.angle || 0),
      dz = cos(z.angle || 0);
    const x = z.x + dx * len,
      y = z.z + dz * len;
    const rx = z.r ?? Math.abs(dx) * len + Math.abs(dz) * z.width;
    const ry = z.r ?? Math.abs(dz) * len + Math.abs(dx) * z.width;
    left = Math.min(left, x - rx);
    right = Math.max(right, x + rx);
    top = Math.min(top, y - ry);
    bottom = Math.max(bottom, y + ry);
  }
  left = Math.max(left, -24);
  top = Math.max(top, -24);
  right = Math.min(right, 24);
  bottom = Math.min(bottom, 24);
  const x = (left + right) * 0.5,
    z = (bottom + top) * 0.5;
  const span = Math.max(6, right - left, bottom - top) + 0.6;
  if (!canvas) {
    canvas = document.createElement('canvas');
    brush = canvas.getContext('2d', { willReadFrequently: software });
  }
  const size = quality === 'Lite' ? 448 : software ? 576 : quality === 'HD' ? 1024 : 768;
  if (canvas.width !== size) canvas.width = canvas.height = size;
  brush.resetTransform();
  brush.clearRect(0, 0, size, size);
  brush.translate(size * 0.5, size * 0.5);
  brush.scale(size / span, size / span);
  brush.translate(-x, -z);
  brush.lineCap = 'round';
  brush.lineJoin = 'round';
  for (const mark of marks) if (mark.alpha > 0) paintZone(brush, mark);
  const pixels = software ? new Uint32Array(brush.getImageData(0, 0, size, size).data.buffer) : null;
  return { canvas, pixels, size, span, x, z };
}
