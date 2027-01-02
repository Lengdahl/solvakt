import { updateSteel, raiseShield } from './vanguard-combat.js';
import { updateRanger, castBriarburst } from './ranger-combat.js';
import { updateAftershocks } from './aftershocks.js';
import { evolved } from './evolutions.js';
import { graveChill } from './classes.js';
import { updateNecromancy } from './necromancy.js';
import {
  meteorRadius,
  spellRange,
  meteorMultiplier,
  meteorPower,
  novaPower,
  novaDelay,
  fieldFor,
  meteorDelay,
  spellPower,
  spellDelay,
} from './balance.js';
import { updateWildMagic } from './wild-magic.js';
import { spellIds, spellName } from './progression.js';
import { heal } from './gear.js';
import { playTone } from '../core/audio.js';
import { cos, dist, sin } from '../core/math.js';
import { game, mode } from '../core/session.js';
import { burst, hit, nearest, ripple, targetable } from './combat.js';
import { spellColors } from './constants.js';

const pactNames = spellIds.map(spellName);

function prepareMagic() {
  game.player.timers = [0.6, 1.3, 1, 6, 7, 8];
  game.player.casts = 0;
}

function animateSpell(kind, o, duration, extra = {}) {
  let e = { kind, x: o.x, z: o.z, start: game.time, duration, magic: true, ...extra };
  game.spells.push(e);
  return e;
}

function freezeFoe(f, duration) {
  f.frozen = Math.max(f.frozen || 0, f.type === 3 ? duration * 0.22 : duration);
}

function shootLine(j, target, angle, power) {
  const player = game.player,
    a = Math.atan2(target.x - player.x, target.z - player.z) + angle;
  animateSpell('pierce', player, 0.8, { j, a, dx: sin(a), dz: cos(a), power, seen: new Set() });
}

function castSchool(j, target) {
  const player = game.player,
    s = game.stats,
    rank = player.spellRanks[pactNames[j]],
    v = evolved(player, pactNames[j], {
      power: spellPower(j, rank),
      radius: 5,
      heals: 2,
      targets: 3,
      delay: spellDelay(j, rank),
    }),
    power = v.power;
  if (j === 0) {
    shootLine(j, target, 0, power);
    if (player.evolutions?.Ashwing === 'flock')
      for (const a of [-0.48, 0.48]) shootLine(j, target, a, power * 0.6);
    if (game.powers?.wing) shootLine(j, target, Math.PI, power);
    if (s[11]) shootLine(j, nearest(player, new Set([target]), spellRange) || target, 0, power);
  } else if (j === 1) {
    let count = 0;
    animateSpell('drain', player, 0.8, { j, r: v.radius });
    for (let f of game.foes)
      if (targetable(f) && dist(f, player) <= v.radius) {
        if (count < 9) animateSpell('thread', f, 0.57, { j });
        count++;
        hit(f, power, 'Jade Tithe');
        if (s[17]) f.root = Math.max(f.root || 0, f.type === 3 ? 0.5 : 2);
      }
    heal(game, Math.min(v.targets, count) * v.heals, 'Jade Tithe');
    if (game.powers?.lotus) player.novaCD = Math.max(0, player.novaCD - 2);
  } else {
    for (const angle of s[23] ? [-0.35, 0, 0.35] : [0]) shootLine(j, target, angle, power);
    if (player.evolutions?.['Rime Needle'] === 'fan')
      for (const a of [-0.17, 0.17]) shootLine(j, target, a, power * 0.55);
  }
  player.timers[j] = v.delay;
  playTone([320, 410, 1420][j], [76, 970, 520][j], 0.35, 0.034, j === 0 ? 'triangle' : 'sine');
}

function updateSpells(dt) {
  if (game.vanguard) return updateSteel(dt);
  if (game.ranger) return updateRanger(dt);
  const player = game.player,
    s = game.stats;
  for (let j = 0; j < 3; j++) {
    if (player.spellRanks[pactNames[j]] && (player.timers[j] -= dt) <= 0) {
      const f = nearest(
        player,
        new Set(),
        j === 1 ? (player.evolutions?.['Jade Tithe'] === 'feast' ? 7 : 5) : spellRange,
      );
      if (f) castSchool(j, f);
    }
    if (!s[14 + j * 6] || (player.timers[3 + j] -= dt) > 0) continue;
    const target = j === 0 ? nearest(player, new Set(), spellRange) : player;
    if (!target) continue;
    const field = fieldFor(j, s);
    player.timers[3 + j] = field.delay;
    animateSpell('field', target, field.duration, {
      j,
      ...field,
      pulse: j === 1 ? 1 : 0.15,
    });
    playTone(200, 640, 0.6, 0.05);
  }
  if (game.hero && game.hero !== 'mage') updateNecromancy(dt);
  updateWildMagic(dt);
  updateAftershocks();
  for (let e of game.spells) {
    let age = game.time - e.start;
    if (e.kind === 'pierce') {
      // Sweep the full travel segment so a slow frame can't skip a target.
      e.travel = age * 16;
      for (let f of game.foes) {
        if (!targetable(f) || e.seen.has(f)) continue;
        let x = f.x - e.x,
          z = f.z - e.z,
          d = x * e.dx + z * e.dz;
        const r =
          (e.j === 0 ? (player.evolutions?.Ashwing === 'cinder' ? 1.4 : 0.85) : 0.43) + 0.4 * f.s;
        if (d < e.travel - dt * 16 - r || d > e.travel + r || Math.abs(x * e.dz - z * e.dx) > r)
          continue;
        e.seen.add(f);
        if (e.j === 2) freezeFoe(f, player.evolutions?.['Rime Needle'] === 'ice' ? 2.4 : 1.4);
        hit(f, e.power, e.j === 0 ? 'Ashwing' : 'Rime Needle');
        burst(f.x, f.z, spellColors[e.j], 5);
      }
    }
    if (e.kind !== 'field') continue;
    if (e.follow) {
      e.x = player.x;
      e.z = player.z;
    }
    if (!e.pulses || age < e.pulse) continue;
    e.pulses--;
    e.pulse += e.j === 1 ? 1 : 0.5;
    if (e.j === 1) {
      if (dist(e, player) <= e.r) {
        heal(game, e.power, 'Sacred Cedar');
        ripple(player, 1.3, '#69ffb5');
      }
    } else
      for (let f of game.foes)
        if (targetable(f) && dist(e, f) < e.r) {
          if (e.j === 2) freezeFoe(f, e.freeze);
          hit(f, e.power, e.j === 0 ? 'Ash Altar' : 'Snow Dance');
        }
  }
}

