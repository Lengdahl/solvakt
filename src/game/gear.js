import { regions } from './constants.js';
import { rand } from '../core/math.js';

export const slots = [
  'Head',
  'Neck',
  'Shoulders',
  'Back',
  'Chest',
  'Wrists',
  'Hands',
  'Waist',
  'Legs',
  'Feet',
  'Weapon',
  'Off-hand',
];
const pieces = [
  'Cowl',
  'Pendant',
  'Mantle',
  'Cloak',
  'Robes',
  'Bracers',
  'Gloves',
  'Sash',
  'Leggings',
  'Boots',
  'Staff',
  'Tome',
];
export const qualities = ['Uncommon', 'Rare', 'Epic', 'Legendary'];
export const aspects = ['Fire', 'Frost', 'Nature', 'Healing'];
export const dyes = ['#ff7848', '#6bdaff', '#55e599', '#f9c65e'];
const prefixes = ['Ember', 'Rime', 'Grove', 'Dawn'];
export const schools = {
  'Foxfire Dart': 0,
  'Falling Sun': 0,
  Ashwing: 0,
  'Ash Altar': 0,
  'Winter Bell': 1,
  'Rime Needle': 1,
  'Snow Dance': 1,
  'Lunar Tide': 1,
  Veilstep: 1,
  'Jade Tithe': 2,
  'Storm Thread': 2,
  'Thorn Knot': 2,
};
// Each island offers all slots. A given boss always has four possible pieces.
const pools = [
  [0, 5, 7, 9],
  [2, 3, 6, 8],
  [1, 4, 10, 11],
];
export const poolFor = (region, rank) => pools[(region + rank) % pools.length];

// Save only stable IDs. Names, stats and markup never come from stored input.
const catalogue = new Map();
for (const [region, map] of regions.entries()) {
  for (const [rank, boss] of map.bosses.entries()) {
    for (const slot of poolFor(region, rank)) {
      for (let aspect = 0; aspect < 4; aspect++)
        for (let tier = 0; tier < 4; tier++) {
          const id = [region, rank, slot, aspect, tier].join('-');
          const level = region + tier;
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
              hp: 2 + Math.floor(level / 2),
              power: 3 + level + (aspect === 3 ? 2 : 0),
            }),
          );
        }
    }
  }
}
export const itemOf = (id) => catalogue.get(id);

export function readGear(data) {
  const owned = [
    ...new Set(Array.isArray(data?.owned) ? data.owned.filter((id) => catalogue.has(id)) : []),
  ];
  const worn = slots.map((_, slot) => {
    const id = data?.worn?.[slot];
    return owned.includes(id) && itemOf(id).slot === slot ? id : null;
  });
  return { owned, worn };
}

export function gearStats(gear) {
  const result = { hp: 0, bonus: [0, 0, 0, 0] };
  for (const id of gear.worn) {
    const piece = itemOf(id);
    if (!piece) continue;
    result.hp += piece.hp;
    result.bonus[piece.aspect] += piece.power;
  }
  return result;
}

export function rollLoot(gear, region, rank, random = rand) {
  const pool = poolFor(region, rank);
  const missing = pool.filter((slot) => !gear.owned.some((id) => itemOf(id).slot === slot));
  const select = (items) => items[Math.floor(random() * items.length)];
  const slot = select(missing.length ? missing : pool);
  // Later bosses and harder islands improve rarity odds without locking out early drops.
  const roll = random(),
    luck = region + rank;
  const tier =
    roll < 0.015 + 0.012 * luck ? 3 : roll < 0.11 + 0.045 * luck ? 2 : roll < 0.42 + 0.06 * luck ? 1 : 0;
  const options = aspects.map((_, i) => [region, rank, slot, i, tier].join('-'));
  const fresh = options.filter((id) => !gear.owned.includes(id));
  const id = select(fresh.length ? fresh : options);
  if (fresh.length) gear.owned.push(id);
  return { id, duplicate: !fresh.length };
}

// Accumulate fractional healing so even a small bonus matters for frequent small heals.
export function heal(run, base) {
  const p = run.player;
  if (p.hp <= 0 || p.hp >= p.max) return;
  const scaled = base * (100 + run.gear.bonus[3]) + p.healRemainder;
  p.hp = Math.min(p.max, p.hp + Math.floor(scaled / 100));
  p.healRemainder = p.hp === p.max ? 0 : scaled % 100;
}
