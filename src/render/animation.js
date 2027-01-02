import { PI, TAU, clamp, cos, hyp, sin } from '../core/math.js';
import { airTime, jumpHeight } from '../game/constants.js';
import { camYaw } from './camera.js';
import { idleMage } from './models/mage.js';

// One cycle spans two strides. A stopped mage settles without teleporting the feet.

function advanceGait(p, dx, dz, dt) {
  const distance = hyp(dx, dz),
    speed = distance / dt,
    travel = p.dash > 0 ? 0 : clamp(speed / 4.2, 0, 1);
  p.run += (travel - p.run) * (1 - Math.exp(-dt * (travel > p.run ? 15 : 11)));
  if (distance > 0.00001 && p.dash <= 0) {
    const u = p.steelYaw == null ? camYaw - p.lean : -p.steelYaw,
      k = 1 - Math.exp(-16 * dt);
    p.side += ((dx * cos(u) + dz * sin(u)) / distance - p.side) * k;
    p.forward += ((dx * sin(u) - dz * cos(u)) / distance - p.forward) * k;
    p.stride = (p.stride + (TAU * distance) / (2.21 + 0.047 * speed)) % TAU;
  }
}
// Two equal-length leg bones, with the ankle planted for the contact portion.
// Work in the mage's own forward/side axes, including strafing and backpedalling.

function legPose(d, p, bob, air) {
  const cycle = (p.stride / TAU + (d < 0 ? 0.5 : 0)) % 1,
    flight = clamp((cycle - 0.35) / 0.65, 0, 1);
  const lift = sin(PI * flight) ** 2,
    run = p.run * (1 - air);
  const reach = 0.425 * run * (cycle < 0.35 ? 1 - (2 * cycle) / 0.35 : -cos(PI * flight));
  const dx = p.side * reach,
    dz = -p.forward * reach + d * 0.25 * air,
    dy = -0.645 - bob + 0.315 * lift * run + air * (d < 0 ? 0.29 : 0.16);
  const length = hyp(dx, dy, dz),
    slack = 0.396 ** 2 - length * length * 0.25;
  // Round the transition to full extension to prevent a knee snap.
  const bend = Math.sqrt((slack + hyp(slack, 0.009)) * 0.5);
  const knee = [dx * 0.5, dy * 0.5 - (bend * dz) / length, dz * 0.5 + (bend * dy) / length];
  const tilt = lift * run * (0.42 + 0.32 * cos(PI * flight)) + air * (d < 0 ? 0.22 : 0.81);
  return (v, i, leg) => {
    const [x, y, z] = v;
    if (i >= leg.foot) {
      const f = y - 0.115;
      return [x + dx, 0.76 + dy + f * cos(tilt) - z * sin(tilt), dz + z * cos(tilt) + f * sin(tilt)];
    }
    const shin = i >= leg.shin,
      t = shin ? (0.44 - y) / 0.325 : (0.76 - y) / 0.32;
    const k = shin ? 1 - t : t,
      s = shin ? t : 0;
    return [x + dx * s + knee[0] * k, 0.76 + dy * s + knee[1] * k, z + dz * s + knee[2] * k];
  };
}

