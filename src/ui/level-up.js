import { meteorPower, meteorDelay, lunarPower } from '../game/balance.js';
import { itemOf, heal } from '../game/gear.js';
import { lootLabel } from './gear-art.js';
import { playTone } from '../core/audio.js';
import { $ } from '../core/dom.js';
import { pick, rand } from '../core/math.js';
import { game } from '../core/session.js';
import { grant, iconOf } from '../game/progression.js';
import { spellIds, spellText } from '../game/spells.js';
import { upgrades } from '../game/upgrades.js';
import { updateHud } from './hud.js';
import { iconArt, panel, setMode } from './panels.js';

function levelUp() {
  let player = game.player,
    u = player.upgrade;
  player.xp -= player.need;
  player.need += 5;
  player.level++;
  heal(game, 4 + 5 * game.stats[4]);
  let earned = player.level === 4 && grant(1);
  playTone(410, 1350, 0.53, 0.059);
  let pool = upgrades.map((_, i) => i).filter((i) => u[i] < upgrades[i][2]),
    choices = [];
  if (!pool.length) {
    player.hp = player.max;
    return;
  }
  if (player.level === 2) {
    pool = pool.filter((i) => i < 10);
    choices.push(pool.splice(pool.indexOf(9), 1)[0]);
  }
  if (player.level === 3) {
    choices = [10, 11, 12];
    pool = [];
  }
  let attack = pool.filter((i) => i < 5 || i === 9);
  if (attack.length) {
    let k = pick(attack);
    choices.push(k);
    pool.splice(pool.indexOf(k), 1);
  }
  while (choices.length < 3 && pool.length)
    choices.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  let html = choices
    .map((i, k) => {
      let [name, desc, max, icon] = upgrades[i];
      if (i >= 10) desc = spellText(i - 10, u[i] + 1);
      if (i === 9 && u[i])
        desc =
          'Deal ' +
          meteorPower(u[i] + 1) +
          ' base damage every ' +
          meteorDelay(u[i] + 1) +
          's in a larger area.';
      if (i === 3 && u[i]) desc = `Pulse for ${lunarPower(u[i] + 1)} damage in a larger area.`;
      return (
        '<button class="' +
        (i === 9 ? 'meteorCard' : i >= 10 ? 'school' + (i - 10) : '') +
        '" id="choice' +
        k +
        '">' +
        (i >= 10
          ? iconArt(iconOf(spellIds[i - 10]))
          : '<svg viewBox="0 0 24 24"><path d="' + icon + '"/></svg>') +
        '<h3>' +
        name +
        '</h3><small>Rank ' +
        (u[i] + 1) +
        ' of ' +
        max +
        '</small><span>' +
        desc +
        '</span></button>'
      );
    })
    .join('');
  const loot = game.loot.find((drop) => !drop.shown);
  if (loot) loot.shown = true;
  panel(
    'level',
    player.level === 3 ? 'Choose a Spell' : 'Choose a Power',
    (loot ? lootLabel(itemOf(loot.id), loot.duplicate) : '') + '<div class="choices">' + html + '</div>',
    'Level ' + player.level + (earned ? ' · +1 skill point' : ''),
  );
  choices.forEach(
    (i, k) =>
      ($('choice' + k).onclick = () => {
        u[i]++;
        if (i === 5) {
          player.max += 25;
          heal(game, 45);
        }
        if (i === 3) player.pulse = 0.1;
        if (i === 9) player.meteor = 0.24;
        if (i >= 10) player.timers[i - 10] = 0.18;
        player.immune = Math.max(player.immune, 0.7);
        playTone(720, 460, 0.19);
        setMode('play');
        updateHud();
      }),
  );
}

export { levelUp };
