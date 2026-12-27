import { TAU, sin, clamp } from '../core/math.js';
import { point, ring } from './drawing.js';
import { arcRing, flare, strand, sweep } from './particles.js';
import { ctx, glow, circ } from './viewport.js';

export function drawFireball(w, time) {
  const u = clamp(1 - w.life / w.full, 0, 1);
  const from = w.fireball;
  const at = (t) => [
    from.x + (w.x - from.x) * t,
    from.y * (1 - t) + 1.4 * sin(t * Math.PI) + 0.12,
    from.z + (w.z - from.z) * t,
  ];
  const path = Array.from({ length: 8 }, (_, i) => at(Math.max(0, u - (7 - i) * 0.032)));
  strand(path, '#ff4409', 0.48, 0.88, true);
  strand(path, '#ffcf52', 0.24, 0.95, true);
  const q = point(...path.at(-1));
  if (!q) return;
  const [x, y, k] = q;
  glow(ctx, x, y, k * 1.04, '#ff4600', 0.95);
  circ(ctx, x, y, k * 0.34, '#ff6709');
  circ(ctx, x, y, k * 0.24, '#ffde5b');
  flare(x, y, k * 0.39, '#fff686', 0.96, time * 6);
}

export function drawTitanPhase(b, time) {
  if (b.flight) {
    const y = b.lift + 0.28;
    arcRing(b.x, y, b.z, 1.72, '#ff762a', 0.91, 0.067);
    for (let i = 0; i < 3; i++)
      sweep(b.x, y + 0.15, b.z, 2.1, (TAU * i) / 3 + time * 5, 1.8, 0.49, '#ffbc4c', 0.09, 0.95);
    return;
  }
  if (!b.wardens) return;
  // Each living link has its own moving pulse. The shield disappears with the last one.
  ring(b.x, b.z, 2.55, '#8efad6', 0.08, '#37d5bb25');
  for (let i = 0; i < 3; i++) {
    const y = (time * 1.5 + i * 1.86) % 5.58;
    const r = 2.74 * Math.sqrt(1 - ((y - 2.79) / 3) ** 2);
    arcRing(b.x, y, b.z, r, '#76ffe0', 0.62, 0.042);
  }
  for (const w of b.wardens) {
    const at = (u) => [
      w.x + (b.x - w.x) * u,
      1.48 + u * 1.6 + 0.85 * sin(u * Math.PI),
      w.z + (b.z - w.z) * u,
    ];
    strand(
      Array.from({ length: 17 }, (_, j) => at(j / 16)),
      w.color,
      0.067,
      0.9,
    );
    for (let i = 0; i < 2; i++) {
      const q = point(...at((time * 0.85 + i * 0.5) % 1));
      if (q) flare(q[0], q[1], q[2] * 0.36, w.color, 1, time * 3);
    }
  }
}
