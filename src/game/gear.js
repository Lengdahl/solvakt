import { steelSchools } from './vanguard.js';
import { trailMagic, hasBeast } from './ranger.js';
import { lootOdds, titanChance } from './ascension.js';
import { graveMagic, graveChill, shadow } from './classes.js';
import { regions } from './constants.js';
import { rand } from '../core/math.js';

export const slots = ['Weapon', 'Head', 'Shoulders', 'Chest', 'Cloak', 'Hands'];
const pieces = ['Staff', 'Cowl', 'Mantle', 'Robes', 'Cloak', 'Gloves'];
// Stable item codes from 0.12. Display order is independent of the save format.
const codes = [10, 0, 2, 4, 3, 6];
const gearId = (region, rank, slot, aspect, tier) => [region, rank, codes[slot], aspect, tier].join('-');
export const qualities = ['Uncommon', 'Rare', 'Epic', 'Legendary'];
export const aspects = ['Fire', 'Frost', 'Nature', 'Healing', 'Shadow'];
export const dyes = ['#ff7848', '#6bdaff', '#55e599', '#f9c65e', '#d396ff'];
export const minionDye = '#68ffcf';
export const gearSchools = (necro) => (necro === true ? [0, shadow, 3] : [0, 1, 2, 3]);
// The four roll codes are saved in item IDs. They are not damage schools.
export const gearRolls = (necro) =>
  necro === true ? ['Fire', 'Legion', 'Shadow', 'Healing'] : ['Fire', 'Frost', 'Nature', 'Healing'];
export const itemDye = (item) => (item.minionPower ? minionDye : dyes[item.aspect]);
// Legendary items always use their strongest stats. Lower qualities still scale by island.
const healthByTier = [5, 8, 12, 20];
const powerByTier = [7, 11, 16, 25];
const prefixes = ['Ember', 'Rime', 'Grove', 'Dawn'];
// One damage source keeps Kindling, Fourfold and the report consistent across all staves.
export const staffSpell = 'Foxfire Dart';
export const schools = {
  [staffSpell]: 0,
  'Falling Sun': 0,
  Ashwing: 0,
  'Cinder Brand': 0,
  'Ash Altar': 0,
  'Winter Bell': 1,
  'Rime Needle': 1,
  'Snow Dance': 1,
  'Glacial Lance': 1,
  Veilstep: 1,
  'Jade Tithe': 2,
  'Briar Snare': 2,
  'Thorn Knot': 2,
};
// Each island offers all six slots, two per boss.
const pools = [
  [1, 5],
  [2, 4],
  [0, 3],
];
export const poolFor = (region, rank) => pools[(region + rank) % pools.length];

// Keep the strongest existing ID for each named Legendary. The boss that
// dropped it belongs to the reward, not to the item's identity.
const lastIsland = regions.length - 1;
const legendaryRanks = slots.map((_, slot) =>
  regions[lastIsland].bosses.findIndex((_, rank) => poolFor(lastIsland, rank).includes(slot)),
);
const legendaryId = (slot, roll) => gearId(lastIsland, legendaryRanks[slot], slot, roll, 3);
const aliases = new Map();

// Save only stable IDs. Names, stats and markup never come from stored input.
const catalogue = new Map();
for (const [region, map] of regions.entries()) {
  for (const [rank, boss] of map.bosses.entries()) {
    const pool = poolFor(region, rank);
    // Previous drops of gloves remain wearable even though their boss pool moved.
    const supported = pool === pools[1] ? [...pool, 5] : pool;
    for (const slot of supported) {
      for (let aspect = 0; aspect < 4; aspect++)
        for (let tier = 0; tier < 4; tier++) {
          const id = gearId(region, rank, slot, aspect, tier);
          if (tier === 3 && id !== legendaryId(slot, aspect)) {
            const canonical = legendaryId(slot, aspect);
            aliases.set(id, canonical);
            aliases.set('h-' + id, 'h-' + canonical);
            continue;
          }
          const islandBonus = tier === 3 ? 0 : region;
          catalogue.set(
            id,
            Object.freeze({
              id,
              slot,
              aspect,
              tier,
              boss,
              region,
              rank,
              name: prefixes[aspect] + ' ' + pieces[slot],
              hp: healthByTier[tier] + islandBonus,
              power: powerByTier[tier] + islandBonus + (aspect === 3 ? 3 : 0),
            }),
          );
        }
    }
  }
}
// Preserve each drop's identity. Former Frost rolls specialize in summons,
// and former Nature rolls give the full Shadow bonus to all Shadow spells.
const relics = ['Scythe', 'Diadem', 'Pauldrons', 'Ribplate', 'Shroud', 'Talons'];
// Preserve the two original boolean gear keys for older callers.
export const gearKey = (id) =>
  id === 'vanguard' ? 'vanguard' : id === 'ranger' ? 'ranger' : id === 'necromancer';
