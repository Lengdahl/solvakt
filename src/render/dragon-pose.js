import { sin, cos, clamp } from '../core/math.js';

// The five committed cones are also the keyframes for the fire breath.
export function dragonPose(b, body) {
  const { motion: t, cast: c } = b;
  let yaw = 0,
    open = 0;
  if (c) {
    const first = c.zones[0],
      last = c.zones.at(-1);
    const ready = clamp(c.time / first.at, 0, 1);
    const recover = clamp(1 - (c.time - last.at - 0.18) / 0.16, 0, 1);
    const sweep = clamp((c.time - first.at) / (last.at - first.at), 0, 1);
    yaw = (first.angle - b.a + (last.angle - first.angle) * sweep) * ready * recover;
    open = ready * recover;
  }
  const flap = 0.17 * sin(3.9 * t) + open * 0.24;
  const stride = c || b.trial || b.exposed || b.root > 0 ? 0 : 0.23 * sin(7 * t);
  const nod = 0.031 * sin(3.9 * t) + 0.085 * open;
  function deform([x, h, z], i) {
    switch (body.joints[i]) {
      case 'sail': {
        const d = Math.max(0, Math.abs(x) - 0.32);
        return [x - Math.sign(x) * d * (1 - cos(flap)), h + d * sin(flap), z - 0.19 * d * open];
      }
      case 'claw':
      case 'haunch': {
        const step = stride * Math.sign(x) * (body.joints[i] === 'claw' ? 1 : -1);
        const weight = clamp(1 - h / 0.85, 0, 1);
        return [x, h + weight * Math.max(0, step) * 0.63, z + step * weight];
      }
      case 'tail': {
        const weight = clamp((1.1 * x - z - 1.42) / 3.2, 0, 1);
        return [
          x + weight * 0.22 * sin(3 * t + z),
          h + 0.12 * weight * (1 + sin(3 * t - x)),
          z + weight * 0.33 * cos(3 * t - x),
        ];
      }
      case 'jaw':
      case 'neck': {
        if (body.joints[i] === 'jaw') h -= (z - 0.57) * (0.08 + open * 0.45);
        const a = body.joints[i] === 'jaw' ? yaw : yaw * clamp((h - 0.93) * 2.5 + z * 0.55, 0, 1);
        return [x * cos(a) + z * sin(a), h + nod * z, z * cos(a) - x * sin(a)];
      }
      default:
        return [x, h, z];
    }
  }
  // The head stays aimed at the attack while the animal braces side-on.
  const brace = -0.32 - 0.19 * open;
  const u = cos(brace),
    v = sin(brace);
  function vertex(p, i) {
    const [x, h, z] = deform(p, i);
    if (body.joints[i] === 'jaw' || body.joints[i] === 'neck') return [x, h, z];
    return [x * u + z * v, h, z * u - x * v];
  }
  const a = b.a + yaw;
  const mouth = [
    b.x + sin(a) * 1.21 * b.s,
    b.s * (1.34 + nod - 0.11 * open) + 0.03,
    b.z + cos(a) * 1.21 * b.s,
  ];
  return { y: 0.03, guardian: true, vertex, mouth };
}
