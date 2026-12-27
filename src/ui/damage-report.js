import { soulControls } from '../game/classes.js';
import { dyes, staffSpell } from '../game/gear.js';
import { iconOf } from '../game/progression.js';
import { poolForHero } from '../game/upgrades.js';
import { iconArt } from './panels.js';

const sources = [
  ['Winter Bell', 22, '#76f1ff'],
  ['Veilstep', 26, '#d392ff'],
  ['Thorn Knot', iconOf(18), '#8ed79b', 18],
  ['Ash Altar', iconOf(14), '#ff784e', 14],
  ['Snow Dance', iconOf(26), '#7ce4ff', 26],
];

function damageRows(run) {
  const active = sources.filter(
    ([name, , , talent]) => talent == null || run.stats[talent] || run.damage[name],
  );
  active.unshift([staffSpell, run.staff.icon, dyes[run.staff.school]]);
  for (const { name, icon, color, damaging } of poolForHero(run.hero))
    if (damaging && (run.player.spellRanks[name] || run.damage[name])) active.push([name, icon, color]);
  return active
    .map(([name, icon, color]) => ({
      name: name === staffSpell ? run.staff.label : run.soul ? (soulControls[name]?.[0] ?? name) : name,
      icon: run.soul ? (soulControls[name]?.[1] ?? icon) : icon,
      color,
      value: run.damage[name] || 0,
    }))
    .sort((a, b) => b.value - a.value);
}

function damageReport(run) {
  const rows = damageRows(run);
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  const format = (n) => Math.round(n).toLocaleString('en-US');
  const body = rows
    .map(({ name, icon, color, value }) => {
      const percent = total ? (value / total) * 100 : 0;
      const share = percent > 0 && percent < 1 ? '&lt;1' : Math.round(percent);
      return `<li style="--ink:${color}">${iconArt(icon)}<span class="spellLabel">${name}</span>
 <strong>${format(value)}</strong><small>${share}%</small>
 <span class="meter"><i style="width:${percent}%"></i></span></li>`;
    })
    .join('');
  return `<section class="breakdown" aria-label="Damage by spell">
 <header><h3>Damage by spell</h3><span><b>${format(total)}</b> total</span></header>
 <ol>${body}</ol></section>`;
}
export { damageReport, damageRows };
