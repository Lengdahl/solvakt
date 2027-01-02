import { amberHP } from '../game/vanguard.js';
import { riftCue, islands, fractureLimit } from '../game/riftfall.js';
import { keeperCue } from '../game/keeper.js';
import { adminMode } from '../game/progression.js';
import { $ } from '../core/dom.js';
import { flightDuration, healingPerWarden } from '../game/titan.js';
import { objectiveCue } from '../game/boss-objectives.js';
import { nextChest } from '../game/endless.js';
import { bossCount, waveCount, finale, wavesPerBoss, waveSeconds } from '../game/constants.js';
import { updateActionBar } from './action-bar.js';
import { clamp } from '../core/math.js';
import { game } from '../core/session.js';

function clock(t) {
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t) % 60).padStart(2, '0');
}

function ui(id, s) {
  let el = $(id);
  if (el.textContent !== String(s)) el.textContent = s;
}

function bar(id, n) {
  $(id).style.width = clamp(100 * n, 0, 100) + '%';
}

function updateHud() {
  let player = game.player;
  ui('level', (game.tier ? 'A' + game.tier + ' · Lv ' : 'Level ') + player.level);
  const healing = $('life').dataset;
  const blocked = Math.ceil((game.boss?.healLockUntil ?? 0) - game.time);
  if (blocked > 0) {
    const label = 'No healing · ' + blocked + 's';
    if (healing.lock !== label) healing.lock = label;
  } else if (healing.lock) delete healing.lock;
  ui('health', player.hp + ' / ' + player.max);
  bar('hp', player.hp / player.max);
  const amber = game.vanguard ? Math.min(player.max - player.hp, amberHP(game)) : 0;
  bar('rally', amber / player.max);
  $('nova').classList.toggle('guarding', !!game.vanguard && player.guardUntil > game.time);
  $('xp').parentElement.hidden = game.region === finale;
  bar('xp', player.xp / player.need);
  ui('timer', clock(game.time));
  const flight = game.boss?.flight;
  const wardens = game.boss?.wardens;
  const trial = game.boss?.trial;
  const wave =
    game.boss && game.challenge
      ? 'Phase ' + game.boss.phase + ' / 3'
      : game.endless
        ? (game.boss ? 'Boss ' + (game.bossesDown + 1) : 'Wave ' + game.wave) + ' · ∞'
        : game.region === finale
          ? 'Skyvault'
          : game.boss
            ? 'Boss ' + (game.bossesDown + 1) + ' / ' + bossCount
            : 'Wave ' + game.wave + ' / ' + waveCount;
  ui(
    'wave',
    flight
      ? 'Skyfire'
      : wardens
        ? 'Shielded'
        : game.boss?.exposed > 0
          ? 'Staggered'
          : game.boss?.enraged > 0
            ? 'Enraged'
            : wave,
  );
  const next = $('nextBoss');
  next.hidden = !game.endless || !!game.boss;
  if (!next.hidden) {
    const seconds = Math.ceil(
      (wavesPerBoss - ((game.wave - 1) % wavesPerBoss)) * waveSeconds - game.waveTime,
    );
    const chest = !adminMode && nextChest(game.bossesDown) === 1;
    next.classList.toggle('guaranteed', chest);
    ui('nextBoss', (chest ? '✦ Boss' : 'Boss') + ' in ' + seconds + 's');
  }
  const rift = game.boss?.rift;
  $('right').classList.toggle('fractures', !!rift);
  ui('kills', rift ? 'Fractures\n' + rift.fractures + '/' + fractureLimit : game.kills);
  $('boss').hidden = !game.boss;
  if (game.boss) {
    ui(
      'bossName',
      game.boss.name +
        (rift ? ' · ' + islands[rift.island].name : '') +
        (game.boss.echo?.hp > 0 ? ' + ' + game.boss.echo.name : '') +
        (game.boss.titan || game.challenge
          ? ' · ' + Math.ceil((100 * game.boss.hp) / game.boss.max) + '%'
          : ''),
    );
    bar('bossHP', game.boss.hp / game.boss.max);
  }
  const bossBar = $('bossHP').parentElement;
  bossBar.classList.toggle('skyfireAhead', game.boss?.stage === 0);
  bossBar.classList.toggle('wardensAhead', game.boss?.stage < 2);
  bossBar.classList.toggle(
    'protectedTitan',
    !!wardens || (!!game.boss?.rift?.sealed && !game.boss.exposed),
  );
  bossBar.classList.toggle('inkAhead', game.boss?.phase === 1 && !!game.challenge);
  bossBar.classList.toggle('midnightAhead', game.boss?.phase < 3 && !!game.challenge);
  if (game.boss && game.challenge) {
    const hint = $('hint');
    const [title, action, color, progress] = game.boss.rift ? riftCue(game.boss) : keeperCue(game.boss);
    hint.hidden = false;
    hint.classList.add('casting');
    if (hint.dataset.objective !== title) hint.dataset.objective = title;
    ui('hint', action);
    hint.style.setProperty('--cast-color', color);
    hint.style.setProperty('--cast-progress', clamp(progress, 0, 1));
    updateActionBar(game);
    return;
  }
  if (flight || wardens) {
    const hint = $('hint');
    hint.hidden = false;
    hint.classList.add('casting');
    if (flight) {
      hint.dataset.objective = 'Skyfire · ' + Math.ceil(flightDuration - flight.time) + 's';
      ui('hint', 'Dodge the fireballs');
      hint.style.setProperty('--cast-color', '#ff9356');
      hint.style.setProperty('--cast-progress', 1 - flight.time / flightDuration);
    } else {
      const attack = wardens
        .map((w) => w.cast)
        .filter((c) => c && c.time < c.end)
        .map((c) => c.cue);
      hint.dataset.objective = 'Immune · +' + healingPerWarden * wardens.length + ' HP/s';
      ui(
        'hint',
        attack.join(' · ') || (wardens.length === 2 ? 'Kill both wardens' : 'Kill ' + wardens[0].name),
      );
      hint.style.setProperty('--cast-color', '#7affbd');
      hint.style.setProperty('--cast-progress', wardens.reduce((s, w) => s + w.hp / w.max, 0) / 2);
    }
    updateActionBar(game);
    return;
  }
  const cast = game.boss?.cast;
  const active = cast && cast.time <= cast.end;
  ui('hint', trial ? objectiveCue(trial) : active ? cast.name + ' · ' + cast.cue : game.hintText);
  $('hint').hidden = !trial && !active && game.hint <= 0;
  const hint = $('hint');
  if (trial) {
    const title = trial.name + (trial.kind === 'rage' ? '' : ' · Guarded −65%');
    if (hint.dataset.objective !== title) hint.dataset.objective = title;
    hint.style.setProperty('--cast-color', trial.color);
    hint.style.setProperty('--cast-progress', Math.max(0, 1 - trial.time / trial.duration));
  } else if (active) {
    hint.style.setProperty('--cast-color', cast.color);
    let progress = cast.time / cast.zones[0].at;
    if (game.boss.titan && cast.zones[0].from != null) {
      // Count down to each ring reaching the mage, including travel time.
      const distance = Math.hypot(player.x - game.boss.x, player.z - game.boss.z);
      let previous = 0;
      for (const ring of cast.zones) {
        const impact =
          ring.at + (Math.max(0, distance - ring.from) * ring.duration) / (ring.to - ring.from);
        progress = (cast.time - previous) / (impact - previous);
        if (cast.time < impact) break;
        previous = impact;
      }
    }
    hint.style.setProperty('--cast-progress', Math.min(1, progress));
  }
  if (!trial && hint.dataset.objective) delete hint.dataset.objective;
  hint.classList.toggle('casting', !!(trial || active));
  updateActionBar(game);
}

export { clock, updateHud };
