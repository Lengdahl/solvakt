import { game } from '../core/session.js';
import { playTone } from '../core/audio.js';
import { cos, sin, dist, clamp } from '../core/math.js';
import { heal } from './gear.js';
import { hit, targetable, strongest, burst } from './combat.js';
import { briarburst, trailSkills, trailValues, trailRange } from './ranger.js';
import { evolved } from './evolutions.js';

function effect(kind, origin, duration, extra = {}) {
  const e = { kind, x: origin.x, z: origin.z, duration, start: game.time, ...extra };
  game.spells.push(e);
  return e;
}

function around(center, radius, callback) {
  for (const f of game.foes) if (targetable(f) && dist(center, f) <= radius) callback(f);
}

function bind(f, duration) {
  f.root = Math.max(f.root || 0, f.type === 3 || f.warden ? 0.38 : duration);
}

export function castBriarburst() {
  const { player: p, ranger: r } = game;
  const v = briarburst(p.level, r, game.powers);
  p.novaCD = v.delay;
  p.briarTime = game.time;
  if (r[24]) p.dashCD = 0;
  let count = 0;
  effect('bramble', p, 0.68, { radius: v.radius });
  around(p, v.radius, (f) => {
    if (f.trial?.kind === 'freeze') f.trial.interrupted = true;
    if (!hit(f, v.power, v.name)) return;
    bind(f, 1.8);
    f.markUntil = game.time + v.duration;
    f.markBonus = v.mark;
    count++;
  });
  if (r[32]) heal(game, 3 * Math.min(5, count), v.name);
  playTone(680, 105, 0.34, 0.06, 'triangle');
}

// The two wolves share one bite timer. They collide with neither enemies nor pickups.
function wolves(dt, target, v, ready) {
  const pack = (game.wolves ??= []);
  const p = game.player;
  while (pack.length < v.count)
    pack.push({ x: p.x + (pack.length ? 1 : -1), z: p.z, step: 0, bite: -1, a: 0 });
  let landed = false;
  for (const [i, w] of pack.entries()) {
    w.giant = !!v.radius;
    const prey = targetable(target) ? target : null;
    const to = prey || p;
    const d = dist(w, to);
    const stop = prey ? 0.8 + 0.35 * prey.s : 1.55;
    const side = prey && pack.length === 1 ? 0 : (i ? 1 : -1) * 0.63;
    const dx = to.x + side - w.x,
      dz = to.z - w.z;
    const gap = Math.hypot(dx, dz);
    const travel = clamp(gap - stop * 0.69, 0, dt * v.pace);
    if (travel > 0) {
      w.a = Math.atan2(dx, dz);
      w.step += travel * 3.4;
      w.x += (travel * dx) / gap;
      w.z += (travel * dz) / gap;
    }
    w.running = travel > 0.001;
    if (!ready || !prey || d > stop + 0.38) continue;
    w.a = Math.atan2(prey.x - w.x, prey.z - w.z);
    w.bite = game.time;
    let damage = 0;
    const bite = (f) => {
      damage += hit(f, v.power, 'Duskfang') || 0;
    };
    if (v.radius) around(prey, v.radius, bite);
    else bite(prey);
    if (damage && game.ranger[18]) heal(game, 1, 'Duskfang');
    landed = true;
    effect('fang', prey, 0.34);
  }
  return landed;
}

function falcon(target, v, ready) {
  const { player: p, time: t } = game;
  const bird = (game.bird ??= { x: p.x, y: 2.6, z: p.z });
  const launching = ready && target && !bird.dive;
  if (launching) {
    bird.dive = effect('swoop', target, 0.8, {
      startX: bird.x,
      startY: bird.y,
      startZ: bird.z,
      target,
      v,
    });
  }
  const flight = bird.dive;
  const angle = t * 2.7;
  const x = p.x + cos(angle) * 1.6,
    z = p.z + sin(angle) * 1.6,
    y = 2.65 + 0.22 * sin(t * 4);
  if (!flight) {
    Object.assign(bird, { x, y, z, a: -angle });
    return false;
  }
  const u = (t - flight.start) / flight.duration;
  if (u >= 1) {
    bird.dive = null;
    return false;
  }
  if (!flight.hit) {
    // A faster arrow can kill the prey mid-dive. Finish the area attack at
    // the last visible position, using the rank and gear at takeoff.
    if (targetable(flight.target)) {
      flight.x = flight.target.x;
      flight.z = flight.target.z;
    }
    if (u >= 0.5) {
      const { radius, power } = flight.v;
      around(flight, radius, (f) => hit(f, power, 'Sunfalcon'));
      effect('sunburst', flight, 0.54, { radius });
      flight.hit = true;
    }
  }
  const h = 0.5 + 0.4 * flight.target.s;
  const amount = Math.abs(1 - 2 * u);
  const ax = u < 0.5 ? flight.startX : x,
    az = u < 0.5 ? flight.startZ : z;
  bird.x = flight.x + (ax - flight.x) * amount;
  bird.z = flight.z + (az - flight.z) * amount;
  bird.y = h + ((u < 0.5 ? flight.startY : y) - h) * amount + 0.46 * sin(amount * Math.PI);
  bird.a = Math.atan2(ax - flight.x, az - flight.z) + (u < 0.5 ? Math.PI : 0);
  return launching;
}

