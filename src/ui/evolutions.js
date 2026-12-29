import { $ } from '../core/dom.js';
import { game } from '../core/session.js';
import { evolutions, evolve } from '../game/evolutions.js';
import { iconArt, spellClass, panel, button } from './panels.js';
import { playTone } from '../core/audio.js';

export function chooseEvolution(spell, done) {
  const { name, icon, school, max } = spell;
  const cards = evolutions[name]
    .map(
      (path, i) =>
        `<button class="${spellClass(school)}" id="choice${i}">${iconArt(icon)}<h3>${path.name}</h3>
   <small>Evolution ${i + 1}</small><span>${path.text}</span></button>`,
    )
    .join('');
  panel(
    'level',
    'Evolve ' + name,
    `<p>Choose one path for this run. Your spell keeps its slot.</p><div class="choices evolveCards">${cards}</div>`,
    'Max rank · ' + max + '/' + max,
  );
  for (const i of [0, 1])
    $('choice' + i).onclick = () => {
      if (!evolve(game.player, spell, i)) return;
      playTone(420, 1220, 0.44);
      done();
    };
}

const remembered = new Map();
export function duelEvolutions(spells, back, fight, keeper = false) {
  const picks = {};
  const rows = spells.map(({ name, school, icon }, i) => {
    picks[name] = remembered.get(name) ?? 0;
    return `<div class="evoRow ${spellClass(school)}">
   <h3>${iconArt(icon)}${name}</h3>
   ${evolutions[name].map(({ name: title, text }, j) => `<button data-path="${j}" data-index="${i}"><strong>${title}</strong>${text}</button>`).join('')}</div>`;
  });
  panel(
    'duel',
    'Spell Evolutions',
    `
   <p>Choose one evolution per spell. Your selections last for this duel.</p>
   <div class="duelPaths">${rows.join('')}</div>
   <div class="tierActions">${button('Change spells', 'editDuel', true)}${button(keeper ? 'Fight Veyr' : 'Fight Titan', 'launchDuel')}</div>`,
    (keeper ? 'The Orrery' : 'Skyvault') + ' · Max rank',
  );
  $('panel').classList.add('evoPanel');
  const buttons = $('panel').querySelectorAll('[data-path]');
  function refresh() {
    for (const b of buttons)
      b.setAttribute(
        'aria-pressed',
        String(picks[spells[b.dataset.index].name] === Number(b.dataset.path)),
      );
  }
  for (const b of buttons)
    b.onclick = () => {
      const name = spells[b.dataset.index].name;
      picks[name] = Number(b.dataset.path);
      remembered.set(name, picks[name]);
      refresh();
    };
  refresh();
  $('editDuel').onclick = back;
  $('launchDuel').onclick = () => fight(picks);
}
