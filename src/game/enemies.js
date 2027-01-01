import { updateRift } from './riftfall.js';
import { updateKeeper } from './keeper.js';
import { updateTitan } from './titan.js';
import { dashPower } from './balance.js';
import { updateObjective } from './boss-objectives.js';
import { bossTurn } from './boss-attacks.js';
import { playTone } from '../core/audio.js';
import { TAU, cos, dist, hyp, rand, sin } from '../core/math.js';
import { game, hint } from '../core/session.js';
import { hit, hurt } from './combat.js';
import { startBoss, islandHazard, advanceWave } from './encounters.js';
import { arena, stages, finale, waveSeconds, wavesPerBoss, waveCount } from './constants.js';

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
  const stage = stages[game.region];
  const wave = Math.min(game.wave, waveCount);
  const scale = 1 + (wave - 1) * 0.15;
  const hp = Math.round(
    [16, 15, 54, 1][type] *
      [1, 1.46, 2.05, 2.74, 3.38, 4.12][wave - 1] *
      (game.endless ? 1 : stage.power) *
      game.rules.hp,
  );
  let f = {
    type,
    x,
    z,
    hp,
    max: hp,
    s: [0.84, 0.7, 1.08, 2.1][type],
    speed:
      [1.42, 2.62, 1.04, 1.6][type] *
      (0.93 + rand() * 0.16) *
      scale ** 0.55 *
      (game.endless ? 1 : stage.pace) *
      game.rules.speed,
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
  if (
    f.flight ||
    f.wardens ||
    (f.echo && (game.boss?.trial || game.boss?.flight || game.boss?.wardens))
  ) {
    if (f.echo) {
      f.cast = null;
      f.attack = 1.6;
      f.lift = 0;
    }
    f.motion += dt;
    f.a = angle;
    f.flash -= dt;
    f.frozen = Math.max(0, f.frozen - dt);
    return;
  }
  if (f.root > 0) {
    v = 0;
    f.root -= dt;
  }
  if (!f.cast) f.a = angle;
  f.flash -= dt;
  if (f.frozen > 0) {
    f.frozen -= dt;
    // A freeze still boosts frost combos, but cannot delay a committed Titan attack.
    if (!f.titan) return;
    v = 0;
  }
  const fleeing = f.fearUntil > game.time;
  if (fleeing) {
    angle += Math.PI;
    f.a = angle;
  }
  if (f.type === 1) angle += 0.44 * sin(game.time * 4 + f.seed);
  if (!fleeing && !f.warden && f.type === 2 && d < 9 && (f.attack -= dt) <= 0) {
    f.attack = 4.2;
    if (game.warnings.length < 2 && !game.boss)
      game.warnings.push({
        x: player.x,
        z: player.z,
        r: 1.55,
        life: 1.42,
        full: 1.42,
      });
  }
  let casting = false;
  if (f.type === 3 || f.warden) {
    if (f.hp < f.max * 0.5) v *= 1.22;
    if (f.enraged > 0) v *= 1.35;
    casting = bossTurn(f, dt, angle);
    if (casting) {
      v = 0;
      d = dist(player, f);
    }
  }
  if (fleeing || d > (f.titan ? 4.6 : f.warden ? 3.8 : 0.32)) {
    f.x += sin(angle) * v * dt;
    f.z += cos(angle) * v * dt;
    if (fleeing) {
      const r = hyp(f.x, f.z);
      if (r > arena) {
        f.x *= arena / r;
        f.z *= arena / r;
      }
    }
  }
  checkDash(f, player, d);
  if (!fleeing && !casting && f.hp > 0 && d < 0.48 + f.s * 0.45) hurt([14, 11, 22, 27][f.type]);
}
function checkDash(f, player, d) {
  if (player.dash > 0 && d < 1.26 + f.s * 0.46 && !player.touched.has(f)) {
    player.touched.add(f);
    hit(f, dashPower(player.level), 'Veilstep');
  }
}

function updateWaves(dt) {
  if (game.region === finale) return;
  const pace = game.rules.pace ?? stages[game.region].pace;
  const wave = Math.min(game.wave, waveCount);
  if (!game.boss) {
    game.waveTime += dt;
    if (game.waveTime >= waveSeconds - 1e-8) {
      if (game.wave % wavesPerBoss === 0) {
        startBoss(spawn);
        return;
      }
      advanceWave();
    }
    if (game.time >= game.nextStorm) {
      game.nextStorm = game.time + Math.max(5, 10 - wave) / pace;
      islandHazard();
    }
  }
  if (game.boss?.trial || (game.spawn -= dt) > 0) return;
  const interval = game.boss ? 1.95 : [0.54, 0.46, 0.39, 0.34, 0.3, 0.275][wave - 1];
  game.spawn = (interval * (0.9 + rand() * 0.2)) / pace;
  if (game.foes.length >= (game.boss ? 12 : 65)) return;
  const count = game.boss ? 1 : 1 + Number(rand() < 0.045 * wave);
  for (let i = 0; i < count; i++) {
    const heavy =
      !game.boss &&
      (game.endless || game.tier || wave >= 2) &&
      rand() <
        (game.endless ? 0.16 + 0.01 * wave : 0.11 + game.region * 0.015 + (game.tier ? 0.065 : 0));
    spawn(heavy ? 2 : rand() < (game.wave === 1 ? 0.14 : 0.24) ? 1 : 0);
  }
}

function updateEnemies(dt) {
  if (game.boss?.keeper || game.boss?.rift) {
    if (game.boss.rift) updateRift(game.boss, dt);
    else updateKeeper(game.boss, dt);
    return checkDash(game.boss, game.player, dist(game.boss, game.player));
  }
  if (game.boss?.titan) updateTitan(game.boss, dt, spawn);
  updateObjective(game.boss, dt, spawn);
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
        if (!f.wardens && !f.cast && !f.trial && !f.exposed) {
          f.x += x * r;
          f.z += z * r;
        }
        if (!q.cast && !q.trial && !q.exposed) {
          q.x -= x * r;
          q.z -= z * r;
        }
      }
    }
  }
}

export { spawn, updateEnemies, updateWaves };
