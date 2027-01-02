import { heroes, graveChill, graveMagic } from '../game/classes.js';
import { poolForHero, upgrades } from '../game/upgrades.js';
import { $ } from '../core/dom.js';
import { playTone } from '../core/audio.js';
import { regions } from '../game/constants.js';
import {
  aspects,
  gearSchools,
  gearRolls,
  classItem,
  itemDye,
  minionDye,
  setCount,
  dyes,
  damageSchool,
  gearStats,
  gearKey,
  staffAttack,
  staffSpell,
  itemOf,
  legendarySet,
  slots,
  qualities,
  poolFor,
  schools,
} from '../game/gear.js';
import {
  adminMode,
  profile,
  activeGear,
  buildStats,
  reviewGear,
  toggleGear,
} from '../game/progression.js';
import { portrait } from '../render/portrait.js';
import { bowPreview } from '../game/spellbook.js';
import { gearIcon, itemInfo } from './gear-art.js';
import { setMode, storageNote } from './panels.js';
import { loadoutButton, openLoadouts } from './loadouts.js';

const equippedItem = (id) => classItem(id, profile.classId === 'necromancer');

function itemDetails(item) {
  const arrow =
    item.ranger && item.slot === 0 ? bowPreview(item.id, activeGear().worn, profile.trailRanks) : null;
  return itemInfo(item, arrow);
}

function changes(item, old) {
  if (!old || item.id === old.id) return '';
  const net = [
    item.hp - old.hp,
    ...aspects.map((_, i) => (i === item.aspect ? item.power : 0) - (i === old.aspect ? old.power : 0)),
    (item.minionPower || 0) - (old.minionPower || 0),
  ];
  const diff = net
    .map((v, i) =>
      !v
        ? ''
        : `<span class="${v > 0 ? 'gain' : 'loss'}">${v > 0 ? '+' : ''}${v}${i ? '% ' + (aspects[i - 1] ?? 'Minion Power') : ' HP'}</span>`,
    )
    .join('');
  return '<small class="gearDiff">' + (diff || 'Same bonuses') + '</small>';
}

const newLabel = '<b class="newLoot">New</b> ';

function gearRow(item, isNew) {
  const old = equippedItem(activeGear().worn[item.slot]);
  const equipped = old?.id === item.id;
  const origin = item.tier === 3 ? 'All stages' : item.boss;
  const action = equipped ? 'Unequip' : old ? 'Swap' : 'Equip';
  return `<div class="gearRow q${item.tier}${equipped ? ' equipped' : ''}">
    ${gearIcon(item.slot, item)}
    <div><small>${isNew ? newLabel : ''}${qualities[item.tier]} · ${slots[item.slot]} · ${origin}</small>
    ${itemDetails(item)}${changes(item, old)}</div>
    <button data-item="${item.id}" aria-label="${action} ${item.name} · ${qualities[item.tier]} · ${origin}">${action}</button></div>`;
}

function sources(slot) {
  return `<div class="dropGuide"><h4>Where to find ${slots[slot].toLowerCase()} gear</h4>${regions
    .map((map, i) => {
      const boss = map.bosses.find((_, rank) => poolFor(i, rank).includes(slot));
      return `<div><span>${boss}</span><small>${map.name}</small></div>`;
    })
    .join('')}<div><span>Prism Titan</span><small>Skyvault · All slots</small></div></div>`;
}

