import { playTone } from '../core/audio.js';
import { TAU, cos, dist, hyp, rand, sin } from '../core/math.js';
import { game, hint } from '../core/session.js';
import { hit, hurt } from './combat.js';
import { regions } from './constants.js';

function spawn(type, angle = rand() * TAU, r = 8.5 + rand() * 2) {
  let player = game.player,
    x,
    z;
  for (let i = 0; i < 16; i++) {
    x = player.x + cos(angle) * r;
    z = player.z + sin(angle) * r;
    if (hyp(x, z) < 18.8) break;
    angle += 2.4;
  }
  let scale = 1 + Math.min(4, game.wave - 1) * 0.19;
  let hp = type === 3 ? 5100 : [12, 10, 44][type] * [0, 1, 1.33, 1.95, 2.7, 3.8, 3][game.wave];
  hp *= 1 + game.region * 0.14;
  let f = {
    type,
    x,
    z,
    hp,
    max: hp,
    s: [0.84, 0.7, 1.08, 2.1][type],
    speed: [1.15, 2.45, 0.95, 1.6][type] * (0.93 + rand() * 0.16) * scale ** 0.55,
    seed: rand() * 8,
    a: Math.atan2(player.x - x, player.z - z),
    flash: 0,
    attack: 1.75 + rand(),
  };
  game.foes.push(f);
  return f;
}

function enemyTurn(f, dt) {
  let player = game.player,
    d = dist(player, f),
    angle = Math.atan2(player.x - f.x, player.z - f.z),
    v = f.speed;
  if (f.root > 0) {
    v = 0;
    f.root -= dt;
  }
  f.a = angle;
  f.flash -= dt;
  if (f.frozen > 0) {
    f.frozen -= dt;
    return;
  }
  if (f.type === 1) angle += 0.44 * sin(game.time * 4 + f.seed);
  if (f.type === 2 && d < 9 && (f.attack -= dt) <= 0) {
    f.attack = 4.2;
    if (game.warnings.length < 2 && !game.boss)
      game.warnings.push({ x: player.x, z: player.z, r: 1.55, life: 1.42, full: 1.42 });
  }
  if (f.type === 3) {
    if (f.hp < f.max * 0.5) v *= 1.28;
    if ((f.attack -= dt) <= 0) {
      f.attack = f.hp < f.max / 2 ? 2.45 : 3.2;
      if (f.volley) {
        let n = (f.hp < f.max / 2 ? 12 : 9) + game.region;
        for (let i = 0; i < n; i++) {
          let a = angle + (i * TAU) / n;
          game.shots.push({ x: f.x, z: f.z, vx: sin(a) * 3.85, vz: cos(a) * 3.85, bad: true, life: 5 });
        }
      } else {
        game.warnings.push({ x: player.x, z: player.z, life: 1.35, full: 1.35, r: 2.55 });
        if (f.hp < f.max / 2)
          game.warnings.push({
            x: player.x + sin(player.a) * 4,
            z: player.z + cos(player.a) * 4,
            life: 1.65,
            full: 1.65,
            r: 2.15,
          });
      }
      f.volley = !f.volley;
    }
  }
  if (d > 0.32) {
    f.x += sin(angle) * v * dt;
    f.z += cos(angle) * v * dt;
  }
  if (player.dash > 0 && d < 1.26 + f.s * 0.46 && !player.touched.has(f)) {
    player.touched.add(f);
    hit(f, (32 + 4 * player.level) * (1 + game.stats[24]));
  }
  if (f.hp > 0 && d < 0.48 + f.s * 0.45) hurt([12, 9, 21, 26][f.type]);
}

function updateWaves(dt) {
  const player = game.player;
  if (game.time > game.nextStorm && game.wave < 6) {
    game.nextStorm += Math.max(4.5, 10 - game.wave);
    if (game.region === 1) {
      game.warnings.push({ x: player.x, z: player.z, r: 2.6, life: 1.58, full: 1.58, ice: true });
    } else if (game.region === 2) {
      for (let i = 0; i < 3; i++)
        game.warnings.push({
          x: player.x + sin(player.a) * 2.65 * i,
          z: player.z + cos(player.a) * 2.65 * i,
          r: 1.58,
          life: 1.55 + i * 0.28,
          full: 1.55 + i * 0.28,
        });
    } else game.warnings.push({ x: player.x, z: player.z, r: 1.78, life: 1.7, full: 1.7 });
    if (!game.storm) {
      game.storm = true;
      hint(
        ['Get out of the red circle!', 'Escape the frost circle!', 'Dodge the eruption trail!'][
          game.region
        ],
        2,
      );
    }
  }
  if (game.wave < 6 && game.time >= game.wave * 30) {
    game.wave++;
    if (game.wave === 6) {
      game.boss = spawn(3, Math.atan2(-player.z, -player.x), 7.4);
      player.hp = Math.min(player.max, player.hp + 30);
      hint('The ' + regions[game.region].boss + ' awakens', 2.2);
      playTone(150, 47, 1, 0.1, 'triangle');
    } else {
      hint('Wave ' + game.wave + ' of 5', 1.8);
      playTone(260, 380, 0.38);
    }
  }
  if ((game.spawn -= dt) <= 0) {
    game.spawn = [0, 0.65, 0.5, 0.4, 0.32, 0.26, 1.3][game.wave] * (0.85 + rand() * 0.3);
    if (game.foes.length < 75) {
      let n = game.wave === 6 ? 1 : 1 + Number(rand() < 0.065 * game.wave);
      for (let i = 0; i < n; i++)
        spawn(game.wave > 2 && rand() < 0.16 ? 2 : game.wave > 1 && rand() < 0.27 ? 1 : 0);
    }
  }
}

function updateEnemies(dt) {
  for (let f of game.foes) if (f.hp > 0) enemyTurn(f, dt);
  // Short range separation keeps individual enemies visible within a swarm.
  for (let i = 0; i < game.foes.length; i++) {
    let f = game.foes[i];
    for (let j = i + 1; j < game.foes.length; j++) {
      let q = game.foes[j],
        x = f.x - q.x,
        z = f.z - q.z,
        m = (f.s + q.s) * 0.43;
      if (Math.abs(x) > m || Math.abs(z) > m) continue;
      let d = hyp(x, z) || 0.01;
      if (d < m) {
        let r = ((m - d) / d) * Math.min(0.47, dt * 6.5);
        f.x += x * r;
        f.z += z * r;
        q.x -= x * r;
        q.z -= z * r;
      }
    }
  }
}

export { spawn, updateEnemies, updateWaves };