function magePose(game) {
  const { player: p, time: t } = game,
    m = game.mage || idleMage,
    phase = p.stride,
    air = p.fall ? 1 : p.y / jumpHeight,
    run = p.run * (1 - air),
    rot = m.vanguard ? (p.steelYaw ?? -camYaw) : -camYaw + p.lean;
  const cut = p.cut;
  const step = clamp((t - (cut?.time ?? -2)) / 0.46, 0, 1);
  const bladeLift = sin(PI * step),
    slash = sin(2 * PI * step) * bladeLift * (cut?.index === 1 ? -1 : 1);
  const brace =
    p.guardStart == null
      ? 0
      : Math.min(
          clamp((t - (p.guardStart ?? -2)) * 14, 0, 1),
          clamp(((p.guardUntil ?? 0) - t + 0.14) * 7, 0, 1),
        );
  const shove = sin(PI * clamp((t - (p.bashTime ?? -2)) / 0.34, 0, 1));
  const toss = sin(PI * clamp((t - (p.throwTime ?? -2)) / 0.5, 0, 1));
  const age = t - (p.castTime ?? -2),
    cold = t - (p.frostTime ?? -2);
  const kick = sin(PI * Math.min(1, age / 0.23)) ** 2,
    release = Math.max(0, 1 - age / 0.185);
  const charge = p.cd > 0 && p.cd < 0.13 ? 1 - p.cd / 0.13 : 0;
  const frost = Math.max(0, sin(PI * Math.min(1, cold / 0.61))) ** 0.65;
  // The Necromancer drives the staff down and opens the free arm out to the side.
  const dread = Math.sin(PI * clamp((t - (p.dreadTime ?? -2)) / 0.72, 0, 1)) ** 0.7;
  const blink = clamp(p.dash / 0.2, 0, 1);
  const briar = m.ranger ? sin(PI * clamp((t - (p.briarTime ?? -2)) / 0.53, 0, 1)) : 0;
  // The free arm follows the opposite foot, reversing on a backpedal.
  const swing = -run * cos(phase + 0.15 * PI) * (p.forward + 0.36 * Math.abs(p.side));
  const bob =
    0.014 * sin(t * 3) * (1 - run) +
    run * (0.012 - 0.047 * cos(phase * 2 - 1.64)) +
    0.06 * frost -
    0.085 * dread -
    0.116 * sin((PI * p.landing) / 0.17) ** 2;
  const lift = 0.16 * air + 0.085 * charge + 0.29 * frost - 0.24 * dread - 0.045 * kick + 0.04 * swing;
  const theta = 0.38 * kick - 0.14 * charge - 0.22 * frost + 0.32 * dread - 0.12 * swing;
  const c = cos(theta),
    s = sin(theta),
    tilt = 0.155 * run * p.forward + 0.18 * blink + 0.055 * kick + 0.105 * air;
  const legs = m.legs.map((l) => legPose(l.d, p, bob, air));
  function staff([x, y, z]) {
    const h = y - 1.18,
      d = z + 0.39;
    return [
      x + 0.095 * frost,
      1.18 + h * c + d * s + lift,
      -0.39 + d * c - h * s - 0.09 * kick - 0.15 * swing,
    ];
  }
  function body(x, y, z) {
    const upper = clamp((y - 0.85) * 1.45, 0, 1);
    const twist = (0.27 * dread - 0.13 * swing) * upper;
    return [
      x + twist * z + upper * (0.04 * swing + run * 0.075 * p.side),
      y + tilt * z * upper,
      z - twist * x - tilt * Math.max(0, y - 0.8),
    ];
  }
  function vertex(v, i) {
    if (i < m.body) {
      const k = i < m.legs[0].end ? 0 : 1;
      return legs[k](v, i, m.legs[k]);
    }
    let [x, y, z] = v;
    if (m.vanguard) {
      if (i >= m.staff || (i >= m.right[0] && i < m.right[1])) {
        // A rigid grip pivots at the wrist, then sweeps across the chest.
        const grip = i >= m.staff ? 1 : clamp((-z - 0.04) / 0.32, 0, 1);
        const pitch = bladeLift * (cut?.index === 2 ? 1.52 : 1.28);
        const yaw = slash * (cut?.index === 2 ? 1.92 : 1.36);
        const dx = x - 0.59,
          dy = y - 1.096,
          dz = z + 0.443;
        const h = dy * cos(pitch) + dz * sin(pitch),
          depth = dz * cos(pitch) - dy * sin(pitch);
        const f = grip * (0.13 * swing - 0.28 * bladeLift);
        return body(
          0.59 + dx * cos(yaw) - depth * sin(yaw) + f,
          1.096 + h + grip * (0.17 * slash + 0.09 * air - 0.06 * swing),
          -0.443 + depth * cos(yaw) + dx * sin(yaw) + grip * (0.17 * swing - 0.38 * bladeLift),
        );
      }
      if (i >= m.shield || (i >= m.left[0] && i < m.left[1])) {
        const grip = i >= m.shield ? 1 : clamp(-z / 0.39, 0, 1);
        const block = Math.max(brace, shove);
        const a = grip * (0.64 * (1 - block) + 0.25 * bladeLift);
        const dx = x + 0.59,
          dz = z + 0.443;
        const shrink = i >= m.shield ? 1 - clamp(toss * 3 - block * 3, 0, 1) : 1;
        return body(
          -0.59 + (dx * cos(a) + dz * sin(a)) * shrink + grip * 0.44 * block,
          1.096 + (y - 1.096) * shrink + grip * (0.15 * block + 0.08 * swing),
          -0.443 +
            (dz * cos(a) - dx * sin(a)) * shrink -
            grip * (0.15 * swing + 0.21 * block + 0.34 * shove + 0.2 * toss),
        );
      }
    }
    if (m.ranger) {
      // Pull the nock and drawing hand back together. The grip and extended
      // arm travel on the same arc, with a short recoil on release.
      const draw = charge + 0.38 * kick;
      if (i >= m.staff || (i >= m.right[0] && i < m.right[1])) {
        const grip = i >= m.staff ? 1 : clamp(-z / 0.53, 0, 1);
        const string = i >= m.staff ? clamp((0.56 - x) / 0.68, 0, 1) : 0;
        return body(
          x + grip * (0.062 * kick - string * 0.12 * draw),
          y + grip * (lift + 0.46 * briar),
          z + grip * (0.34 * string * draw - 0.11 * charge + 0.064 * kick),
        );
      }
      if (i >= m.left[0] && i < m.left[1]) {
        const pull = clamp(-z / 0.53, 0, 1);
        return body(
          x - 0.12 * draw * pull,
          y + (lift - 0.22 * briar) * pull,
          z + (0.23 * draw + 0.064 * kick) * pull,
        );
      }
    }
    if (i >= m.staff) {
      // The paired crystals orbit the focus in staff space, including during casts.
      if (i >= m.satellites) {
        const a = t * 2.35,
          dx = x - 0.713,
          dz = z + 0.39;
        return body(
          ...staff([
            0.713 + dx * cos(a) - dz * sin(a),
            y + 0.19 * dx * sin(2 * a),
            -0.39 + dx * sin(a) + dz * cos(a),
          ]),
        );
      }
      return body(...staff(v));
    }
    if (i >= m.right[0] && i < m.right[1]) {
      const f = clamp((-z + 0.025) / 0.41, 0, 1);
      return body(x + 0.095 * frost * f, y + lift * f, z - (0.09 * kick + 0.15 * swing) * f);
    }
    if (i >= m.left[0] && i < m.left[1]) {
      const a = 1.28 * frost - 0.78 * swing + 0.22 * run + 0.64 * air,
        dy = y - 1.37,
        dx = x + 0.37,
        spread = 1.92 * dread,
        height = dy * cos(a) - z * sin(a);
      return body(
        -0.37 +
          dx * cos(spread) +
          height * sin(spread) -
          0.19 * frost -
          0.17 * air * clamp(-dy * 2, 0, 1),
        1.37 + height * cos(spread) - dx * sin(spread),
        dy * sin(a) + z * cos(a),
      );
    }
    if (i >= m.wings && i < m.wingEnd) {
      // Sweep back in a sprint and spread during jumps and spell release.
      const reach = Math.max(0, Math.abs(x) - 0.25);
      const sweep = 0.28 * run + 0.19 * blink - 0.18 * air - 0.12 * frost;
      const beat = 0.065 * sin(t * 3 - 1.6 * reach) + 0.13 * release + 0.065 * run * sin(phase * 2);
      return body(
        x - Math.sign(x) * reach * (0.24 + sweep * 0.4 - 0.1 * release),
        y + reach * (beat + 0.16 * air),
        z + reach * sweep,
      );
    }
    if (i >= m.scarf && i < m.head) {
      const f = clamp((z - 0.2) / 0.67, 0, 1),
        wave = sin(phase * 2 - 5 * f);
      return body(
        x + f * (0.07 * sin(4 * t - f * 4) - p.side * run * 0.43),
        y +
          f *
            (0.06 * cos(3 * t - f * 5) +
              run * (0.38 + 0.12 * wave) +
              air * (0.48 + 0.31 * cos((PI * p.jumpTime) / airTime))),
        z + f * (0.36 * air + run * (0.19 + 0.23 * p.forward)),
      );
    }
    if (i >= m.head) {
      const hat = Math.max(0, y - 1.87);
      x += hat * run * 0.07 * sin(phase - 0.5);
      z += hat * run * 0.09 * cos(2 * phase);
    }
    if (y < 0.96) {
      const h = (0.96 - y) / 0.65;
      z += h * run * (0.13 * p.forward + 0.09 * sin(phase + x * 5));
      x -= h * run * (0.14 * p.side + 0.04 * cos(phase));
      y += h * (0.145 * air + run * (0.062 + 0.038 * sin(phase * 2 + 4 * x)));
    }
    return body(x, y, z);
  }
  const [x, y, z] = m.vanguard
    ? vertex(m.bladeTip, m.staff)
    : m.ranger
      ? vertex([0.66, 1.27, -0.56], m.staff)
      : body(...staff([0.713, 2.087, -0.39]));
  return {
    m,
    bob: bob + p.y,
    rot,
    vertex,
    blink,
    charge,
    release,
    frost,
    dread,
    tip: [p.x + x * cos(rot) + z * sin(rot), y + bob + p.y, p.z + z * cos(rot) - x * sin(rot)],
  };
}

export { advanceGait, magePose };
