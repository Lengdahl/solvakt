import { endless, endlessRound, endlessRules } from './endless.js';
import { equippedPowers } from './legendary.js';
import { rules } from './ascension.js';
import { dressedMage } from '../render/models/mage.js';
import { PI, rand } from '../core/math.js';
import { game, setRun } from '../core/session.js';
import { finale, orrery, timedDuel } from './constants.js';
import { startBoss } from './encounters.js';
import { spawn } from './enemies.js';
import { profile, playableTier, activeGear, combatLoadout } from './progression.js';
import { prepareMagic } from './spells.js';
import { startingRanks, duelRanks, rerollsPerRun } from './upgrades.js';

function beginRun(destination, selection, requestedTier = 0) {
  const survival = destination === endless;
  const challenge = timedDuel(destination);
  const region = challenge ? finale : survival ? endlessRound(0).region : destination;
  const tier = playableTier(destination, requestedTier);
  // Copy talent ranks once. Changing a build between runs cannot change an active run.
  const { stats, soul, ranger, vanguard, gear, health, staff } = combatLoadout();
  setRun({
    region,
    tier,
    endless: survival,
    orrery: destination === orrery,
    challenge,
    rules: survival ? endlessRules(0) : rules(tier, region),
    nextHazard: 8,
    hero: profile.hero,
    powers: equippedPowers(activeGear(), !!soul),
    wardReady: 0,
    minions: [],
    soul,
    ranger,
    vanguard,
    nextRegen: 5,
    hintText: '',
    hint: 0,
    stats,
    earned: 0,
    rerolls: rerollsPerRun,
    time: 0,
    nextStorm: 11,
    kills: 0,
    wave: 1,
    waveTime: 0,
    bossesDown: 0,
    damage: {},
    healing: {},
    gear,
    staff,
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
      evolutions: {},
      mastery: survival ? {} : null,
    },
  });
  if (vanguard) Object.assign(game.player, { wounds: [], cd: 0.15, combo: 0, guardUntil: 0, tossCD: 0 });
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
