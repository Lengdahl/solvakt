import { endless } from '../game/endless.js';
import { tierMenu, chosenTier, lockedAscension, showAscensionGuide } from './ascension.js';
import { heroes } from '../game/classes.js';
import { $ } from '../core/dom.js';
import { rand, sin } from '../core/math.js';
import { mode, setRun } from '../core/session.js';
import {
  stages,
  regions,
  finale,
  orrery,
  orreryStage,
  riftfall,
  riftStage,
  ringDamagePercent,
  riftWinds,
  timedDuel,
  waveCount,
} from '../game/constants.js';
import {
  adminMode,
  ascended,
  unlockedTier,
  pendingTier,
  bestTier,
  activeGear,
  freePoints,
  openRegion,
  profile,
  saveProgress,
} from '../game/progression.js';
import { H, W, circ, ctx, glow } from '../render/viewport.js';
import { button, panel, setMode, updateGearBadge } from './panels.js';

// Previewing a locked destination never changes the last playable selection.
let previewMap = profile.map;

const symbolFor = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const groupFor = (i) => (timedDuel(i) || i === endless || i === finale ? 'challenges' : 'islands');
const destinations = {
  ...stages,
  [orrery]: orreryStage,
  [riftfall]: riftStage,
  [endless]: {
    name: 'Endless',
    art: 'eclipse',
    difficulty: 'Survival',
    info: 'Keep your spells as the islands shift. Face a boss every two waves. Every third boss drops a Legendary.',
  },
};
const lastPreview = { islands: 0, challenges: finale };

function stageStats(i) {
  if (adminMode) {
    const worn = activeGear().worn;
    return `<div class="mapStats testStatus">${profile.classId === 'vanguard' ? 'Vanguard · ' : ''}Admin · ${worn.filter(Boolean).length} / ${worn.length} Legendary
      <button id="leaveTest">Exit Admin</button></div>`;
  }
  const stage = timedDuel(i);
  if (stage) {
    const time = profile[stage.bestKey][profile.classId];
    return `<div class="mapStats">
      <div>${symbolFor('oni')}<span><small>Final boss</small>${stage.bosses[0]}</span></div>
      <div>${symbolFor('cup')}<span><small>${heroes[profile.hero].name} best</small>${time ? time.toFixed(1) + 's' : '—'}</span></div>
    </div>`;
  }
  if (i === endless) {
    const wave = profile.bestWave[profile.classId];
    return `<div class="mapStats">
      <div>${symbolFor('cup')}<span><small>${heroes[profile.hero].name} best</small>${wave ? 'Wave ' + wave : '—'}</span></div>
      <div>${symbolFor('oni')}<span><small>Boss loot</small>Epic or better</span></div>
    </div>`;
  }
  const score = profile.scores[i];
  return `<div class="mapStats">
    <div>${symbolFor('oni')}<span><small>Final boss</small>${stages[i].bosses.at(-1)}</span></div>
    <div>${symbolFor('cup')}<span><small>Best score</small>${score ? score.toLocaleString('en-US') : '—'}</span></div>
  </div>`;
}

function showMap(i, remember = false) {
  if (!destinations[i] || mode !== 'menu') return;
  const r = destinations[i],
    locked = !openRegion(i);
  previewMap = i;
  lastPreview[groupFor(i)] = i;
  if (remember && !locked && profile.map !== i) {
    profile.map = i;
    saveProgress();
  }

  for (const card of $('mapList').children) {
    card.setAttribute('aria-pressed', String(card.id === 'region' + i));
  }
  $('region' + i).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('scenery').className = r.art || 'shrine';
  const tier = chosenTier(i);
  const canAscend = unlockedTier(i) > 0;
  const showLock = i !== endless && !timedDuel(i) && !canAscend;
  const pending = pendingTier(i);
  const selector = canAscend
    ? `<button id="ascend" aria-label="Choose Ascension difficulty${pending ? ' · Ascension ' + pending + ' unlocked' : ''}">✦ ${tier ? 'Ascension ' + tier : 'Ascension'} ▾${pending ? '<span class="tierNew">New</span>' : ''}</button>`
    : r.difficulty
      ? `<span>${r.difficulty}</span>`
      : '';
  const format = timedDuel(i)
    ? 'Three phases'
    : i === endless
      ? 'Scaling waves'
      : i === finale
        ? 'Boss duel'
        : `${waveCount} waves · ${r.bosses.length} bosses`;
  const labels = [showLock && lockedAscension(), selector, format].filter(Boolean);
  $('mapDetails').innerHTML = `
    <div class="eyebrow">${labels.join('<i></i>')}</div>
    <h2>${r.name}</h2><p>${r.info}${i === finale && !ascended() ? ' Unlock Ascension, the Orrery and Endless.' : ''}</p>${stageStats(i)}`;
  if (canAscend) $('ascend').onclick = () => tierMenu(i, menu);
  if (showLock) $('ascendInfo').onclick = showAscensionGuide;
  if (adminMode) {
    $('leaveTest').onclick = () => {
      const url = new URL(location.href);
      url.searchParams.delete('admin');
      url.searchParams.delete('class');
      location.replace(url.href);
    };
  }
  const requirement = !locked
    ? ''
    : i === riftfall
      ? 'Defeat Veyr in the Orrery first.'
      : i === endless || i === orrery
        ? 'Defeat the Prism Titan in Skyvault first.'
        : i === finale
          ? 'Clear all islands first.'
          : 'Clear ' + stages[i - 1].name + ' first.';
  const label = locked
    ? 'Locked'
    : (adminMode ? 'Start Test' : 'Start Run') + (tier ? ' · A' + tier : '');
  $('start').disabled = locked;
  $('start').innerHTML = symbolFor(locked ? 'lockIcon' : 'playIcon') + '<span>' + label + '</span>';
  $('start').setAttribute('aria-label', locked ? 'Locked. ' + requirement : label + ' in ' + r.name);
  $('requirement').textContent = requirement;
  $('requirement').hidden = !locked;
}

