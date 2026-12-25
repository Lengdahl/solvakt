import { playTone } from '../core/audio.js';
import { cos, dist, sin } from '../core/math.js';
import { game, mode } from '../core/session.js';
import { burst, hit, nearest, ripple } from './combat.js';
import { spellColors } from './constants.js';

const spellIds = [9, 15, 21];

const spellPower = (school, rank) => [32, 18, 25][school] + (rank - 1) * [14, 10, 12][school];
const spellDelay = (school, rank) => [5, 7, 4][school] - 0.5 * (rank - 1);

function spellText(j, rank) {
  let power = spellPower(j, rank);
  return (
    [
      'Pierce foes for ' + power + ' fire damage',
      'Drain ' + power + ' health from nearby foes and heal up to 6 HP',
      'Pierce foes for ' + power + ' damage and freeze them',
    ][j] +
    ' every ' +
    spellDelay(j, rank) +
    's.'
  );
}

function prepareMagic() {
  game.player.timers = [0.6, 1.3, 1, 6, 7, 8];
  game.player.casts = 0;
  spellIds.forEach((id, j) => (game.player.upgrade[10 + j] = game.stats[id]));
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
    rank = player.upgrade[10 + j],
    power = spellPower(j, rank);
  if (j === 0) {
    shootLine(j, target, 0, power);
    if (s[11]) shootLine(j, nearest(player, new Set([target]), 10) || target, 0, power);
  } else if (j === 1) {
    let count = 0;
    animateSpell('drain', player, 0.8, { j, r: 5 });
    for (let f of game.foes)
      if (f.hp > 0 && dist(f, player) <= 5) {
        if (count < 9) animateSpell('thread', f, 0.57, { j });
        count++;
        hit(f, power, 'Jade Tithe');
        if (s[17]) f.root = f.type === 3 ? 0.5 : 2;
      }
    player.hp = Math.min(player.max, player.hp + Math.min(6, count * 2));
  } else for (const angle of s[23] ? [-0.35, 0, 0.35] : [0]) shootLine(j, target, angle, power);
  player.timers[j] = spellDelay(j, rank);
  playTone([320, 410, 1420][j], [76, 970, 520][j], 0.35, 0.034, j === 0 ? 'triangle' : 'sine');
}

function updateSpells(dt) {
  const player = game.player,
    s = game.stats;
  for (let j = 0; j < 3; j++) {
    if (player.upgrade[j + 10] && (player.timers[j] -= dt) <= 0) {
      const f = nearest(player, new Set(), j === 1 ? 5 : 10);
      if (f) castSchool(j, f);
    }
    if (!s[14 + j * 6] || (player.timers[3 + j] -= dt) > 0) continue;
    const target = j === 0 ? nearest(player, new Set(), 10) : player;
    if (!target) continue;
    player.timers[3 + j] = [12, 15, 13][j];
    animateSpell('field', target, [2.6, 5.1, 3.1][j], {
      j,
      r: [3.6, 4.1, 5.4][j],
      pulse: j === 1 ? 1 : 0.15,
    });
    playTone(200, 640, 0.6, 0.05);
  }
  for (let e of game.spells) {
    let age = game.time - e.start;
    if (e.kind === 'pierce') {
      // Sweep the full travel segment so a slow frame can't skip a target.
      e.travel = age * 16;
      for (let f of game.foes) {
        if (f.hp <= 0 || e.seen.has(f)) continue;
        let x = f.x - e.x,
          z = f.z - e.z,
          d = x * e.dx + z * e.dz;
        const r = (e.j === 0 ? 0.85 : 0.43) + 0.4 * f.s;
        if (d < e.travel - dt * 16 - r || d > e.travel + r || Math.abs(x * e.dz - z * e.dx) > r)
          continue;
        e.seen.add(f);
        if (e.j === 2) freezeFoe(f, 1.4);
        hit(f, e.power, e.j === 0 ? 'Ashwing' : 'Rime Needle');
        burst(f.x, f.z, spellColors[e.j], 5);
      }
    }
    if (e.kind !== 'field') continue;
    if (e.j === 2) {
      e.x = player.x;
      e.z = player.z;
    }
    if (age < e.pulse) continue;
    e.pulse += e.j === 1 ? 1 : 0.5;
    if (e.j === 1) {
      if (dist(e, player) <= e.r) {
        player.hp = Math.min(player.max, player.hp + 5);
        ripple(player, 1.3, '#69ffb5');
      }
    } else
      for (let f of game.foes)
        if (f.hp > 0 && dist(e, f) < e.r) {
          if (e.j === 2) freezeFoe(f, 0.62);
          hit(f, e.j === 0 ? 22 : 15, e.j === 0 ? 'Ash Altar' : 'Snow Dance');
        }
  }
}

function nova() {
  if (mode !== 'play' || game.player.novaCD > 0) return;
  let player = game.player;
  player.novaCD = 8 - 2 * game.stats[8];
  if (game.time < 4) game.hint = 0;
  player.frostTime = game.time;
  game.spells.push({ kind: 'frost', x: player.x, z: player.z, start: game.time, duration: 1.04 });
  for (let f of game.foes)
    if (dist(player, f) <= 5.15) {
      f.frozen = f.type === 3 ? 0.65 : 2.6;
      hit(f, 22 + player.level * 2, 'Winter Bell');
    }
  playTone(1200, 120, 0.5, 0.083, 'triangle');
}

function updateMeteors(game, dt) {
  const player = game.player,
    rank = player.upgrade[9];
  if (!rank) return;
  if ((player.meteor -= dt) <= 0) {
    const targets = game.foes.filter((f) => f.hp > 0 && dist(f, player) < 10.5);
    if (targets.length) {
      // Favor clusters and the boss, even if they are behind the mage.
      const radius = 2.65 + 0.25 * (rank - 1);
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
      player.meteor = 5 - (rank - 1) * 0.5;
      game.spells.push({
        kind: 'meteor',
        start: game.time,
        duration: 1.15,
        x: target.x,
        z: target.z,
        radius,
        target,
        damage: (50 + 25 * (rank - 1)) * (1 + 0.3 * game.stats[2]),
      });
      playTone(470, 90, 0.46, 0.046, 'triangle');
    }
  }
  for (let e of game.spells) {
    if (e.kind !== 'meteor' || e.landed) continue;
    const age = game.time - e.start;
    if (age < 0.4 && e.target.hp > 0) {
      e.x = e.target.x;
      e.z = e.target.z;
    }
    if (age < 0.58) continue;
    e.landed = true;
    for (let f of game.foes) if (dist(f, e) <= e.radius + 0.3 * f.s) hit(f, e.damage, 'Falling Sun');
    burst(e.x, e.z, '#ffb84c', 16);
    playTone(135, 36, 0.43, 0.105, 'triangle');
  }
}

export { nova, prepareMagic, spellIds, spellText, updateMeteors, updateSpells };