const relicId = (id, relic) =>
  relic === 'vanguard' ? 'v-' + id : relic === 'ranger' ? 'r-' + id : relic ? 'h-' + id : id;
const fieldKit = ['Longbow', 'Hood', 'Pinions', 'Jerkin', 'Cape', 'Bracers'];
for (const piece of [...catalogue.values()]) {
  const knightId = relicId(piece.id, 'vanguard');
  catalogue.set(
    knightId,
    Object.freeze({
      ...piece,
      id: knightId,
      vanguard: true,
      name:
        ['Sunsteel', 'Icebound', 'Verdant', 'Auric'][piece.aspect] +
        ' ' +
        ['Blade & Shield', 'Greathelm', 'Spaulders', 'Cuirass', 'Warcloak', 'Gauntlets'][piece.slot],
    }),
  );
  const rangerId = relicId(piece.id, 'ranger');
  catalogue.set(
    rangerId,
    Object.freeze({
      ...piece,
      id: rangerId,
      ranger: true,
      name: ['Torchpine', 'Snowcap', 'Wildwood', 'Honeydew'][piece.aspect] + ' ' + fieldKit[piece.slot],
    }),
  );
  const id = relicId(piece.id, true);
  catalogue.set(
    id,
    Object.freeze({
      ...piece,
      id,
      hollow: true,
      aspect: [0, shadow, shadow, 3][piece.aspect],
      power: piece.aspect === 1 ? Math.round(piece.power * 0.6) : piece.power,
      minionPower: piece.aspect === 1 ? Math.round(piece.power * 0.8) : 0,
      name: ['Cinder', 'Legion', 'Shadow', 'Spirit'][piece.aspect] + ' ' + relics[piece.slot],
    }),
  );
}
export const itemOf = (id) => catalogue.get(aliases.get(id) ?? id);
export const setCount = (gear) => gear.worn.filter((id) => itemOf(id)?.hollow).length;

// Early Necromancer saves also contain unprefixed items copied from the Mage.
// Give these the new stats without changing IDs or awarding Hollow King pieces.
export function classItem(id, necro) {
  const piece = itemOf(id);
  if (necro !== true || !piece || piece.hollow || piece.ranger || piece.vanguard) return piece;
  const relic = itemOf(relicId(piece.id, true));
  return { ...relic, id: piece.id, hollow: false, inherited: true };
}

export const isSummon = (name) => !!graveMagic[name]?.summon;
export const minionBonus = (gear, source) => (isSummon(source) ? gear.minionPower || 0 : 0);

// Healing or empty weapons use the class default of Nature, Shadow or Fire.
export function staffAttack(gear, necro = false) {
  return boltForAspect(classItem(gear.worn[0], necro)?.aspect, necro);
}

export function boltForAspect(aspect, necro) {
  if (necro === 'vanguard') {
    const school = aspect === 1 || aspect === 2 ? aspect : 0;
    return {
      school,
      icon: 120,
      label: ['Sunsteel Combo', 'Icebound Combo', 'Verdant Combo'][school],
      vanguard: true,
    };
  }
  if (necro === 'ranger') {
    const school = aspect === 0 || aspect === 1 ? aspect : 2;
    return {
      school,
      icon: [110, 111, 72][school],
      label: ['Cinder Arrow', 'Rime Arrow', 'Yew Arrow'][school],
      ranger: true,
    };
  }
  if (necro) return { school: aspect === 0 ? 0 : shadow, icon: 46, label: 'Soul Bolt', necro: true };
  const school = aspect === 1 || aspect === 2 ? aspect : schools[staffSpell];
  return { school, icon: [0, 20, 10][school], label: [staffSpell, 'Frost Dart', 'Nature Dart'][school] };
}

export const damageSchool = (source, staff) =>
  source === 'Shield Toss' ||
  source === 'Counterguard' ||
  source === 'Sunbreaker' ||
  source === staffSpell
    ? staff.school
    : source === 'Briarburst' || (source === 'Veilstep' && staff?.ranger)
      ? 2
      : source === 'Veilstep' && staff?.necro
        ? shadow
        : source === graveChill.name
          ? graveChill.school
          : (schools[source] ??
            graveMagic[source]?.school ??
            trailMagic[source]?.school ??
            steelSchools[source]);

