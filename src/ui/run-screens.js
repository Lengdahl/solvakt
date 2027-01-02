import { endless, endlessRound, nextChest } from '../game/endless.js';
import { equippedPowers } from '../game/legendary.js';
import { chosenTier } from './ascension.js';
import { duelEvolutions } from './evolutions.js';
import { evolve, evolution, evolved } from '../game/evolutions.js';
import { lastTier, difficulty, titanChance } from '../game/ascension.js';
import { graveMagic, graveValues } from '../game/classes.js';
import { openSpellbook } from './spellbook.js';
import { equipment, runLoot } from './equipment.js';
import { enableAudio, muted, playTone } from '../core/audio.js';
import { $ } from '../core/dom.js';
import { touch } from '../core/input.js';
import { game, hint, mode } from '../core/session.js';
import { damageReport } from './damage-report.js';
import {
  stages,
  finale,
  orrery,
  riftfall,
  ringDamagePercent,
  riftWinds,
  timedDuel,
  bossCount,
  waveCount,
} from '../game/constants.js';
import {
  adminMode,
  bestTier,
  buildStats,
  activeGear,
  profile,
  best,
  branchOf,
  iconOf,
  lanes,
  openRegion,
  recordRun,
  setBest,
  spellName,
} from '../game/progression.js';

import { beginRun } from '../game/run.js';
import { startingRanks, learnedSpells, spellLimit, poolForHero, duelRanks } from '../game/upgrades.js';
import { resetCamera, setView, wideView } from '../render/camera.js';
import { changeQuality, quality } from '../render/graphics.js';
import { renderScene } from '../render/scene.js';
import { clock, updateHud } from './hud.js';
import { menu } from './lobby.js';
import { button, iconArt, spellClass, panel, setMode, storageNote, updateGearBadge } from './panels.js';
import { skillMenu } from './skill-tree.js';

function score(win = false) {
  if (game.region === finale) return win ? 10000 + Math.max(0, 10000 - Math.floor(game.time * 30)) : 0;
  return Math.floor(game.time) * 2 + game.kills * 10 + (win ? 1000 : 0);
}

function summary() {
  return (
    '<p>' +
    (game.tier ? difficulty(game.tier) + ' · ' : '') +
    clock(game.time) +
    ' &nbsp; · &nbsp; ' +
    game.kills +
    ' defeated &nbsp; · &nbsp; Level ' +
    game.player.level +
    '</p>'
  );
}

function spellSummary() {
  const learned = learnedSpells(game.player.spellRanks);
  const spells = learned.map((s) => ({
    name: s.name,
    icon: s.icon,
    style: spellClass(s.school),
    label: `${evolution(game.player, s.name)?.name ?? s.role} · ${game.player.spellRanks[s.name]}/${s.max}`,
  }));
  for (const lane of lanes) {
    const ult = lane[8];
    if (game.stats[ult])
      spells.push({
        name: spellName(ult),
        icon: iconOf(ult),
        style: 'school' + branchOf(ult),
        label: 'Ultimate',
      });
  }
  if (!spells.length) return '';
  return (
    `<div class="slotCount">Spells ${learned.length}/${spellLimit}</div><div class="spellList">` +
    spells
      .map(
        ({ name, icon, style, label }) =>
          `<div class="${style}">${iconArt(icon)}<span>${name}<small>${label}</small></span></div>`,
      )
      .join('') +
    '</div>'
  );
}

function pause() {
  if (mode === 'pause') {
    setMode('play');
    return;
  }
  if (mode !== 'play') return;
  showPause();
}

function endlessStatus() {
  const count = nextChest(game.bossesDown);
  const next = endlessRound(game.bossesDown).name;
  const reward = adminMode ? '' : ' · Legendary in ' + count + (count === 1 ? ' boss' : ' bosses');
  return `<p class="endlessPreview">${game.boss ? 'Fighting' : 'Next boss'} · ${next}<br>${game.bossesDown} ${game.bossesDown === 1 ? 'boss' : 'bosses'} defeated${reward}</p>`;
}

function confirmRetire() {
  panel(
    'pause',
    'End this run?',
    '<p>' +
      (adminMode ? 'This test run will end without saving.' : 'You keep your loot and wave record.') +
      ' You cannot resume this run.</p>' +
      button('Resume', 'go') +
      button('End Run', 'retire', true),
    'Endless · Wave ' + game.wave,
  );
  $('go').onclick = pause;
  $('retire').onclick = () => finish(false, true);
}

