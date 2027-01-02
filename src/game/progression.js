import { vanguardTree, vanguardSlots } from './vanguard.js';
import { rangerTree, trailSlots } from './ranger.js';
import { endless, endlessTier, nextChest } from './endless.js';
import { readAscensions, lastTier, milestone } from './ascension.js';
import { loadoutList, readLoadouts, resolveGear } from './loadouts.js';
import { soulTree, soulPath, migrateSoul, soulBonuses } from './soul-tree.js';
import { heroes, heroKey, pathPact, soulPact } from './classes.js';
import { spellPower, spellDelay } from './balance.js';
import {
  gearStats,
  gearKey,
  staffAttack,
  setCount,
  readGear,
  rollLoot,
  itemOf,
  legendaryGear,
  titanLoot,
  milestoneLoot,
} from './gear.js';
import { clamp } from '../core/math.js';
import { game } from '../core/session.js';
import { finale, stages, regions, orrery, riftfall, timedDuel } from './constants.js';

const paths = ['Arcana', 'Vitality', 'Finesse'];
// The first nine IDs keep the same meaning and rank limits as the original save.
// Separate starting talents from the spells granted by those talents.
const grantedSpells = { 9: 'Ashwing', 15: 'Jade Tithe', 21: 'Rime Needle' };
export const spellIds = Object.keys(grantedSpells).map(Number);
const spellName = (id) => grantedSpells[id] || talents[id][0];
const talents = [
  ['Kindling', 'Bolts deal 12% more damage per rank.', 2],
  ['Drumbeat', 'Bolts fire 7% faster per rank.', 2],
  ['Sun Pyre', 'Falling Sun deals 30% more damage. Choose Falling Sun during a run.', 1],
  ['Oak Heart', 'Gain 15 maximum health per rank.', 2],
  ['Moss Stitch', 'Recover 5 extra health per level, per rank.', 2],
  ['Iron Bark', 'Reduce all incoming damage by 10%.', 1],
  ['Tailwind', 'Move 6% faster per rank.', 2],
  ['Silk Path', 'Reduce Veilstep’s cooldown by 0.25s per rank.', 2],
  ['Long Winter', 'Reduce Winter Bell’s cooldown by 2s.', 1],
  [
    'Fire Pact',
    `Send a burning phoenix through a line of enemies for ${spellPower(0, 1)} damage every ${spellDelay(0, 1)}s.`,
    1,
  ],
  ['Last Ember', 'Deal 25% more damage to enemies below 30% health.', 1],
  ['Flock', 'Ashwing launches a second phoenix at a nearby target.', 1],
  ['Fourfold', 'Every fourth bolt cast fires two extra bolts.', 1],
  ['Giant Bane', 'Deal 30% more damage to bosses and heavy enemies.', 1],
  ['Ash Altar', 'Every 12s, a volcano erupts under an enemy for 5 pulses of 22 damage.', 1],
  [
    'Jade Pact',
    `Drain ${spellPower(1, 1)} health from nearby foes every ${spellDelay(1, 1)}s, healing 2 per target, up to 6.`,
    1,
  ],
  ['Green Tea', 'Green crystals restore 15 extra health.', 1],
  ['Root Bind', 'Jade Tithe roots normal enemies for 2s and briefly holds bosses.', 1],
  ['Thorn Knot', 'When hurt, strike all nearby enemies for 45 damage.', 1],
  ['Last Lantern', 'Once per run, survive a fatal hit with 35% health and 2s of immunity.', 1],
  [
    'Sacred Cedar',
    'Every 15s, grow a healing grove for 5s. Stand inside to heal 5 health per second.',
    1,
  ],
  [
    'Ice Pact',
    `Pierce a line of foes every ${spellDelay(2, 1)}s for ${spellPower(2, 1)} damage and freeze them for 1.4s. Bosses thaw sooner.`,
    1,
  ],
  ['Jade Charm', 'Attract crystals from 50% farther away.', 1],
  ['Trident', 'Rime Needle fires three spears in a fan.', 1],
  ['Two Steps', 'Halve Veilstep’s cooldown and double its damage.', 1],
  ['Thin Ice', 'Deal 50% more damage to frozen targets.', 1],
  [
    'Snow Dance',
    'Every 13s, summon a moving blizzard around you. Six pulses deal 15 damage each and freeze enemies.',
    1,
  ],
  // Keep the original 27 indices stable for existing saves.
  ['Sunforge', 'Ash Altar deals 30 damage per pulse, up from 22.', 1],
  ['Wildfire', 'Ash Altar erupts over a 50% wider radius, reaching more enemies.', 1],
  ['Deep Roots', 'Sacred Cedar heals 7 HP per second, up from 5. Stay inside the grove.', 1],
  ['Wayroot', 'Sacred Cedar follows you, healing even while you move or dash.', 1],
  ['Long Night', 'Snow Dance lasts 1 second longer, dealing 8 pulses instead of 6.', 1],
  [
    'Permafrost',
    'Snow Dance gains 25% more radius and freezes for 1s per pulse. Bosses thaw sooner.',
    1,
  ],
];
const lanes = [
  [0, 1, 9, 2, 10, 11, 12, 13, 14, 27, 28],
  [3, 4, 15, 5, 16, 17, 18, 19, 20, 29, 30],
  [6, 7, 21, 8, 22, 23, 24, 25, 26, 31, 32],
];
const links = [[], [0], [0], [1], [1, 2], [2], [3, 4], [4, 5], [6, 7], [8], [8]];
const branchOf = (i) => lanes.findIndex((ids) => ids.includes(i));
const slotOf = (i) => lanes[branchOf(i)].indexOf(i);
const iconOf = (i) =>
  i >= 27 ? 30 + (i - 27) : branchOf(i) * 10 + [0, 1, 3, 2, 4, 5, 6, 7, 8][slotOf(i)];
