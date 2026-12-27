import { playTone } from '../core/audio.js';
import { heal } from './gear.js';
import { dist } from '../core/math.js';
import { game } from '../core/session.js';
import { bloomPulse, wildMagic, spellRange } from './balance.js';
import { hit, nearest, strongest, targetable } from './combat.js';

function effect(kind, origin, duration, data) {
  game.spells.push({ kind, x: origin.x, z: origin.z, start: game.time, duration, ...data });
}

// Utility spells can trigger without any enemies. Waiting does not start a cooldown.
function cast(name, values) {
  const p = game.player;
  if (name === 'Windstride') {
    if (!p.moving || p.dash > 0) return false;
    p.windUntil = game.time + values.duration;
    p.windSpeed = values.speed;
    effect('wind', p, values.duration, {});
    playTone(270, 940, 0.33, 0.022, 'triangle');
    return true;
  }
  if (name === 'Spirit Bloom') {
    if (p.hp <= 0 || p.hp >= p.max) return false;
    effect('bloom', p, values.pulses + 0.5, {
      pulses: values.pulses,
      ticks: 0,
      healing: bloomPulse(p, values),
    });
    playTone(440, 880, 0.46, 0.023);
    return true;
  }
  const target =
    name === 'Briar Snare' ? nearest(p, new Set(), spellRange) : strongest(game, p, spellRange);
  if (!target) return false;
  if (name === 'Glacial Lance') {
    effect('lance', target, 0.38, {
      from: [p.x, p.y + 1.5, p.z],
      to: [target.x, 0.2 + 0.9 * target.s + (target.lift || 0), target.z],
    });
    hit(target, values.power, name);
    playTone(1140, 320, 0.2, 0.031, 'triangle');
    return true;
  }
  if (name === 'Cinder Brand') {
    effect('brand', target, 2, { target, ...values, ticks: 0 });
    playTone(260, 62, 0.42, 0.04, 'triangle');
  } else if (name === 'Briar Snare') {
    effect('briars', target, 1.05, values);
    for (const f of game.foes)
      if (targetable(f) && dist(target, f) <= values.radius) {
        f.root = Math.max(f.root || 0, values.hold * (f.type === 3 ? 0.25 : 1));
        hit(f, values.power, name);
      }
    playTone(175, 480, 0.3, 0.032);
  }
  return true;
}

const names = Object.keys(wildMagic);
export function updateWildMagic(dt) {
  const p = game.player;
  for (const name of names) {
    const rank = p.spellRanks[name];
    if (!rank) continue;
    p.cooldowns[name] = Math.max(0, (p.cooldowns[name] || 0) - dt);
    if (p.cooldowns[name]) continue;
    const values = wildMagic[name](rank);
    if (cast(name, values)) p.cooldowns[name] = values.delay;
  }
  for (const e of game.spells) {
    const age = game.time - e.start;
    if (e.kind === 'bloom') {
      while (e.ticks < e.pulses && age >= e.ticks + 1) {
        heal(game, e.healing);
        e.ticks++;
      }
    }
    if (e.kind !== 'brand') continue;
    if (!targetable(e.target)) {
      e.start = game.time - e.duration;
      continue;
    }
    e.x = e.target.x;
    e.z = e.target.z;
    while (e.ticks < e.pulses && age >= e.ticks * 0.5) {
      hit(e.target, e.power, 'Cinder Brand');
      e.ticks++;
    }
  }
}