// A genuine Hollow King Legendary supersedes its inherited counterpart.
// Saved outfits can still refer to the old ID after the backpack upgrades it.
function fits(item, key) {
  if (!item) return false;
  if (key === 'vanguard' || item.vanguard) return key === 'vanguard' && !!item.vanguard;
  if (key === 'ranger') return !!item.ranger;
  return !item.ranger && (key === true || !item.hollow);
}
export function ownedItemId(id, collected, necro) {
  const item = itemOf(id);
  if (!fits(item, necro)) return null;
  if (necro === true && item.tier === 3 && !item.hollow) {
    const native = relicId(item.id, true);
    if (collected.has(native)) return native;
  }
  return collected.has(item.id) ? item.id : null;
}

export function readGear(data, necro = false) {
  const saved = new Set(Array.isArray(data?.owned) ? data.owned : []);
  const valid = [...saved].map(itemOf).filter((item) => fits(item, necro));
  const collected = new Set(valid.map((item) => item.id));
  const currentId = (id) => ownedItemId(id, collected, necro);
  const owned = [...new Set(valid.map((item) => currentId(item.id)))];
  const legacy = data?.worn?.length === 12;
  const worn = slots.map((_, slot) => {
    const id = currentId(data?.worn?.[legacy ? codes[slot] : slot]);
    return itemOf(id)?.slot === slot ? id : null;
  });
  // Retired collectibles remain in the save but are excluded from stats, loot and the backpack.
  const retired = (ids) =>
    Array.isArray(ids)
      ? ids.filter((id) => typeof id === 'string' && /^[0-3]-[0-2]-(1|5|7|8|9|11)-[0-3]-[0-3]$/.test(id))
      : [];
  const archived = [...new Set([...retired(data?.archived), ...retired(data?.owned)])];
  // An existing collection predating notifications starts with no unread drops.
  const pending = new Set(Array.isArray(data?.unseen) ? data.unseen : []);
  // A weaker copy flagged as new must not re-flag an already reviewed item.
  const seen = new Set([...saved].filter((id) => !pending.has(id)).map(currentId));
  const unseen = owned.filter((id) => !seen.has(id));
  return { owned, worn, archived, unseen };
}

function addItem(gear, id) {
  const item = itemOf(id);
  if (item.tier === 3 && item.hollow) {
    const inherited = id.slice(2);
    if (gear.owned.includes(inherited)) {
      gear.owned = gear.owned.filter((key) => key !== inherited);
      gear.unseen = gear.unseen.filter((key) => key !== inherited);
      if (gear.worn[item.slot] === inherited) gear.worn[item.slot] = id;
    }
  }
  gear.owned.push(id);
  gear.unseen.push(id);
}

// Test gear uses the same Legendary IDs as normal drops.
const mixedSet = [0, 1, 2, 1, 0, 3];
export function legendarySet(roll = null, necro = false) {
  return slots.map((_, slot) => relicId(legendaryId(slot, roll ?? mixedSet[slot]), necro));
}

export function legendaryGear(necro = false) {
  const owned = gearRolls(necro).flatMap((_, i) => legendarySet(i, necro));
  return readGear({ owned, worn: legendarySet(null, necro) }, necro);
}

// Use the last island's actual drop pools, excluding retired slot assignments.
export const titanBonusChance = titanChance(0);
const titanPools = new Map(
  [2, 3].map((tier) => [
    tier,
    [...catalogue.values()]
      .filter(
        (item) =>
          !item.hollow &&
          !item.ranger &&
          !item.vanguard &&
          item.tier === tier &&
          item.region === lastIsland &&
          poolFor(item.region, item.rank).includes(item.slot),
      )
      .map((item) => item.id),
  ]),
);

export function titanLoot(gear, random = rand, necro = false, ascension = 0) {
  const bonusTier = random() < titanChance(ascension) ? 3 : 2;
  const rewards = [];
  for (const tier of [3, bonusTier]) {
    // Even a full collection should never see the same item twice in one chest.
    const options = titanPools
      .get(tier)
      .map((id) => relicId(id, necro))
      .filter((id) => id !== rewards[0]?.id);
    const fresh = options.filter((id) => !gear.owned.includes(id));
    const available = fresh.length ? fresh : options;
    const otherSlots = rewards.length
      ? available.filter((id) => itemOf(id).slot !== itemOf(rewards[0].id).slot)
      : [];
    const pool = otherSlots.length ? otherSlots : available;
    const id = pool[Math.floor(random() * pool.length)];
    if (fresh.length) addItem(gear, id);
    rewards.push({ id, duplicate: !fresh.length, source: 'Prism Titan', bonus: rewards.length === 1 });
  }
  return rewards;
}

