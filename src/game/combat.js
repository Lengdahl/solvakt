import { guardStats, rallyTime } from './vanguard.js';
import { graveChill } from './classes.js';
import { frozenBonus, talentBonus, thornPower } from './balance.js';
import { damageSchool, minionBonus, staffSpell } from './gear.js';
import { playTone } from '../core/audio.js';
import { TAU, cos, dist, rand, sin } from '../core/math.js';
import { game, hint } from '../core/session.js';

function burst(x, z, color, count = 6) {
  for (let i = 0; i < count; i++) {
    let a = rand() * TAU,
      r = 0.8 + rand() * 3;
    game.fx.push({
      x,
      z,
      y: 0.68,
      vx: cos(a) * r,
      vz: sin(a) * r,
      vy: 1.2 + rand() * 2,
      color,
      life: 0.2 + rand() * 0.26,
      size: 0.025 + rand() * 0.06,
    });
  }
}

function ripple(o, r, color) {
  game.fx.push({ x: o.x, z: o.z, r, color, life: 0.43, full: 0.43 });
}

export const targetable = (f) => f?.hp > 0 && !f.wardens;

// Channeling bosses are guarded except for the bull's damage challenge.
export function bossMultiplier(f) {
  if (f?.wardens) return 0;
  if (f?.exposed > 0) return 1.35;
  if (f?.rift?.sealed) return 0.25;
  if (f?.trial && f.trial.kind !== 'rage') return 0.35;
  return 1;
}

// The action bar previews the same hit before overkill, without changing enemy health.
export function damageFor(run, amount, source, target) {
  amount *= 1 + talentBonus(run.stats, source) / 100;
  const school = damageSchool(source, run.staff);
  // One additive gear multiplier, including secondary strikes and spell previews.
  if (school != null) amount *= 1 + (run.gear.bonus[school] + minionBonus(run.gear, source)) / 100;
  if (target) {
    if (target.bannerUntil > run.time) amount *= 1 + target.bannerBonus / 100;
    if (target.markUntil > run.time && source !== 'Briarburst') amount *= 1 + target.markBonus / 100;
    if (run.vanguard?.[13] && source === staffSpell && target.type >= 2) amount *= 1.35;
    if (run.ranger?.[13] && source === staffSpell && target.type >= 2) amount *= 1.35;
    if (target.dreadUntil > run.time && source !== graveChill.name) amount *= 1 + graveChill.bonus / 100;
    if (
      source === 'Marrow Spike' &&
      target.hp < target.max * (run.player?.evolutions?.['Marrow Spike'] === 'impale' ? 0.55 : 0.35)
    )
      amount *= 1.4;
    if (source === 'Blood Moon' && target.hexUntil > run.time)
      amount *= 1 + (run.soul?.moonBonus ?? 35) / 100;
    if (run.stats[10] && target.hp < 0.3 * target.max) amount *= 1.25;
    if (run.stats[13] && target.type >= 2) amount *= 1.3;
    if (target.frozen > 0) amount *= 1 + frozenBonus(source, run.stats) / 100;
  }
  return amount * bossMultiplier(target);
}

function hit(f, amount, source, secondary = false) {
  if (!targetable(f)) return;
  amount = damageFor(game, amount, source, f);
  // Credit only health removed after bonuses. A finishing blow cannot inflate the report.
  const dealt = Math.min(amount, f.hp - (f.hpFloor || 0));
  if (dealt <= 0) return;
  game.damage[source] = (game.damage[source] ?? 0) + dealt;
  f.hp -= dealt;
  f.flash = 0.08;
  if (f.hp <= 0) {
    game.kills++;
    if (game.powers?.boneWard && game.kills % 12 === 0) {
      game.boneShield = true;
      ripple(game.player, 1.8, '#be92ff');
    }
    if (
      !secondary &&
      game.powers?.winter &&
      f.frozen > 0 &&
      (source === 'Winter Bell' || source === 'Rime Needle')
    ) {
      ripple(f, 2.5, '#8bdfff');
      for (const other of game.foes)
        if (targetable(other) && dist(f, other) <= 2.5) hit(other, 25, source, true);
    }
    burst(f.x, f.z, '#ffc25e', 8);
    if (game.rules?.traps && f.type === 2 && (f.warden || !f.summoner))
      game.warnings.push({ x: f.x, z: f.z, r: 2.25, life: 1.3, full: 1.3, ice: true });
    if (f.warden || f.titan || f.keeper || f.rift || f.echo) return dealt;
    game.drops.push({ x: f.x, z: f.z, value: f.type === 2 ? 3 : 1 });
    if (rand() < 0.024) game.drops.push({ x: f.x + 0.33, z: f.z, heal: true });
  } else burst(f.x, f.z, '#ffe9b7', 2);
  return dealt;
}

