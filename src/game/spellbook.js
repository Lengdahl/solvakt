import { graveMagic, graveValues, graveChill } from './classes.js';
import { dist } from '../core/math.js';
import {
  boltDamage,
  boltRange,
  spellRange,
  boltDelay,
  dashPower,
  dashDelay,
  novaPower,
  novaDelay,
  fieldFor,
  bloomPulse,
  frozenBonus,
  meteorPower,
  meteorDelay,
  meteorMultiplier,
  spellPower,
  spellDelay,
  talentBonus,
  thornPower,
  wildMagic,
} from './balance.js';
import { damageFor, strongest, bossMultiplier, targetable } from './combat.js';
import { airTime } from './constants.js';
import { aspects, healingFor, schools, staffSpell } from './gear.js';
import { iconOf, lanes, talents, spellIds, spellName } from './progression.js';
import { learnedSpells } from './upgrades.js';

export const formatValue = (n) => String(Math.round(n * 100 + 1e-8) / 100);

// Each timer reads simulation time directly. No UI clock to drift during pauses or level-ups.
function runSpell(s, p, stats, rank, soul) {
  const name = s.name;
  if (graveMagic[name]) {
    const values = graveValues(name, rank, soul);
    return {
      ...values,
      remaining: () => p.cooldowns[name] ?? 0,
      text:
        name === 'Mistwalk'
          ? graveMagic[name].describe(values)
          : name === 'Soul Rend'
            ? 'Drain up to ' + values.targets + ' foes within 5 m of the strongest target.'
            : name === 'Bone Prison'
              ? graveMagic[name].tip + ' Other foes are rooted for ' + values.hold + 's.'
              : name === 'Grave Guard'
                ? values.count +
                  ' skeletons hunt the strongest foe.' +
                  (soul?.cleave ? ' Cleave deals half damage to a second foe.' : '') +
                  (soul?.chase ? ' Pursuit increases chase speed by 40%.' : '')
                : name === 'Withering Hex'
                  ? 'Curse up to ' +
                    (values.targets ?? 3) +
                    ' enemies.' +
                    (soul?.root ? ' Roots cursed enemies.' : '')
                  : graveMagic[name].tip +
                    (name === 'Soul Pyre' && soul?.bounce ? ' Jumps for 65% damage.' : ''),
      range: name === 'Mistwalk' ? undefined : spellRange,
    };
  }
  if (name === 'Falling Sun')
    return {
      power: meteorPower(rank),
      delay: meteorDelay(rank),
      remaining: () => p.meteor,
      unit: 'at the center',
      text: 'Drop a meteor on a group. Damage fades toward the edge.',
    };
  if (s.talent != null) {
    const j = spellIds.indexOf(s.talent);
    return {
      power: spellPower(j, rank),
      delay: spellDelay(j, rank),
      remaining: () => p.timers[j],
      unit: ['per phoenix', 'per enemy', 'per spear'][j],
      freezes: j === 2,
      heals: j === 1 ? 2 : 0,
      text: [
        stats[11]
          ? 'Flock sends two phoenixes through enemy lines.'
          : 'Send a phoenix through a line of enemies.',
        'Drain nearby foes.' + (stats[17] ? ' Root Bind also holds them in place.' : ''),
        (stats[23] ? 'Trident fires three piercing spears.' : 'Fire a piercing spear.') +
          ' Freeze enemies for 1.4s, briefly against bosses.',
      ][j],
    };
  }
  const values = wildMagic[name](rank);
  const spell = { ...values, remaining: () => p.cooldowns[name] ?? 0 };
  switch (name) {
    case 'Cinder Brand':
      return {
        ...spell,
        unit: 'per burn',
        hits: values.pulses,
        range: spellRange,
        text: 'Burn the strongest foe in range four times. Bosses take priority.',
      };
    case 'Glacial Lance':
      return {
        ...spell,
        unit: 'per hit',
        range: spellRange,
        text: 'Strike the strongest foe in range. Bosses take priority.',
      };
    case 'Spirit Bloom':
      return {
        ...spell,
        heals: bloomPulse(p, values),
        hits: values.pulses,
        unit: 'per second',
        text: `While injured, recover ${values.percent}% of max HP over ${values.pulses}s before healing bonuses. No enemy required.`,
      };
    case 'Windstride':
      return {
        ...spell,
        text: `While moving, gain +${values.speed}% movement speed for ${values.duration}s. Stacks with Tailwind. Does not affect dashes.`,
      };
    case 'Briar Snare':
      return {
        ...spell,
        unit: 'per enemy',
        text: `Root a group for ${formatValue(values.hold)}s. Bosses break free sooner.`,
      };
  }
}

