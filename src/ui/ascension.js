import { $ } from '../core/dom.js';
import { stages, regions, finale } from '../game/constants.js';
import { heroes } from '../game/classes.js';
import { lastTier, rules, lootOdds, titanChance, milestone, difficulty } from '../game/ascension.js';
import {
  profile,
  bestTier,
  chestClaimed,
  unlockedTier,
  playableTier,
  adminMode,
  pendingTier,
  reviewTier,
} from '../game/progression.js';
import { button, panel } from './panels.js';

// Tier selection stays local to the current session. Only victories go into saves.
const choices = new Map();
export const chosenTier = (i) => playableTier(i, choices.get(i) ?? 0);
const percent = (n) => +(n * 100).toFixed(1) + '%';
const hazards = [
  'Three spirit seals',
  'Five chilling seals',
  'Six volcanic flares',
  'Eight petal traps',
  'Four flares',
];

export function lockedAscension() {
  return `<div class="tierLock">
    <button id="ascend" disabled aria-label="Ascension locked" title="Clear all islands, then defeat the Prism Titan in Skyvault.">
      <svg aria-hidden="true"><use href="#lockIcon"/></svg>Ascension
    </button>
    <button id="ascendInfo" aria-label="How to unlock Ascension" aria-haspopup="dialog">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v.1M11 11h1v5h1"/></svg>
    </button>
  </div>`;
}

// Keep the atlas and its selected stage in place while the player checks progress.
export function showAscensionGuide() {
  const remaining = regions.filter((_, i) => !profile.clears[i]);
  const cleared = regions.length - remaining.length;
  const dialog = document.createElement('dialog');
  dialog.className = 'ascensionGuide';
  dialog.setAttribute('aria-labelledby', 'ascensionTitle');
  dialog.innerHTML = `<header>
    <svg aria-hidden="true"><use href="#lockIcon"/></svg>
    <h2 id="ascensionTitle">Unlock Ascension</h2>
  </header>
  <ol>
    <li class="${remaining.length ? '' : 'complete'}">
      <svg aria-hidden="true"><use href="#${remaining.length ? 'mapIcon' : 'checkIcon'}"/></svg>
      <div><strong>Clear all islands</strong>
        <span>${remaining.length ? 'Next up · ' + remaining[0].name : 'Skyvault is open'}</span>
      </div>
      <b aria-label="${cleared} of ${regions.length} islands cleared">${cleared} / ${regions.length}</b>
    </li>
    <li>
      <svg aria-hidden="true"><use href="#swords"/></svg>
      <div><strong>Defeat the Prism Titan</strong><span>Challenges › Skyvault</span></div>
    </li>
  </ol>
  <p>One victory unlocks <strong>Ascension 1</strong> for all classes on every island and in Skyvault.</p>
  <form method="dialog"><button autofocus>Got it</button></form>`;
  dialog.onkeydown = (event) => event.stopPropagation();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

function rewards(i, tier) {
  const duel = i === finale;
  const odds = stages[i].bosses.map((name, j) => {
    const chance = duel ? titanChance(tier) : lootOdds(i, j, tier).legendary;
    return `<span>${duel ? 'Titan bonus' : name}<b>${percent(chance)}</b></span>`;
  });
  const floor = duel
    ? 'One guaranteed Legendary + an Epic or better.'
    : lootOdds(i, 0, tier).epic === 1
      ? 'Every drop is Epic or better.'
      : tier
        ? 'Every drop is Rare or better.'
        : 'Standard island rewards.';
  let chest = '';
  if (milestone(tier) && !adminMode) {
    const status = chestClaimed(i, tier)
      ? 'Legendary chest claimed'
      : 'First win here earns a Legendary chest';
    chest = `<strong>${heroes[profile.hero].name} · ${status}</strong>`;
  }
  return `<div class="tierLoot"><h3>Legendary chance</h3><div>${odds.join('')}</div>
 <p>${floor}</p>${chest}</div>`;
}

export function tierMenu(i, back) {
  const max = unlockedTier(i),
    best = bestTier(i);
  let tier = pendingTier(i) || chosenTier(i) || (adminMode ? 1 : max);
  panel(
    'duel',
    stages[i].name,
    `
  <div class="tierTop">${adminMode ? 'Admin preview · No rewards' : 'All classes · ' + (best ? 'Best clear · ' + difficulty(best) : 'No Ascension clears yet')}</div>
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
    const additions = [];
    if (r.rifts)
      additions.push(
        (i === finale ? 'The Titan and wardens are stronger. ' : 'More elites from wave one. ') +
          'Bosses trigger two delayed eruptions under you.',
      );
    if (r.guardian)
      additions.push(
        i === finale
          ? 'Redwing joins until the Titan flies. Slain wardens leave frost traps.'
          : 'A second guardian joins each boss. Slain elites leave frost traps.',
      );
    r.modifiers.forEach(([name, text], index) => {
      const field = index === 0 && r.hazards ? hazards[i] + ' surround you periodically. ' : '';
      additions.push(field + '<b>' + name + '</b> · ' + text);
    });
    const steps = additions
      .map((line, index) => `<li><span>${index + 1}</span><div>${line}</div></li>`)
      .join('');
    $('tierInfo').innerHTML = `<h3>${difficulty(j)}</h3>
   <div class="tierStats"><span>Boss HP <b>×${+r.bossHP.toFixed(2)}</b></span><span>${i === finale ? 'Warden' : 'Enemy'} HP <b>×${+r.hp.toFixed(2)}</b></span><span>Damage taken <b>×${+r.damage.toFixed(2)}</b></span></div>
   ${steps ? '<ol aria-label="Added challenges by tier">' + steps + '</ol>' : ''}
   ${rewards(i, j)}
   <p class="tierGoal">${j > max ? 'Locked · Clear Ascension ' + (j - 1) + ' here with any class.' : adminMode ? 'Test any tier. Progress is temporary.' : j === lastTier ? 'Final tier' : !j ? 'Play at the original stage difficulty.' : j <= best ? 'Cleared · Replay for loot' : 'Victory unlocks Ascension ' + (j + 1) + ' for all classes.'}</p>`;
    $('tierApply').textContent = j > max ? 'Locked' : 'Select ' + difficulty(j);
    $('tierApply').disabled = j > max;
  }
  buttons.forEach((b, k) => (b.onclick = () => preview(k)));
  $('tierBack').onclick = back;
  $('tierApply').onclick = () => {
    if (tier <= max) {
      choices.set(i, tier);
      back();
    }
  };
  preview(tier);
  reviewTier(i);
}
