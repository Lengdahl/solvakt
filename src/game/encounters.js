import { game, hint } from '../core/session.js';
import { playTone } from '../core/audio.js';
import { sin, cos, TAU } from '../core/math.js';
import { regions, bossCount } from './constants.js';

// Wave time is suspended during each duel. Moving on always requires a kill.
function startBoss(spawn) {
  const { player, region, bossesDown: rank } = game;
  const stage = regions[region];
  const boss = spawn(3, Math.atan2(-player.z, -player.x), 7.4);
  boss.name = stage.bosses[rank];
  boss.rank = rank;
  boss.hp = boss.max = Math.round([1650, 4350, 8750][rank] * stage.power);
  boss.s = [1.57, 1.8, 2.1][rank];
  boss.speed = [1.66, 1.86, 2.04][rank] * stage.pace;
  boss.attack = 1.35;
  boss.pattern = 0;
  game.boss = boss;
  game.warnings = [];
  game.spawn = 2.5;
  hint(boss.name + ' · ' + ['Watch the ground', 'Jump the volley', 'Watch for both attacks'][rank], 2.2);
  playTone(150, 47, 1, 0.1, 'triangle');
}

function mark(x, z, r, delay, ice = false) {
  game.warnings.push({ x, z, r, life: delay, full: delay, ice });
}

function gardenBloom(x, z, a) {
  mark(x, z, 1.8, 1.36);
  for (let i = 0; i < 4; i++) {
    const t = a + (TAU * i) / 4;
    mark(x + 3.45 * sin(t), z + 3.45 * cos(t), 1.32, 1.88);
  }
}
function islandHazard() {
  const { x, z, a } = game.player;
  switch (game.region) {
    case 0:
      mark(x, z, 2, 1.38);
      break;
    case 1:
      mark(x, z, 2.75, 1.36, true);
      break;
    case 2:
      for (let i = 0; i < 3; i++)
        mark(x + sin(a) * 2.65 * i, z + cos(a) * 2.65 * i, 1.68, 1.28 + i * 0.27);
      break;
    case 3:
      gardenBloom(x, z, game.time * 0.4);
      break;
  }
  if (!game.storm) {
    game.storm = true;
    hint(
      [
        'Jump or leave the circle',
        'Escape the frost circle',
        'Dodge the eruption trail',
        'Slip between the petals',
      ][game.region],
      2,
    );
  }
}

function bossAttack(boss, angle) {
  const { player: p, region } = game;
  const { rank } = boss;
  const furious = boss.hp < boss.max / 2;
  const turn = boss.pattern++;
  boss.attack = ([2.84, 2.56, 2.9][rank] - (furious ? 0.49 : 0)) / regions[region].pace;
  // Keep one threat readable at a time. The final guardian alternates both patterns.
  if (rank === 0 || (rank === 2 && turn % 2 === 0)) {
    if (region === 3) {
      gardenBloom(p.x, p.z, turn * 0.62);
      return;
    }
    mark(p.x, p.z, rank === 0 ? 2.16 : 2.68, 1.24, region === 1);
    if (furious || region === 2) {
      for (let i = 1; i <= (region === 2 ? 2 : 1); i++)
        mark(p.x + sin(p.a) * 3 * i, p.z + cos(p.a) * 3 * i, 1.72, 1.25 + 0.29 * i, region === 1);
    }
    return;
  }
  const fan = rank === 1 && turn % 2 === 0;
  const count = fan ? 5 : 8 + region + (furious ? 3 : 0);
  const speed = (fan ? 4.8 : 3.85) * regions[region].pace;
  for (let i = 0; i < count; i++) {
    const a = angle + (fan ? (i - 2) * 0.28 : (i * TAU) / count);
    game.shots.push({
      x: boss.x,
      z: boss.z,
      vx: sin(a) * speed,
      vz: cos(a) * speed,
      bad: true,
      life: 5,
    });
  }
}

function advanceWave() {
  game.wave++;
  game.waveTime = 0;
  hint('Wave ' + game.wave, 1.4);
  playTone(260, 380, 0.38);
}

function resolveBoss() {
  const { boss, player } = game;
  if (!boss || boss.hp > 0) return false;
  game.bossesDown++;
  game.warnings = [];
  game.shots = game.shots.filter((b) => !b.bad);
  game.boss = null;
  if (game.bossesDown === bossCount) return true;
  advanceWave();
  game.nextStorm = game.time + 8;
  game.spawn = 2.25;
  player.hp = Math.min(player.max, player.hp + 22);
  player.immune = Math.max(player.immune, 2);
  // A guaranteed level-up lets the player choose a power before the next pair of waves.
  player.xp += player.need;
  for (const d of game.drops) d.pull = true;
  hint(boss.name + ' defeated · Wave ' + game.wave, 2.3);
  return false;
}
export { startBoss, islandHazard, bossAttack, advanceWave, resolveBoss };
