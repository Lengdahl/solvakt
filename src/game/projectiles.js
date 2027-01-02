import { swingSword } from './vanguard-combat.js';
import { bowStats, echoPercent, secondStringPercent } from './ranger.js';
import { staffSpell, heal } from './gear.js';
import { boltDamage, boltDelay, boltRange } from './balance.js';
import { playTone } from '../core/audio.js';
import { PI, rand, clamp, cos, dist, sin } from '../core/math.js';
import { game } from '../core/session.js';
import { hit, strongest, targetable, ripple } from './combat.js';
import { magePose } from '../render/animation.js';
import { camYaw } from '../render/camera.js';

function enemyHeight(f) {
  return 0.2 + 0.9 * f.s + (f.lift || 0);
}

function fire(f, k, bow, scale = 1) {
  let player = game.player,
    a = Math.atan2(f.x - player.x, f.z - player.z) + k * 0.22;
  if (k === 0) player.castTime = game.time;
  const speed = bow?.speed ?? 15;
  const critical = bow && rand() * 100 < bow.crit;
  game.shots.push({
    speed,
    rangeLimit: bow?.range ?? boltRange,
    arrow: !!bow,
    critical,
    power: bow ? bow.power * scale * (critical ? bow.mult : 1) : null,
    x: player.x + 0.68 * cos(camYaw) + 0.39 * sin(camYaw),
    z: player.z - 0.39 * cos(camYaw) + 0.68 * sin(camYaw),
    vx: sin(a) * speed,
    vz: cos(a) * speed,
    target: f,
    life: 1.1,
    delay: k * 0.07,
    trail: [],
    times: [],
    index: k,
  });
}

function autoAttack(dt) {
  if (game.vanguard) return swingSword(dt);
  const player = game.player;
  if ((player.cd -= dt) <= 0) {
    const bow = game.ranger ? bowStats(game.ranger, player, game.powers) : null;
    let target = strongest(game, player, bow?.range ?? boltRange);
    if (target) {
      if (bow) {
        const r = game.ranger;
        player.cd = bow.delay;
        player.casts++;
        fire(target, 0, bow);
        let n = 1;
        if (r[14] && player.casts % 4 === 0) {
          const scale = echoPercent(r) / 100;
          fire(target, n++, bow, scale);
          if (r[27]) fire(target, n++, bow, scale);
        }
        if (game.powers?.twang && player.casts % 3 === 0)
          fire(target, n, bow, secondStringPercent / 100);
        playTone(390, 85, 0.085, 0.023, 'triangle');
        return;
      }
      player.cd = boltDelay(game.stats);
      playTone(850, 210, 0.117, 0.014, 'triangle');
      player.casts++;
      if (player.casts % 3 === 0) {
        if (game.powers?.inferno) fire(target, 1);
        if (game.powers?.siphon) heal(game, 2, staffSpell);
      }
      for (let k = 0; k <= (game.stats[12] && player.casts % 4 === 0 ? 2 : 0); k++) fire(target, k);
    }
  }
}

function updateShots(dt) {
  for (let b of game.shots) {
    b.life -= dt;
    if ((b.delay -= dt) > 0) continue;
    if (!targetable(b.target)) b.target = strongest(game, b, b.rangeLimit ?? boltRange);
    if (!b.target) {
      b.life = 0;
      continue;
    }
    if (!b.launched) {
      b.launched = game.time;
      b.source = magePose(game).tip;
      b.range = Math.max(0.15, dist(b, b.target));
      b.trail.push(b.source);
      b.times.push(game.time);
    }
    const speed = b.speed ?? 15;
    let f = b.target,
      d = dist(b, f);
    if (d < 0.38 * f.s + dt * speed) {
      let hitPoint = [f.x, enemyHeight(f), f.z];
      game.spells.push({
        kind: 'impact',
        critical: b.critical,
        start: game.time,
        duration: 0.26,
        hitPoint,
        trail: b.trail.concat([hitPoint]),
      });
      const power = b.power ?? game.staff.power ?? boltDamage;
      hit(f, power, staffSpell);
      if (
        game.powers?.reap &&
        targetable(f) &&
        f.type !== 3 &&
        !f.warden &&
        !f.summoner &&
        f.hp < f.max * 0.2
      ) {
        ripple(f, 1.2, '#ac73ff');
        hit(f, f.max, staffSpell);
      }
      if (game.powers?.arc) {
        const other = strongest(game, f, 4, f);
        if (other) {
          const end = [other.x, enemyHeight(other), other.z];
          game.spells.push({
            kind: 'impact',
            start: game.time,
            duration: 0.26,
            hitPoint: end,
            trail: [hitPoint, end],
          });
          hit(other, power * 0.55, staffSpell);
        }
      }
      b.life = 0;
      continue;
    }
    b.vx = ((f.x - b.x) / d) * speed;
    b.vz = ((f.z - b.z) / d) * speed;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    let progress = clamp(1 - dist(b, b.target) / b.range, 0, 1),
      arch = sin(PI * progress);
    let y = b.source[1] * (1 - progress) + enemyHeight(b.target) * progress + 0.36 * arch;
    let blend = clamp(1 - (game.time - b.launched) * 12, 0, 1);
    let drift = b.arrow ? 0 : 0.19 * (b.index % 2 ? 1 : -1) * arch;
    b.trail.push([
      b.x + (b.source[0] - b.x) * blend + (drift * b.vz) / 15,
      y,
      b.z + (b.source[2] - b.z) * blend - (drift * b.vx) / 15,
    ]);
    b.times.push(game.time);
    while (b.times.length > 2 && game.time - b.times[0] > 0.135) {
      b.times.shift();
      b.trail.shift();
    }
  }
}

export { autoAttack, updateShots };
