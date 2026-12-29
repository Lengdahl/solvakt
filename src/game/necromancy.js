import { aftershock } from './aftershocks.js';
import { evolved } from './evolutions.js';
import { playTone } from '../core/audio.js';
import { cos, dist, sin } from '../core/math.js';
import { game } from '../core/session.js';
import { spellRange } from './balance.js';
import { graveMagic, graveValues } from './classes.js';
import { burst, hit, ripple, strongest, targetable } from './combat.js';
import { heal } from './gear.js';

function effect(kind, duration, data) {
  game.spells.push({ kind, start: game.time, duration, ...data });
}

function link(from, target, source) {
  effect('soulLink', source === 'Death Chain' ? 0.48 : 0.36, {
    from,
    source,
    to: [target.x, 0.2 + 0.86 * target.s + (target.lift || 0), target.z],
  });
}

// Allies are separate from foes. They never block movement, consume attacks,
// drop loot or count toward a wave. Each squad shares one visible attack timer.
function guards(target, { count, power }) {
  const { minions, player: p } = game;
  const knight = p.evolutions?.['Grave Guard'] === 'knight';
  if (minions.length > count) minions.length = count;
  while (minions.length < count) {
    const index = minions.length;
    const offset = [-1, 1, 0][index] ?? (index % 2 ? -1 : 1) * Math.ceil(index / 2);
    const ally = { x: p.x + offset * 1.12, z: p.z - 0.8, offset, angle: p.a, stride: 0, swing: 0 };
    minions.push(ally);
    ripple(ally, 0.7, '#47caa9');
  }
  for (const m of minions) m.knight = knight;
  if (!target) return false;
  const ready = minions.filter((m) => dist(m, target) <= (knight ? 2.45 : 1.4) + 0.45 * target.s);
  if (!ready.length) return false;
  let landed = false;
  for (const m of ready) {
    if (!targetable(target)) break;
    m.swing = 0.36;
    link([m.x, 0.96, m.z], target, 'Grave Guard');
    if (hit(target, power, 'Grave Guard') > 0) {
      landed = true;
      if (game.soul.cleave) echo(target, power * 0.5, 'Grave Guard', 2);
    }
  }
  if (landed && game.soul.bond) heal(game, 1, 'Grave Guard');
  playTone(235, 78, 0.17, 0.025, 'triangle');
  return true;
}

