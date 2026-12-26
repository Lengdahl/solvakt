import { boltDamage, lunarPower, quickBrushPercent } from './balance.js';
import { playTone } from '../core/audio.js';
import { PI, clamp, cos, dist, sin } from '../core/math.js';
import { game } from '../core/session.js';
import { hit, nearest } from './combat.js';
import { magePose } from '../render/animation.js';
import { camYaw } from '../render/camera.js';

function enemyHeight(f) {
  return 0.2 + 0.9 * f.s + (f.lift || 0);
}

function fire(f, k) {
  let player = game.player,
    a = Math.atan2(f.x - player.x, f.z - player.z) + k * 0.22;
  if (k === 0) player.castTime = game.time;
  game.shots.push({
    x: player.x + 0.68 * cos(camYaw) + 0.39 * sin(camYaw),
    z: player.z - 0.39 * cos(camYaw) + 0.68 * sin(camYaw),
    vx: sin(a) * 15,
    vz: cos(a) * 15,
    target: f,
    life: 1.1,
    delay: k * 0.07,
    trail: [],
    times: [],
    index: k,
    // Snapshot the source so a level-up in flight cannot turn Fourfold into a split bolt.
    split: k > 0 && k <= player.upgrade[1],
  });
}

function autoAttack(dt) {
  const player = game.player,
    u = player.upgrade;
  if ((player.cd -= dt) <= 0) {
    let target = nearest(player, new Set(), 6.75);
    if (target) {
      player.cd = 0.5 / (1 + quickBrushPercent / 100) ** u[2] / (1 + 0.07 * game.stats[1]);
      playTone(850, 210, 0.117, 0.014, 'triangle');
      player.casts++;
      for (let k = 0; k <= u[1] + (game.stats[12] && player.casts % 4 === 0 ? 2 : 0); k++)
        fire(target, k);
    }
  }
  if (u[3] && (player.pulse -= dt) <= 0) {
    const r = 2.8 + u[3] * 0.57;
    // Keep the pulse ready while the mage is out of range.
    if (!game.foes.some((f) => f.hp > 0 && dist(player, f) <= r)) return;
    player.pulse = 3.35 - u[3] * 0.14;
    game.spells.push({
      kind: 'moon',
      x: player.x,
      z: player.z,
      radius: r,
      start: game.time,
      duration: 0.52,
    });
    for (let f of game.foes) if (dist(player, f) <= r) hit(f, lunarPower(u[3]), 'Lunar Tide');
    playTone(150, 660, 0.35, 0.042);
  }
}

function updateShots(dt) {
  const player = game.player,
    u = player.upgrade;
  for (let b of game.shots) {
    b.life -= dt;
    if ((b.delay -= dt) > 0) continue;
    if (b.target.hp <= 0) b.target = nearest(b, new Set(), 8);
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
    let f = b.target,
      d = dist(b, f);
    if (d < 0.38 * f.s + dt * 15) {
      let hitPoint = [f.x, enemyHeight(f), f.z];
      game.spells.push({
        kind: 'impact',
        start: game.time,
        duration: 0.26,
        hitPoint,
        trail: b.trail.concat([hitPoint]),
      });
      const damage = boltDamage(u[0], b.split) * (1 + 0.12 * game.stats[0]);
      hit(f, damage, 'Foxfire Dart');
      let visited = new Set([f]);
      for (let k = 0; k < u[4]; k++) {
        let alt = nearest(f, visited, 4.2);
        if (!alt) break;
        game.spells.push({
          kind: 'arc',
          from: [f.x, enemyHeight(f), f.z],
          to: [alt.x, enemyHeight(alt), alt.z],
          start: game.time,
          duration: 0.23,
          seed: f.seed,
        });
        hit(alt, damage * 0.8, 'Storm Thread');
        visited.add(alt);
        f = alt;
      }
      b.life = 0;
      continue;
    }
    b.vx = ((f.x - b.x) / d) * 15;
    b.vz = ((f.z - b.z) / d) * 15;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    let progress = clamp(1 - dist(b, b.target) / b.range, 0, 1),
      arch = sin(PI * progress);
    let y = b.source[1] * (1 - progress) + enemyHeight(b.target) * progress + 0.36 * arch;
    let blend = clamp(1 - (game.time - b.launched) * 12, 0, 1);
    let drift = 0.19 * (b.index % 2 ? 1 : -1) * arch;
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
