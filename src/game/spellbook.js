import { bladeStats, tossStats, guardStats, steelValues, rallyTime, rallyCap } from './vanguard.js';
import {
  rangerTree,
  trailMagic,
  trailValues,
  trailRange,
  bowStats,
  echoPercent,
  briarburst,
  hasBeast,
} from './ranger.js';
import { evolution, evolved } from './evolutions.js';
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
  meteorRadius,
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
import { aspects, healingFor, damageSchool, minionBonus, staffSpell } from './gear.js';
import { combatLoadout, iconOf, lanes, talents, spellIds, spellName } from './progression.js';
import { learnedSpells } from './upgrades.js';

export const formatValue = (n) => String(Math.round(n * 100 + 1e-8) / 100);

// Compare a bow with the current armor and talents, without equipping it.
// As in the action bar, a normal hit excludes critical and target-specific bonuses.
export function bowPreview(weapon, worn, ranks) {
  const loadout = combatLoadout('ranger', ranks, { worn: [weapon, ...worn.slice(1)] });
  const { power } = bowStats(loadout.ranger, { spellRanks: {} });
  const { icon, school } = loadout.staff;
  return { icon, school, normal: damageFor(loadout, power, staffSpell) };
}

// Each timer reads simulation time directly. No UI clock to drift during pauses or level-ups.
function runSpell(s, p, stats, rank, soul, powers, ranger) {
  const name = s.name;
  const path = p.evolutions?.[name];
  if (ranger) {
    const v = evolved(p, name, trailValues(name, rank, ranger, powers, p), powers);
    return {
      ...v,
      ranger: true,
      remaining: () => p.cooldowns[name] ?? 0,
      text: trailMagic[name].tip(v),
      range: s.damaging ? trailRange : undefined,
    };
  }
  if (graveMagic[name]) {
    const values = evolved(p, name, graveValues(name, rank, soul), powers);
    return {
      ...values,
      remaining: () => p.cooldowns[name] ?? 0,
      text:
        path === 'focus'
          ? 'Drain the strongest foe in range.'
          : path === 'knight'
            ? 'One Grave Knight hunts the strongest foe.'
            : path === 'web'
              ? 'Strike the strongest foe and up to five others.'
              : path === 'plague'
                ? `Curse up to ${values.targets} foes for ${values.hits} pulses.`
                : graveMagic[name].tip(values, soul),
      range: name === 'Mistwalk' ? undefined : spellRange,
    };
  }
  if (name === 'Falling Sun')
    return evolved(p, name, {
      power: meteorPower(rank),
      radius: meteorRadius(rank),
      castRange: spellRange,
      delay: meteorDelay(rank),
      remaining: () => p.meteor,
      unit: 'at the center',
      text: 'Drop a meteor on a group. Damage fades toward the edge.',
    });
  if (s.talent != null) {
    const j = spellIds.indexOf(s.talent);
    return evolved(p, name, {
      power: spellPower(j, rank),
      castRange: j === 1 ? undefined : spellRange,
      radius: j === 1 ? 5 : undefined,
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
          (path === 'ice' ? '' : ' Freeze enemies for 1.4s, briefly against bosses.'),
      ][j],
    });
  }
  const values = evolved(p, name, wildMagic[name](rank));
  const spell = { ...values, remaining: () => p.cooldowns[name] ?? 0 };
  switch (name) {
    case 'Cinder Brand':
      return {
        ...spell,
        unit: 'per burn',
        hits: values.pulses,
        range: spellRange,
        text:
          'Burn the strongest foe in range ' +
          (values.pulses === 4 ? 'four' : 'six') +
          ' times. Bosses take priority.',
      };
    case 'Glacial Lance':
      return {
        ...spell,
        unit: 'per hit',
        freezes: path === 'shard',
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
        castRange: spellRange,
        text: `Root a group for ${formatValue(values.hold)}s. Bosses break free sooner.`,
      };
  }
}