function advanceGuards(dt, target) {
  const p = game.player;
  for (const m of game.minions) {
    const spacing = game.minions.length > 5 ? (2 * Math.PI) / game.minions.length : 1.22;
    const a = target
      ? Math.atan2(p.x - target.x, p.z - target.z) + m.offset * spacing
      : p.a + m.offset * 1.16;
    const r = target ? 0.68 + 0.35 * target.s : 1.55;
    const anchor = target || p;
    const dx = anchor.x + r * sin(a) - m.x,
      dz = anchor.z + r * cos(a) - m.z;
    const distance = Math.hypot(dx, dz);
    const step = Math.min(distance, dt * (distance > 5 ? 12 : 7.8) * (game.soul.chase ? 1.4 : 1));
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

function echo(target, power, name, reach) {
  const other = strongest(game, target, reach, target);
  if (!other) return;
  link([target.x, 1, target.z], other, name);
  hit(other, power, name);
}

function cast(name, target, values) {
  if (name === 'Grave Guard') return guards(target, values);
  const p = game.player;
  const path = p.evolutions?.[name];
  if (name === 'Mistwalk') {
    if (!p.moving || p.dash > 0) return false;
    p.windUntil = game.time + values.duration;
    p.windSpeed = values.speed;
    if (path === 'veil') p.immune = Math.max(1.2, p.immune);
    if (path === 'mist') p.chillUntil = 0;
    ripple(p, 1.8, '#8562cd');
    return true;
  }
  if (!target) return false;
  const from = [p.x, p.y + 1.22, p.z];
  if (name === 'Soul Rend' || name === 'Death Chain') {
    const drain = name === 'Soul Rend';
    const victims = [
      target,
      ...game.foes
        .filter((f) => f !== target && targetable(f) && dist(f, target) <= (path === 'web' ? 7 : 5))
        .sort((a, b) => dist(a, target) - dist(b, target))
        .slice(0, (values.targets ?? 3) - 1),
    ];
    for (const f of victims) {
      link(drain || f === target ? from : [target.x, 1, target.z], f, name);
      if (!drain && game.powers?.clutch && f.type !== 3 && !f.warden)
        f.root = Math.max(f.root || 0, 1.5);
      if (hit(f, values.power, name) > 0 && drain) heal(game, values.heals, name);
    }
    if (path === 'return' && targetable(target)) hit(target, values.power * 0.65, name);
  } else if (name === 'Marrow Spike') {
    link(from, target, name);
    effect('marrowSpike', 0.52, { x: target.x, z: target.z, r: 0.48 });
    hit(target, values.power, name);
    if (path === 'bones' || game.powers?.clutch) {
      const other = strongest(game, target, 5, target);
      if (other) {
        link(from, other, name);
        effect('marrowSpike', 0.52, { x: other.x, z: other.z, r: 0.48 });
        hit(other, values.power * ((path === 'bones' ? 1 : 0) + (game.powers?.clutch ? 0.45 : 0)), name);
      }
    }
  } else if (name === 'Funeral Flame' || name === 'Bone Prison') {
    const prison = name === 'Bone Prison';
    if (path === 'crush') aftershock(name, target, values, 0.8, 1, 0.7, '#cd80ff');
    if (path === 'embers') aftershock(name, target, values, 0.75, 1, 0.65, '#ff8156');
    if (!prison && game.powers?.coals) aftershock(name, target, values, 0.5, 2, 0.15, '#ff5634');
    effect(prison ? 'boneSpikes' : 'pyreRing', 0.82, { x: target.x, z: target.z, r: values.radius });
    for (const f of game.foes) {
      if (!targetable(f) || dist(f, target) > values.radius) continue;
      if (prison) f.root = Math.max(f.root || 0, f.type === 3 ? 0.4 : values.hold);
      if (hit(f, values.power, name) > 0 && !prison && f.hp <= 0) heal(game, values.killHeal ?? 1, name);
    }
  } else if (name === 'Soul Pyre') {
    const skull = game.skull;
    if (path === 'pyres') {
      ripple(target, 2.8, '#ff8752');
      for (const f of game.foes)
        if (f !== target && targetable(f) && dist(f, target) <= 2.8) hit(f, values.power * 0.5, name);
    }
    link([skull.x, skull.y, skull.z], target, name);
    burst(target.x, target.z, '#ff564f');
    if (hit(target, values.power, name) > 0 && game.soul.bounce)
      echo(target, values.power * 0.65, name, 4);
    playTone(470, 92, 0.24, 0.025);
  } else if (name === 'Withering Hex') {
    const nearby = game.foes
      .filter((f) => f !== target && targetable(f) && dist(target, f) <= (path === 'plague' ? 6 : 3.6))
      .sort((a, b) => dist(a, target) - dist(b, target))
      .slice(0, values.targets - 1);
    const victims = [target, ...nearby];
    const duration = values.hits * 0.65;
    for (const f of victims) {
      f.hexUntil = Math.max(f.hexUntil || 0, game.time + duration);
      if (game.soul.root) f.root = Math.max(f.root || 0, f.type === 3 ? 0.4 : 1.5);
    }
    effect('hex', duration, { victims, ...values, ticks: 0 });
    playTone(370, 87, 0.48, 0.028, 'triangle');
  } else if (name === 'Blood Moon') {
    if (path === 'pool') aftershock(name, target, values, 0.6, 3, 0.2, '#ee245b', true);
    if (game.powers?.coals) aftershock(name, target, values, 0.5, 2, 0.15, '#ff5634');
    effect('bloodMoon', 0.95, {
      x: target.x,
      z: target.z,
      r: values.radius,
      height: (target.lift || 0) + 1.55 * target.s + 0.84,
    });
    for (const f of game.foes)
      if (targetable(f) && dist(f, target) <= values.radius) hit(f, values.power, name);
    playTone(175, 46, 0.37, 0.04);
  }
  return true;
}

export function updateNecromancy(dt) {
  const { player: p, time: t } = game;
  const ranks = p.spellRanks;
  if (game.soul.regen && t >= game.nextRegen) {
    game.nextRegen += 5;
    heal(game, game.soul.regen, 'Undying');
  }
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
    const values = evolved(p, name, graveValues(name, ranks[name], game.soul), game.powers);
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
          link([p.x, p.y + 1.22, p.z], f, 'Withering Hex');
        }
      }
      if (drained) heal(game, e.heals, 'Withering Hex');
    }
  }
}