function stageCard(i, indices) {
  const r = destinations[i],
    locked = !openRegion(i),
    cleared = timedDuel(i) ? Object.values(profile[r.bestKey]).some(Boolean) : profile.clears[i];
  const status = locked ? 'Locked' : cleared ? 'Cleared' : 'Unlocked';
  const best = bestTier(i);
  const subtitle = best ? 'Ascension ' + best + ' cleared' : r.difficulty;
  const card = document.createElement('button');
  card.id = 'region' + i;
  card.className = 'destination ' + (r.art || 'shrine') + (locked ? ' closed' : '');
  card.setAttribute('aria-label', [r.name, status, subtitle].filter(Boolean).join(', '));
  card.innerHTML = `<span class="thumbnail"></span>
    <span class="caption">${r.name}${subtitle ? '<small>' + subtitle + '</small>' : ''}</span>
    ${locked ? symbolFor('lockIcon') : cleared ? symbolFor('cup') : ''}`;
  card.onclick = () => showMap(i, true);
  card.onkeydown = (e) => {
    const n = indices.length,
      j = indices.indexOf(i);
    const next = { ArrowLeft: (j + n - 1) % n, ArrowRight: (j + 1) % n, Home: 0, End: n - 1 }[e.key];
    if (next == null) return;
    e.preventDefault();
    const k = indices[next];
    $('region' + k).focus({ preventScroll: true });
    showMap(k, true);
  };
  return card;
}

function showGroup(group, remember = false) {
  const indices =
    group === 'challenges' ? [finale, orrery, riftfall, endless] : regions.map((_, i) => i);
  for (const button of $('stageGroups').children) {
    button.setAttribute('aria-pressed', String(button.id === group));
  }
  const count = indices.filter((i) => openRegion(i)).length;
  $('unlocked').textContent = adminMode
    ? 'Test only · No progress saved'
    : group === 'challenges' && count === 0
      ? regions.filter((_, i) => profile.clears[i]).length + ' / ' + regions.length + ' islands cleared'
      : count + ' / ' + indices.length + ' unlocked';
  $('mapList').replaceChildren(...indices.map((i) => stageCard(i, indices)));
  showMap(lastPreview[group], remember);
}

function refreshLobby() {
  const hero = heroes[profile.hero];
  $('className').textContent = hero.name;
  $('heroLabel').textContent = adminMode ? 'Admin test' : hero.name;
  $('mage').setAttribute('aria-label', 'Classes · ' + hero.name);
  updateGearBadge($('gear'));
  updateBadge();
  lastPreview[groupFor(previewMap)] = previewMap;
  showGroup(groupFor(previewMap));
}

function bindStagePicker() {
  for (const button of $('stageGroups').children) {
    button.onclick = () => {
      if (groupFor(previewMap) !== button.id) showGroup(button.id, true);
    };
  }
  const list = $('mapList');
  list.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || event.shiftKey || event.deltaX || list.scrollWidth <= list.clientWidth)
        return;
      event.preventDefault();
      list.scrollLeft += event.deltaY * (event.deltaMode ? 30 : 1);
    },
    { passive: false },
  );
}

const sparks = Array.from({ length: 95 }, () => [rand(), rand(), rand(), rand()]);

