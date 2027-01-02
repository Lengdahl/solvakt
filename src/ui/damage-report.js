import { graveChill } from '../game/classes.js';
import { dyes, staffSpell } from '../game/gear.js';
import { iconOf } from '../game/progression.js';
import { poolForHero } from '../game/upgrades.js';
import { iconArt } from './panels.js';

const talents = [
  ['Thorn Knot', iconOf(18), '#8ed79b', 18],
  ['Ash Altar', iconOf(14), '#ff784e', 14],
  ['Sacred Cedar', iconOf(20), '#88ffa1', 20],
  ['Snow Dance', iconOf(26), '#7ce4ff', 26],
];

function damageRows(run) {
  const active = [
    [staffSpell, run.staff.icon, dyes[run.staff.school]],
    ...(run.vanguard
      ? [
          ['Shield Toss', 121, dyes[run.staff.school]],
          ['Rally', 123, '#ffb741'],
          ...(run.vanguard[14] ? [['Sunbreaker', 147, '#ffd53d']] : []),
        ]
      : []),
    run.vanguard
      ? ['Counterguard', 122, dyes[run.staff.school]]
      : run.ranger
        ? ['Briarburst', 109, '#84ec71']
        : run.soul
          ? [graveChill.name, graveChill.icon, graveChill.color]
          : ['Winter Bell', 22, '#76f1ff'],
    ['Veilstep', 26, '#d392ff'],
  ];
  if (run.soul) {
    if (run.soul.regen || run.healing.Undying) active.push(['Undying', 69, '#92efcf']);
  } else {
    for (const [name, icon, color, talent] of talents)
      if (run.stats[talent] || run.damage[name] || run.healing[name]) active.push([name, icon, color]);
  }
  for (const { name, icon, color, damaging, role } of poolForHero(run.hero)) {
    if (
      (run.player.spellRanks[name] && (damaging || role === 'Healing')) ||
      run.damage[name] ||
      run.healing[name]
    )
      active.push([name, icon, color]);
  }
  return active
    .map(([name, icon, color]) => ({
      name: name === staffSpell ? run.staff.label : name,
      icon,
      color,
      value: run.damage[name] || 0,
      healing: run.healing[name] || 0,
    }))
    .sort((a, b) => b.value - a.value || b.healing - a.healing);
}

function damageReport(run) {
  const rows = damageRows(run);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const healed = rows.reduce((sum, row) => sum + row.healing, 0);
  const format = (n) => Math.round(n).toLocaleString('en-US');
  const body = rows
    .map(({ name, icon, color, value, healing }) => {
      const percent = total ? (value / total) * 100 : 0;
      const share = percent > 0 && percent < 1 ? '&lt;1' : Math.round(percent);
      return `<tr style="--ink:${color}">
        <th scope="row"><div class="spellLabel">${iconArt(icon)}<span>${name}
          <span class="meter" aria-hidden="true"><i style="width:${percent}%"></i></span>
        </span></div></th>
        <td>${format(value)}</td><td class="share">${share}%</td>
        <td class="${healing ? 'restored' : 'noHeal'}">${healing ? format(healing) : '—'}</td>
      </tr>`;
    })
    .join('');
  return `<table class="breakdown" aria-label="Damage and healing by spell">
    <thead><tr><th scope="col">Spell</th><th scope="col">Damage</th>
      <th scope="col" aria-label="Share of damage">Share</th>
      <th scope="col" class="restored" title="HP restored by spells and talents, excluding overhealing">Healing</th></tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr><th scope="row">Total</th><td>${format(total)}</td>
      <td class="share">${total ? '100%' : '0%'}</td><td class="restored">${format(healed)}</td></tr></tfoot>
  </table>`;
}
export { damageReport, damageRows };