// First-clear chests fill missing Legendary slots before giving alternative rolls.
export function milestoneLoot(gear, necro = false, random = rand, exclude) {
  const pool = titanPools
    .get(3)
    .map((id) => relicId(id, necro))
    .filter((id) => (Array.isArray(exclude) ? !exclude.includes(id) : id !== exclude));
  const slots = new Set(gear.owned.filter((id) => itemOf(id).tier === 3).map((id) => itemOf(id).slot));
  const missing = pool.filter((id) => !slots.has(itemOf(id).slot));
  const fresh = pool.filter((id) => !gear.owned.includes(id));
  const choices = missing.length ? missing : fresh.length ? fresh : pool;
  const id = choices[Math.floor(random() * choices.length)];
  if (fresh.length) addItem(gear, id);
  return { id, duplicate: !fresh.length, source: 'Ascension chest' };
}

export function gearStats(gear, necro = gear.worn.some((id) => itemOf(id)?.hollow)) {
  const result =
    necro === true
      ? { hp: 0, bonus: aspects.map(() => 0), minionPower: 0 }
      : { hp: 0, bonus: [0, 0, 0, 0] };
  for (const id of gear.worn) {
    const piece = classItem(id, necro);
    if (!piece) continue;
    result.hp += piece.hp;
    if (necro === true) result.minionPower += piece.minionPower;
    result.bonus[piece.aspect] += piece.power;
  }
  return result;
}

export function rollLoot(gear, region, rank, random = rand, necro = false, ascension = 0) {
  const pool = poolFor(region, rank);
  const missing = pool.filter(
    (slot) =>
      !gear.owned.some(
        (id) =>
          itemOf(id).slot === slot &&
          (necro === 'vanguard'
            ? itemOf(id).vanguard
            : necro === 'ranger'
              ? itemOf(id).ranger
              : !!itemOf(id).hollow === necro),
      ),
  );
  const select = (items) => items[Math.floor(random() * items.length)];
  const slot = select(missing.length ? missing : pool);
  // Later bosses and harder islands improve rarity odds without locking out early drops.
  const roll = random(),
    odds = lootOdds(region, rank, ascension);
  const tier = roll < odds.legendary ? 3 : roll < odds.epic ? 2 : roll < odds.rare ? 1 : 0;
  const optionsFor = (s) =>
    gearRolls(necro).map((_, i) =>
      relicId(tier === 3 ? legendaryId(s, i) : gearId(region, rank, s, i, tier), necro),
    );
  const options = optionsFor(slot);
  const unowned = (id) => !gear.owned.includes(id);
  let fresh = options.filter(unowned);
  // Exhaust both eligible slots before repeating a Legendary.
  if (tier === 3 && !fresh.length) fresh = pool.flatMap(optionsFor).filter(unowned);
  const id = select(fresh.length ? fresh : options);
  if (fresh.length) addItem(gear, id);
  return { id, duplicate: !fresh.length, source: regions[region].bosses[rank] };
}

// Accumulate fractional healing so even a small bonus matters for frequent small heals.
const healingUnits = (run, base) =>
  base * (100 + run.gear.bonus[3] + (run.ranger?.[30] && hasBeast(run.player) ? 20 : 0));
export const healingFor = (run, base) => healingUnits(run, base) / 100;
// Only spell and talent heals pass a source. Crystals, level-ups and boss rewards
// still use the same healing bonuses but stay out of the spell totals.
export function heal(run, base, source) {
  const p = run.player;
  if (p.hp <= 0 || p.hp >= p.max || run.boss?.healLockUntil > run.time) return;
  const scaled = healingUnits(run, base) + p.healRemainder;
  const restored = Math.min(p.max - p.hp, Math.floor(scaled / 100));
  p.hp += restored;
  // A pickup or another heal can replace amber HP. Never bank the excess for future hits.
  if (p.wounds) {
    let missing = p.max - p.hp;
    for (let i = p.wounds.length - 1; i >= 0; i--) {
      const wound = p.wounds[i];
      wound.hp = Math.min(missing, wound.hp);
      missing -= wound.hp;
    }
  }
  if (source && restored > 0) run.healing[source] = (run.healing[source] ?? 0) + restored;
  p.healRemainder = p.hp === p.max ? 0 : scaled % 100;
}
