import { setupRift } from './riftfall.js';
import { setupKeeper } from './keeper.js';
import { endlessRound, endlessRules } from './endless.js';
import { summonEcho } from './ascension.js';
import { setupTitan } from './titan.js';
import { collectGear } from './progression.js';
import { heal } from './gear.js';
import { game, hint } from '../core/session.js';
import { playTone } from '../core/audio.js';
import { sin, cos, TAU } from '../core/math.js';
import { stages, finale, riftfall } from './constants.js';

// Wave time is suspended during each duel. Moving on always requires a kill.
function startBoss(spawn) {
  const { player, region, bossesDown } = game;
  const rank = game.endless ? endlessRound(bossesDown).rank : bossesDown;
  const stage = stages[region];
  const boss = spawn(3, Math.atan2(-player.z, -player.x), 7.4);
  boss.name = stage.bosses[rank];
  boss.rank = rank;
  boss.hp = boss.max = game.rules.bossHealth ?? Math.round([1650, 4350, 8750][rank] * stage.power);
  boss.s = [1.57, 1.8, 2.1][rank];
  boss.speed = game.endless ? 1.95 : [1.66, 1.86, 2.04][rank] * stage.pace;
  if (game.challenge?.id === riftfall) setupRift(boss);
  else if (game.orrery) setupKeeper(boss);
  else if (region === finale) setupTitan(boss);
  boss.hp = boss.max = Math.round(boss.max * game.rules.bossHP);
  if (boss.titan) boss.hpFloor = boss.max * 0.65;
  boss.speed *= game.rules.speed;
  boss.nextRift = game.time + 4;
  summonEcho(game, boss, spawn);
  boss.attack = 1.35;
  boss.pattern = 0;
  boss.motion = 0;
  game.boss = boss;
  game.warnings = [];
  game.spawn = 2.5;
  hint(boss.name, 1.3);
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

function advanceWave() {
  game.wave++;
  game.waveTime = 0;
  hint('Wave ' + game.wave, 1.4);
  playTone(260, 380, 0.38);
}

function changeIsland() {
  game.region = endlessRound(game.bossesDown).region;
  game.rules = endlessRules(game.bossesDown);
  game.storm = false;
  game.nextHazard = game.time + 11;
  // Retire stragglers and any spells locked onto them. Keep player buffs,
  // summons, loose crystals and the current build across the transition.
  for (const foe of game.foes) foe.hp = 0;
  game.foes = [];
  game.shots = [];
}

function resolveBoss() {
  const { boss, player } = game;
  if (!boss || boss.hp > 0) return false;
  if (game.region !== finale || player.hp > 0) collectGear(boss.rank);
  game.bossesDown++;
  game.warnings = [];
  // Expire summons along with their owner, without granting kills or drops.
  for (const f of game.foes) if (f.summoner === boss) f.hp = 0;
  game.foes = game.foes.filter((f) => f.summoner !== boss);
  boss.trial = null;
  game.boss = null;
  if (player.hp <= 0) return false;
  if (game.endless) changeIsland();
  else if (game.bossesDown === stages[game.region].bosses.length) return true;
  advanceWave();
  game.nextStorm = game.time + 8;
  game.spawn = 2.25;
  heal(game, 22);
  player.immune = Math.max(player.immune, 2);
  // A guaranteed level-up lets the player choose a spell before the next pair of waves.
  player.xp += player.need;
  for (const d of game.drops) d.pull = true;
  const title = game.endless ? stages[game.region].name : boss.name + ' defeated';
  hint(title + ' · Wave ' + game.wave, 2.3);
  return false;
}
export { startBoss, islandHazard, advanceWave, resolveBoss };
