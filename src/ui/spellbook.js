import { rangerMetrics } from './ranger-metrics.js';
import { evolutions } from '../game/evolutions.js';
import { $ } from '../core/dom.js';
import { touch } from '../core/input.js';
import { aspects, dyes } from '../game/gear.js';
import { heroes } from '../game/classes.js';
import { profile } from '../game/progression.js';
import { spellIndex } from '../game/spell-index.js';
import { formatValue as fmt } from '../game/spellbook.js';
import { iconArt, setMode } from './panels.js';

function spellTags(entry, control) {
  const tags = [aspects[entry.school], entry.role, control];
  if (control && entry.path) tags.push(heroes[entry.path].title);
  return [...new Set(tags.filter(Boolean))].join(' · ');
}

function measures(s, normal) {
  const values = [];
  function stat(n, label) {
    values.push(`<div><strong>${n}</strong>${label}</div>`);
  }
  if (s.ranger) {
    for (const [value, label] of rangerMetrics(s, normal))
      stat(value, label.startsWith('damage') || label.startsWith('HP') ? 'Base ' + label : label);
  } else if (s.speed) {
    stat('+' + s.speed + '%', 'Movement speed');
    stat(fmt(s.duration) + 's', 'Duration');
  } else {
    stat(fmt(normal), (s.power ? 'Base damage ' : 'Base HP ') + s.unit);
    if (s.finish) stat(fmt(s.finish), 'Finisher');
    if (s.count) stat(fmt(normal * s.count), 'Full volley');
    if (s.name === 'Withering Hex') stat(fmt(normal * s.hits), 'All pulses per foe');
  }
  if (s.delay) stat(fmt(s.delay) + 's', 'Cooldown');
  else stat('On hit', 'Trigger');
  const range = s.range ?? s.castRange;
  if (range) stat(fmt(range) + ' m', 'Range');
  if (s.radius && (s.ranger ? !!(s.control || s.hits) : !s.range)) stat(fmt(s.radius) + ' m', 'Radius');
  return values.join('');
}

export function spellPage(entry, rank) {
  const { slot: s, details: d } = entry.levels[rank - 1];
  const control = s.control ? (touch ? 'Tap' : s.kind) : s.kind === 'Passive' ? 'Passive' : 'Auto';
  const title = entry.locked
    ? 'Path required'
    : entry.equipped
      ? 'Equipped'
      : entry.rank
        ? 'In this run · Rank ' + entry.rank
        : 'How to learn';
  const ranks =
    entry.levels.length > 1
      ? `<div class="bookRanks" role="group" aria-label="Preview rank">Rank
    ${entry.levels.map((_, i) => `<button data-rank="${i + 1}" aria-label="Rank ${i + 1}" aria-pressed="${rank === i + 1}">${i + 1}</button>`).join('')}</div>`
      : '';
  return `<div class="bookSigil">${iconArt(s.icon)}</div>
  <h3>${entry.name}</h3>
  <div class="bookType">${spellTags(entry, control)}</div>
  ${ranks}
  <div class="bookValues">${measures(s, d.normal)}</div>
  <p>${s.text}</p>
  ${d.healing ? `<div class="spellHeal">${d.healing}</div>` : ''}
  ${d.notes.map((n) => `<div class="bookNote">${n}</div>`).join('')}
  ${d.conditions.length ? `<div class="bookNote">${d.conditions.join(' · ')}</div>` : ''}
  ${evolutions[s.name] ? `<section class="bookPaths"><h4>Max rank · Choose one evolution</h4>${evolutions[s.name].map((v) => `<p><b>${v.name}</b> · ${v.text}</p>`).join('')}</section>` : ''}
  <div class="bookLearn"><strong>${title}</strong>${entry.learn}</div>`;
}

export function openSpellbook(back, paused = null) {
  setMode(paused ? 'pausedBook' : 'spellbook');
  const panel = $('panel');
  panel.className = 'spellBook';
  $('overlay').scrollTop = 0;
  panel.innerHTML = `<header class="bookHead"><h2><svg aria-hidden="true"><use href="#book"/></svg> Spellbook</h2>
  <div class="bookClasses" role="group" aria-label="Browse class">
  <button data-class="mage">Star Mage</button><button data-class="necromancer">Necromancer</button><button data-class="ranger">Ranger</button><button data-class="vanguard">Vanguard</button></div>
  <button id="leaveBook">‹ ${paused ? 'Pause' : 'Atlas'}</button></header>
  <div class="bookPages">
    <section class="bookIndex" aria-label="Spells"><div id="bookSchools" role="group" aria-label="Filter by school or healing"></div>
    <div id="bookList"></div></section>
    <article aria-live="polite" id="bookPage"></article>
  </div>
  <footer id="bookFoot"></footer>`;
  let entries, filtered, selected;
  const page = $('bookPage'),
    list = $('bookList'),
    schools = $('bookSchools');
  function show(entry, rank = entry.rank || 1) {
    selected = entry;
    page.style.setProperty('--tone', dyes[entry.school]);
    page.innerHTML = spellPage(entry, rank);
    page.scrollTop = 0;
    for (const button of list.children)
      button.setAttribute('aria-pressed', String(filtered[button.dataset.spell] === entry));
    for (const button of page.querySelectorAll('[data-rank]'))
      button.onclick = () => {
        show(selected, Number(button.dataset.rank));
        page.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      };
  }
  function filter(school) {
    for (const button of schools.children)
      button.setAttribute('aria-pressed', String(Number(button.dataset.school) === school));
    filtered = entries.filter(
      (e) => school === -1 || e.school === school || (school === 3 && e.healing),
    );
    list.innerHTML = filtered
      .map(
        (e, i) => `<button data-spell="${i}" style="--tone:${dyes[e.school]}">
      ${iconArt(e.icon)}<span>${e.name}<small>${spellTags(e)}</small></span>
      ${e.rank ? `<b>R${e.rank}</b>` : ''}</button>`,
      )
      .join('');
    for (const button of list.children) button.onclick = () => show(filtered[button.dataset.spell]);
    list.scrollTop = 0;
    show(filtered[0]);
  }
  function browse(id) {
    for (const button of panel.querySelectorAll('[data-class]'))
      button.setAttribute('aria-pressed', String(button.dataset.class === id));
    entries = spellIndex(id, paused);
    const live = paused && id === profile.classId;
    if (live) entries.sort((a, b) => Number(!!b.rank) - Number(!!a.rank));
    const types = [...new Set([...entries.map((e) => e.school), 3])].sort();
    schools.innerHTML = [-1, ...types]
      .map(
        (i) =>
          `<button data-school="${i}" style="--tone:${dyes[i] || 'var(--gold)'}">${aspects[i] ?? 'All'}</button>`,
      )
      .join('');
    for (const button of schools.children) button.onclick = () => filter(Number(button.dataset.school));
    $('bookFoot').textContent =
      'Base values at character level 1 with ' +
      (id === 'vanguard' ? 120 : 100) +
      ' HP. Gear, talents and buffs are excluded.';
    filter(-1);
  }
  for (const button of panel.querySelectorAll('[data-class]'))
    button.onclick = () => browse(button.dataset.class);
  $('leaveBook').onclick = () => {
    back();
    $(paused ? 'pauseBook' : 'openBook').focus({ preventScroll: true });
  };
  browse(profile.classId);
  $('leaveBook').focus({ preventScroll: true });
}
