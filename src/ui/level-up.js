import { steelPreview, spellDetails, formatValue } from '../game/spellbook.js';
import { rangerOffer } from './ranger-metrics.js';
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
import { levelDraft, learnSpell, spellLimit } from '../game/upgrades.js';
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

function offerText(spell, rank) {
  if (game.vanguard) {
    const value = (n) => {
      const slot = steelPreview(game, spell, n);
      const { normal } = spellDetails(game, slot, null);
      return slot.speed
        ? '+' + slot.speed + '% speed · ' + slot.duration + 's'
        : formatValue(normal) + (slot.power ? ' damage ' : ' HP ') + slot.unit;
    };
    const next = steelPreview(game, spell, rank);
    return (
      '<span>' +
      next.text +
      '</span><span class="steelOffer">' +
      (rank > 1 ? value(rank - 1) + ' → ' : '') +
      value(rank) +
      ' · ' +
      formatValue(next.delay) +
      's cooldown</span>'
    );
  }
  if (game.ranger) return rangerOffer(game, spell, rank);
  const { name } = spell;
  if (!graveMagic[name]) return `<span>${spell.describe(rank)}</span>`;
  const values = graveValues(name, rank, game.soul);
  return `<span>${graveMagic[name].describe(evolved(game.player, name, values, game.powers, rank))}</span>`;
}

function levelUp() {
  const player = game.player;
  player.xp -= player.need;
  player.need += 5;
  player.level++;
  heal(game, 4 + 5 * game.stats[4]);
  const earned = player.level === 4 && grant(1);
  playTone(410, 1350, 0.53, 0.059);
  const draft = levelDraft(game);
  const { learned, mastery } = draft;
  const loot = game.loot.find((drop) => !drop.shown);
  if (loot) loot.shown = true;
  if (!draft.choices.length) {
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
  panel(
    'level',
    title,
    (game.endless && !game.boss && game.waveTime === 0 ? endlessPreview() : '') +
      (loot ? lootLabel(itemOf(loot.id), loot.duplicate) : '') +
      `<div class="draftTools">
        ${spellSlots(player.spellRanks, learned)}
        <button id="reroll" type="button" aria-keyshortcuts="R">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 5v5h-5M4 19v-5h5M4.6 8a8 8 0 0 1 14.8 1.5M19.4 16A8 8 0 0 1 4.6 14.5"/>
          </svg>Reroll <b id="rerollCount"></b><kbd>R</kbd>
        </button>
      </div>
      <div id="draftChoices" class="choices" aria-live="polite" aria-atomic="true"></div>`,
    'Level ' + player.level + (earned ? ' · +1 skill point' : ''),
  );

  const reroll = $('reroll');
  reroll.onclick = () => {
    if (!draft.reroll()) return;
    playTone(480, 850, 0.16, 0.03, 'triangle');
    drawChoices();
  };
  drawChoices();

  // Refresh only the cards. Leave XP, healing, skill points and loot untouched.
  function drawChoices() {
    const choices = draft.choices;
    reroll.disabled = !draft.canReroll;
    const label = game.rerolls + ' left';
    $('rerollCount').textContent = label;
    const hint = !game.rerolls
      ? 'No rerolls left this run'
      : reroll.disabled
        ? 'All eligible spells are shown'
        : 'Replace the offered spells';
    reroll.title = hint;
    reroll.setAttribute('aria-label', 'Reroll · ' + label + ' this run · ' + hint);
    $('draftChoices').innerHTML = choices
      .map((spell, k) => {
        const { name, max, icon, school, role } = spell;
        if (mastery) {
          const boost = (player.mastery[name] ?? 0) + 1;
          return `<button class="${spellClass(school)}" id="choice${k}">
          ${iconArt(icon)}<h3>${name}</h3><small>Mastery ${boost}/${masteryCap}</small>
          <span>Cast speed +${(boost - 1) * masteryStep}% → +${boost * masteryStep}% for this run.</span></button>`;
        }
        const rank = player.spellRanks[name] + 1;
        const tags = [...new Set([aspects[school], role])].join(' · ');
        const upgrade =
          rank === 1 ? 'Learn' : 'Rank ' + rank + '/' + max + (rank === max ? ' · Evolve' : '');
        return `<button class="${spellClass(school)}" id="choice${k}">
          ${iconArt(icon)}<h3>${name}</h3>
          <small>${tags} · ${upgrade}</small>
          ${offerText(spell, rank)}</button>`;
      })
      .join('');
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
  }
  function resume() {
    player.immune = Math.max(player.immune, 0.7);
    playTone(720, 460, 0.19);
    setMode('play');
    updateHud();
  }
}

export { levelUp };