function showPause() {
  panel(
    'pause',
    adminMode ? 'Paused · Admin' : 'Paused',
    (adminMode ? '<p>Test run · Progress is not saved</p>' : '') +
      '<div class="pauseStage"><b>' +
      (game.endless ? 'Endless · Wave ' + game.wave + ' · ' : '') +
      (game.challenge ?? stages[game.region]).name +
      '</b>' +
      summary() +
      '</div>' +
      (game.boss?.rift
        ? `<p>Falling is fatal. Take a lit gate to escape. Staying on the island when a ring breaks costs at least ${ringDamagePercent}% of max HP, even through shields. The sixth break destroys the island. A miss on solid ground heals Nyra and gives you a fracture. Three fractures end the fight. ${riftWinds} Dash to ignore the wind. Sun repeats a cut. Jump the blue wave on Moon or when in range. At 70%, stand on gold until marked, then dodge. At 35%, escape twice if possible. On the last island, stay inside the breaking rings and defeat Nyra before the core falls.</p>`
        : game.orrery
          ? '<p>Jump the hands and avoid the red center. Be on green when Hour Lock ends or lose healing for up to 6s. A successful lock restores healing. At 70%, leave your pink trail before it burns. At 35%, dash on the cyan flash or Veyr heals up to 4,500 HP.</p>'
          : game.endless
            ? endlessStatus()
            : '') +
      '<div class="pauseBody"><div class="pauseControls">' +
      button('Resume', 'go') +
      '<div class="pauseActions">' +
      button('Spellbook', 'pauseBook', true) +
      button(wideView ? 'Shoulder View' : 'Wide View', 'camera', true) +
      button('Graphics · ' + quality, 'quality', true) +
      button(muted ? 'Unmute' : 'Mute', 'audioBtn', true) +
      button(game.endless ? 'End Run' : 'Main Menu', 'exit', true) +
      '</div>' +
      spellSummary() +
      '</div><section class="pauseStats"><h3>Damage &amp; healing</h3>' +
      damageReport(game) +
      '</section></div>',
  );
  $('panel').classList.add('pauseMenu');
  $('quality').onclick = () => {
    changeQuality();
    renderScene(game);
    $('quality').textContent = 'Graphics · ' + quality;
  };
  $('camera').onclick = () => {
    switchView();
    $('camera').textContent = wideView ? 'Shoulder View' : 'Wide View';
  };
  $('go').onclick = pause;
  $('pauseBook').onclick = () => openSpellbook(showPause, game);
  $('exit').onclick = game.endless ? confirmRetire : menu;
  $('audioBtn').onclick = () => {
    $('sound').click();
    $('audioBtn').textContent = muted ? 'Unmute' : 'Mute';
  };
}

function ascensionBanner(title, detail) {
  return `<div class="ascensionBanner" role="status"><strong>${title}</strong>${detail}</div>`;
}