function setProgress(gear) {
  const count = setCount(gear);
  const benefits = [
    '+10% path spell damage',
    '+20 max HP',
    profile.hero === 'necromancer'
      ? 'Choose a path for the final bonus'
      : profile.hero === 'gravecaller'
        ? '+1 skeleton'
        : '+1 Hex pulse',
  ];
  return `<div class="setProgress"><strong>Hollow King · ${count}/6</strong>${benefits
    .map((text, i) => {
      const need = (i + 1) * 2;
      return `<span class="${count >= need ? 'lit' : ''}">${count >= need ? '✓ ' : ''}${need} · ${text}</span>`;
    })
    .join('')}</div>`;
}
function stats(gear) {
  const { stats, soul, ranger, vanguard } = buildStats();
  const { hp, bonus, minionPower } = gearStats(gear, !!soul);
  const indices = gearSchools(!!soul);
  if (soul) bonus[3] += soul.healing;
  const staff = staffAttack(gear, gearKey(profile.classId));
  const fixed = Object.keys(schools).filter(
    (name) =>
      !upgrades.some((spell) => spell.name === name) &&
      (!soul || !['Winter Bell', 'Ash Altar', 'Snow Dance', 'Thorn Knot'].includes(name)),
  );
  const sources = [
    ...(vanguard
      ? [staffSpell, 'Shield Toss', 'Counterguard', 'Sunbreaker', 'Veilstep']
      : ranger
        ? [staffSpell, 'Veilstep', 'Briarburst']
        : fixed),
    ...(soul ? [graveChill.name] : []),
    ...poolForHero(profile.hero)
      .filter((spell) => spell.damaging)
      .map((spell) => spell.name),
  ];
  const totals = indices.map((i) => [aspects[i], bonus[i], dyes[i]]);
  if (soul) totals.push(['Minion Power', minionPower, minionDye]);
  const defaultSchool = ranger ? 'Nature' : soul ? 'Shadow' : 'Fire';
  const summons = soul
    ? `<div class="minionGuide">
    <strong>Summon damage from gear</strong>
    <div><span>Grave Guard <b>+${bonus[graveMagic['Grave Guard'].school] + minionPower}%</b></span>
    <span>Soul Pyre <b>+${bonus[graveMagic['Soul Pyre'].school] + minionPower}%</b></span></div>
    <small>Minion Power adds to Shadow for skeletons and Fire for the skull.${profile.hero !== 'gravecaller' ? ' Learn Raise Dead to use summons.' : ''}</small>
  </div>`
    : '';
  return `<div class="gearStats"><div>Max HP${hp ? ` <span class="extraHP">+${hp}</span>` : ''}<b>${(vanguard ? 120 : 100) + stats[3] * 15 + hp + (soul?.hp || 0)}</b></div>${totals.map(([name, value, color]) => `<div style="--dye:${color}">${name}<b>+${value}%</b></div>`).join('')}</div>
  <div class="staffBonus" style="color:${dyes[staff.school]}">${staff.label} · +${bonus[staff.school]}% ${aspects[staff.school]} damage</div>
  ${summons}
  <details class="gearSchools"><summary>Which spells get bonuses?</summary><p>Your weapon sets the damage type of your ${vanguard ? 'blade and shield attacks' : ranger ? 'arrows' : 'bolts'}. A Healing weapon or an empty slot gives them ${defaultSchool} damage.</p>${indices
    .map(
      (i) =>
        `<p><b>${aspects[i]}</b> · ${
          i === 3
            ? vanguard
              ? 'Briar Salve, Rally recovery per swing, crystals, boss and level rewards'
              : 'Healing spells, crystals, boss and level rewards'
            : sources
                .filter((k) => damageSchool(k, staff) === i)
                .map((k) => (k === staffSpell ? staff.label : k))
                .join(', ')
        }</p>`,
    )
    .join('')}</details>`;
}

function presets(gear, sets, key) {
  return `<div class="testSets" role="group" aria-label="Legendary gear presets">
    <strong>Legendary sets</strong>
    ${['Mixed', ...gearRolls(key)]
      .map((name, i) => {
        const ids = sets[i];
        const active = ids.every((id, slot) => gear.worn[slot] === id);
        return `<button data-set="${i}" style="--dye:${i ? itemDye(itemOf(ids[0])) : '#ffdfa2'}" aria-pressed="${active}">${name}</button>`;
      })
      .join('')}
  </div>`;
}