function release(name, v, target, path) {
  const p = game.player;
  if (name === 'Fern Balm') {
    if (p.hp >= p.max || game.boss?.healLockUntil > game.time) return false;
    if (path === 'trailB') p.chillUntil = 0;
    effect('balm', p, v.hits + 0.2, { v, next: 1 });
  } else if (name === 'Gale Skates') {
    if (!p.moving) return false;
    p.windUntil = game.time + v.duration;
    p.windSpeed = v.speed;
    if (path === 'trailB') p.immune = Math.max(1.2, p.immune);
    effect('gale', p, 0.6);
  } else if (!target) return false;
  else if (name === 'Comet Shaft') {
    const a = Math.atan2(target.x - p.x, target.z - p.z),
      dx = sin(a),
      dz = cos(a);
    effect('comet', p, 0.43, { dx, dz, width: v.width });
    around(p, 16, (f) => {
      const x = f.x - p.x,
        z = f.z - p.z;
      if (x * dx + z * dz >= 0 && Math.abs(x * dz - z * dx) <= v.width + 0.35 * f.s)
        hit(f, v.power, name);
    });
  } else if (name === 'Thistle Mine') {
    effect('mine', target, 3.8, { v, arm: 0.3 });
    if (path === 'trailB') effect('mine', target, 4.4, { v, arm: 0.86 });
  } else if (name === 'Adder Kiss') {
    effect('venom', target, 0.5 * v.hits + 0.15, { v, next: 0.5, target });
    const other = path === 'trailA' && strongest(game, target, 6, target);
    if (other) effect('venom', other, 0.5 * v.hits + 0.15, { v, next: 0.5, target: other });
  } else if (name === 'Sleetfall') {
    effect('sleet', target, 0.4 * v.hits + 0.35, { v, next: 0.4, freeze: path === 'trailB' });
  } else if (name === 'Flint Fan') {
    const group = game.foes.filter((f) => f !== target && targetable(f) && dist(p, f) < trailRange);
    group.sort((a, b) => dist(p, a) - dist(p, b));
    for (const [i, f] of [target, ...group.slice(0, v.targets - 1)].entries()) {
      effect('flint', p, 0.33, { to: [f.x, 0.8 * f.s + (f.lift || 0), f.z] });
      hit(f, v.power * (i === 0 && path === 'trailB' ? 2 : 1), name);
    }
  }
  playTone(name === 'Fern Balm' ? 420 : 560, 190, 0.18, 0.015, 'triangle');
  return true;
}

function pulse(e) {
  const age = game.time - e.start;
  const { v, kind } = e;
  if (kind === 'mine' && !e.spent && age >= e.arm) {
    if (age < e.arm + 3 && !game.foes.some((f) => targetable(f) && dist(e, f) < 1.45)) return;
    e.spent = true;
    around(e, v.radius, (f) => {
      bind(f, v.hold);
      hit(f, v.power, 'Thistle Mine');
    });
    effect('bramble', e, 0.56, { radius: v.radius });
    burst(e.x, e.z, '#c4ff47', 8);
  }
  if (e.next == null || age < e.next) return;
  if (kind === 'balm') heal(game, v.heals, 'Fern Balm');
  if (kind === 'venom' && targetable(e.target)) {
    hit(e.target, v.power, 'Adder Kiss');
    burst(e.target.x, e.target.z, '#caff49', 3);
  }
  if (kind === 'sleet')
    around(e, v.radius, (f) => {
      if (e.freeze) f.frozen = Math.max(f.frozen || 0, f.type === 3 ? 0.15 : 0.65);
      hit(f, v.power, 'Sleetfall');
    });
  e.next += kind === 'sleet' ? 0.4 : kind === 'balm' ? 1 : 0.5;
}

export function updateRanger(dt) {
  const { player: p, ranger: r, powers } = game;
  for (const s of trailSkills) {
    const name = s.name,
      rank = p.spellRanks[name];
    if (!rank) continue;
    const cd = (p.cooldowns[name] = Math.max(0, (p.cooldowns[name] ?? 0.36) - dt));
    const ally = name === 'Duskfang' || name === 'Sunfalcon';
    if (cd && !ally) continue;
    const v = evolved(p, name, trailValues(name, rank, r, powers, p));
    const target = strongest(game, p, trailRange);
    const used =
      name === 'Duskfang'
        ? wolves(dt, target, v, !cd)
        : name === 'Sunfalcon'
          ? falcon(target, v, !cd)
          : release(name, v, target, p.evolutions[name]);
    if (used) p.cooldowns[name] = v.delay;
  }
  for (const e of game.spells) if (e.v) pulse(e);
}