function finish(win, retired = false) {
  const n = game.endless ? 0 : score(win),
    record = !game.challenge && !game.endless && !adminMode && n > best;
  if (record) {
    setBest(n);
  }
  playTone(win ? 330 : 190, win ? 1100 : 45, 0.85, 0.1, 'triangle');
  const vaultOpen = openRegion(finale);
  const wasOpen = openRegion(game.region + 1);
  const previousBest = bestTier(game.region);
  const riftWasOpen = openRegion(riftfall);
  const previousWave = profile.bestWave[profile.classId] || 0;
  const first = recordRun(win, n),
    region = game.challenge ?? stages[game.region],
    id = game.challenge?.id ?? (game.endless ? endless : game.region);
  const reward = game.earned
    ? '<p class="points">✦ +' +
      game.earned +
      ' skill point' +
      (game.earned === 1 ? '' : 's') +
      ' this run</p>'
    : '';
  const unlocked =
    game.challenge || game.endless
      ? null
      : !vaultOpen && openRegion(finale)
        ? finale
        : first && !wasOpen && openRegion(id + 1)
          ? id + 1
          : null;
  let banner = '';
  if (game.challenge) {
    if (first)
      banner = ascensionBanner(
        'New best · ' + game.time.toFixed(1) + 's',
        id === riftfall
          ? 'Nyra defeated · Three Legendary drops'
          : !riftWasOpen
            ? 'Riftfall unlocked · Find Nyra under Challenges'
            : 'Veyr defeated · Two Legendary drops',
      );
  } else if (game.endless) {
    if (first)
      banner = ascensionBanner(
        'New best · Wave ' + game.wave,
        previousWave ? 'Previous best · Wave ' + previousWave : 'First Endless run with this class',
      );
  } else if (first && id === finale) {
    banner = ascensionBanner(
      'Ascension, the Orrery and Endless unlocked',
      'Find Veyr and Endless under Challenges. Choose Ascension above a stage name.',
    );
  } else if (bestTier(id) > previousBest) {
    banner =
      game.tier === lastTier
        ? ascensionBanner('Ascension mastered', `All ${lastTier} tiers cleared in ${region.name}.`)
        : ascensionBanner(
            difficulty(game.tier + 1) + ' unlocked',
            `Select the new tier above ${region.name} in the Atlas.`,
          );
  }
  const unlock = unlocked != null ? '<p><b>' + stages[unlocked].name + ' unlocked!</b></p>' : '';
  // Opening the backpack and returning must not grant rewards a second time.
  function showResult() {
    const cause =
      game.player.fall?.cause ?? (game.boss?.rift?.pulse?.lethal ? 'Killed by the ring shock' : '');
    const progress = game.endless
      ? `Endless · Wave ${game.wave} · ${region.name}`
      : id === finale || game.challenge
        ? region.name +
          ' · ' +
          region.bosses[0] +
          (win
            ? ''
            : ' · ' + (game.boss ? Math.ceil((game.boss.hp / game.boss.max) * 100) : 0) + '% HP left')
        : region.name +
          ' · ' +
          game.bossesDown +
          ' / ' +
          bossCount +
          ' bosses' +
          (win ? '' : ' · Wave ' + game.wave + ' / ' + waveCount);
    panel(
      'end',
      retired ? 'Run Ended' : win ? 'Victory' : 'Defeat',
      banner +
        '<div class="over">' +
        progress +
        (cause ? '<br><b>' + cause + '</b>' : '') +
        '</div>' +
        summary() +
        (game.endless
          ? `<p><b>${game.bossesDown} ${game.bossesDown === 1 ? 'boss' : 'bosses'} defeated</b>${adminMode ? '' : ' · Best wave ' + profile.bestWave[profile.classId]}</p>`
          : game.challenge
            ? win
              ? ''
              : '<p>Phase ' +
                (game.boss?.phase ?? 3) +
                ' / 3' +
                (game.boss?.rift ? ' · ' + game.boss.rift.fractures + '/3 fractures' : '') +
                '</p>'
            : '<p><b>' +
              n +
              ' points</b>' +
              (record ? ' &nbsp; · &nbsp; New high score!' : '') +
              '</p>') +
        reward +
        unlock +
        (game.endless
          ? damageReport(game) + runLoot(game.loot)
          : runLoot(game.loot) + damageReport(game)) +
        storageNote() +
        '<div class="reportActions">' +
        button(win ? 'Atlas' : 'Play Again', 'retry') +
        button('Gear', 'gearEnd', true) +
        button('Skill Tree', 'treeEnd', true) +
        (win ? '' : button('Atlas', 'exit', true)) +
        '</div>',
    );
    $('panel').classList.add('report', retired ? 'retired' : win ? 'victory' : 'defeat');
    $('retry').onclick = win ? menu : () => startRun(id);
    updateGearBadge($('gearEnd'));
    $('gearEnd').onclick = () => equipment(showResult, null, 'Results');
    $('panel')
      .querySelectorAll('[data-loot]')
      .forEach((btn) => (btn.onclick = () => equipment(showResult, btn.dataset.loot, 'Results')));
    $('treeEnd').onclick = () => skillMenu();
    if (!win) $('exit').onclick = menu;
  }
  showResult();
}

