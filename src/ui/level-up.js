import { evolved } from '../game/evolutions.js';
import { chooseEvolution } from './evolutions.js';
import { graveMagic, graveValues } from '../game/classes.js';
import { itemOf, heal, aspects } from '../game/gear.js';
import { lootLabel } from './gear-art.js';
import { playTone } from '../core/audio.js';
import { $ } from '../core/dom.js';
import { game, hint } from '../core/session.js';
import { grant } from '../game/progression.js';
import { spellChoices, learnSpell, learnedSpells, spellLimit } from '../game/upgrades.js';
import { updateHud } from './hud.js';
import { iconArt, spellClass, panel, setMode } from './panels.js';

function spellSlots(ranks, learned) {
  const icons = Array.from({ length: spellLimit }, (_, i) => {
    const s = learned[i];
    if (!s) return '<i class="emptySlot" aria-label="Empty slot"></i>';
    const label = s.name + ' · Rank ' + ranks[s.name];
    return `<span class="${spellClass(s.school)}" aria-label="${label}" title="${label}">${iconArt(s.icon)}<b>${game.player.evolutions[s.name] ? '✦' : ranks[s.name]}</b></span>`;
  }).join('');
  return `<div class="runSlots"><strong>Spells ${learned.length}/${spellLimit}</strong>${icons}</div>`;
}

function levelUp() {
  const player = game.player;
  player.xp -= player.need;
  player.need += 5;
  player.level++;
  heal(game, 4 + 5 * game.stats[4]);
  let earned = player.level === 4 && grant(1);
  playTone(410, 1350, 0.53, 0.059);
  const choices = spellChoices(player.spellRanks);
  if (!choices.length) {
    // No empty choice screen once the entire build is maxed. Normal level healing still applies.
    hint('All five spells at max rank', 2);
    return;
  }
  const learned = learnedSpells(player.spellRanks);
  const full = learned.length >= spellLimit;
  const last = learned.length === spellLimit - 1;
  const title = full ? 'Upgrade a Spell' : last ? 'One Spell Slot Left' : 'Choose a Spell';
  const html = choices
    .map(({ name, max, icon, describe, school, role }, k) => {
      const rank = player.spellRanks[name] + 1;
      return `<button class="${spellClass(school)}" id="choice${k}">
      ${iconArt(icon)}<h3>${name}</h3>
      <small>${aspects[school]} · ${role} · ${rank === 1 ? 'Learn' : 'Rank ' + rank + '/' + max + (rank === max ? ' · Evolve' : '')}</small>
      <span>${graveMagic[name] ? graveMagic[name].describe(evolved(player, name, graveValues(name, rank, game.soul), game.powers, rank)) : describe(rank)}</span></button>`;
    })
    .join('');
  const loot = game.loot.find((drop) => !drop.shown);
  if (loot) loot.shown = true;
  panel(
    'level',
    title,
    (loot ? lootLabel(itemOf(loot.id), loot.duplicate) : '') +
      spellSlots(player.spellRanks, learned) +
      '<div class="choices">' +
      html +
      '</div>',
    'Level ' + player.level + (earned ? ' · +1 skill point' : ''),
  );
  choices.forEach(
    (spell, k) =>
      ($('choice' + k).onclick = () => {
        if (!learnSpell(player, spell)) return;
        if (player.spellRanks[spell.name] === spell.max) return chooseEvolution(spell, resume);
        resume();
      }),
  );
  function resume() {
    player.immune = Math.max(player.immune, 0.7);
    playTone(720, 460, 0.19);
    setMode('play');
    updateHud();
  }
}

export { levelUp };