function incomingDamage(n) {
  const player = game.player;
  if (player.immune > 0) return 0;
  if (
    game.boneShield ||
    ((game.powers?.shelter || game.powers?.pineguard) && game.time >= game.wardReady)
  ) {
    game.boneShield = false;
    game.wardReady = game.time + 18;
    player.immune = 0.78;
    ripple(player, 2.5, game.soul ? '#cb89ff' : '#ffce67');
    hint((game.ranger ? 'Pine Resin' : game.soul ? 'Ossuary' : 'Amber Heart') + ' · Blocked', 1.2);
    return 0;
  }
  if (game.soul?.ossify && game.foes.some((f) => targetable(f) && dist(f, player) <= 3)) n *= 0.85;
  if (game.soul?.lastStand && player.hp < player.max / 2) n *= 0.75;
  return Math.round(
    n *
      (game.rules?.damage ?? 1) *
      (game.endless ? 1 : 1 + 0.095 * game.region) *
      (1 - 0.1 * game.stats[5]),
  );
}

// A simultaneous environmental cost sets a floor on the hit. It cannot
// consume a ward or trigger retaliation by itself, but revives still apply.
function hurt(n, { minimum = 0, hazard = false } = {}) {
  const player = game.player;
  let attack = n ? incomingDamage(n) : 0;
  const direct = game.vanguard && !hazard && !minimum && attack > 0;
  if (direct && player.guardUntil > game.time) {
    attack = Math.ceil((attack * (100 - guardStats(game.vanguard).reduce)) / 100);
    player.guardUntil = 0;
    player.bash = true;
    if (game.vanguard[30]) player.dashCD = 0;
  }
  const damage = Math.min(player.hp, Math.max(minimum, attack));
  if (!damage) return 0;
  player.immune = Math.max(player.immune, 0.78);
  game.hurt = 0.32;
  game.shake = 0.34;
  player.hp -= damage;
  if (direct && player.hp > 0 && damage >= 3)
    player.wounds.push({ hp: Math.floor(damage * 0.4), until: game.time + rallyTime(game.vanguard) });
  if (attack && game.stats[18]) {
    ripple(player, 4, '#70faad');
    for (const f of game.foes) if (dist(player, f) < 4) hit(f, thornPower, 'Thorn Knot');
  }
  if (player.hp === 0 && (game.stats[19] || game.soul?.phylactery) && !player.revived) {
    player.revived = true;
    player.hp = Math.ceil(player.max * (game.soul?.phylactery ? 0.25 : 0.35));
    if (game.soul?.phylactery)
      for (const f of game.foes)
        if (targetable(f) && dist(f, player) <= 5)
          f.frozen = Math.max(f.frozen || 0, f.type === 3 ? 0.5 : 2);
    player.immune = 2;
    ripple(player, 5, '#fff093');
    hint((game.soul ? 'Phylactery' : 'Last Lantern') + ' · A second chance', 2);
  }
  playTone(140, 46, 0.26, 0.08, 'triangle');
  burst(player.x, player.z, '#ff4245', 9);
  return damage;
}

// Single-target spells favor a living boss, then current health, then distance.
export function strongest(run, origin, range, exclude = null) {
  let best = null,
    nearestDistance = Infinity;
  for (const f of run.foes) {
    if (f === exclude || !targetable(f)) continue;
    const d = dist(origin, f);
    if (d >= range) continue;
    // When two guardians fight together, moving closer lets the player focus either.
    if (f.type === 3) {
      if (best?.type !== 3 || d < nearestDistance) {
        best = f;
        nearestDistance = d;
      }
      continue;
    }
    if (best?.type === 3) continue;
    if (!best || f.hp > best.hp || (f.hp === best.hp && d < nearestDistance)) {
      best = f;
      nearestDistance = d;
    }
  }
  return best;
}

function nearest(o, skip, r) {
  let target = null;
  for (let f of game.foes) {
    if (!targetable(f) || skip.has(f)) continue;
    let d = dist(o, f);
    if (d < r) {
      r = d;
      target = f;
    }
  }
  return target;
}

function resolveWarnings(dt) {
  const player = game.player;
  for (let w of game.warnings) {
    if ((w.life -= dt) <= 0) {
      ripple(w, w.r, w.ice ? '#55e3ff' : '#ff5e30');
      burst(w.x, w.z, w.ice ? '#b9f4ff' : '#ff7650', 24);
      if (player.y < 0.48 && dist(w, player) < w.r && player.immune <= 0) {
        if (w.ice || game.rules?.frost) {
          player.chillUntil = game.time + 2.25;
          hint('Chilled · Movement slowed', 2.25);
        }
        hurt(w.fireball ? 23 : w.ice ? 18 : 30, { hazard: true });
      }
    }
  }
}

export { burst, hit, hurt, nearest, resolveWarnings, ripple };