export function spellbook(run) {
  const { player: p, stats } = run;
  const slots = [
    {
      name: staffSpell,
      ...run.staff,
      kind: 'Auto',
      power: run.staff.power ?? boltDamage,
      range: boltRange,
      delay: boltDelay(stats),
      remaining: () => p.cd,
      unit: 'per bolt',
      text:
        'Shoot a ' +
        aspects[run.staff.school] +
        ' bolt at the strongest foe in range. Bosses take priority.' +
        (stats[12] ? ' Fourfold adds two bolts every fourth cast.' : ''),
    },
  ];
  for (const s of learnedSpells(p.spellRanks)) {
    const rank = p.spellRanks[s.name];
    if (rank)
      slots.push({
        name: s.name,
        icon: s.icon,
        school: s.school,
        rank,
        max: s.max,
        kind: 'Auto',
        ...runSpell(s, p, stats, rank, run.soul),
      });
  }
  for (const [j, id] of [14, 20, 26].entries()) {
    if (!stats[id]) continue;
    const { power, pulses, delay, r, follow, freeze } = fieldFor(j, stats);
    const mastery = lanes[j].slice(9).find((i) => stats[i]);
    slots.push({
      name: spellName(id),
      icon: iconOf(id),
      kind: 'Ultimate',
      delay,
      remaining: () => p.timers[j + 3],
      power: j === 1 ? 0 : power,
      heals: j === 1 ? power : 0,
      freezes: j === 2,
      unit: 'per pulse',
      hits: pulses,
      mastery: mastery != null ? talents[mastery][0] : null,
      text: [
        `Erupt beneath an enemy in a ${r}m radius for five pulses.`,
        follow
          ? 'Carry the grove with you and heal every second for five seconds.'
          : 'Stand in the grove to heal once a second for five seconds.',
        `Carry a ${r}m blizzard for ${pulses} pulses. Each freezes for ${freeze}s. Bosses thaw sooner.`,
      ][j],
    });
  }
  if (stats[18])
    slots.push({
      name: 'Thorn Knot',
      icon: iconOf(18),
      kind: 'Passive',
      power: thornPower,
      delay: 0,
      remaining: () => 0,
      unit: 'per enemy',
      text: 'When hurt, strike every nearby enemy.',
    });
  slots.push(
    run.soul
      ? {
          name: graveChill.name,
          school: graveChill.school,
          control: 'nova',
          icon: graveChill.icon,
          kind: 'Q',
          power: graveChill.power(p.level),
          delay: graveChill.delay,
          remaining: () => p.novaCD,
          unit: 'per enemy',
          text: `Foes within ${graveChill.radius} m flee for ${graveChill.fear}s. Bosses and wardens stand firm. All enemies hit take ${graveChill.bonus}% more damage for ${graveChill.duration}s.`,
        }
      : {
          name: 'Winter Bell',
          control: 'nova',
          icon: 22,
          kind: 'Q',
          power: novaPower(p.level),
          delay: novaDelay(stats),
          remaining: () => p.novaCD,
          unit: 'per enemy',
          freezes: true,
          text: 'Freeze nearby foes for 2.6s, or 0.65s against bosses.',
        },
    {
      name: 'Veilstep',
      control: 'dash',
      icon: 26,
      kind: 'Shift',
      power: dashPower(p.level),
      delay: dashDelay(stats),
      remaining: () => p.dashCD,
      unit: 'per enemy',
      text: 'Dash through enemies, hitting each once. Avoid damage for 0.4s.',
    },
    {
      name: 'Jump',
      control: 'jump',
      kind: 'Space',
      power: 0,
      delay: airTime,
      remaining: () => p.jumpTime,
      text: 'Jump over low shockwaves and eruptions. Steer or dash in the air.',
    },
  );
  return slots.map((s) => ({ ...s, school: s.school ?? schools[s.name] ?? (s.heals ? 3 : null) }));
}