function castGraveChill(player) {
  const { name, delay, radius, duration, fear, power } = graveChill;
  player.novaCD = delay;
  player.dreadTime = game.time;
  game.spells.push({
    kind: 'dread',
    x: player.x,
    y: player.y,
    z: player.z,
    start: game.time,
    duration: 0.95,
    r: radius,
  });
  for (const f of game.foes) {
    if (!targetable(f) || dist(player, f) > radius) continue;
    if (f.trial?.kind === 'freeze') f.trial.interrupted = true;
    // The opening hit applies the mark. Only follow-up attacks benefit.
    if (!hit(f, power(player.level), name) || f.hp <= 0) continue;
    f.dreadUntil = game.time + duration;
    if (game.powers?.boneWard && f.type === 3) game.boneShield = true;
    if (game.powers?.terror) {
      f.hexUntil = Math.max(f.hexUntil || 0, game.time + 4);
      if (f.type !== 3 && !f.warden) f.root = Math.max(f.root || 0, 2);
    }
    if (f.type !== 3 && !f.warden) f.fearUntil = game.time + fear;
  }
  playTone(235, 48, 0.65, 0.078, 'triangle');
  playTone(530, 115, 0.42, 0.028, 'sine');
}

function nova() {
  if (mode !== 'play' || game.player.fall || game.player.novaCD > 0) return;
  let player = game.player;
  if (game.time < 4) game.hint = 0;
  if (game.vanguard) return raiseShield();
  if (game.ranger) return castBriarburst();
  if (game.soul) return castGraveChill(player);
  player.novaCD = novaDelay(game.stats);
  player.frostTime = game.time;
  game.spells.push({ kind: 'frost', x: player.x, z: player.z, start: game.time, duration: 1.04 });
  for (let f of game.foes)
    if (targetable(f) && dist(player, f) <= 5.15) {
      if (f.trial?.kind === 'freeze') f.trial.interrupted = true;
      f.frozen = f.type === 3 ? 0.65 : 2.6;
      hit(f, novaPower(player.level), 'Winter Bell');
    }
  playTone(1200, 120, 0.5, 0.083, 'triangle');
}

function updateMeteors(game, dt) {
  const player = game.player,
    rank = player.spellRanks['Falling Sun'];
  if (!rank) return;
  if ((player.meteor -= dt) <= 0) {
    const targets = game.foes.filter((f) => targetable(f) && dist(f, player) < spellRange);
    if (targets.length) {
      // Favor clusters and the boss, even if they are behind the mage.
      const v = evolved(player, 'Falling Sun', {
        radius: meteorRadius(rank),
        power: meteorPower(rank),
        delay: meteorDelay(rank),
      });
      const radius = v.radius;
      let target = null,
        highest = -Infinity;
      for (let f of targets) {
        let score = (f.type === 3 ? 15 : 0) - dist(player, f) * 0.04;
        for (let o of targets) if (dist(f, o) < radius) score++;
        if (score > highest) {
          target = f;
          highest = score;
        }
      }
      player.meteor = v.delay;
      const shower = player.evolutions?.['Falling Sun'] === 'shower';
      const count = shower ? 3 : 1;
      const others = targets.filter((f) => f !== target);
      const total = count + (game.powers?.sun ? 2 : 0);
      for (let i = 0; i < total; i++) {
        const aim = i === 0 || !others.length ? target : others[(i - 1) % others.length];
        game.spells.push({
          kind: 'meteor',
          wait: i * 0.12,
          start: game.time,
          duration: 1.15 + i * 0.12,
          x: aim.x,
          z: aim.z,
          radius: i >= count ? meteorRadius(rank) * 0.65 : radius,
          target: aim,
          damage: i >= count ? meteorPower(rank) * 0.18 : v.power,
        });
      }
      playTone(470, 90, 0.46, 0.046, 'triangle');
    }
  }
  for (let e of game.spells) {
    if (e.kind !== 'meteor' || e.landed) continue;
    const age = game.time - e.start - (e.wait || 0);
    if (age < 0) continue;
    if (age < 0.4 && targetable(e.target)) {
      e.x = e.target.x;
      e.z = e.target.z;
    }
    if (age < 0.58) continue;
    e.landed = true;
    for (const f of game.foes) {
      if (!targetable(f)) continue;
      const scale = meteorMultiplier(dist(f, e), e.radius);
      if (scale) hit(f, e.damage * scale, 'Falling Sun');
    }
    burst(e.x, e.z, '#ffb84c', 16);
    playTone(135, 36, 0.43, 0.105, 'triangle');
  }
}

export { nova, prepareMagic, updateMeteors, updateSpells };