const parents = (i) => links[slotOf(i)].map((n) => lanes[branchOf(i)][n]);
const opposite = { 6: 7, 7: 6, 9: 10, 10: 9 };
const rival = (i) => lanes[branchOf(i)][opposite[slotOf(i)]] ?? -1;
const rankCap = 18;
const trees = {
  mage: { paths, talents },
  necromancer: soulTree(lanes),
  ranger: rangerTree,
  vanguard: vanguardTree,
};
const classIds = Object.keys(trees);
// A fresh document owns each test session. Never persist its profile, even during save migration.
const query = new URLSearchParams(globalThis.location?.search);
export const adminMode = query.get('admin') === '1';
const profile = {
  classId: 'mage',
  loadouts: Object.fromEntries(classIds.map((id) => [id, readLoadouts()])),
  steelRanks: talents.map(() => 0),
  armory: readGear(undefined, 'vanguard'),
  trailRanks: talents.map(() => 0),
  quiver: readGear(undefined, 'ranger'),
  soulRanks: talents.map(() => 0),
  get hero() {
    return this.classId === 'necromancer' ? soulPath(this.soulRanks) : this.classId;
  },
  shroud: readGear(),
  map: 0,
  orreryBest: Object.fromEntries(classIds.map((id) => [id, 0])),
  riftBest: Object.fromEntries(classIds.map((id) => [id, 0])),
  bestWave: Object.fromEntries(classIds.map((id) => [id, 0])),
  ascensionCap: lastTier,
  ascensions: readAscensions(null, classIds),
  newAscension: false,
  gear: readGear(),
  earned: 1,
  ranks: talents.map(() => 0),
  clears: stages.map(() => false),
  legacyEmberfall: false,
  scores: stages.map(() => 0),
};
export const activeTree = () => trees[profile.classId];
const ranksFor = (id) =>
  id === 'vanguard'
    ? profile.steelRanks
    : id === 'ranger'
      ? profile.trailRanks
      : id === 'mage'
        ? profile.ranks
        : profile.soulRanks;
const kitFor = (id) =>
  id === 'vanguard'
    ? profile.armory
    : id === 'ranger'
      ? profile.quiver
      : id === 'mage'
        ? profile.gear
        : profile.shroud;