function menuFrame(t) {
  ctx.clearRect(0, 0, W, H);
  for (let [x, y, a, b] of sparks) {
    let X = ((x + 0.02 * sin(a * 7 + t * 0.42) - 0.01 * t + Math.ceil(0.01 * t) + 1) % 1) * W,
      Y = ((y - (0.013 + b * 0.028) * t + Math.ceil(0.05 * t)) % 1) * H;
    let r = (1 + sin(t * 1.4 + a * 88)) * (0.3 + b * 0.75);
    glow(
      ctx,
      X,
      Y,
      r * 5 + 0.05,
      previewMap === endless ? '#cb81ff' : previewMap === 1 ? '#73dbff' : '#ff8923',
      0.48,
    );
    circ(ctx, X, Y, r, previewMap === endless ? '#ffe3ff' : previewMap === 1 ? '#bcedff' : '#ffd57b');
  }
}

function updateBadge() {
  $('balance').textContent = freePoints();
  $('balance').hidden = freePoints() === 0;
}

function menu() {
  setRun(null);
  setMode('menu');
  refreshLobby();
}

function showHelp() {
  const necro = profile.classId === 'necromancer';
  const ranger = profile.classId === 'ranger';
  const vanguard = profile.classId === 'vanguard';
  const basics = vanguard
    ? 'Onslaught strengthens your combo, Bulwark rewards timed blocks and Pursuit improves mobility and throws. After a direct hit, 40% of your lost HP turns amber for 4s. Each damaging sword swing recovers up to 4 amber HP, even against a crowd. Healing gear speeds recovery.'
    : ranger
      ? 'Skystring sharpens your bow, Wildbond guides your wolf and falcon, and Thorncraft improves traps and poison. Combine talents from all three paths.'
      : necro
        ? 'Learn Raise Dead for Grave Guard and Soul Pyre or Hexcraft for Withering Hex and Blood Moon. Spend points in Soulcraft with either path. Refund your path to switch. Defeat bosses to collect Hollow King equipment.'
        : 'Spend your points in Arcana, Vitality and Finesse. Pair Glacial Lance with a freeze for extra damage.';
  const gearHelp = adminMode
    ? 'Admin mode gives you a temporary Legendary set. Choose a preset or swap individual pieces in Gear. Test runs skip boss loot, skill point rewards, unlocks and records. Select Exit Admin on the atlas to return to your save.'
    : '<b>Gear</b> is saved after every island boss, even on a lost run. Equip items after the round or from the atlas. Select a slot to find its bosses. Later islands and final bosses have better loot odds. Each named Legendary has the same stats and power on every stage.';
  panel(
    'help',
    heroes[profile.hero].name,
    '<div class="guide"><p><b>Classes</b> lets you switch freely between runs. ' +
      basics +
      ' Each class keeps its outfit and talents. Earned points and stage progress carry over.</p><p>On each island, survive six 30-second waves. A boss arrives after every pair. The first two victories grant a level and restore 22 HP before healing bonuses. Defeat all three to unlock the next island. Clear all four islands to unlock Skyvault under Challenges. Choose five max-rank spells and defeat the Prism Titan for a guaranteed Legendary and a bonus Epic or Legendary. At two-thirds health each island boss starts a timed challenge. The Titan charges down a pink lane between elemental attacks. Sidestep or dash out of its path. Below half health, expect faster charges, three fire rings, three seeds and a smaller frost shelter. At 65% HP he flies and fires for 15 seconds. At 30%, kill the two wardens to break his shield. Each heals him for 216 HP per second. Leave the green cross and jump the blue wave. Follow the prompt and the bright markers on your radar. Success staggers the boss for 3 seconds and increases your damage by 35%. ' +
      (vanguard
        ? 'Cut toward the nearest enemy or automatically throw your shield when outside melee range. Blade and shield hits use the weapon’s element. '
        : 'Your basic attack automatically targets the strongest enemy in range, even behind you. ') +
      (vanguard
        ? ''
        : ranger
          ? 'Your longbow determines your arrow damage type. Nature boosts Duskfang and poison. Fire boosts Sunfalcon.'
          : necro
            ? 'Soul Bolt deals Shadow damage unless you equip a Fire scythe. Shadow powers skeletons, bone spells, curses and Death Chain. Fire powers Soul Pyre, Funeral Flame and Blood Moon. Legion gear adds Minion Power to both summons.'
            : 'Fire, Frost and Nature weapons make bolts use the matching damage bonus.') +
      ' Single-target spells prioritize bosses.</p><p><b>Move</b> with WASD. Drag the mouse or use the left and right arrow keys to turn. Scroll to zoom. Press <b>C</b> or open the pause menu to switch between shoulder and wide views. On mobile, drag on the left half to move and the right half to look around.</p><p><b>' +
      (vanguard
        ? 'Counterguard (Q)</b> reduces the next direct hit by 75% within 0.75s and bashes nearby foes. Ground hazards and failed objectives bypass Counterguard and Rally.'
        : ranger
          ? 'Briarburst (Q)</b> roots enemies and marks them for bonus damage. Move close to a boss before using it.'
          : necro
            ? 'Grave Chill (Q)</b> sends nearby enemies fleeing and marks them for 15% extra damage for 3 seconds. Bosses and wardens take the extra damage but resist fear.'
            : 'Winter Bell (Q)</b> freezes nearby enemies.') +
      ' <b>Veilstep (Shift)</b> damages enemies as you dash through them. <b>Jump (Space)</b> to clear a shockwave or ground eruption. You can steer, cast and dash in midair. On mobile, tap the action buttons.</p><p>Hover over a spell on the bottom bar to see its damage and bonuses. On a touchscreen, tap an automatic spell to inspect it. The numbers count down in seconds.</p><p>Choose up to <b>five spells</b> per run. Starting spells from talents count toward the five. At level-up, tap <b>Reroll</b> or press R to replace the offered choices. You get two rerolls per run. Once your slots are full, level up the spells you chose. Basic attacks, controls, passives and ultimates are separate. Gear and talents improve your basic attack between runs.</p><p>In the <b>Skill Tree</b>, select a talent and press Learn. Follow the links to unlock starting spells, choose one specialization per branch and spend 5 points in a branch to reach its ultimate. Spend one more point below an ultimate to choose one of two upgrades. Spend up to 18 points. Refunds are free.</p><p><b>Collect blue crystals</b> for experience and green ones for health. Red dots on the radar mark enemies. Watch for warning arrows and dodge marked attacks.</p><p>' +
      gearHelp +
      '</p><p><b>Evolutions</b> let you choose one of two paths when a spell reaches max rank. In boss duels, pick them before the fight. Read both paths in the Spellbook. Each Legendary item grants an extra power while equipped.</p><p><b>The Orrery</b> opens after Skyvault. Jump the gold hands and avoid the red center. Stand in the green ring when Hour Lock ends. A miss deals damage and stops healing for 6s or until you make the next lock. At 70% HP Veyr traces your steps in pink. Leave the trail before it burns. At 35%, he stops time. Dash within half a second of the cyan flash to reflect Midnight. If you miss, Veyr recovers up to 4,500 HP. Win two Legendaries and try to beat your best time for each class.</p><p><b>Riftfall</b> opens for all classes after defeating Veyr. Falling off an edge kills you, even during a dash. If you jump past the edge, steer back before landing. Take any lit gate. If you stay when a ring breaks, you lose at least ' +
      ringDamagePercent +
      '% of max HP, even through shields, jumps and dashes. After five rings, the next break destroys the entire island and removes all gates leading to it. Missing a gate on solid ground heals Nyra and causes a fracture. Three fractures end the fight.</p><p>Watch the wind arrow below the radar. ' +
      riftWinds +
      ' Wind affects jumps, but you can dash through it. Sun repeats a cut. Jump the blue wave every other round or back out of range. On Moon it reaches the entire island. At 70%, stand on the gold anchor until marked, then dodge the blast. At 35%, escape twice while a second crossing is possible. On the last island, move inside each breaking ring. The shock still hits you. Defeat Nyra before the last core shatters. Win three Legendaries.</p><p><b>Endless</b> unlocks for all classes when the Prism Titan falls. Choose Challenges → Endless. Survive two waves, beat a boss and carry your build to the next island. Each boss drops Epic or better gear. Every third boss guarantees a Legendary and favors missing pieces. After all five spells reach max rank, spend level-ups on Spell Mastery for up to +50% cast speed per spell. Pause and choose End Run to keep your loot and record your wave. Each class keeps its own best wave.</p><p><b>Ascension</b> opens on islands and Skyvault after defeating the Prism Titan. Use the Ascension button above the stage name to preview tiers and loot chances. All classes share the five Ascension tiers on each stage. Switch classes and continue from the highest tier you unlocked. Move closer to the boss you want to target when two guardians attack. Each class earns its own Legendary chest the first time it beats tiers 2, 3, 4 and 5 on each stage. You can skip earlier tiers and return for their chests later.' +
      '</p></div>' +
      button('Back', 'back'),
    'How to Play',
  );
  $('back').onclick = menu;
}

function bindLobby() {
  bindStagePicker();
  if (adminMode) {
    document.title = 'Admin · ' + document.title;
  }
  if (!document.fullscreenEnabled) $('full').hidden = true;
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $('full').hidden = true;
    }
  };
  document.onfullscreenchange = () => {
    $('full').ariaLabel = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
  };
  $('help').onclick = showHelp;
  refreshLobby();
}

export { bindLobby, menu, menuFrame, previewMap };
