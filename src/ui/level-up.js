import { itemOf, heal, aspects } from '../game/gear.js';
import { lootLabel } from './gear-art.js';
import { playTone } from '../core/audio.js';
import { $ } from '../core/dom.js';
import { game } from '../core/session.js';
import { grant } from '../game/progression.js';
import { spellChoices, learnSpell } from '../game/upgrades.js';
import { updateHud } from './hud.js';
import { iconArt, spellClass, panel, setMode } from './panels.js';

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
    player.hp = player.max;
    return;
  }
  const html = choices
    .map(({ name, max, icon, describe, school }, k) => {
      const rank = player.spellRanks[name] + 1;
      return `<button class="${spellClass(school)}" id="choice${k}">
      ${iconArt(icon)}<h3>${name}</h3>
      <small>${aspects[school]} · ${rank === 1 ? 'Learn' : 'Upgrade'} · ${rank}/${max}</small>
      <span>${describe(rank)}</span></button>`;
    })
    .join('');
  const loot = game.loot.find((drop) => !drop.shown);
  if (loot) loot.shown = true;
  panel(
    'level',
    'Choose a Spell',
    (loot ? lootLabel(itemOf(loot.id), loot.duplicate) : '') + '<div class="choices">' + html + '</div>',
    'Level ' + player.level + (earned ? ' · +1 skill point' : ''),
  );
  choices.forEach(
    (spell, k) =>
      ($('choice' + k).onclick = () => {
        learnSpell(player, spell);
        player.immune = Math.max(player.immune, 0.7);
        playTone(720, 460, 0.19);
        setMode('play');
        updateHud();
      }),
  );
}

export { levelUp };
