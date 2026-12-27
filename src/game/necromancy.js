import { playTone } from '../core/audio.js';
import { cos, dist, sin } from '../core/math.js';
import { game } from '../core/session.js';
import { spellRange } from './balance.js';
import { graveMagic } from './classes.js';
import { burst, hit, ripple, strongest, targetable } from './combat.js';
import { heal } from './gear.js';

function effect(kind, duration, data) {
  game.spells.push({ kind, start: game.time, duration, ...data });
}

function link(from, target, color, drain = false) {
  effect('soulLink', 0.32, {
    from,
    drain,
    to: [target.x, 0.2 + 0.86 * target.s + (target.lift || 0), target.z],
    color,
  });
}

// Allies are separate from foes. They never block movement, consume attacks,
// drop loot or count toward a wave. Each squad shares one visible attack timer.
function guards(target, { count, power }) {
  const { minions, player: p } = game;
  while (minions.length < count) {
    const offset = [-1, 1, 0][minions.length];
    const ally = { x: p.x + offset * 1.12, z: p.z - 0.8, offset, angle: p.a, stride: 0, swing: 0 };
    minions.push(ally);
    ripple(ally, 0.7, '#5dffcf');
  }
  if (!target) return false;
  const ready = minions.filter((m) => dist(m, target) <= 1.4 + 0.45 * target.s);
  if (!ready.length) return false;
  for (const m of ready) {
    if (!targetable(target)) break;
    m.swing = 0.36;
    link([m.x, 0.96, m.z], target, '#55ffd1');
    hit(target, power, 'Grave Guard');
  }
  playTone(235, 78, 0.17, 0.025, 'triangle');
  return true;
}

function advanceGuards(dt, target) {
  const p = game.player;
  for (const m of game.minions) {
    const a = target
      ? Math.atan2(p.x - target.x, p.z - target.z) + m.offset * 1.22
      : p.a + m.offset * 1.16;
    const r = target ? 0.68 + 0.35 * target.s : 1.55;
    const anchor = target || p;
    const dx = anchor.x + r * sin(a) - m.x,
      dz = anchor.z + r * cos(a) - m.z;
    const distance = Math.hypot(dx, dz);
    const step = Math.min(distance, dt * (distance > 5 ? 12 : 7.8));
    if (distance > 0.02) {
      m.x += (dx * step) / distance;
      m.z += (dz * step) / distance;
      m.stride += step * 4.4;
    }
    m.moving = distance > 0.08;
    m.angle = target ? Math.atan2(target.x - m.x, target.z - m.z) : p.a;
    m.swing = Math.max(0, m.swing - dt);
  }
}

function cast(name, target, values) {
  if (name === 'Grave Guard') return guards(target, values);
  if (!target) return false;
  if (name === 'Soul Pyre') {
    const skull = game.skull;
    link([skull.x, skull.y, skull.z], target, '#ff9348');
    burst(target.x, target.z, '#ff9544');
    hit(target, values.power, name);
    playTone(470, 92, 0.24, 0.025);
  } else if (name === 'Withering Hex') {
    const nearby = game.foes
      .filter((f) => f !== target && targetable(f) && dist(target, f) <= 3.6)
      .sort((a, b) => dist(a, target) - dist(b, target))
      .slice(0, 2);
    const victims = [target, ...nearby];
    for (const f of victims) f.hexUntil = game.time + 2.6;
    effect('hex', 2.6, { victims, ...values, ticks: 0 });
    playTone(370, 87, 0.48, 0.028, 'triangle');
  } else if (name === 'Blood Moon') {
    effect('bloodMoon', 0.69, { x: target.x, z: target.z, r: values.radius });
    for (const f of game.foes)
      if (targetable(f) && dist(f, target) <= values.radius) hit(f, values.power, name);
    playTone(175, 46, 0.37, 0.04);
  }
  return true;
}

export function updateNecromancy(dt) {
  const { player: p, time: t } = game;
  const ranks = p.spellRanks;
  if (ranks['Grave Guard']) {
    const target = strongest(game, p, spellRange);
    advanceGuards(dt, target);
    if (ranks['Soul Pyre']) {
      const a = p.a + 1.6 + 0.28 * sin(t * 1.7);
      const x = p.x + 1.1 * sin(a),
        z = p.z + 1.1 * cos(a);
      game.skull = {
        x,
        z,
        y: p.y + 1.72 + 0.16 * sin(t * 3),
        angle: target ? Math.atan2(target.x - x, target.z - z) : p.a,
      };
    }
  }
  for (const name of Object.keys(graveMagic)) {
    if (!ranks[name]) continue;
    const left = (p.cooldowns[name] = Math.max(0, (p.cooldowns[name] || 0) - dt));
    if (left) continue;
    const values = graveMagic[name].values(ranks[name]);
    if (cast(name, strongest(game, p, spellRange), values)) p.cooldowns[name] = values.delay;
  }
  for (const e of game.spells) {
    if (e.kind !== 'hex') continue;
    while (e.ticks < e.hits && t - e.start >= e.ticks * 0.65) {
      e.ticks++;
      let drained = false;
      for (const f of e.victims) {
        if (!targetable(f) || !game.foes.includes(f)) continue;
        if (hit(f, e.power, 'Withering Hex') > 0) {
          drained = true;
          link([p.x, p.y + 1.22, p.z], f, '#c675ff', true);
        }
      }
      if (drained) heal(game, e.heals);
    }
  }
}