export function equipment(back, initial = null, returnLabel = 'Atlas') {
  setMode('gear');
  const gear = activeGear();
  // Keep the new labels visible while comparing and equipping during this visit.
  const fresh = new Set(gear.unseen);
  const freshSlots = new Set(gear.unseen.map((id) => itemOf(id).slot));
  const necro = profile.classId === 'necromancer';
  const key = gearKey(profile.classId);
  const sets = adminMode
    ? [legendarySet(null, key), ...gearRolls(key).map((_, i) => legendarySet(i, key))]
    : [];
  const angle = { value: -0.24 };
  let filter = itemOf(initial)?.slot ?? -1;
  const panel = $('panel');
  panel.className = 'armory';
  $('overlay').scrollTop = 0;

  function draw() {
    const items = gear.owned.map(equippedItem).reverse();
    const counts = slots.map((_, i) => items.filter((piece) => piece.slot === i).length);
    const selected = filter >= 0;
    const matches = items.filter((item) => !selected || item.slot === filter);
    if (selected) matches.sort((a, b) => b.tier - a.tier || b.region - a.region || b.power - a.power);
    const ordered = matches.sort((a, b) => Number(b.id === initial) - Number(a.id === initial));
    function slotButton(slot, i) {
      const item = equippedItem(gear.worn[i]);
      const isNew = freshSlots.has(i);
      return `<button data-slot="${i}" class="gearSlot ${item ? 'q' + item.tier : 'empty'}" aria-pressed="${i === filter}" aria-label="${slot} · ${item ? qualities[item.tier] + ' ' + item.name : 'Empty'} · ${counts[i]} collected${isNew ? ' · New gear' : ''}">
        ${gearIcon(i, item, profile.classId === 'ranger', key === 'vanguard')}<span>${slot}</span>${item ? `<small style="color:${dyes[item.aspect]}">+${item.power}% ${aspects[item.aspect]}</small>${item.minionPower ? `<small style="color:${minionDye}">+${item.minionPower}% Minions</small>` : ''}` : ''}${isNew ? '<i class="freshSlot"></i>' : !item && counts[i] ? '<i></i>' : ''}</button>`;
    }
    const rail = slots.map(slotButton);
    panel.innerHTML = `<header class="gearHead"><div><h2>Equipment</h2><span>${adminMode ? 'Admin test' : heroes[profile.hero].name} · ${gear.worn.filter(Boolean).length} / ${slots.length} equipped</span></div>
      <div class="gearActions">${loadoutButton}<button id="leaveGear">‹ ${returnLabel}</button></div></header>
      ${necro ? setProgress(gear) : ''}${adminMode ? presets(gear, sets, key) : ''}
      <div class="gearBook">
      <section class="outfit" aria-label="Equipped gear">
        <div class="fitting"><div class="rail">${rail.slice(0, 3).join('')}</div>
        <div class="doll"><div class="halo"></div><canvas width="440" height="580" id="portrait" tabindex="0" aria-label="Rotate character with left and right arrows or drag"></canvas><small>↔ Drag to rotate</small></div>
        <div class="rail">${rail.slice(3).join('')}</div></div>
        ${stats(gear)}
      </section>
      <section class="pack"><header><h3>${selected ? slots[filter] : 'Backpack'} <small>· ${matches.length}</small></h3>
      ${selected ? '<button data-slot="-1">All gear</button>' : adminMode ? '<small>Test gear</small>' : '<small>Newest first</small>'}</header>
      <div class="packList">
      ${selected && gear.worn[filter] ? '<h4>Equipped</h4>' + gearRow(equippedItem(gear.worn[filter]), fresh.has(gear.worn[filter])) + (matches.length > 1 ? '<h4>Alternatives</h4>' : '') : ''}
      ${ordered
        .filter((item) => !selected || gear.worn[filter] !== item.id)
        .map((item) => gearRow(item, fresh.has(item.id)))
        .join('')}
      ${selected ? sources(filter) : items.length ? '' : `<div class="noGear">${gearIcon(3, null, key === 'ranger', key === 'vanguard')}<h3>Your backpack is empty</h3><p>${necro ? 'Defeat bosses as a Necromancer to collect Hollow King gear.' : 'Each island boss drops one item.'} Keep it even if you fall later in the run. The Titan drops two items.</p><p>Select a slot to see which bosses drop it.</p></div>`}
      </div>
      <div class="packFoot">Equipped bonuses apply from your next run.${storageNote()}</div>
      </section></div>`;
    portrait($('portrait'), gear.worn, angle, profile.hero);
    reviewGear(filter);
    $('leaveGear').onclick = back;
    $('openLoadouts').onclick = () =>
      openLoadouts('gear', () => {
        draw();
        $('openLoadouts').focus({ preventScroll: true });
      });
    panel.querySelectorAll('[data-set]').forEach((btn) => {
      btn.onclick = () => {
        gear.worn = sets[Number(btn.dataset.set)].slice();
        playTone(410, 850, 0.24, 0.055);
        draw();
        panel.querySelector('[data-set="' + btn.dataset.set + '"]').focus({ preventScroll: true });
      };
    });
    panel.querySelectorAll('[data-slot]').forEach(
      (btn) =>
        (btn.onclick = () => {
          const i = Number(btn.dataset.slot);
          filter = filter === i ? -1 : i;
          initial = null;
          draw();
          if (filter >= 0)
            panel.querySelector('[data-slot="' + filter + '"]').focus({ preventScroll: true });
          if (innerWidth < 740) panel.querySelector('.pack').scrollIntoView({ block: 'nearest' });
        }),
    );
    panel.querySelectorAll('[data-item]').forEach(
      (btn) =>
        (btn.onclick = () => {
          const scroll = selected ? 0 : panel.querySelector('.packList').scrollTop;
          const top = $('overlay').scrollTop;
          toggleGear(btn.dataset.item);
          playTone(410, 850, 0.24, 0.055);
          draw();
          panel.querySelector('.packList').scrollTop = scroll;
          $('overlay').scrollTop = top;
          panel.querySelector('[data-item="' + btn.dataset.item + '"]')?.focus({ preventScroll: true });
        }),
    );
  }
  draw();
}

export function runLoot(loot) {
  if (!loot.length) return '';
  return `<section class="runLoot"><header><h3>Boss loot</h3><small>Choose an item to manage</small></header>
  ${loot
    .map(({ id, duplicate, source, bonus }) => {
      const item = itemOf(id);
      return `<button class="lootRow q${item.tier}" data-loot="${id}">${gearIcon(item.slot, item)}
    <div><small>${!duplicate && activeGear().unseen.includes(id) ? newLabel : ''}${source ?? item.boss} · ${bonus ? 'Bonus · ' : ''}${qualities[item.tier]}</small>${itemDetails(item)}</div>
    <span>${activeGear().worn.includes(id) ? 'Equipped' : duplicate ? 'Owned' : 'View'} ›</span></button>`;
    })
    .join('')}</section>`;
}
