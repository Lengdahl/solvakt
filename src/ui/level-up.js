import { masteryCap, masteryStep, endlessRound, nextChest } from '../game/endless.js';
import { regions } from '../game/constants.js';
import { evolved } from '../game/evolutions.js';
import { chooseEvolution } from './evolutions.js';
import { graveMagic, graveValues } from '../game/classes.js';
import { itemOf, heal, aspects } from '../game/gear.js';
import { lootLabel } from './gear-art.js';
import { playTone } from '../core/audio.js';
import { $ } from '../core/dom.js';
import { game, hint } from '../core/session.js';
import { adminMode, grant } from '../game/progression.js';
import {
  masteryChoices,
  spellChoices,
  learnSpell,
  learnedSpells,
  spellLimit,
} from '../game/upgrades.js';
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

function endlessPreview() {
  const { bossesDown, region, wave } = game;
  const chest = nextChest(bossesDown);
  const reward = adminMode
    ? 'Admin · No rewards'
    : chest === 1
      ? 'Next boss drops a Legendary'
      : 'Legendary in ' + chest + ' bosses';
  return `<p class="endlessPreview">Wave ${wave} · ${regions[region].name} · ${endlessRound(bossesDown).name}<br><b>${reward}</b></p>`;
}

function levelUp() {
  const player = game.player;
  player.xp -= player.need;
  player.need += 5;
  player.level++;
  heal(game, 4 + 5 * game.stats[4]);
  let earned = player.level === 4 && grant(1);
  playTone(410, 1350, 0.53, 0.059);
  const learned = learnedSpells(player.spellRanks);
  const upgrades = spellChoices(player.spellRanks);
  const mastery = game.endless && !upgrades.length;
  const choices = mastery ? masteryChoices(player, learned) : upgrades;
  const loot = game.loot.find((drop) => !drop.shown);
  if (loot) loot.shown = true;
  if (!choices.length) {
    // No empty choice screen once the entire build is maxed. Normal level healing still applies.
    if (loot && game.endless) hint(regions[game.region].name + ' · ' + itemOf(loot.id).name, 3);
    else if (!game.endless || game.hint <= 0) hint('All five spells at max rank', 2);
    return;
  }
  const full = learned.length >= spellLimit;
  const last = learned.length === spellLimit - 1;
  const title = mastery
    ? 'Spell Mastery'
    : full
      ? 'Upgrade a Spell'
      : last
        ? 'One Spell Slot Left'
        : 'Choose a Spell';
  const html = choices
    .map(({ name, max, icon, describe, school, role }, k) => {
      if (mastery) {
        const boost = (player.mastery[name] ?? 0) + 1;
        return `<button class="${spellClass(school)}" id="choice${k}">
          ${iconArt(icon)}<h3>${name}</h3><small>Mastery ${boost}/${masteryCap}</small>
          <span>Cast speed +${(boost - 1) * masteryStep}% → +${boost * masteryStep}% for this run.</span></button>`;
      }
      const rank = player.spellRanks[name] + 1;
      return `<button class="${spellClass(school)}" id="choice${k}">
      ${iconArt(icon)}<h3>${name}</h3>
      <small>${aspects[school]} · ${role} · ${rank === 1 ? 'Learn' : 'Rank ' + rank + '/' + max + (rank === max ? ' · Evolve' : '')}</small>
      <span>${graveMagic[name] ? graveMagic[name].describe(evolved(player, name, graveValues(name, rank, game.soul), game.powers, rank)) : describe(rank, game.ranger, game.powers)}</span></button>`;
    })
    .join('');
  panel(
    'level',
    title,
    (game.endless && !game.boss && game.waveTime === 0 ? endlessPreview() : '') +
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
        if (mastery) {
          player.mastery[spell.name] = (player.mastery[spell.name] ?? 0) + 1;
          return resume();
        }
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
