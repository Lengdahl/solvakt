import { rangerMetrics } from './ranger-metrics.js';
import { masteryStep } from '../game/endless.js';
import { $ } from '../core/dom.js';
import { touch } from '../core/input.js';
import { mode } from '../core/session.js';
import { aspects, dyes } from '../game/gear.js';
import { spellbook, spellDetails, formatValue as fmt } from '../game/spellbook.js';
import { iconArt } from './panels.js';

let player,
  level,
  slots = [],
  inspected,
  holdTimer,
  lastTip;

const jumpArt =
  '<svg viewBox="0 0 32 32"><path d="M16 3 27 16 16 11 5 16Z" fill="currentColor"/><path d="M16 12v12M10 18v4m12-4v4M5 25q11 6 22 0"/></svg>';
const color = (s) => dyes[s.school] || '#ffcb76';

function artwork(s) {
  const rank = s.evolution
    ? '<small class="evolved">✦</small>'
    : s.rank
      ? `<small>${s.rank}</small>`
      : s.kind === 'Ultimate'
        ? '<small>✦</small>'
        : '';
  return `${s.icon == null ? jumpArt : iconArt(s.icon)}<i class="sweep"></i><b></b>${rank}`;
}

// Totals assume each skeleton connects or each pulse lands on the same foe.
// Keep the per-hit value visible for comparison with the live target preview.
function soulMetrics(s, normal) {
  const stat = (value, label) => `<span><b>${value}</b> ${label}</span>`;
  const values = [];
  if (s.name === 'Mistwalk') {
    values.push(stat('+' + s.speed + '%', 'movement speed'), stat(fmt(s.duration) + 's', 'duration'));
  } else {
    values.push(stat(fmt(normal), 'damage ' + s.unit));
    if (s.name === 'Grave Guard' && s.count > 1) values.push(stat(fmt(normal * s.count), 'full volley'));
    if (s.name === 'Withering Hex') values.push(stat(fmt(normal * s.hits), 'per foe · all pulses'));
  }
  return `<div class="spellMetrics">${values.join('')}</div>`;
}

export function tipContent(run, s) {
  const { normal, amount, target, notes, modifiers, conditions, healing } = spellDetails(run, s);
  const soulArt = run.soul && s.icon >= 36;
  const rangerArt = run.ranger && s.ranger;
  const steel = run.vanguard && s.icon >= 120;
  const headerStyle = steel
    ? ' class="detailedTip steelTip"'
    : rangerArt
      ? ' class="detailedTip rangerTip"'
      : soulArt
        ? ' class="detailedTip soulTip"'
        : '';
  const stats = rangerArt
    ? rangerMetrics(s, normal)
    : steel
      ? s.speed
        ? [
            [s.speed + '%', 'movement speed'],
            [s.duration + 's', 'duration'],
          ]
        : [
            [fmt(normal), (s.power ? 'damage ' : 'HP ') + s.unit],
            ...(s.finish ? [[fmt((normal * s.finish) / s.power), 'finisher']] : []),
            ...(s.window ? [[fmt(s.window) + 's', 'guard window']] : []),
          ]
      : null;
  const title = [
    aspects[s.school],
    s.range ? fmt(s.range) + ' m' : s.control && s.radius ? fmt(s.radius) + ' m' : null,
    s.rank ? 'Rank ' + s.rank + '/' + s.max : null,
    s.control ? (touch ? 'Tap' : s.kind) : s.kind,
  ]
    .filter(Boolean)
    .join(' · ');
  const metric = s.power ? 'damage' : 'HP';
  const lines = [
    `<header${headerStyle}>${s.icon == null ? jumpArt : iconArt(s.icon)}<div><strong>${s.label ?? s.name}</strong><small>${title}</small></div>
    <b>${s.delay ? fmt(s.delay) + 's' : 'On hit'}</b></header>`,
    stats
      ? `<div class="spellMetrics${s.heals && !s.power ? ' healingMetrics' : ''}">${stats.map(([value, label]) => `<span><b>${value}</b> ${label}</span>`).join('')}</div>`
      : soulArt
        ? soulMetrics(s, normal)
        : normal != null
          ? `<div class="spellPower"><b>${fmt(normal)}</b> ${metric} ${s.unit}</div>`
          : '',
    target ? `<div class="targetPower">${fmt(amount)} ${metric} vs ${target}</div>` : '',
    healing ? `<div class="spellHeal">${healing}</div>` : '',
    s.masteryRank
      ? `<div class="powerNote">Mastery ${s.masteryRank} · +${s.masteryRank * masteryStep}% cast speed</div>`
      : '',
    ...notes.map((n) => `<div class="spellNote">${n}</div>`),
    `<p>${rangerArt && s.speed ? 'Activates while running. Dash speed stays the same.' : s.text}</p>`,
    rangerArt && s.radius && (s.hits || (s.name === 'Thistle Mine' && s.evolution?.id === 'trailB'))
      ? `<div class="spellNote">${fmt(s.radius)} m radius</div>`
      : '',
    s.evolution ? `<div class="powerNote">✦ <b>${s.evolution.name}</b> · ${s.evolution.text}</div>` : '',
    ...(s.powers ?? []).map((v) => `<div class="powerNote"><b>${v.name}</b> · ${v.text}</div>`),
    modifiers.length
      ? `<div class="spellMods">${modifiers.map((m) => `<span>${m}</span>`).join(' · ')}</div>`
      : '',
    conditions.length ? `<div class="spellConditions">${conditions.join(' · ')}</div>` : '',
  ];
  return lines.join('');
}