export const activeRanks = () => ranksFor(profile.classId);
export const activeGear = () => kitFor(profile.classId);
export function buildStats(
  classId = profile.classId,
  ranks = ranksFor(classId),
  shroud = profile.shroud,
) {
  if (classId === 'mage') return { stats: ranks.slice(), soul: null };
  // Never copy a Necromancer rank into a Mage passive or spell.
  const stats = ranks.map(() => 0);
  if (classId === 'vanguard') {
    for (const i of [3, 5, 6, 7, 22]) stats[i] = ranks[i];
    for (const [id, index] of Object.entries(vanguardSlots)) stats[index] = ranks[id];
    return { stats, vanguard: ranks.slice(), soul: null };
  }
  if (classId === 'ranger') {
    // Only the shared health, armor, movement, dash and pickup passives.
    for (const i of [3, 5, 6, 7, 22]) stats[i] = ranks[i];
    for (const [id, index] of Object.entries(trailSlots)) stats[index] = ranks[id];
    return { stats, ranger: ranks.slice(), soul: null };
  }
  stats[pathPact] = ranks[9] || ranks[21];
  stats[soulPact] = ranks[15];
  return {
    stats,
    soul: soulBonuses(soulPath(ranks), ranks, setCount(shroud), lanes[ranks[0] ? 0 : 2]),
  };
}
// Shared by the simulation and read-only previews for every class.
export function combatLoadout(classId = profile.classId, ranks, items = kitFor(classId)) {
  const { stats, soul, ranger, vanguard } = buildStats(classId, ranks, items);
  const gear = gearStats(items, !!soul);
  if (soul) gear.bonus[3] += soul.healing;
  const health = (vanguard ? 120 : 100) + 15 * stats[3] + gear.hp + (soul?.hp || 0);
  const staff = { ...staffAttack(items, gearKey(classId)), power: heroes[classId].bolt };
  return { stats, soul, ranger, vanguard, gear, health, staff };
}
let temporary = false;
const freePoints = () => profile.earned - activeRanks().reduce((a, b) => a + b, 0);
const invested = (j, r = activeRanks(), end) => lanes[j].slice(0, end).reduce((n, i) => n + r[i], 0);

function available(i, r = activeRanks(), necro = profile.classId === 'necromancer') {
  if (necro && ((i === 0 && r[6]) || (i === 6 && r[0]))) return false;
  return (
    !r[rival(i)] &&
    (!slotOf(i) || parents(i).some((k) => r[k])) &&
    // Later rows cannot pay for their own prerequisites during a refund.
    (slotOf(i) !== 8 || invested(branchOf(i), r, 8) >= 5)
  );
}

function resolveLoadout(id, kind, values) {
  const necro = id === 'necromancer';
  if (kind === 'gear') return resolveGear(values, kitFor(id), gearKey(id));
  const tree = trees[id].talents;
  if (!Array.isArray(values) || values.length !== tree.length) return null;
  let left = Math.min(rankCap, profile.earned);
  for (const [i, n] of values.entries()) {
    if (!Number.isInteger(n) || n < 0 || n > tree[i][2] || n > left) return null;
    if (n && !available(i, values, necro)) return null;
    left -= n;
  }
  return values.slice();
}

export function loadoutsFor(kind) {
  const id = profile.classId;
  const entries = profile.loadouts[id][kind];
  const resolve = (values) => resolveLoadout(id, kind, values);
  // An inherited Legendary can be replaced during a run since the last reload.
  if (kind === 'gear') {
    for (const entry of entries) entry.values = resolve(entry.values) ?? entry.values;
  }
  const current = kind === 'gear' ? activeGear().worn : activeRanks();
  return loadoutList(entries, current, resolve, saveProgress);
}

function dependent(i) {
  const trial = activeRanks().slice();
  trial[i]--;
  return trial.findIndex((v, k) => v > 0 && !available(k, trial));
}

function refund(i) {
  if (!activeRanks()[i] || dependent(i) !== -1) return false;
  activeRanks()[i]--;
  saveProgress();
  return true;
}

// Keep the previous allocation only while the player is still editing the empty tree.
export function refundAll() {
  const ranks = activeRanks();
  if (!ranks.some(Boolean)) return;
  const previous = ranks.slice();
  ranks.fill(0);
  saveProgress();
  return () => {
    if (ranks !== activeRanks() || ranks.some(Boolean)) return;
    ranks.splice(0, ranks.length, ...previous);
    saveProgress();
  };
}
const openRegion = (i) =>
  i === riftfall
    ? adminMode || Object.values(profile.orreryBest).some(Boolean)
    : i === endless || i === orrery
      ? adminMode || profile.clears[finale]
      : Number.isInteger(i) &&
        i >= 0 &&
        i < stages.length &&
        (adminMode ||
          (i === finale
            ? regions.every((_, index) => profile.clears[index])
            : i === 0 || profile.clears[i - 1] || (i === 2 && profile.legacyEmberfall)));
