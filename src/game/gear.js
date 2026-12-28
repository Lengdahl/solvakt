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
export const gearSchools = (necro) => (necro ? [0, shadow, 3] : [0, 1, 2, 3]);
// The four roll codes are saved in item IDs. They are not damage schools.
export const gearRolls = (necro) =>
  necro ? ['Fire', 'Legion', 'Shadow', 'Healing'] : ['Fire', 'Frost', 'Nature', 'Healing'];
export const itemDye = (item) => (item.minionPower ? minionDye : dyes[item.aspect]);
// Each island adds one point to both stats. Quality makes the bigger jump.
const healthByTier = [5, 8, 12, 17];
const powerByTier = [7, 11, 16, 22];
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
              hp: healthByTier[tier] + region,
              power: powerByTier[tier] + region + (aspect === 3 ? 3 : 0),
            }),
          );
        }
    }
  }
}
// Preserve each drop's identity. Former Frost rolls specialize in summons,
// and former Nature rolls give the full Shadow bonus to all Shadow spells.
const relics = ['Scythe', 'Diadem', 'Pauldrons', 'Ribplate', 'Shroud', 'Talons'];
const relicId = (id, relic) => (relic ? 'h-' + id : id);
for (const piece of [...catalogue.values()]) {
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
export const setCount = (gear) => gear.worn.filter((id) => catalogue.get(id)?.hollow).length;
export const itemOf = (id) => catalogue.get(id);

// Early Necromancer saves also contain unprefixed items copied from the Mage.
// Give these the new stats without changing IDs or awarding Hollow King pieces.
export function classItem(id, necro) {
  const piece = itemOf(id);
  if (!necro || !piece || piece.hollow) return piece;
  const relic = itemOf(relicId(id, true));
  return { ...relic, id, hollow: false, inherited: true };
}

export const isSummon = (name) => !!graveMagic[name]?.summon;
export const minionBonus = (gear, source) => (isSummon(source) ? gear.minionPower || 0 : 0);

// A healing or empty weapon defaults to Shadow for Soul Bolt and Fire for Foxfire Dart.
export function staffAttack(gear, necro = false) {
  return boltForAspect(classItem(gear.worn[0], necro)?.aspect, necro);
}

export function boltForAspect(aspect, necro) {
  if (necro) return { school: aspect === 0 ? 0 : shadow, icon: 46, label: 'Soul Bolt', necro: true };
  const school = aspect === 1 || aspect === 2 ? aspect : schools[staffSpell];
  return { school, icon: [0, 20, 10][school], label: [staffSpell, 'Frost Dart', 'Nature Dart'][school] };
}

export const damageSchool = (source, staff) =>
  source === staffSpell
    ? staff.school
    : source === 'Veilstep' && staff?.necro
      ? shadow
      : source === graveChill.name
        ? graveChill.school
        : (schools[source] ?? graveMagic[source]?.school);

export function readGear(data, necro = false) {
  const owned = [
    ...new Set(
      Array.isArray(data?.owned)
        ? data.owned.filter((id) => catalogue.has(id) && (necro || !catalogue.get(id).hollow))
        : [],
    ),
  ];
  const legacy = data?.worn?.length === 12;
  const worn = slots.map((_, slot) => {
    const id = data?.worn?.[legacy ? codes[slot] : slot];
    return owned.includes(id) && itemOf(id).slot === slot ? id : null;
  });
  // Retired collectibles remain in the save but are excluded from stats, loot and the backpack.
  const retired = (ids) =>
    Array.isArray(ids)
      ? ids.filter((id) => typeof id === 'string' && /^[0-3]-[0-2]-(1|5|7|8|9|11)-[0-3]-[0-3]$/.test(id))
      : [];
  const archived = [...new Set([...retired(data?.archived), ...retired(data?.owned)])];
  // An existing collection predating notifications starts with no unread drops.
  const pending = new Set(Array.isArray(data?.unseen) ? data.unseen : []);
  const unseen = owned.filter((id) => pending.has(id));
  return { owned, worn, archived, unseen };
}

function addItem(gear, id) {
  gear.owned.push(id);
  gear.unseen.push(id);
}

// Test gear uses real drops from the last island, including the correct boss for each slot.
const mixedSet = [0, 1, 2, 1, 0, 3];
export function legendarySet(roll = null, necro = false) {
  const region = regions.length - 1;
  return slots.map((_, slot) => {
    const rank = regions[region].bosses.findIndex((_, i) => poolFor(region, i).includes(slot));
    return relicId(gearId(region, rank, slot, roll ?? mixedSet[slot], 3), necro);
  });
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
          item.tier === tier &&
          item.region === regions.length - 1 &&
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
export function milestoneLoot(gear, necro = false, random = rand) {
  const pool = titanPools.get(3).map((id) => relicId(id, necro));
  const slots = new Set(gear.owned.filter((id) => itemOf(id).tier === 3).map((id) => itemOf(id).slot));
  const missing = pool.filter((id) => !slots.has(itemOf(id).slot));
  const fresh = pool.filter((id) => !gear.owned.includes(id));
  const choices = missing.length ? missing : fresh.length ? fresh : pool;
  const id = choices[Math.floor(random() * choices.length)];
  if (fresh.length) addItem(gear, id);
  return { id, duplicate: !fresh.length, source: 'Ascension chest' };
}

export function gearStats(gear, necro = gear.worn.some((id) => itemOf(id)?.hollow)) {
  const result = necro
    ? { hp: 0, bonus: aspects.map(() => 0), minionPower: 0 }
    : { hp: 0, bonus: [0, 0, 0, 0] };
  for (const id of gear.worn) {
    const piece = classItem(id, necro);
    if (!piece) continue;
    result.hp += piece.hp;
    if (necro) result.minionPower += piece.minionPower;
    result.bonus[piece.aspect] += piece.power;
  }
  return result;
}

export function rollLoot(gear, region, rank, random = rand, necro = false, ascension = 0) {
  const pool = poolFor(region, rank);
  const missing = pool.filter(
    (slot) => !gear.owned.some((id) => itemOf(id).slot === slot && !!itemOf(id).hollow === necro),
  );
  const select = (items) => items[Math.floor(random() * items.length)];
  const slot = select(missing.length ? missing : pool);
  // Later bosses and harder islands improve rarity odds without locking out early drops.
  const roll = random(),
    odds = lootOdds(region, rank, ascension);
  const tier = roll < odds.legendary ? 3 : roll < odds.epic ? 2 : roll < odds.rare ? 1 : 0;
  const options = gearRolls(necro).map((_, i) => relicId(gearId(region, rank, slot, i, tier), necro));
  const fresh = options.filter((id) => !gear.owned.includes(id));
  const id = select(fresh.length ? fresh : options);
  if (fresh.length) addItem(gear, id);
  return { id, duplicate: !fresh.length };
}

// Accumulate fractional healing so even a small bonus matters for frequent small heals.
const healingUnits = (run, base) => base * (100 + run.gear.bonus[3]);
export const healingFor = (run, base) => healingUnits(run, base) / 100;
export function heal(run, base) {
  const p = run.player;
  if (p.hp <= 0 || p.hp >= p.max) return;
  const scaled = healingUnits(run, base) + p.healRemainder;
  p.hp = Math.min(p.max, p.hp + Math.floor(scaled / 100));
  p.healRemainder = p.hp === p.max ? 0 : scaled % 100;
}
