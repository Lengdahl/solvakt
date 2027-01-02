import { heroes } from '../game/classes.js';
import { aspects, classItem, dyes, gearStats, minionDye, qualities, slots } from '../game/gear.js';
import { nameLimit } from '../game/loadouts.js';
import { activeTree, invested, lanes, loadoutsFor, profile } from '../game/progression.js';
import { playTone } from '../core/audio.js';
import { iconArt, storageNote } from './panels.js';
import { gearIcon } from './gear-art.js';

const layers = `<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M2 7 12 2 22 7 12 12Z" fill="currentColor" fill-opacity=".2"/>
  <path d="M2 12 12 17 22 12M2 17 12 22 22 17"/></svg>`;

export const loadoutButton = `<button id="openLoadouts" aria-haspopup="dialog">${layers}Loadouts</button>`;

function branchTalents(ranks, i) {
  const { talents } = activeTree();
  return lanes[i]
    .filter((k) => ranks[k])
    .map((k) => talents[k][0] + (ranks[k] > 1 ? ' × ' + ranks[k] : ''))
    .join(', ');
}

function talentPreview(ranks) {
  const { paths, icons } = activeTree();
  const colors =
    profile.classId === 'vanguard'
      ? ['#ffb081', '#a7eaff', '#a8ffcb']
      : profile.classId === 'ranger'
        ? ['#97e8ff', '#ffcf77', '#82ffa9']
        : icons
          ? ['#70eed2', '#afccff', '#e1a1ff']
          : ['#ffc073', '#82e9b0', '#8ed8ff'];
  return `<div class="buildPaths">${paths
    .map((path, i) => {
      const points = invested(i, ranks);
      return `<span style="--path:${colors[i]}" title="${branchTalents(ranks, i) || 'No points spent'}">
      ${iconArt(icons?.[lanes[i][0]] ?? i * 10 + 9)}<span>${path}</span><b>${points}</b></span>`;
    })
    .join('')}</div>`;
}

// Two saves can have matching totals but very different talents or items.
function breakdown(values, gear) {
  const labels = gear ? slots : activeTree().paths;
  const parts = labels.map((label, i) => {
    let text;
    if (gear) {
      const piece = classItem(values[i], profile.classId === 'necromancer');
      text = piece ? qualities[piece.tier] + ' ' + piece.name : 'Empty';
    } else text = branchTalents(values, i);
    return text ? `<dt>${label}</dt><dd>${text}</dd>` : '';
  });
  return parts.some(Boolean) ? `<dl>${parts.join('')}</dl>` : '';
}

function gearPreview(worn) {
  const necro = profile.classId === 'necromancer';
  const { hp, bonus, minionPower } = gearStats({ worn }, necro);
  const stats = bonus
    .map((n, i) => (n ? `<span style="color:${dyes[i]}">+${n}% ${aspects[i]}</span>` : ''))
    .join('');
  const pieces = worn
    .map((id, i) => {
      const item = classItem(id, necro);
      const title = slots[i] + ' · ' + (item ? qualities[item.tier] + ' ' + item.name : 'Empty');
      return `<span class="${item ? 'q' + item.tier : 'empty'}" role="img" aria-label="${title}" title="${title}">${gearIcon(i, item, profile.classId === 'ranger', profile.classId === 'vanguard')}</span>`;
    })
    .join('');
  return `<div class="outfitPreview"><div>${pieces}</div><div class="outfitBonuses">
    ${hp ? '<span>+' + hp + ' HP</span>' : 'No items equipped'}${stats}
    ${minionPower ? `<span style="color:${minionDye}">+${minionPower}% Minions</span>` : ''}
    </div></div>`;
}

