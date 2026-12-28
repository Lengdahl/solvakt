import { heroes } from './classes.js';
import { dressedMage } from '../render/models/mage.js';
import { gearStats, staffAttack } from './gear.js';
import { PI, rand } from '../core/math.js';
import { game, setRun } from '../core/session.js';
import { finale } from './constants.js';
import { startBoss } from './encounters.js';
import { spawn } from './enemies.js';
import { profile, activeGear, buildStats } from './progression.js';
import { prepareMagic } from './spells.js';
import { startingRanks, duelRanks } from './upgrades.js';

function beginRun(region, selection) {
  // Copy talent ranks once. Changing a build between runs cannot change an active run.
  const { stats, soul } = buildStats(),
    gear = gearStats(activeGear(), !!soul),
    health = 100 + 15 * stats[3] + gear.hp + (soul?.hp || 0);
  if (soul) gear.bonus[3] += soul.healing;
  setRun({
    region,
    hero: profile.hero,
    minions: [],
    soul,
    nextRegen: 5,
    hintText: '',
    hint: 0,
    stats,
    earned: 0,
    time: 0,
    nextStorm: 11,
    kills: 0,
    wave: 1,
    waveTime: 0,
    bossesDown: 0,
    damage: {},
    gear,
    staff: { ...staffAttack(activeGear(), !!soul), power: heroes[profile.hero].bolt },
    mage: dressedMage(activeGear().worn, profile.hero),
    loot: [],
    spawn: 1.1,
    foes: [],
    shots: [],
    drops: [],
    fx: [],
    spells: [],
    warnings: [],
    hurt: 0,
    shake: 0,
    boss: null,
    player: {
      x: 0,
      z: 0,
      a: PI,
      lean: 0,
      y: 0,
      jumpTime: 0,
      landing: 0,
      stride: 0,
      run: 0,
      side: 0,
      forward: 1,
      novaCD: 0,
      hp: health,
      healRemainder: 0,
      max: health,
      meteor: 0,
      immune: 0,
      level: 1,
      xp: 0,
      need: 6,
      cd: 0.5,
      windUntil: 0,
      windSpeed: 0,
      dash: 0,
      dashCD: 0,
      spellRanks: startingRanks(stats, profile.hero),
      cooldowns: {},
    },
  });
  prepareMagic();
  if (region === finale) {
    // No wave XP or level-up rewards in a duel.
    Object.assign(game.player, {
      z: 6.4,
      level: 18,
      spellRanks: duelRanks(stats, selection, profile.hero),
    });
    startBoss(spawn);
    return;
  }
  for (let a of [-1.12, -0.64, -0.26, 0.33, 0.79, 1.31, 2.88]) spawn(0, a - PI / 2, 5.4 + rand() * 1.7);
  spawn(1, 0.6, 8);
}

export { beginRun };