export function steelPreview(run, s, rank) {
  const p = run.player;
  const v = evolved(p, s.name, steelValues(s, rank, run.vanguard, run.powers, p), run.powers);
  return {
    ...v,
    name: s.name,
    school: s.school,
    remaining: () => p.cooldowns[s.name] ?? 0,
    text: s.tip(v),
  };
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
  if (run.vanguard) {
    const blade = bladeStats(run.vanguard, run.powers),
      toss = tossStats(run.vanguard, run.powers);
    Object.assign(slots[0], blade, {
      unit: 'per opening strike',
      text:
        'Cut toward the nearest foe. Every third swing knocks back small enemies. Secondary hits deal ' +
        Math.round(100 * blade.cleave) +
        '% damage.',
    });
    slots.push({
      name: 'Shield Toss',
      icon: 121,
      kind: 'Auto',
      ...toss,
      remaining: () => p.tossCD,
      unit: 'per throw',
      text:
        'When out of sword reach, throw your shield at the strongest foe. Cannot recover amber HP.' +
        (run.vanguard[25] ? ' Bounces to a second foe.' : '') +
        (run.vanguard[32] ? ' Hits again for 60%.' : ''),
    });
  }
  if (run.ranger) {
    const { range, power, delay, crit, mult } = bowStats(run.ranger, p, run.powers);
    Object.assign(slots[0], {
      range,
      power,
      delay,
      crit,
      mult,
      unit: 'per arrow',
      text:
        `Deal ${aspects[run.staff.school]} damage to the strongest foe. Bosses take priority. ` +
        crit +
        '% chance to deal ' +
        mult +
        '× damage.' +
        (run.ranger[14]
          ? ' Every fourth attack releases ' +
            (run.ranger[27] ? 'two extra arrows' : 'one extra arrow') +
            ' at ' +
            echoPercent(run.ranger) +
            '% power.'
          : ''),
    });
  }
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
        masteryRank: p.mastery?.[s.name] ?? 0,
        ...(run.vanguard
          ? steelPreview(run, s, rank)
          : runSpell(s, p, stats, rank, run.soul, run.powers, run.ranger)),
        evolution: evolution(p, s.name),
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
      radius: r,
      castRange: j === 0 ? spellRange : undefined,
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
      radius: 4,
      delay: 0,
      remaining: () => 0,
      unit: 'per enemy',
      text: 'When hurt, strike every nearby enemy.',
    });
  const guard = run.vanguard && guardStats(run.vanguard, run.powers);
  const burst = run.ranger && briarburst(p.level, run.ranger, run.powers);
  slots.push(
    guard
      ? {
          ...guard,
          name: 'Counterguard',
          icon: 122,
          control: 'nova',
          kind: 'Q',
          unit: 'per bash',
          remaining: () => p.novaCD,
          text:
            'For ' +
            formatValue(guard.window) +
            's, reduce the next direct hit by ' +
            guard.reduce +
            '% and bash nearby foes. Stun lesser foes for ' +
            guard.stun +
            's. Jump waves and dodge ground hazards.',
        }
      : burst
        ? {
            ...burst,
            remaining: () => p.novaCD,
            text:
              'Root nearby enemies for 1.8s. Bosses break free sooner. Mark them for ' +
              burst.mark +
              '% extra damage for ' +
              burst.duration +
              's.' +
              (run.ranger[24] ? ' Refresh Veilstep.' : ''),
            heals: run.ranger[32] ? 3 : 0,
            targets: 5,
          }
        : run.soul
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
              text: `Send nearby foes fleeing for ${graveChill.fear}s. Bosses and wardens resist fear. All foes hit take ${graveChill.bonus}% more damage for ${graveChill.duration}s.`,
              radius: graveChill.radius,
            }
          : {
              name: 'Winter Bell',
              radius: 5.15,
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
  return slots.map((s) => ({
    ...s,
    powers: Object.values(run.powers || {}).filter((v) => v.spells.includes(s.name)),
    school: s.school ?? damageSchool(s.name, run.staff) ?? (s.heals ? 3 : null),
  }));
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

// Keep applied talents distinct from conditional effects and Legendary powers.
function rangerBonuses({ ranger: r, player }, s) {
  const result = [];
  const add = (id, value = '') => {
    if (r[id]) result.push(value + rangerTree.talents[id][0]);
  };
  switch (s.name) {
    case staffSpell:
      add(0, '+' + 12 * r[0] + '% ');
      add(1);
      add(2);
      add(10);
      add(12);
      if (hasBeast(player)) add(20);
      break;
    case 'Comet Shaft':
      add(11);
      break;
    case 'Sunfalcon':
    case 'Duskfang':
      add(4, '+' + 12 * r[4] + '% ');
      add(29);
      if (s.name === 'Sunfalcon') {
        add(16);
        add(19);
      } else {
        add(17);
        add(18);
      }
      break;
    case 'Thistle Mine':
      add(23);
      break;
    case 'Adder Kiss':
      add(8);
      add(25);
      break;
    case 'Briarburst':
      add(24);
      add(26);
      add(31);
      add(32);
      break;
    case 'Veilstep':
      add(7);
      break;
  }
  return result;
}

// A level-up card previews the offered rank with the current build. It has
// no particular target and never modifies a player's active spell ranks.
export function rangerPreview(run, spell, rank) {
  const slot = {
    name: spell.name,
    school: spell.school,
    ...runSpell(spell, run.player, run.stats, rank, null, run.powers, run.ranger),
  };
  return { slot, normal: spellDetails(run, slot, null).normal };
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
    const minion = minionBonus(gear, s.name);
    if (minion) modifiers.push('+' + minion + '% Minion Power');
    if (s.bonus) {
      const setBonus = s.name === 'Soul Rend' ? 0 : run.soul.setPower;
      const talent = s.bonus - setBonus;
      if (talent) modifiers.push('+' + talent + '% ' + graveMagic[s.name].powerTalent);
      if (setBonus) modifiers.push('+' + setBonus + '% Hollow King');
    }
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
    if (s.hits && !s.ranger && s.name !== 'Withering Hex')
      notes.push(formatValue(normal * s.hits) + ' if all ' + s.hits + ' hits land');
    if (s.name === 'Falling Sun')
      notes.push(formatValue(normal * meteorMultiplier(1, 1)) + ' damage at the edge');
    const conditions = [];
    if (run.vanguard) {
      if (s.name === staffSpell) {
        if (s.echo)
          notes.push(
            'Sunbreaker · ' +
              formatValue(damageFor(run, s.finish * s.echo, 'Sunbreaker')) +
              ' extra damage',
          );
        if (run.vanguard[13]) conditions.push('+35% vs heavy foes and bosses');
        if (run.vanguard[0]) modifiers.push('+' + run.vanguard[0] * 10 + '% Tempered Edge');
        notes.push(
          'Rally · Recover up to ' +
            rallyCap(run) +
            ' amber HP per swing for ' +
            rallyTime(run.vanguard) +
            's after a direct hit.',
        );
      }
      if (target?.bannerUntil > run.time)
        notes.push('Crimson Standard · +' + target.bannerBonus + '% damage');
    }
    if (run.ranger) {
      if (s.name === staffSpell && run.ranger[13]) conditions.push('+35% vs heavy foes and bosses');
      if (target?.markUntil > run.time && s.name !== 'Briarburst')
        notes.push('Briarburst · +' + target.markBonus + '% damage');
      modifiers.push(...rangerBonuses(run, s));
      if (
        run.ranger[30] &&
        hasBeast(run.player) &&
        (s.heals || (s.name === 'Duskfang' && run.ranger[18]))
      )
        modifiers.push('+20% Nest Song');
    }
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
    if (s.name === 'Marrow Spike')
      conditions.push(s.evolution?.id === 'impale' ? '+40% below 55% HP' : '+40% below 35% HP');
    if (s.name === 'Blood Moon') conditions.push('+' + (s.moonBonus ?? 35) + '% vs cursed foes');
    let healing;
    if (s.name === 'Duskfang' && run.ranger?.[18])
      healing = '+' + formatValue(healingFor(run, 1)) + ' HP per bite';
    if (s.name === 'Funeral Flame')
      healing = `+${formatValue(healingFor(run, s.killHeal ?? 1))} HP per kill`;
    if (s.name === 'Grave Guard' && run.soul?.bond)
      healing = `+${formatValue(healingFor(run, 1))} HP per damaging volley`;
    if (s.name === 'Withering Hex')
      healing = `+${formatValue(healingFor(run, s.heals))} HP once per damaging pulse`;
    else if (s.name === 'Soul Rend' || (s.name === 'Briarburst' && s.heals))
      healing = `+${formatValue(healingFor(run, s.heals))} HP per foe · ${formatValue(healingFor(run, s.heals * s.targets))} HP max`;
    else if (s.heals)
      notes.push(
        `Heal ${formatValue(healingFor(run, s.heals))} HP per foe, up to ${formatValue(healingFor(run, s.heals * (s.targets ?? 3)))} HP`,
      );
    if ((s.heals || healing) && gear.bonus[3]) modifiers.push('+' + gear.bonus[3] + '% Healing');
    return {
      normal,
      amount,
      healing,
      notes,
      modifiers,
      conditions,
      target: amount !== normal ? target.name || (s.range ? 'strongest foe' : 'nearest foe') : null,
    };
  }
  if (s.heals) {
    const normal = healingFor(run, s.heals);
    if (s.hits && !s.ranger) notes.push(formatValue(normal * s.hits) + ' HP over ' + s.hits + ' pulses');
    if (run.ranger?.[30] && hasBeast(run.player)) modifiers.push('+20% Nest Song');
    if (gear.bonus[3]) modifiers.push('+' + gear.bonus[3] + '% Healing gear');
    return { normal, amount: normal, notes, modifiers, conditions: [] };
  }
  return { notes, modifiers, conditions: [] };
}
