import { $ } from '../core/dom.js';
import { stages, finale } from '../game/constants.js';
import { heroes } from '../game/classes.js';
import { lastTier, rules, lootOdds, titanChance, milestone, difficulty } from '../game/ascension.js';
import {
  profile,
  bestTier,
  unlockedTier,
  playableTier,
  adminMode,
  pendingTier,
  reviewTier,
} from '../game/progression.js';
import { button, panel } from './panels.js';

// Tier selection stays local to the current session. Only victories go into saves.
const choices = new Map();
const key = (i) => profile.classId + '-' + i;
export const chosenTier = (i) => playableTier(i, choices.get(key(i)) ?? 0);
const percent = (n) => +(n * 100).toFixed(1) + '%';
const hazards = [
  'Three spirit seals',
  'Five chilling seals',
  'Six volcanic flares',
  'Eight petal traps',
  'Four flares',
];

function rewards(i, tier) {
  const duel = i === finale;
  const odds = stages[i].bosses.map((name, j) => {
    const chance = duel ? titanChance(tier) : lootOdds(i, j, tier).legendary;
    return `<span>${duel ? 'Titan bonus' : name}<b>${percent(chance)}</b></span>`;
  });
  const floor = duel
    ? 'One guaranteed Legendary + an Epic or better.'
    : tier >= 3
      ? 'Every drop is Epic or better.'
      : tier
        ? 'Every drop is Rare or better.'
        : 'Standard island rewards.';
  return `<div class="tierLoot"><h3>Legendary chance</h3><div>${odds.join('')}</div>
 <p>${floor}</p>${milestone(tier) ? `<strong>${tier <= bestTier(i) ? 'First-clear chest claimed' : 'First clear · Extra Legendary for a missing slot if possible'}</strong>` : ''}</div>`;
}

export function tierMenu(i, back) {
  const max = unlockedTier(i),
    best = bestTier(i);
  let tier = pendingTier(i) || chosenTier(i) || (adminMode ? 1 : max);
  panel(
    'duel',
    stages[i].name,
    `
  <div class="tierTop">${heroes[profile.hero].name} · ${adminMode ? 'Admin preview · No rewards' : best ? 'Best clear · ' + difficulty(best) : 'No Ascension clears yet'}</div>
  <div class="tierTrack" role="group" aria-label="Difficulty">${Array.from(
    { length: lastTier + 1 },
    (_, j) =>
      `<button data-tier="${j}" aria-label="${difficulty(j)}${j > max ? ', locked' : j && j <= best ? ', cleared' : ''}" class="${j > max ? 'sealed' : j && j <= best ? 'won' : ''}">${j || 'Standard'}</button>`,
  ).join('')}</div>
  <div id="tierInfo" aria-live="polite"></div>
  <div class="tierActions">${button('Back', 'tierBack', true)}${button('Select', 'tierApply')}</div>
 `,
    'Ascension · Difficulty',
  );
  $('panel').classList.add('tierPanel');
  const buttons = $('panel').querySelectorAll('[data-tier]');
  function preview(j) {
    tier = j;
    buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(j === k)));
    const r = rules(j, i);
    const mods = [
      i === finale ? 'Stronger Titan and wardens' : 'Elites appear earlier and more often',
      'Bosses trigger two delayed eruptions under you',
      i === finale ? 'Wardens burst into frost on death' : 'Slain elites leave frost traps',
      i === finale
        ? 'Redwing joins until the Titan takes flight. Move closer to focus either boss.'
        : 'A second guardian joins the fight. Move closer to focus either one.',
      hazards[i] + ' surround you periodically',
    ].slice(0, j);
    if (r.mutation) mods.push(r.mutation.join(' · '));
    $('tierInfo').innerHTML = `<h3>${difficulty(j)}</h3>
   <div class="tierStats"><span>Boss HP <b>×${+r.bossHP.toFixed(2)}</b></span><span>${i === finale ? 'Warden' : 'Enemy'} HP <b>×${+r.hp.toFixed(2)}</b></span><span>Damage taken <b>×${+r.damage.toFixed(2)}</b></span></div>
   <ul>${mods.map((m) => '<li>' + m + '</li>').join('')}</ul>
   ${rewards(i, j)}
   <p class="tierGoal">${j > max ? 'Locked · Clear Ascension ' + (j - 1) + ' here with this class.' : adminMode ? 'Test any tier. Progress is temporary.' : j === lastTier ? 'Final tier' : !j ? 'Play at the original stage difficulty.' : j <= best ? 'Cleared · Replay for loot' : 'Victory unlocks Ascension ' + (j + 1) + ' here.'}</p>`;
    $('tierApply').textContent = j > max ? 'Locked' : 'Select ' + difficulty(j);
    $('tierApply').disabled = j > max;
  }
  buttons.forEach((b, k) => (b.onclick = () => preview(k)));
  $('tierBack').onclick = back;
  $('tierApply').onclick = () => {
    if (tier <= max) {
      choices.set(key(i), tier);
      back();
    }
  };
  preview(tier);
  reviewTier(i);
}