function dismiss() {
  clearTimeout(holdTimer);
  if (inspected) {
    inspected.button.removeAttribute('aria-describedby');
    inspected.button.classList.remove('inspected');
    inspected = null;
  }
  $('spellTip').hidden = true;
}

function position() {
  if (!inspected) return;
  const rect = inspected.button.getBoundingClientRect();
  $('callouts').style.setProperty('--anchor', rect.left + rect.width / 2 + 'px');
}

function inspect(slot) {
  if (mode !== 'play') return;
  dismiss();
  inspected = slot;
  const tip = $('spellTip');
  tip.style.setProperty('--tone', color(slot.spell));
  tip.hidden = false;
  slot.button.classList.add('inspected');
  slot.button.setAttribute('aria-describedby', 'spellTip');
  slot.nextPreview = 0;
  refreshTip(slot);
  position();
}

function refreshTip(slot) {
  const html = tipContent(slot.run, slot.spell);
  if (lastTip !== html) {
    $('spellTip').innerHTML = html;
    lastTip = html;
  }
  slot.nextPreview = slot.run.time + 0.1;
}

function bind(run, spell, button) {
  button.style.setProperty('--tone', color(spell));
  button.innerHTML = artwork(spell);
  button.setAttribute(
    'aria-label',
    (spell.label ?? spell.name) +
      (spell.rank ? ', rank ' + spell.rank : '') +
      (spell.evolution ? ', ' + spell.evolution.name : ''),
  );
  if (spell.control) {
    const label = document.createElement('span');
    label.textContent = touch ? (spell.label ?? spell.name) : spell.kind;
    button.append(label);
  }
  const slot = {
    run,
    spell,
    button,
    label: button.querySelector('b'),
    sweep: button.querySelector('.sweep'),
  };
  button.onpointerenter = (e) => {
    if (e.pointerType !== 'touch' && !e.buttons) inspect(slot);
  };
  button.onpointerleave = (e) => {
    if (e.pointerType !== 'touch' && inspected === slot) dismiss();
  };
  button.onfocus = () => {
    if (button.matches(':focus-visible')) inspect(slot);
  };
  button.onblur = () => {
    if (inspected === slot) dismiss();
  };
  if (!spell.control) {
    button.onpointerdown = (e) => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault();
      if (inspected === slot) dismiss();
      else inspect(slot);
    };
    button.onclick = (e) => {
      if (!e.detail) inspect(slot);
    };
  } else {
    // Keep instant touch casting. Holding the control also reveals its details.
    button.onpointerup = button.onpointercancel = () => {
      clearTimeout(holdTimer);
      if (inspected === slot && touch) dismiss();
    };
  }
  return slot;
}

function rebuild(run) {
  dismiss();
  const bar = $('spellSlots');
  if (!player) {
    window.addEventListener('resize', position);
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (inspected && !inspected.button.contains(e.target)) dismiss();
        if (e.pointerType === 'touch') {
          const control = slots.find((s) => s.spell.control && s.button.contains(e.target));
          clearTimeout(holdTimer);
          if (control) holdTimer = setTimeout(() => inspect(control), 400);
        }
      },
      true,
    );
  }
  player = run.player;
  level = player.level;
  const spells = spellbook(run);
  // Keep familiar icons in place when a new spell joins the bar.
  if (slots[0]?.run === run) {
    const order = new Map(slots.map(({ spell }, i) => [spell.name, i]));
    const index = (s) => (s.control ? Infinity : (order.get(s.name) ?? slots.length));
    spells.sort((a, b) => index(a) - index(b));
  }
  bar.innerHTML = spells
    .filter((s) => !s.control)
    .map(() => '<button type="button"></button>')
    .join('');
  slots = spells.map((s, i) => bind(run, s, s.control ? $(s.control) : bar.children[i]));
}

export function updateActionBar(run) {
  if (mode !== 'play') {
    if (inspected) dismiss();
    return;
  }
  if (player !== run.player || level !== run.player.level) rebuild(run);
  for (const slot of slots) {
    const remaining = Math.max(0, slot.spell.remaining());
    const fraction = remaining ? Math.min(1, remaining / slot.spell.delay) : 0;
    const degrees = Math.ceil(fraction * 120) * 3;
    if (degrees !== slot.degrees) {
      slot.sweep.style.setProperty('--cd', degrees + 'deg');
      slot.degrees = degrees;
    }
    const label = remaining > 0 ? (Math.max(1, Math.ceil(remaining * 10 - 1e-8)) / 10).toFixed(1) : '';
    if (slot.last !== label) {
      slot.label.textContent = label;
      slot.button.setAttribute(
        'aria-description',
        label ? label + ' seconds remaining' : slot.spell.delay ? 'Ready' : 'Passive',
      );
      slot.button.classList.toggle('cooling', !!label);
      slot.last = label;
    }
  }
  if (inspected) {
    if ($('spellTip').hidden) dismiss();
    else if (run.time >= inspected.nextPreview) refreshTip(inspected);
  }
}
