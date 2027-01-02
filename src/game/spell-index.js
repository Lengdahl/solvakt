import { vanguardGrants, vanguardTree } from './vanguard.js';
import { trailGrants, rangerTree } from './ranger.js';
import { heroes, shadow } from './classes.js';
import { staffSpell, boltForAspect, readGear, staffAttack } from './gear.js';
import { combatLoadout, profile, talents } from './progression.js';
import { soulPath } from './soul-tree.js';
import { poolForHero } from './upgrades.js';
import { spellbook, spellDetails } from './spellbook.js';

const unlocks = {
  'Grave Guard': 'Learn Raise Dead in Summoning to start with this spell.',
  'Soul Pyre': 'Learn Raise Dead to unlock this level-up choice. Skull Pact grants it at the start.',
  'Withering Hex': 'Learn Hexcraft in Curses to start with this spell.',
  'Blood Moon': 'Learn Hexcraft to unlock this level-up choice. Blood Pact grants it at the start.',
  'Soul Rend': 'Choose at level-up or start with it through Soul Pact.',
};
const weapons = {
  'Foxfire Dart': 'Use an Ember Staff, Dawn Staff or an empty weapon slot.',
  'Frost Dart': 'Equip a Rime Staff.',
  'Nature Dart': 'Equip a Grove Staff.',
};

// Only grant access to the spell itself. Rank 1 of either Necromancer
// root selects the path without granting its rank 2 damage bonus.
function baseLoadout(hero) {
  const ranks = talents.map(() => 0);
  if (hero === 'gravecaller') ranks[0] = 1;
  if (hero === 'hexbinder') ranks[6] = 1;
  return combatLoadout(
    hero === 'vanguard'
      ? 'vanguard'
      : hero === 'ranger'
        ? 'ranger'
        : hero === 'mage'
          ? 'mage'
          : 'necromancer',
    ranks,
    readGear(),
  );
}

function learnText(s, choice) {
  if (s.vanguard && s.name === staffSpell)
    return [
      'Use a Sunsteel or Auric weapon, or leave your weapon slot empty.',
      'Equip an Icebound Blade & Shield.',
      'Equip a Verdant Blade & Shield.',
    ][s.school];
  if (s.name === 'Rally' || s.name === 'Shield Toss' || s.name === 'Counterguard')
    return 'Available from the start.';
  const steel = Object.keys(vanguardGrants).find((k) => vanguardGrants[k] === s.name);
  if (steel)
    return 'Choose at level-up or start with it through ' + vanguardTree.talents[steel][0] + '.';
  if (s.ranger && s.name === staffSpell)
    return [
      'Equip a Torchpine Longbow.',
      'Equip a Snowcap Longbow.',
      'Use a Wildwood or Honeydew Longbow, or leave the weapon slot empty.',
    ][s.school];
  if (s.name === 'Briarburst') return 'Available from the start. Damage increases with character level.';
  const grant = Object.keys(trailGrants).find((k) => trailGrants[k] === s.name);
  if (grant) return 'Choose at level-up or start with it through ' + rangerTree.talents[grant][0] + '.';
  if (s.name === staffSpell)
    return (
      weapons[s.label] ??
      (s.school === shadow
        ? 'Use any scythe except Cinder, or leave your weapon slot empty.'
        : 'Equip a Cinder Scythe.')
    );
  if (s.control) return 'Available from the start. Damage increases with character level.';
  if (!choice) return 'Learn ' + s.name + ' in the Star Mage skill tree.';
  if (unlocks[s.name]) return unlocks[s.name];
  if (choice.talent != null)
    return 'Choose at level-up or start with it through ' + talents[choice.talent][0] + '.';
  return 'Choose this spell when you level up.';
}

