import { heroes, graveMagic } from '../game/classes.js';
import { enableAudio, playTone } from '../core/audio.js';
import { gearStats, staffAttack } from '../game/gear.js';
import { $ } from '../core/dom.js';
import { mode } from '../core/session.js';
import {
  adminMode,
  available,
  best,
  branchOf,
  dependent,
  freePoints,
  iconOf,
  invested,
  lanes,
  links,
  parents,
  paths,
  profile,
  rankCap,
  refund,
  rival,
  saveProgress,
  slotOf,
  spellIds,
  spellName,
  spend,
  talents,
} from '../game/progression.js';

import { menu } from './lobby.js';
import { button, iconArt, panel, storageNote } from './panels.js';

const rows = [[50], [29, 71], [17, 50, 83], [29, 71], [50], [29, 71]];
const spots = rows.flatMap((xs, row) => xs.map((x) => [x, (100 * (row + 0.5)) / rows.length]));
const choiceLabels = [6, 9].map((k) => `<div class="or" style="top:${spots[k][1]}%">or</div>`).join('');

function talentStatus(i) {
  const r = profile.ranks,
    s = slotOf(i),
    other = rival(i);
  if (r[other]) return 'Refund ' + talents[other][0] + ' to switch.';
  if (s && !parents(i).some((k) => r[k]))
    return (
      'Requires ' +
      (s === 8 ? '5 points in ' + paths[branchOf(i)] + ' and either ' : '') +
      parents(i)
        .map((k) => talents[k][0])
        .join(' or ') +
      '.'
    );
  if (s === 8 && !available(i)) return 'Spend 5 points in ' + paths[branchOf(i)] + ' first.';
  if (r[i]) {
    let k = dependent(i);
    if (k >= 0) return 'Required by ' + talents[k][0] + '.';
  }
  if (r[i] === talents[i][2]) return 'Fully learned.';
  if (!freePoints() && profile.earned === rankCap)
    return 'Point limit reached. Refund a talent to free up a point.';
  if (other >= 0) return 'Choose this or ' + talents[other][0] + '.';
  if (adminMode && !freePoints()) return 'Refund a point to change your test build.';
  return freePoints() ? 'Costs 1 skill point.' : 'Earn more points during a run.';
}

function skillLane(j, selected) {
  const ids = lanes[j],
    r = profile.ranks;
  let wires = '',
    nodes = '';
  ids.forEach((i, k) => {
    const [x, y] = spots[k],
      [name, desc, max] = talents[i];
    for (let parent of links[k]) {
      const [px, py] = spots[parent];
      const state = r[ids[parent]] ? (r[i] ? 'lit' : available(i) ? 'open' : '') : '';
      wires +=
        '<path vector-effect="non-scaling-stroke" class="' +
        state +
        '" d="M' +
        px +
        ' ' +
        py +
        ' L' +
        x +
        ' ' +
        y +
        '"/>';
    }
    const state = r[i] ? 'learned' : available(i) ? 'ready' : 'sealed';
    let label =
      name +
      (k === 2 ? ' grants ' + spellName(i) : '') +
      ' ' +
      r[i] +
      ' of ' +
      max +
      '. ' +
      desc +
      ' ' +
      talentStatus(i);
    nodes +=
      '<button id="node' +
      i +
      '" class="gem ' +
      state +
      (k === 2 ? ' spell' : k === 8 ? ' ultimate' : k > 8 ? ' mastery' : '') +
      '" aria-pressed="' +
      (selected === i) +
      '" aria-label="' +
      label +
      '" style="left:' +
      x +
      '%;top:' +
      y +
      '%"><span>' +
      iconArt(iconOf(i)) +
      '<small>' +
      (r[i] || max > 1 ? r[i] + '/' + max : available(i) ? '+' : '') +
      '</small></span><strong>' +
      name +
      '</strong></button>';
  });
  return (
    '<section class="lane school' +
    j +
    (branchOf(selected) === j ? ' shown' : '') +
    '"><h3>' +
    iconArt(j * 10 + 9) +
    paths[j] +
    ' <em>' +
    invested(j) +
    '</em></h3><div class="network"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
    wires +
    '</svg>' +
    nodes +
    choiceLabels +
    '</div></section>'
  );
}