const progressKey = 'solvakt.progress.v1';
try {
  const data = JSON.parse(localStorage.getItem(progressKey) || '{}');
  // Older saves used the specialization as the hero and one shared Mage allocation.
  profile.classId =
    (data?.classId ?? data?.hero) === 'vanguard'
      ? 'vanguard'
      : data?.classId === 'ranger' || (!data?.classId && data?.hero === 'ranger')
        ? 'ranger'
        : data?.classId === 'necromancer' || (!data?.classId && heroKey(data?.hero) !== 'mage')
          ? 'necromancer'
          : 'mage';
  profile.ascensions = readAscensions(data, classIds);
  profile.gear = readGear(data?.gear);
  profile.armory = readGear(data?.armory, 'vanguard');
  profile.quiver = readGear(data?.quiver, 'ranger');
  profile.shroud = readGear(data?.shroud ?? { ...profile.gear, unseen: [] }, true);
  if (Number.isInteger(data.earned)) profile.earned = clamp(data.earned, 1, rankCap);
  for (const [key, tree] of Object.entries(trees)) {
    if (!adminMode) {
      profile.loadouts[key] = readLoadouts(data.loadouts?.[key], (kind, values) =>
        resolveLoadout(key, kind, values),
      );
    }
    for (const board of ['orreryBest', 'riftBest']) {
      const time = data[board]?.[key];
      if (Number.isFinite(time) && time > 0) profile[board][key] = time;
    }
    const bestWave = data.bestWave?.[key];
    if (Number.isSafeInteger(bestWave) && bestWave > 0) profile.bestWave[key] = bestWave;
    const ranks = ranksFor(key);
    const saved =
      key === 'vanguard'
        ? data.steelRanks
        : key === 'ranger'
          ? data.trailRanks
          : key === 'mage'
            ? data.ranks
            : migrateSoul(data, lanes);
    let left = profile.earned;
    for (const i of lanes.flat()) {
      const n = saved?.[i];
      if (available(i, ranks, key === 'necromancer') && Number.isInteger(n) && n > 0) {
        ranks[i] = Math.min(n, tree.talents[i][2], left);
        left -= ranks[i];
      }
    }
  }
  for (let i = 0; i < stages.length; i++) {
    profile.clears[i] = data.clears?.[i] === true;
    profile.scores[i] = Math.max(0, Number(data.scores?.[i]) || 0);
  }
  // Give returning Titan victors a single pointer if they haven't climbed yet.
  profile.newAscension =
    profile.clears[finale] &&
    data.newAscension !== false &&
    !profile.ascensions.some((stage) => stage.best);
  // Version 0.9 opened two islands after the first clear. Never take that access away.
  profile.legacyEmberfall =
    data.legacyEmberfall === true || (data.clears?.length === 3 && profile.clears[0]);
  if (openRegion(data.map)) profile.map = data.map;
  if (!data.scores) profile.scores[0] = Number(localStorage.solvaktBest) || 0;
  saveProgress();
} catch {
  temporary = true;
}
// Set up the test inventory even if normal storage is unavailable or malformed.
if (adminMode) {
  // A direct playtest starts on the first island and never writes to the normal save.
  if (query.get('class') === 'vanguard') {
    profile.classId = 'vanguard';
    profile.map = 0;
    profile.earned = rankCap;
    profile.steelRanks.fill(0);
  }
  profile.gear = legendaryGear();
  profile.shroud = legendaryGear(true);
  profile.armory = legendaryGear('vanguard');
  profile.quiver = legendaryGear('ranger');
}

function saveProgress() {
  if (adminMode) return;
  try {
    localStorage.setItem(progressKey, JSON.stringify(profile));
    temporary = false;
  } catch {
    temporary = true;
  }
}

export const ascended = () => adminMode || profile.clears[finale];
export const bestTier = (i) => profile.ascensions[i]?.best ?? 0;
export const chestClaimed = (i, tier) => profile.ascensions[i].claimed[profile.classId].includes(tier);
export const unlockedTier = (i) =>
  i === endless || timedDuel(i)
    ? 0
    : adminMode
      ? lastTier
      : ascended() && openRegion(i)
        ? Math.min(lastTier, bestTier(i) + 1)
        : 0;
export const playableTier = (i, tier) =>
  Number.isInteger(tier) && tier >= 0 && tier <= unlockedTier(i) ? tier : 0;

// The first unlock is global. Later reminders are shared by all classes on that stage.
export function pendingTier(i) {
  if (adminMode || !unlockedTier(i)) return 0;
  if (profile.newAscension) return 1;
  return profile.ascensions[i].pending ? bestTier(i) + 1 : 0;
}