// Area spells use a representative enemy. Single-target spells use their own cast range.
export function previewTarget(run) {
  if (targetable(run.boss)) return run.boss;
  let closest = null,
    range = Infinity;
  for (const f of run.foes) {
    if (!targetable(f)) continue;
    const d = dist(f, run.player);
    if (d < range) {
      closest = f;
      range = d;
    }
  }
  return closest;
}

export function spellDetails(
  run,
  s,
  target = s.range ? strongest(run, run.player, s.range) : previewTarget(run),
) {
  const { stats, gear } = run;
  const notes = [],
    modifiers = s.mastery ? [s.mastery] : [];
  if (s.power) {
    // These spells apply their own freeze before hit() checks Thin Ice.
    const preview = (f) => damageFor(run, s.power, s.name, s.freezes ? { ...f, frozen: 1 } : f);
    const normal = preview(null);
    const amount = target ? preview(target) : normal;
    const extra = talentBonus(stats, s.name);
    if (gear.bonus[s.school])
      modifiers.push('+' + gear.bonus[s.school] + '% ' + aspects[s.school] + ' gear');
    if (s.bonus) modifiers.push('+' + s.bonus + '% Necromancer bonuses');
    if (extra)
      modifiers.push(
        '+' +
          extra +
          '% ' +
          {
            [staffSpell]: 'Kindling',
            'Falling Sun': 'Sun Pyre',
            Veilstep: 'Two Steps',
          }[s.name],
      );
    if (stats[25] && s.freezes) modifiers.push('+50% Thin Ice');
    if (s.hits) notes.push(formatValue(normal * s.hits) + ' if all ' + s.hits + ' hits land');
    if (s.name === 'Falling Sun')
      notes.push(formatValue(normal * meteorMultiplier(1, 1)) + ' damage at the edge');
    const conditions = [];
    if (target?.dreadUntil > run.time && s.name !== graveChill.name)
      notes.push(`Grave Chill · +${graveChill.bonus}% damage`);
    if (bossMultiplier(target) !== 1)
      notes.push(target.exposed > 0 ? 'Staggered · +35% damage' : 'Guarded · 65% damage reduction');
    if (stats[13]) conditions.push('+30% vs heavy foes and bosses');
    if (stats[10]) conditions.push('+25% vs foes below 30% HP');
    if (s.name === 'Glacial Lance')
      conditions.push(
        '+' + frozenBonus(s.name, stats) + '% vs frozen foes' + (stats[25] ? ' including Thin Ice' : ''),
      );
    else if (stats[25] && !s.freezes) conditions.push('+50% vs frozen foes');
    if (s.heals && gear.bonus[3]) modifiers.push('+' + gear.bonus[3] + '% Healing');
    if (s.name === 'Marrow Spike') conditions.push('+40% below 35% HP');
    if (s.name === 'Blood Moon') conditions.push('+' + (s.moonBonus ?? 35) + '% vs cursed foes');
    if (s.name === 'Funeral Flame')
      notes.push('Heal ' + formatValue(healingFor(run, 1)) + ' HP per kill');
    if (s.name === 'Grave Guard' && run.soul?.bond)
      notes.push('Heal ' + formatValue(healingFor(run, 1)) + ' HP per damaging volley');
    if (s.name === 'Withering Hex')
      notes.push(
        'Heal ' + formatValue(healingFor(run, s.heals)) + ' HP per damaging pulse, once per pulse',
      );
    else if (s.heals)
      notes.push(
        `Heal ${formatValue(healingFor(run, s.heals))} HP per foe, up to ${formatValue(healingFor(run, s.heals * (s.targets ?? 3)))} HP`,
      );
    return {
      normal,
      amount,
      notes,
      modifiers,
      conditions,
      target: amount !== normal ? target.name || (s.range ? 'strongest foe' : 'nearest foe') : null,
    };
  }
  if (s.heals) {
    const normal = healingFor(run, s.heals);
    notes.push(formatValue(normal * s.hits) + ' HP over ' + s.hits + ' pulses');
    if (gear.bonus[3]) modifiers.push('+' + gear.bonus[3] + '% Healing gear');
    return { normal, amount: normal, notes, modifiers, conditions: [] };
  }
  return { notes, modifiers, conditions: [] };
}
