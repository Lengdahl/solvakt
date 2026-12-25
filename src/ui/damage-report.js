import { iconOf, spellName } from '../game/progression.js';
import { spellIds } from '../game/spells.js';
import { iconArt } from './panels.js';

// Sprite position, bar color and optional upgrade slot. Passive boosts belong to the hit they modify.
const sources = [
  ['Foxfire Dart', 0, '#76baff'],
  ['Winter Bell', 22, '#76f1ff'],
  ['Veilstep', 26, '#d392ff'],
  ['Falling Sun', 12, '#ffb451', 9],
  ['Lunar Tide', 2, '#acacff', 3],
  ['Storm Thread', 5, '#66cfff', 4],
  ['Thorn Knot', iconOf(18), '#8ed79b', null, 18],
  ['Ash Altar', iconOf(14), '#ff784e', null, 14],
  ['Snow Dance', iconOf(26), '#7ce4ff', null, 26],
  ...spellIds.map((id, i) => [spellName(id), iconOf(id), ['#ff965b', '#6decb2', '#81dbff'][i], 10 + i]),
];

function damageRows(run) {
  return sources
    .filter(
      ([name, , , slot, talent]) =>
        run.damage[name] ||
        (slot != null ? run.player.upgrade[slot] : talent != null ? run.stats[talent] : true),
    )
    .map(([name, icon, color]) => ({ name, icon, color, value: run.damage[name] || 0 }))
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