const lastPicks = {};
function prepareDuel(id = finale) {
  const stage = timedDuel(id);
  const keeper = id === orrery;
  const tier = chosenTier(id);
  const upgrades = poolForHero(profile.hero);
  const { stats, soul, ranger, vanguard } = buildStats();
  const powers = equippedPowers(activeGear(), !!soul);
  const starting = startingRanks(stats, profile.hero);
  const ranks = duelRanks(stats, lastPicks[profile.hero], profile.hero);
  const selected = new Set(learnedSpells(ranks).map((s) => s.name));
  panel(
    'duel',
    id === riftfall ? 'Nyra, the Gateweaver' : keeper ? 'Veyr, Keeper of Hours' : 'Prism Titan',
    (id === riftfall
      ? `<div class="duelGuide"><span>Dodge red cuts</span><span>Jump every other round</span><span>70% · Bait the mark</span><span>35% · Escape twice</span></div>
    <p>Level 18 · Choose five max-rank spells. ${riftWinds}</p><p>Falls are fatal. Take a lit gate or lose at least ${ringDamagePercent}% of max HP when the ring breaks. The sixth break destroys the island.</p><p>Stand on gold until marked, then dodge to break the ward. Three fractures end the run. On the last island, move inward. Each ring still hurts. Defeat Nyra before the core shatters.</p>`
      : keeper
        ? `<div class="duelGuide"><span>Jump the hands</span><span>Stand on green</span><span>70% · Leave your trail</span><span>35% · Dash on cyan</span></div>
    <p>Level 18 · Choose five max-rank spells. Starting spells stay equipped.</p><p>Miss the green ring and healing stops for up to 6s. Miss the cyan flash and Veyr heals.</p>`
        : `
    <div class="duelGuide"><span>Jump fire rings</span><span>Sidestep charges</span><span>Gather seeds</span><span>Shelter in blue</span></div>
    <p>Level 18 · Choose five max-rank spells. Starting spells stay equipped.</p><p>65% · Dodge fireballs for 15s &nbsp; 30% · Kill both healing wardens</p>`) +
      `
    <div id="duelSpells">${upgrades
      .map(
        (
          s,
          i,
        ) => `<button data-spell="${i}" class="${spellClass(s.school)}" ${starting[s.name] ? 'disabled' : ''}>
      ${iconArt(s.icon)}<span>${s.name}<small>${s.signature || ((ranger || vanguard) && starting[s.name]) ? 'Talent' : starting[s.name] ? 'Pact' : s.role}</small></span><i></i></button>`,
      )
      .join('')}</div>
    <p id="duelTip" aria-live="polite"></p>
    <div class="duelActions">${button('Atlas', 'back', true)}${button('Fight', 'duelStart')}</div>`,
    stage ? stage.name + ' · ' + stage.difficulty : 'Skyvault · ' + (tier ? difficulty(tier) : 'Mythic'),
  );
  $('panel').classList.add('duel');
  const buttons = $('duelSpells').querySelectorAll('button');
  function refresh(message) {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(selected.has(upgrades[i].name))));
    $('duelTip').textContent = message;
    $('duelStart').disabled = selected.size !== spellLimit;
    $('duelStart').textContent =
      selected.size === spellLimit ? 'Evolve spells ›' : selected.size + ' / ' + spellLimit + ' spells';
  }
  refresh(
    adminMode
      ? 'Admin test · No rewards'
      : id === riftfall
        ? 'Three guaranteed Legendaries · Missing slots first.'
        : keeper
          ? 'Two guaranteed Legendaries · Missing slots first.'
          : `Guaranteed Legendary + a bonus Epic with a ${+(titanChance(tier) * 100).toFixed(1)}% chance to upgrade to Legendary.`,
  );
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        const s = upgrades[i];
        if (selected.has(s.name)) selected.delete(s.name);
        else if (selected.size < spellLimit) selected.add(s.name);
        else return refresh('Remove a selected spell first to make space.');
        refresh(
          graveMagic[s.name]
            ? graveMagic[s.name].describe(
                evolved({}, s.name, graveValues(s.name, s.max, soul), powers, s.max),
              )
            : s.describe(s.max, ranger || vanguard, powers),
        );
      }),
  );
  $('back').onclick = menu;
  $('duelStart').onclick = () => {
    lastPicks[profile.hero] = [...selected];
    const spells = upgrades.filter((s) => selected.has(s.name));
    duelEvolutions(
      spells,
      () => prepareDuel(id),
      (picks) => startRun(id, lastPicks[profile.hero], picks),
      stage,
    );
  };
}

function startRun(region = 0, selection, picks) {
  if (!openRegion(region)) return;
  const duel = region === finale || timedDuel(region);
  if (duel && !selection) return prepareDuel(region);

  resetCamera(duel);
  enableAudio();
  playTone(250, 780, 0.39, 0.066);
  setMode('play');
  beginRun(region, selection, chosenTier(region));
  if (picks)
    for (const spell of learnedSpells(game.player.spellRanks))
      evolve(game.player, spell, picks[spell.name]);
  hint(
    region === riftfall
      ? 'Nyra · Watch your footing'
      : region === orrery
        ? 'Veyr · Jump the gold hands'
        : region === endless
          ? 'Endless · Boss every two waves'
          : region === finale
            ? 'Prism Titan · Jump the fire rings'
            : touch
              ? 'Left side to move · Right side to look'
              : 'WASD to move · Space to jump · Shift to dash',
    4,
  );
  updateHud();
  renderScene(game);
}

function switchView() {
  setView(!wideView, mode === 'pause');
  try {
    localStorage.solvaktView = wideView ? 'wide' : 'shoulder';
  } catch {}
  if (mode === 'play') hint(wideView ? 'Wide view' : 'Shoulder view', 1.25);
  else if (mode === 'pause') renderScene(game);
}

export { finish, pause, startRun, switchView };
