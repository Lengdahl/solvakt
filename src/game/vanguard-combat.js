import { game } from '../core/session.js';
import { playTone } from '../core/audio.js';
import { dist, PI, cos, sin } from '../core/math.js';
import { bladeStats, guardStats, tossStats, rallyCap, steelSkills, steelValues } from './vanguard.js';
import { dyes, heal, staffSpell } from './gear.js';
import { hit, targetable, strongest, ripple, burst } from './combat.js';
import { evolved } from './evolutions.js';

function effect(type, origin, duration, color, options = {}) {
  game.spells.push({
    kind: 'steel',
    type,
    x: origin.x,
    z: origin.z,
    y: origin.y || 0,
    start: game.time,
    duration,
    color,
    ...options,
  });
}
const bearing = (p, f) => Math.atan2(f.x - p.x, f.z - p.z);
const grounded = (f) => targetable(f) && !f.flight;
function shieldTrail(p, f, color, bend = 0) {
  effect('disc', p, 0.5, color, { tx: f.x, tz: f.z, ty: (f.lift || 0) + (f.s || 1) * 0.86, bend });
}

export function raiseShield() {
  const p = game.player,
    v = guardStats(game.vanguard, game.powers);
  p.guardUntil = game.time + v.window;
  p.novaCD = v.delay;
  p.guardStart = game.time;
  for (const f of game.foes)
    if (f.trial?.kind === 'freeze' && dist(f, p) <= 5.15) f.trial.interrupted = true;
  playTone(265, 690, 0.19, 0.035, 'triangle');
}

// Wounds expire independently. One swing gets one allowance, regardless of cleave or overkill.
function rally(p) {
  if (p.hp <= 0 || p.hp >= p.max || game.boss?.healLockUntil > game.time) return;
  let budget = Math.min(p.max - p.hp, rallyCap(game)),
    amount = 0;
  for (const wound of p.wounds) {
    if (wound.until <= game.time) continue;
    const n = Math.min(budget, wound.hp);
    amount += n;
    wound.hp -= n;
    budget -= n;
    if (!budget) break;
  }
  if (!amount) return;
  p.hp += amount;
  game.healing.Rally = (game.healing.Rally || 0) + amount;
  effect('mend', p, 0.42, '#ffb538');
}

function toss(p, foe) {
  const v = tossStats(game.vanguard, game.powers);
  p.tossCD = v.delay;
  p.throwTime = game.time;
  const color = dyes[game.staff.school];
  shieldTrail(p, foe, color);
  hit(foe, v.power, 'Shield Toss');
  if (game.vanguard[32]) hit(foe, v.power * 0.6, 'Shield Toss');
  if (game.vanguard[25]) {
    const second = strongest(game, foe, 6, foe);
    if (second) {
      shieldTrail(foe, second, color);
      hit(second, v.power, 'Shield Toss');
    }
  }
  playTone(610, 145, 0.18, 0.016, 'triangle');
}
export function swingSword(dt) {
  const { player: p, vanguard: r, powers } = game;
  p.tossCD -= dt;
  if ((p.cd -= dt) > 1e-8 || p.hp <= 0) return;
  const v = bladeStats(r, powers);
  const near = game.foes
    .filter((f) => grounded(f) && dist(p, f) <= v.range + (f.type === 3 ? 0.95 : 0))
    .sort((a, b) => dist(p, a) - dist(p, b));
  if (!near.length) {
    if (p.tossCD <= 1e-8) {
      const foe = strongest(game, p, tossStats(r, powers).range);
      if (foe) toss(p, foe);
    }
    return;
  }
  const fin = p.combo === 2,
    wide = fin && r[12],
    angle = bearing(p, near[0]);
  const halfArc = wide ? PI : fin ? (100 * PI) / 180 : (70 * PI) / 180;
  const color = dyes[game.staff.school];
  p.cut = { time: game.time, angle, index: p.combo };
  p.combo = (p.combo + 1) % 3;
  p.cd = v.delay;
  effect('cut', p, fin ? 0.39 : 0.3, color, { angle, halfArc, radius: v.range, index: p.cut.index });
  let hits = 0;
  for (const f of near) {
    if (cos(bearing(p, f) - angle) < cos(halfArc)) continue;
    if (!hit(f, (fin ? v.finish : v.power) * (hits ? v.cleave : 1), staffSpell)) continue;
    if (fin && f.hp > 0 && f.type < 3 && !f.warden && !f.summoner) {
      const d = Math.max(0.01, dist(p, f));
      f.x += (0.6 * (f.x - p.x)) / d;
      f.z += (0.6 * (f.z - p.z)) / d;
    }
    if (++hits >= (wide ? 8 : 4)) break;
  }
  if (hits) rally(p);
  if (fin && v.echo) {
    for (const f of r[28] ? near : near.slice(0, 1)) {
      hit(f, v.finish * v.echo, 'Sunbreaker');
      effect('sun', f, 0.32, '#ffbf43', { radius: 1.1 });
    }
  }
  playTone(fin ? 235 : 320, fin ? 48 : 85, 0.135, fin ? 0.042 : 0.025, 'triangle');
}