// Native modal focus containment keeps the equipment filter and talent selection
// intact. Redraw the underlying screen only after actually applying a snapshot.
export function openLoadouts(kind, onApply) {
  const book = loadoutsFor(kind);
  const gear = kind === 'gear';
  const preview = gear ? gearPreview : talentPreview;
  const dialog = document.createElement('dialog');
  dialog.className = 'loadoutBook';
  dialog.setAttribute('aria-labelledby', 'loadoutTitle');
  dialog.onkeydown = (e) => e.stopPropagation();
  dialog.onclose = () => dialog.remove();
  dialog.innerHTML = `<header><div class="bookEmblem">${layers}</div>
    <div><small>${heroes[profile.classId].name}</small>
    <h2 id="loadoutTitle">${gear ? 'Gear' : 'Talent'} Loadouts</h2></div>
    <button class="bookClose" aria-label="Close loadouts" autofocus>×</button></header>
    <section class="currentSetup">
      <div class="bookLabel">${gear ? 'Equipped gear' : 'Current tree'}
        <span>${
          gear
            ? book.current.filter(Boolean).length + ' / ' + slots.length + ' equipped'
            : book.current.reduce((a, b) => a + b, 0) + ' / ' + profile.earned + ' points spent'
        }</span>
      </div>
      ${preview(book.current)}
      <form class="buildName"><input aria-label="Loadout name" placeholder="Loadout name" maxlength="${nameLimit}" autocomplete="off">
      <button class="bookPrimary">Save new</button></form>
      <div class="bookError" role="alert"></div>
    </section>
    <div class="bookLabel">Saved loadouts <span class="bookStatus" role="status"></span></div>
    <div class="savedList"></div>
    <footer>${
      gear
        ? 'Loading replaces all six slots, including empty ones. Talents stay the same.'
        : 'Loading swaps your talent tree for free. Your gear stays the same.'
    }</footer>
    <div class="bookNote"></div>`;
  const list = dialog.querySelector('.savedList');
  const form = dialog.querySelector('form');
  const input = form.querySelector('input');
  const error = dialog.querySelector('.bookError');
  dialog.querySelector('.bookClose').onclick = () => dialog.close();
  form.onsubmit = (e) => {
    e.preventDefault();
    const problem = book.save(input.value);
    error.textContent = problem || '';
    if (problem) return input.focus();
    input.value = '';
    draw('Saved', book.entries.at(-1));
  };
  input.oninput = () => (error.textContent = '');

  function draw(message = '', selected) {
    dialog.querySelector('.bookStatus').textContent = message;
    dialog.querySelector('.bookNote').innerHTML = storageNote();
    list.replaceChildren();
    if (!book.entries.length) {
      list.innerHTML = `<div class="noBuilds">Save your first ${gear ? 'outfit' : 'tree'} above to switch back to it later.</div>`;
    }
    const unsaved = book.current.some(Boolean) && !book.entries.some(book.matches);
    for (const entry of book.entries) {
      const row = document.createElement('article');
      const active = book.matches(entry);
      row.innerHTML = `<div class="savedHead"><strong></strong>
        <button class="bookLoad" ${active ? 'disabled' : ''}>${active ? 'In use' : 'Load'}</button>
        <button class="bookMore" aria-expanded="false">•••</button></div>
        ${preview(entry.values)}<div class="bookEdit" hidden></div>`;
      // Use text nodes and DOM properties for every player-supplied name.
      row.querySelector('strong').textContent = entry.name;
      const more = row.querySelector('.bookMore');
      const load = row.querySelector('.bookLoad');
      const edit = row.querySelector('.bookEdit');
      load.setAttribute('aria-label', load.textContent + ' · ' + entry.name);
      more.setAttribute('aria-label', 'Manage ' + entry.name);
      const hide = () => {
        edit.hidden = true;
        more.setAttribute('aria-expanded', 'false');
        more.focus();
      };
      function show(html) {
        edit.innerHTML = html;
        edit.hidden = false;
        more.setAttribute('aria-expanded', 'true');
        edit.querySelector('[data-cancel]')?.addEventListener('click', hide);
        edit.querySelector('input, button:not(:disabled)')?.focus({ preventScroll: true });
        edit.scrollIntoView({ block: 'nearest' });
      }
      function confirmChange(message, action, run) {
        show(
          `<span>${message}</span><button data-cancel>Cancel</button><button class="bookConfirm">${action}</button>`,
        );
        edit.querySelector('.bookConfirm').onclick = run;
      }
      function apply() {
        if (!book.apply(entry)) {
          show(
            '<span role="alert">This loadout is no longer available.</span><button data-cancel>Back</button>',
          );
          return;
        }
        dialog.close();
        onApply();
        playTone(410, 850, 0.24, 0.055);
      }
      load.onclick = () => {
        if (unsaved)
          confirmChange('Replace your unsaved ' + (gear ? 'outfit' : 'tree') + '?', 'Load', apply);
        else apply();
      };
      more.onclick = () => {
        if (!edit.hidden) return hide();
        show(`${breakdown(entry.values, gear)}<button data-update ${active ? 'disabled' : ''}>Update</button>
          <button data-rename>Rename</button><button class="bookDelete">Delete</button>`);
        edit.querySelector('[data-update]').onclick = () =>
          confirmChange(
            'Replace this save with your current ' + (gear ? 'gear' : 'tree') + '?',
            'Update',
            () => {
              book.update(entry);
              draw('Updated', entry);
            },
          );
        edit.querySelector('.bookDelete').onclick = () =>
          confirmChange('Delete this save? Your current setup stays.', 'Delete', () => {
            book.remove(entry);
            draw('Deleted');
            dialog.querySelector('.bookClose').focus({ preventScroll: true });
          });
        edit.querySelector('[data-rename]').onclick = () => {
          show(
            `<form class="buildName"><input aria-label="New name" maxlength="${nameLimit}" autocomplete="off"><button type="button" data-cancel>Cancel</button><button class="bookPrimary">Rename</button></form><div class="bookError" role="alert"></div>`,
          );
          const name = edit.querySelector('input');
          name.value = entry.name;
          name.select();
          edit.querySelector('form').onsubmit = (e) => {
            e.preventDefault();
            const problem = book.rename(entry, name.value);
            if (problem) {
              edit.querySelector('.bookError').textContent = problem;
              name.focus();
            } else draw('Renamed', entry);
          };
        };
      };
      list.append(row);
      if (selected === entry) {
        more.focus({ preventScroll: true });
        row.scrollIntoView({ block: 'nearest' });
      }
    }
  }
  draw();
  document.body.append(dialog);
  dialog.showModal();
}
