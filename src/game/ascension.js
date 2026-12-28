import { finale, stages } from './constants.js';
import { sin, cos } from '../core/math.js';

export const lastTier = 10;
export const difficulty = (tier) => (tier ? 'Ascension ' + tier : 'Standard');
export const milestone = (tier) => [3, 6, 9, 10].includes(tier);
export const titanChance = (tier) => (40 + 5.5 * tier) / 100;
export function lootOdds(region, rank, tier = 0) {
  const luck = region + rank;
  return {
    legendary: (1.5 + 1.2 * luck + 6 * tier) / 100,
    epic: tier >= 3 ? 1 : (11 + 4.5 * luck + 20 * tier) / 100,
    rare: tier ? 1 : (42 + 6 * luck) / 100,
  };
}

export function records(data) {
  return Object.fromEntries(
    ['mage', 'necromancer'].map((key) => [
      key,
      stages.map((_, i) => {
        const value = data?.[key]?.[i];
        return Number.isInteger(value) && value >= 0 && value <= lastTier ? value : 0;
      }),
    ]),
  );
}

const mutations = [
  ['Haste', 'Enemies move 12% faster.'],
  ['Winter', 'Ground eruptions and fireballs also chill you.'],
  ['Frenzy', 'Bosses recover 30% faster between attacks.'],
];
export function rules(tier, region) {
  const mutation = tier >= 6 ? mutations[(tier - 6 + region) % mutations.length] : null;
  return {
    tier,
    mutation,
    bossHP: 1 + tier * 0.2,
    hp: 1 + tier * 0.14,
    damage: 1 + tier * 0.07,
    speed: mutation?.[0] === 'Haste' ? 1.12 : 1,
    frost: mutation?.[0] === 'Winter',
    recovery: mutation?.[0] === 'Frenzy' ? 1.3 : 1,
  };
}

// A second guardian uses its own movement and attacks. Only the main boss owns
// the stage objective, phase transitions, victory and rewards.
export function summonEcho(run, boss, spawn) {
  if (run.tier < 4) return;
  const island = run.region === finale ? 0 : run.region;
  const rank = (boss.rank + 1) % 3;
  const echo = spawn(3, Math.atan2(-run.player.z, -run.player.x) + 1.2, 6);
  const hp = Math.round(boss.max * (boss.titan ? 0.08 : 0.22));
  Object.assign(echo, {
    name: stages[island].bosses[rank],
    rank,
    echo: true,
    island,
    summoner: boss,
    hp,
    max: hp,
    s: 1.28,
    speed: 1.7 * run.rules.speed,
    attack: 3.15,
    pattern: 0,
    motion: 0,
  });
  boss.echo = echo;
}

export function ascensionHazards(run) {
  if (run.tier < 2) return;
  const { boss, player: p, time } = run;
  if (boss?.trial || boss?.flight || boss?.wardens || boss?.exposed > 0) return;
  const mark = (x, z, r, life, ice = false) => run.warnings.push({ x, z, r, life, full: life, ice });
  if (boss && time >= boss.nextRift) {
    boss.nextRift = time + 7;
    run.nextHazard = Math.max(time + 2.25, run.nextHazard);
    mark(p.x, p.z, 1.8, 1.15);
    mark(p.x, p.z, 2.65, 1.85);
  }
  if (run.tier < 5 || time < run.nextHazard) return;
  run.nextHazard = time + 11;
  // Each stage gains its own pattern, including a rotating cross in Skyvault.
  const [n, r, offset] = [
    [3, 1.6, 2.5],
    [5, 1.55, 3],
    [6, 1.7, 3.8],
    [8, 1.26, 2.65],
    [4, 2.1, 3.05],
  ][run.region];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n + time * 0.3;
    mark(p.x + offset * sin(a), p.z + offset * cos(a), r, 1.4 + (i % 2) * 0.37, run.region === 1);
  }
}
