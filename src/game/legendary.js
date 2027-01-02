import { classItem } from './gear.js';
import { secondStringPercent } from './ranger.js';

// Powers belong to the equipped piece, including drops saved before Ascension.
// The first two slots have alternate powers for different element rolls.
const power = (id, name, text, spells = []) => ({ id, name, text, spells });
const mage = [
  [
    power('inferno', 'Fireheart', 'Every third basic attack launches an extra bolt.', ['Foxfire Dart']),
    power('arc', 'Stormcaller', 'Bolt impacts arc to one other foe within 4 m for 55% damage.', [
      'Foxfire Dart',
    ]),
  ],
  [
    power('sun', 'Sunshards', 'Falling Sun drops two extra meteors at 18% of base damage.', [
      'Falling Sun',
    ]),
    power(
      'winter',
      'Winter’s Wake',
      'Winter Bell and Rime Needle shatter ice for 25 extra Frost damage within 2.5 m of each frozen kill.',
      ['Winter Bell', 'Rime Needle'],
    ),
  ],
  power('wing', 'Phoenix Mantle', 'Ashwing sends a second firebird backward at full power.', [
    'Ashwing',
  ]),
  power('shelter', 'Amber Heart', 'Every 18s, block the next hit. Starts ready.'),
  power(
    'blink',
    'Avalanche',
    'Veilstep freezes nearby enemies for 1.5s at takeoff. Bosses thaw sooner.',
    ['Veilstep'],
  ),
  power(
    'lotus',
    'Jade Seal',
    'Jade Tithe cuts Winter Bell’s cooldown by 2s. Spirit Bloom cuts it by 1s per pulse.',
    ['Spirit Bloom', 'Jade Tithe'],
  ),
];
const necro = [
  [
    power('reap', 'Death Sentence', 'Soul Bolt executes ordinary enemies below 20% HP after impact.', [
      'Foxfire Dart',
    ]),
    power(
      'siphon',
      'Soul Collector',
      'Soul Rend heals 1 extra HP per victim. Every third Soul Bolt cast heals 2 HP.',
      ['Soul Rend', 'Foxfire Dart'],
    ),
  ],
  [
    power('crown', 'Lord of the Dead', 'At rank 4, add one Grave Guard or one Withering Hex pulse.', [
      'Grave Guard',
      'Withering Hex',
    ]),
    power(
      'terror',
      'Pale Sovereign',
      'Grave Chill also applies a 4s curse for Blood Moon and roots normal foes for 2s.',
      ['Grave Chill', 'Blood Moon'],
    ),
  ],
  power('coals', 'Black Embers', 'Blood Moon and Funeral Flame leave two 15% damage pulses.', [
    'Blood Moon',
    'Funeral Flame',
  ]),
  power(
    'boneWard',
    'Ossuary',
    'Block one hit after 12 kills or a Grave Chill hit on a boss. Holds one charge.',
    ['Grave Chill'],
  ),
  power('haunt', 'Haunting Step', 'Veilstep marks nearby foes for 15% extra damage for 3s.', [
    'Veilstep',
  ]),
  power(
    'clutch',
    'Bone Grip',
    'Marrow Spike hits a second nearby foe for 45% damage. Death Chain roots normal foes for 1.5s.',
    ['Marrow Spike', 'Death Chain'],
  ),
];
const vanguard = [
  power('anvil', 'Anvil Song', 'Sword finishers deal 25% more damage.', ['Foxfire Dart', 'Sunbreaker']),
  power('watch', 'Sentinel', 'The guard window lasts 0.2s longer.', ['Counterguard']),
  power('rampart', 'Rampart', 'Shield bashes reach 1.5 m farther.', ['Counterguard']),
  power('orbit', 'Gilded Halo', 'Iron Halo deals 30% more damage.', ['Iron Halo']),
  power('fleet', 'Fleet Return', 'Shieldbound recharges 0.6s faster.', ['Shieldbound']),
  power('keel', 'Razor Rim', 'Shield Toss deals 40% more damage.', ['Shield Toss']),
];
const ranger = [
  power(
    'twang',
    'Second String',
    `Every third basic attack releases a second arrow at ${secondStringPercent}% power.`,
    ['Foxfire Dart'],
  ),
  power('hawkeye', 'Amber Iris', 'Gain 10 percentage points of critical chance on basic arrows.', [
    'Foxfire Dart',
  ]),
  power('moonpair', 'Two Moons', 'Add 20% damage to Duskfang and Sunfalcon.', ['Duskfang', 'Sunfalcon']),
  power('pineguard', 'Pine Resin', 'Block one hit every 18s. Starts ready.'),
  power('knot', 'Loose Knot', 'Reduce Briarburst’s cooldown by 2s.', ['Briarburst']),
  power('burrow', 'Buried Burrs', 'Increase Thistle Mine’s blast radius by 1 m.', ['Thistle Mine']),
];
export function legendaryPower(item) {
  if (item?.tier !== 3) return null;
  if (item.vanguard) return vanguard[item.slot];
  if (item.ranger) return ranger[item.slot];
  const hollow = item.hollow || item.inherited;
  const effect = (hollow ? necro : mage)[item.slot];
  if (!Array.isArray(effect)) return effect;
  const alternate = hollow
    ? item.slot === 0
      ? item.minionPower || item.aspect === 3
      : !item.minionPower && item.aspect !== 4
    : item.aspect === 1 || item.aspect === 2;
  return effect[alternate ? 1 : 0];
}
export function equippedPowers(gear, necro) {
  const effects = gear.worn.map((id) => legendaryPower(classItem(id, necro))).filter(Boolean);
  return Object.fromEntries(effects.map((effect) => [effect.id, effect]));
}