export function reviewTier(i) {
  if (!pendingTier(i)) return;
  profile.newAscension = false;
  profile.ascensions[i].pending = false;
  saveProgress();
}

export function reviewGear(slot = -1) {
  const gear = activeGear();
  if (adminMode || !gear.unseen.length) return;
  // Opening one result filters the backpack. Keep other slots pending.
  const remaining = slot < 0 ? [] : gear.unseen.filter((id) => itemOf(id).slot !== slot);
  if (remaining.length === gear.unseen.length) return;
  gear.unseen = remaining;
  saveProgress();
}

export function collectGear(rank) {
  if (adminMode) return;
  const necro = gearKey(profile.classId);
  const gear = activeGear();
  if (game.challenge) {
    const count = game.challenge.id === riftfall ? 3 : 2;
    const ids = [];
    for (let i = 0; i < count; i++) {
      const drop = milestoneLoot(gear, necro, undefined, ids);
      ids.push(drop.id);
      game.loot.push({ ...drop, source: game.challenge.bosses[0], ...(i ? { bonus: true } : {}) });
    }
  } else if (game.endless) {
    // Drop a collection-aware Legendary in place of each third boss roll.
    const drop =
      nextChest(game.bossesDown) === 1
        ? { ...milestoneLoot(gear, necro), source: 'Endless chest' }
        : rollLoot(gear, game.region, rank, undefined, necro, endlessTier(game.bossesDown));
    game.loot.push(drop);
  } else if (game.region === finale) game.loot.push(...titanLoot(gear, undefined, necro, game.tier));
  else game.loot.push(rollLoot(gear, game.region, rank, undefined, necro, game.tier));
  saveProgress();
}

export function toggleGear(id) {
  id = itemOf(id)?.id;
  if (!activeGear().owned.includes(id)) return;
  const { slot } = itemOf(id);
  const worn = activeGear().worn;
  worn[slot] = worn[slot] === id ? null : id;
  saveProgress();
}

function grant(n) {
  if (adminMode) return 0;
  let gain = Math.min(rankCap - profile.earned, n);
  profile.earned += gain;
  game.earned += gain;
  saveProgress();
  return gain;
}

function recordRun(win, n) {
  if (adminMode) return false;
  if (game.challenge) {
    if (!win) return false;
    const id = profile.classId;
    const board = profile[game.challenge.bestKey];
    const old = board[id];
    const improved = !old || game.time < old;
    if (improved) board[id] = game.time;
    grant(old ? 1 : 2);
    return improved;
  }
  if (game.endless) {
    const id = profile.classId;
    const improved = game.wave > (profile.bestWave[id] || 0);
    if (improved) {
      profile.bestWave[id] = game.wave;
      saveProgress();
    }
    return improved;
  }
  const first = win && !profile.clears[game.region];
  if (first && game.region === finale) profile.newAscension = true;
  if (win && playableTier(game.region, game.tier)) {
    const stage = profile.ascensions[game.region];
    if (game.tier > stage.best) {
      stage.best = game.tier;
      stage.pending = game.tier < lastTier;
      profile.newAscension = false;
    }
    if (milestone(game.tier) && !chestClaimed(game.region, game.tier)) {
      game.loot.push(milestoneLoot(activeGear(), gearKey(profile.classId)));
      stage.claimed[profile.classId].push(game.tier);
    }
  }
  if (win) profile.clears[game.region] = true;
  profile.scores[game.region] = Math.max(n, profile.scores[game.region]);
  grant(win ? (first ? 2 : 1) : 0);
  return first;
}

function spend(i) {
  const { talents } = activeTree();
  if (!talents[i] || freePoints() <= 0 || !available(i) || activeRanks()[i] >= talents[i][2])
    return false;
  activeRanks()[i]++;
  saveProgress();
  return true;
}
let best = 0;
try {
  best = Number(localStorage.solvaktBest) || 0;
} catch {}

function setBest(n) {
  if (adminMode) return;
  best = n;
  try {
    localStorage.solvaktBest = n;
  } catch {}
}

export {
  available,
  best,
  branchOf,
  dependent,
  freePoints,
  grant,
  iconOf,
  invested,
  lanes,
  links,
  openRegion,
  parents,
  paths,
  profile,
  rankCap,
  recordRun,
  refund,
  rival,
  saveProgress,
  setBest,
  slotOf,
  spellName,
  spend,
  talents,
  temporary,
};
