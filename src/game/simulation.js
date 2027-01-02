import { syncRift, descend } from './riftfall.js';
import { syncKeeper } from './keeper.js';
import { ascensionHazards } from './ascension.js';
import { heal } from './gear.js';
import { resolveBoss } from './encounters.js';
import { waveSeconds, wavesPerBoss } from './constants.js';
import { playTone } from '../core/audio.js';
import { dist } from '../core/math.js';
import { game } from '../core/session.js';
import { resolveWarnings, ripple } from './combat.js';
import { syncTitan } from './titan.js';
import { spawn, updateEnemies, updateWaves } from './enemies.js';
import { movePlayer } from './movement.js';
import { autoAttack, updateShots } from './projectiles.js';
import { updateMeteors, updateSpells } from './spells.js';

function collectDrops(dt) {
  const player = game.player;
  for (let d of game.drops) {
    let r = dist(player, d);
    if (r < 0.61) {
      if (d.heal) {
        heal(game, 20 + 15 * game.stats[16]);
        ripple(player, 1.5, '#83ff7d');
      } else player.xp += d.value;
      d.done = true;
      playTone(780, 1130, 0.118, 0.023);
      continue;
    }
    if (
      r < 3.35 * (1 + 0.5 * game.stats[22]) ||
      d.pull ||
      (!game.boss && game.wave % wavesPerBoss === 0 && game.waveTime > waveSeconds - 2)
    ) {
      d.pull = true;
      d.x += ((player.x - d.x) / r) * dt * 10;
      d.z += ((player.z - d.z) / r) * dt * 10;
    }
  }
}

function cleanup(dt) {
  for (let f of game.fx) {
    f.life -= dt;
    if (f.vx != null) {
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      f.y += f.vy * dt;
      f.vy -= 11 * dt;
    }
  }
  game.foes = game.foes.filter((f) => f.hp > 0);
  game.shots = game.shots.filter((b) => b.life > 0);
  game.fx = game.fx.filter((f) => f.life > 0);
  game.drops = game.drops.filter((d) => !d.done);
  game.warnings = game.warnings.filter((w) => w.life > 0);
}

// Advance by dt seconds. The frame loop handles screen transitions after each step.

function tick(dt) {
  const player = game.player;
  game.time += dt;
  game.hint -= dt;
  game.shake = Math.max(0, game.shake - dt * 1.6);
  game.hurt = Math.max(0, game.hurt - dt);
  if (player.fall) {
    cleanup(dt);
    return descend(player, dt);
  }
  player.immune -= dt;
  player.dashCD -= dt;
  player.novaCD -= dt;

  movePlayer(dt);
  if (player.fall) return;
  game.spells = game.spells.filter((e) => game.time - e.start < e.duration);
  updateWaves(dt);
  ascensionHazards(game);
  updateSpells(dt);
  updateMeteors(game, dt);
  autoAttack(dt);
  updateEnemies(dt);
  if (player.fall) return;
  player.dash -= dt;
  updateShots(dt);
  resolveWarnings(dt);
  syncTitan(game.boss, spawn);
  syncKeeper(game.boss);
  syncRift(game.boss);
  collectDrops(dt);
  cleanup(dt);
  if (resolveBoss()) return 'victory';
  if (player.hp <= 0) return 'defeat';
  if (player.xp >= player.need) return 'level';
}

export { tick };