function bash(p, r) {
  const v = guardStats(r, game.powers);
  p.bash = false;
  p.bashTime = game.time;
  for (const f of game.foes) {
    if (!grounded(f) || dist(p, f) > v.radius + (f.type === 3 ? 0.95 : 0)) continue;
    hit(f, v.power, 'Counterguard');
    if (f.type !== 3 && !f.warden) f.frozen = Math.max(f.frozen || 0, v.stun);
  }
  effect('bash', p, 0.42, '#66efff', { radius: v.radius });
  playTone(850, 190, 0.25, 0.056, 'triangle');
}
function cast(p, skill, v) {
  const { name, color } = skill;
  if (name === 'Briar Salve') {
    if (p.hp >= 0.75 * p.max || game.boss?.healLockUntil > game.time) return false;
    heal(game, v.heals, name);
    effect('mend', p, 0.85, '#85ffb4');
    ripple(p, 1.8, '#92ff7e');
  } else if (name === 'Wind Spurs') {
    if (!p.moving) return false;
    if (v.clear) p.chillUntil = 0;
    p.windUntil = game.time + v.duration;
    p.windSpeed = v.speed;
    effect('wind', p, v.duration, color);
  } else if (name === 'Shieldbound') {
    const targets = game.foes
      .filter((f) => targetable(f) && dist(p, f) < v.range)
      .sort(
        (a, b) =>
          Number(b.type === 3) - Number(a.type === 3) ||
          (a.type === 3 ? dist(p, a) - dist(p, b) : b.hp - a.hp),
      );
    if (!targets.length) return false;
    for (const [i, f] of targets.slice(0, v.targets).entries()) {
      shieldTrail(p, f, color, ((i % 3) - 1) * 0.7);
      hit(f, v.power, name);
      if (!i && v.extra)
        for (const d of [-1, 1]) {
          shieldTrail(p, f, color, d * 1.6);
          hit(f, v.power * 0.5, name);
        }
    }
  } else if (name === 'Sundering Thrust') {
    const f = strongest(game, p, v.range, game.boss?.flight ? game.boss : null);
    if (!f || f.flight) return false;
    const a = bearing(p, f),
      range = v.pierce ? v.range : dist(p, f) + 0.6;
    for (const foe of game.foes) {
      if (!grounded(foe)) continue;
      const x = foe.x - p.x,
        z = foe.z - p.z,
        along = x * sin(a) + z * cos(a);
      if (
        foe === f ||
        (v.pierce && along >= 0 && along <= range && Math.abs(x * cos(a) - z * sin(a)) < 0.8)
      )
        hit(foe, v.power, name);
    }
    effect('thrust', p, 0.36, color, { angle: a, radius: range });
  } else {
    const target = v.range ? strongest(game, p, v.range) : p;
    if (!target) return false;
    const foes = game.foes.filter(
      (f) => targetable(f) && (v.range || !f.flight) && dist(target, f) <= v.radius,
    );
    if (!foes.length) return false;
    const halo = name === 'Iron Halo';
    for (const f of foes) {
      hit(f, v.power, name);
      if (v.mark) {
        f.bannerUntil = game.time + v.duration;
        f.bannerBonus = v.mark;
      }
      if (v.hold && (!halo || (f.type !== 3 && !f.warden)))
        f.frozen = Math.max(f.frozen || 0, v.hold * (f.type === 3 || f.warden ? 0.22 : 1));
    }
    const type = v.mark ? 'banner' : halo ? 'halo' : v.hold ? 'ice' : 'sun';
    effect(type, target, v.duration || 0.56, color, { radius: v.radius });
    ripple(target, v.radius, color);
    burst(target.x, target.z, color, 7);
  }
  playTone(460, 155, 0.18, 0.024, 'triangle');
  return true;
}
export function updateSteel(dt) {
  const { player: p, vanguard: r, powers } = game;
  p.wounds = p.wounds.filter((w) => w.hp > 0 && w.until > game.time);
  if (p.bash && p.hp > 0) bash(p, r);
  for (const skill of steelSkills) {
    const name = skill.name,
      rank = p.spellRanks[name];
    if (!rank) continue;
    const left = (p.cooldowns[name] ?? 0.18) - dt;
    p.cooldowns[name] = Math.max(0, left);
    if (left > 1e-8) continue;
    const v = evolved(p, name, steelValues(skill, rank, r, powers, p), powers);
    if (cast(p, skill, v)) p.cooldowns[name] = v.delay;
  }
}
