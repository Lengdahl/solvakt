import { formatValue as fmt, rangerPreview } from '../game/spellbook.js';
import { bowStats, trailGrants, trailValues, rangerTree } from '../game/ranger.js';
import { dashDelay } from '../game/balance.js';

// Show the contribution of the selected talent, independent of gear or run buffs.
const rankBonus = {
  0: (n) => '+' + 12 * n + '% damage',
  1: (n) => bowStats({ 1: n }, { spellRanks: {} }).crit + '% base crit chance',
  3: (n) => '+' + 15 * n + ' HP',
  4: (n) => '+' + 12 * n + '% damage',
  6: (n) => '+' + 6 * n + '% speed',
  7: (n) => fmt(dashDelay({ 7: n, 24: 0 })) + 's cooldown',
};

export function rangerTalentStats(id, rank) {
  const spell = trailGrants[id];
  if (spell) {
    const { power, unit, delay } = trailValues(spell, 1);
    return `Rank 1 · ${fmt(power)} base damage ${unit} · ${fmt(delay)}s cooldown`;
  }
  const bonus = rankBonus[id];
  if (!bonus) return '';
  const current = rank ? 'Current ' + bonus(rank) : '';
  const next = rank < rangerTree.talents[id][2] ? 'Next rank ' + bonus(rank + 1) : '';
  return [current, next].filter(Boolean).join(' · ');
}

// Totals use full precision, including the per-wolf penalty from Packmate.
// Values are per enemy unless explicitly labelled as a volley.
export function rangerMetrics(s, normal) {
  if (s.speed)
    return [
      ['+' + s.speed + '%', 'movement speed'],
      [fmt(s.duration) + 's', 'duration'],
    ];
  if (!s.power && s.heals)
    return [
      [fmt(normal), 'HP per pulse'],
      [fmt(normal * s.hits), 'HP over ' + s.hits + 's'],
    ];
  const stats = [[fmt(normal), 'damage ' + s.unit]];
  const add = (value, label) => stats.push([value, label]);
  const path = s.evolution?.id;
  if (s.crit) add(fmt(normal * s.mult), 'critical hit');
  else if (s.mark) add('+' + s.mark + '%', 'damage for ' + s.duration + 's');
  else if (s.hits)
    add(fmt(normal * s.hits), 'all ' + s.hits + (s.name === 'Sleetfall' ? ' waves' : ' pulses'));
  else if (s.width) add(fmt(s.width * 2) + ' m', 'piercing width');
  else if (s.count > 1) add(fmt(normal * s.count), 'both wolves');
  else if (s.name === 'Flint Fan') {
    if (path === 'trailB') add(fmt(normal * 2), 'first target');
    else add(fmt(normal * s.targets), 'full volley');
  } else if (s.name === 'Thistle Mine' && path === 'trailB') add(fmt(normal * 2), 'both traps');
  else if (s.radius) add(fmt(s.radius) + ' m', s.name === 'Duskfang' ? 'bite radius' : 'blast radius');
  else if (s.pace) add(fmt(s.pace) + ' m/s', 'wolf speed');
  return stats;
}

export function rangerOffer(run, spell, rank) {
  const { slot, normal } = rangerPreview(run, spell, rank);
  const [value, label] = rangerMetrics(slot, normal)[0];
  const main = slot.speed
    ? '+' + slot.speed + '% speed for ' + fmt(slot.duration) + 's'
    : value + ' ' + label;
  const detail = slot.speed ? 'Run faster while moving. Dash speed stays the same.' : slot.text;
  return `<span class="rangerOffer"><b>${main} · ${fmt(slot.delay)}s</b>${detail}</span>`;
}
