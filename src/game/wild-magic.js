import { playTone } from '../core/audio.js';
import { clamp, dist, sin, cos } from '../core/math.js';
import { game } from '../core/session.js';
import { wildMagic } from './balance.js';
import { hit, nearest } from './combat.js';

function effect(kind, origin, duration, data) {
  game.spells.push({ kind, x: origin.x, z: origin.z, start: game.time, duration, ...data });
}

function chain(first, { power, targets }) {
  const seen = new Set();
  const p = game.player;
  let from = [p.x, 1.35 + p.y, p.z];
  for (let f = first; f && seen.size < targets; f = nearest(f, seen, 4.2)) {
    const to = [f.x, 0.2 + 0.9 * f.s + (f.lift || 0), f.z];
    effect('arc', f, 0.28, { from, to, seed: f.seed });
    hit(f, power, 'Storm Thread');
    seen.add(f);
    from = to;
  }
  playTone(680, 90, 0.21, 0.028, 'triangle');
}

function cast(name, values, first) {
  const p = game.player;
  if (name === 'Storm Thread') return chain(first, values);
  if (name === 'Cinder Brand') {
    let target = first;
    for (const f of game.foes) if (f.hp > target.hp && dist(p, f) < 10) target = f;
    effect('brand', target, 2, { target, ...values, ticks: 0 });
    playTone(260, 62, 0.42, 0.04, 'triangle');
  } else if (name === 'Briar Snare') {
    effect('briars', first, 1.05, values);
    for (const f of game.foes)
      if (f.hp > 0 && dist(first, f) <= values.radius) {
        f.root = Math.max(f.root || 0, values.hold * (f.type === 3 ? 0.25 : 1));
        hit(f, values.power, name);
      }
    playTone(175, 480, 0.3, 0.032);
  } else if (name === 'Frostwheel') {
    const a = Math.atan2(first.x - p.x, first.z - p.z);
    effect('wheel', p, 1.3, {
      power: values.power,
      ox: p.x,
      oz: p.z,
      dx: sin(a),
      dz: cos(a),
      seen: new Set(),
      trail: [],
    });
    playTone(1180, 370, 0.31, 0.025);
  }
}

// Test the swept blade, including the final step when the mage dashes to catch it.
function advanceBlade(e, x, z) {
  const dx = x - e.x,
    dz = z - e.z;
  for (const f of game.foes) {
    if (f.hp <= 0 || e.seen.has(f)) continue;
    const t = clamp(((f.x - e.x) * dx + (f.z - e.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    if (Math.hypot(f.x - e.x - t * dx, f.z - e.z - t * dz) > 0.68 + 0.33 * f.s) continue;
    e.seen.add(f);
    hit(f, e.power, 'Frostwheel');
  }
  e.x = x;
  e.z = z;
  e.trail.push([x, 0.86, z]);
  if (e.trail.length > 9) e.trail.shift();
}

function wheel(e, age) {
  if (e.caught) return;
  const half = 0.6;
  if (!e.returning) {
    const r = 10 * sin((Math.min(1, age / half) * Math.PI) / 2);
    advanceBlade(e, e.ox + e.dx * r, e.oz + e.dz * r);
    if (age < half) return;
    e.returning = true;
    e.seen.clear();
  }
  const t = clamp((age - half) / half, 0, 1);
  const x = e.ox + 10 * e.dx,
    z = e.oz + 10 * e.dz;
  advanceBlade(e, x + (game.player.x - x) * t, z + (game.player.z - z) * t);
  e.caught = t === 1;
}

const names = Object.keys(wildMagic);
export function updateWildMagic(dt) {
  const p = game.player;
  for (const name of names) {
    const rank = p.spellRanks[name];
    if (!rank) continue;
    p.cooldowns[name] = Math.max(0, (p.cooldowns[name] || 0) - dt);
    if (p.cooldowns[name]) continue;
    const first = nearest(p, new Set(), 10);
    if (!first) continue;
    const values = wildMagic[name](rank);
    cast(name, values, first);
    p.cooldowns[name] = values.delay;
  }
  for (const e of game.spells) {
    const age = game.time - e.start;
    if (e.kind === 'wheel') wheel(e, age);
    if (e.kind !== 'brand') continue;
    if (e.target.hp <= 0) {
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