function skillMenu(i = 0, confirm = false) {
  const prev = mode === 'skills' ? $('overlay').scrollTop : 0;
  if (mode !== 'skills') {
    panel('skills', 'Skill Tree', '');
    $('panel').className = 'talentBook';
  }
  const j = branchOf(i),
    s = slotOf(i),
    [name, desc, max] = talents[i],
    r = profile.ranks[i];
  const type =
    s > 8
      ? 'Ultimate upgrade'
      : s === 8
        ? 'Ultimate'
        : s === 2
          ? 'Starting spell'
          : s >= 6
            ? 'Specialization'
            : 'Passive';
  const tabs = paths
    .map(
      (path, k) =>
        '<button class="school' +
        k +
        '" id="path' +
        k +
        '" aria-pressed="' +
        (k === j) +
        '">' +
        path +
        ' · ' +
        invested(k) +
        '</button>',
    )
    .join('');
  const learn = available(i) && r < max && freePoints() > 0;
  const details =
    '<div class="detail school' +
    j +
    '" aria-live="polite">' +
    iconArt(iconOf(i)) +
    '<div><div class="meta">' +
    type +
    ' · Rank ' +
    r +
    ' / ' +
    max +
    '</div><h3>' +
    name +
    '</h3><div class="effect">' +
    (s === 2 ? 'Start each run with <b>' + spellName(i) + '</b>. ' : '') +
    desc +
    '</div><div class="condition">' +
    talentStatus(i) +
    '</div></div></div>';
  const actions =
    '<div class="edits"><button class="learn" id="learn" ' +
    (learn ? '' : 'disabled') +
    '>' +
    (r === max ? 'Learned' : !available(i) ? 'Locked' : r ? 'Upgrade · 1 ✦' : 'Learn · 1 ✦') +
    '</button><button id="undo" ' +
    (r && dependent(i) === -1 ? '' : 'disabled') +
    '>Refund</button></div>';
  const heading =
    '<header><button id="back">Build</button><h2>Skill Tree</h2><button id="choose">Atlas</button></header>';
  const info =
    '<div class="ledger"><b>✦ ' +
    freePoints() +
    ' available</b><span>' +
    profile.earned +
    ' / ' +
    rankCap +
    ' earned</span><button id="reset" ' +
    (profile.earned === freePoints() ? 'disabled' : '') +
    '>Reset Tree</button></div>';
  const body =
    '<nav>' +
    tabs +
    '</nav><div class="groves">' +
    lanes.map((_, k) => skillLane(k, i)).join('') +
    '</div>';
  const modal =
    '<section class="refund"><h3>Reset all talents?</h3><p>All ' +
    (profile.earned - freePoints()) +
    ' spent points will be returned.</p><button id="cancel">Cancel</button><button id="refund" class="learn">Refund All</button></section>';
  $('panel').innerHTML =
    heading +
    info +
    body +
    '<footer>' +
    details +
    actions +
    '</footer>' +
    storageNote() +
    '<div class="notes">' +
    (adminMode
      ? 'Test builds reset on reload. Refunds are free.'
      : profile.earned === rankCap
        ? 'All 18 points earned. Refunds are free. Choose one upgrade per ultimate.'
        : 'Earn 1 point at level 4 each run. Win for 1 more, plus 1 on your first clear. Refunds are free.') +
    '</div>' +
    (confirm ? modal : '');
  $('overlay').scrollTop = prev;
  if (confirm) {
    for (const el of $('panel').children) if (!el.classList.contains('refund')) el.inert = true;
    $('cancel').onclick = () => skillMenu(i);
    $('cancel').focus();
    $('refund').onclick = () => {
      profile.ranks.fill(0);
      saveProgress();
      skillMenu(lanes[j][0]);
    };
    return;
  }
  const select = (k) => {
    skillMenu(k);
    $('node' + k).focus({ preventScroll: true });
    if ($('panel').querySelector('footer').getBoundingClientRect().bottom > innerHeight)
      $('panel').querySelector('footer').scrollIntoView({ block: 'end' });
  };
  paths.forEach((_, k) => ($('path' + k).onclick = () => skillMenu(lanes[k][0])));
  talents.forEach((_, k) => ($('node' + k).onclick = () => select(k)));
  $('learn').onclick = () => {
    if (spend(i)) {
      enableAudio();
      playTone(460, 990, 0.29);
      skillMenu(i);
      $('node' + i).focus({ preventScroll: true });
    }
  };
  $('undo').onclick = () => {
    if (refund(i)) skillMenu(i);
  };
  $('back').onclick = mageMenu;
  $('choose').onclick = menu;
  $('reset').onclick = () => skillMenu(i, true);
}

function mageMenu() {
  const s = profile.ranks;
  const staff = staffAttack(profile.gear);
  const spells = [
    [staff.label, staff.icon],
    ['Winter Bell', 22],
    ['Veilstep', 26],
  ];
  for (const [j, id] of spellIds.entries()) {
    const ult = lanes[j][8];
    for (const k of [id, ult]) if (s[k]) spells.push([spellName(k), iconOf(k)]);
  }
  const hero = heroes[profile.hero];
  if (hero.starter) spells.push([hero.starter, graveMagic[hero.starter].icon]);
  const details = spells.map(([name, icon]) => '<div>' + iconArt(icon) + name + '</div>').join('');
  const chosen = lanes
    .map((ids, j) => {
      const choices = [ids.slice(6, 8), ids.slice(9)]
        .flat()
        .filter((i) => s[i])
        .map((i) => talents[i][0]);
      return (
        '<button id="branch' +
        j +
        '" class="school' +
        j +
        '">' +
        iconArt(j * 10 + 9) +
        '<span>' +
        paths[j] +
        ' · ' +
        invested(j) +
        '<small>' +
        (choices.join(' · ') || 'View talents') +
        '</small></span></button>'
      );
    })
    .join('');
  panel(
    'mage',
    hero.title,
    '<div class="mageStats"><div>Max health<b>' +
      (100 + 15 * s[3] + gearStats(profile.gear).hp) +
      '</b></div><div>Skill points left<b>' +
      freePoints() +
      '</b></div><div>Best score<b>' +
      best.toLocaleString('en-US') +
      '</b></div></div>' +
      '<h3>Starting spells</h3><div class="loadout">' +
      details +
      '</div><h3>Talent paths</h3><div class="branches">' +
      chosen +
      '</div>' +
      storageNote() +
      button('Skill Tree', 'editBuild') +
      button('Back to Atlas', 'toMaps', true),
    hero.name + ' · Build',
  );
  $('panel').classList.add('character');
  paths.forEach((_, j) => ($('branch' + j).onclick = () => skillMenu(lanes[j][0])));
  $('editBuild').onclick = () => skillMenu();
  $('toMaps').onclick = menu;
}

export { mageMenu, skillMenu };