// Build each rank through the same slots as the action bar. A preview has no
// target, so conditional damage stays separate from the guaranteed hit.
export function spellIndex(classId, paused = null) {
  const vanguard = classId === 'vanguard';
  const mage = classId === 'mage';
  const ranger = classId === 'ranger';
  const live =
    paused &&
    (paused.hero === 'vanguard'
      ? 'vanguard'
      : paused.hero === 'ranger'
        ? 'ranger'
        : paused.hero === 'mage'
          ? 'mage'
          : 'necromancer') === classId
      ? paused
      : null;
  const active = vanguard ? 'vanguard' : ranger ? 'ranger' : mage ? 'mage' : soulPath(profile.soulRanks);
  // The actual weapon only identifies which variant to mark as equipped.
  const equippedSchool = staffAttack(
    vanguard ? profile.armory : ranger ? profile.quiver : mage ? profile.gear : profile.shroud,
    vanguard ? 'vanguard' : ranger ? 'ranger' : !mage,
  ).school;
  const entries = new Map();
  function add(run, s, choice, path = null) {
    if (s.control === 'jump') return;
    const bolt = s.name === staffSpell;
    const key = bolt ? s.label + '-' + s.school : s.name;
    const details = spellDetails(run, s, null);
    if (!entries.has(key)) {
      const equipped = bolt && s.school === equippedSchool;
      entries.set(key, {
        name: s.label ?? s.name,
        school: s.school,
        icon: s.icon,
        healing: !!(s.heals || details.healing),
        role:
          choice?.role ??
          (bolt
            ? 'Basic attack'
            : s.control === 'nova'
              ? 'Class ability'
              : s.control
                ? 'Mobility'
                : s.kind),
        learn: learnText(s, choice),
        path,
        locked: path && path !== active,
        rank: live?.player.spellRanks[s.name] || 0,
        equipped,
        levels: [],
      });
    }
    entries.get(key).levels.push({ slot: s, details });
  }
  for (const hero of vanguard
    ? ['vanguard']
    : ranger
      ? ['ranger']
      : mage
        ? ['mage']
        : ['gravecaller', 'hexbinder']) {
    const loadout = baseLoadout(hero);
    const pool = poolForHero(hero);
    const ranks = {};
    const run = {
      ...loadout,
      player: {
        level: 1,
        max: loadout.health,
        spellRanks: ranks,
      },
    };
    // Include talent-granted abilities even before a point is spent on them.
    if (mage) for (const id of [14, 18, 20, 26]) run.stats[id] = 1;
    for (let rank = 1; rank <= Math.max(...pool.map((s) => s.max)); rank++) {
      for (const s of pool) ranks[s.name] = rank <= s.max ? rank : 0;
      for (const slot of spellbook(run)) {
        if (slot.name === staffSpell || (rank > 1 && !slot.rank)) continue;
        const path = [heroes[hero].starter, heroes[hero].secondary].includes(slot.name) ? hero : null;
        if (hero === 'hexbinder' && !path) continue;
        add(
          run,
          slot,
          pool.find((s) => s.name === slot.name),
          path,
        );
      }
    }
    if (vanguard)
      add(run, {
        name: 'Rally',
        icon: 123,
        school: 3,
        kind: 'Passive',
        heals: 4,
        unit: 'per sword swing',
        delay: 0,
        text: '40% of HP lost to a direct hit turns amber for 4s. Recover up to 4 HP per damaging swing, once across all targets. Healing bonuses speed recovery without raising the cap. Hazards grant no amber HP.',
      });
    if (hero === 'hexbinder') continue;
    for (const school of vanguard || mage || ranger ? [0, 1, 2] : [shadow, 0]) {
      const variant = {
        ...run,
        staff: {
          ...boltForAspect(school, vanguard ? 'vanguard' : ranger ? 'ranger' : !mage),
          power: run.staff.power,
        },
      };
      add(variant, spellbook(variant)[0]);
    }
  }
  // Put the selected path first and keep both paths together.
  const order = (e) => (e.path ? (e.locked ? 1 : 0) : 2);
  return [...entries.values()].sort((a, b) => order(a) - order(b));
}
