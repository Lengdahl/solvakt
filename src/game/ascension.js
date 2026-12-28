import { finale, stages } from './constants.js';
import { sin, cos } from '../core/math.js';

export const lastTier = 5;
export const difficulty = (tier) => (tier ? 'Ascension ' + tier : 'Standard');
export const milestone = (tier) => Number.isInteger(tier) && tier >= 2 && tier <= lastTier;
export const titanChance = (tier) => (40 + 11 * tier) / 100;
export function lootOdds(region, rank, tier = 0) {
  const luck = region + rank;
  return {
    legendary: (1.5 + 1.2 * luck + 12 * tier) / 100,
    epic: tier >= 2 ? 1 : (11 + 4.5 * luck + 40 * tier) / 100,
    rare: tier ? 1 : (42 + 6 * luck) / 100,
  };
}

// Preserve the number of earned first-clear chests (formerly 3, 6, 9, 10)
// and reserve mastery for players who actually finished the old ladder.
const legacyClears = [0, 1, 1, 2, 2, 2, 3, 3, 3, 4, 5];
const chestTiers = Array.from({ length: lastTier }, (_, i) => i + 1).filter(milestone);
const validBest = (n) => (Number.isInteger(n) && n >= 0 && n <= lastTier ? n : 0);

// Old ladders were sequential, so a class had claimed every chest through its best clear.
function mergeLadders(data, i, classes) {
  const claimed = {};
  let best = 0,
    pending = false;
  for (const key of classes) {
    const raw = data?.ascensions?.[key]?.[i];
    const tier =
      data?.ascensionCap == null && Number.isInteger(raw) ? (legacyClears[raw] ?? 0) : validBest(raw);
    claimed[key] = chestTiers.filter((t) => t <= tier);
    if (!tier || tier < best) continue;
    const unread = data.newTiers?.[key]?.[i] === raw + 1;
    // At a tie, reading the unlock on either class counts as reading it on both.
    pending = tier < lastTier && unread && (tier > best || pending);
    best = tier;
  }
  return { best, pending, claimed };
}

export function readAscensions(data, classes) {
  return stages.map((_, i) => {
    if (!Array.isArray(data?.ascensions)) return mergeLadders(data, i, classes);
    const stage = data.ascensions[i];
    const best = validBest(stage?.best);
    const pending = best > 0 && best < lastTier && stage.pending === true;
    const claimed = {};
    for (const key of classes) {
      // Classes can now skip tiers, so individual chest claims can have gaps.
      const saved = stage?.claimed?.[key];
      claimed[key] = chestTiers.filter((t) => t <= best && Array.isArray(saved) && saved.includes(t));
    }
    return { best, pending, claimed };
  });
}

const mutations = [
  ['Haste', 'Enemies move 10% faster.'],
  ['Winter', 'Ground eruptions and fireballs also chill you.'],
  ['Frenzy', 'Bosses recover 20% faster between attacks.'],
];
export function rules(tier, region) {
  // Stages start with different modifiers. Each step retains the previous ones.
  const modifiers = Array.from(
    { length: Math.max(0, tier - 2) },
    (_, i) => mutations[(region + i) % mutations.length],
  );
  return {
    tier,
    modifiers,
    bossHP: 1 + tier * 0.44,
    hp: 1 + tier * 0.3,
    damage: 1 + tier * 0.16,
    speed: modifiers.includes(mutations[0]) ? 1.1 : 1,
    frost: modifiers.includes(mutations[1]),
    recovery: modifiers.includes(mutations[2]) ? 1.2 : 1,
    rifts: tier >= 1,
    traps: tier >= 2,
    guardian: tier >= 2,
    hazards: tier >= 3,
  };
}

// A second guardian uses its own movement and attacks. Only the main boss owns
// the stage objective, phase transitions, victory and rewards.
export function summonEcho(run, boss, spawn) {
  if (!run.rules.guardian) return;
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
  if (!run.rules.rifts) return;
  const { boss, player: p, time } = run;
  if (boss?.trial || boss?.flight || boss?.wardens || boss?.exposed > 0) return;
  const mark = (x, z, r, life, ice = false) => run.warnings.push({ x, z, r, life, full: life, ice });
  if (boss && time >= boss.nextRift) {
    boss.nextRift = time + 7;
    run.nextHazard = Math.max(time + 2.25, run.nextHazard);
    mark(p.x, p.z, 1.8, 1.15);
    mark(p.x, p.z, 2.65, 1.85);
  }
  if (!run.rules.hazards || time < run.nextHazard) return;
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
