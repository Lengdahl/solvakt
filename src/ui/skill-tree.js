import { vanguardGrants } from '../game/vanguard.js';
import { rangerTalentStats } from './ranger-metrics.js';
import { trailGrants } from '../game/ranger.js';
import { soulGrants } from '../game/soul-tree.js';
import { heroes, graveMagic, graveChill } from '../game/classes.js';
import { enableAudio, playTone } from '../core/audio.js';
import { gearStats, gearKey, staffAttack } from '../game/gear.js';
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
  activeTree,
  activeRanks,
  activeGear,
  buildStats,
  profile,
  rankCap,
  refund,
  refundAll,
  rival,
  slotOf,
  spellIds,
  spellName,
  spend,
} from '../game/progression.js';

import { menu } from './lobby.js';
import { button, iconArt, panel, storageNote } from './panels.js';
import { loadoutButton, openLoadouts } from './loadouts.js';

const rows = [[50], [29, 71], [17, 50, 83], [29, 71], [50], [29, 71]];
const spots = rows.flatMap((xs, row) => xs.map((x) => [x, (100 * (row + 0.5)) / rows.length]));
const choiceLabels = [6, 9].map((k) => `<div class="or" style="top:${spots[k][1]}%">or</div>`).join('');

const treeIcon = (i) => activeTree().icons?.[i] ?? iconOf(i);
const grantName = (i) =>
  profile.classId === 'vanguard'
    ? vanguardGrants[i]
    : profile.classId === 'ranger'
      ? trailGrants[i]
      : profile.classId === 'necromancer'
        ? soulGrants[i]
        : spellName(i);
function talentStatus(i) {
  const { talents, paths } = activeTree();
  const r = activeRanks(),
    s = slotOf(i),
    other = rival(i);
  if (profile.classId === 'necromancer' && ((branchOf(i) === 0 && r[6]) || (branchOf(i) === 2 && r[0])))
    return 'Refund ' + (r[6] ? 'Hexcraft' : 'Raise Dead') + ' to unlock this branch.';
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

const steelBonus = {
  0: (n) => '+' + 10 * n + '% sword damage',
  1: (n) => Math.round(600 - 30 * n) + ' ms per swing',
  3: (n) => '+' + 15 * n + ' HP',
  4: (n) => (0.75 + 0.1 * n).toFixed(2) + 's guard window',
  6: (n) => '+' + 6 * n + '% movement speed',
  7: (n) => (3.1 - 0.25 * n).toFixed(2) + 's dash cooldown',
};
function steelTalentStats(id, rank, max) {
  const bonus = steelBonus[id];
  if (!bonus) return '';
  return ['Current ' + bonus(rank), rank < max ? 'Next rank ' + bonus(rank + 1) : '']
    .filter(Boolean)
    .join(' · ');
}

// One description drives the selected talent, its hover preview and screen readers.
function talentInfo(i) {
  const [name, desc, max] = activeTree().talents[i];
  const r = activeRanks()[i],
    s = slotOf(i);
  const necro = profile.classId === 'necromancer';
  const type =
    necro && (i === 0 || i === 6)
      ? 'Path talent'
      : s > 8
        ? 'Ultimate upgrade'
        : s === 8
          ? 'Ultimate'
          : s === 2
            ? 'Starting spell'
            : s >= 6
              ? necro
                ? 'Choice'
                : 'Specialization'
              : 'Passive';

  const grant = s === 2 ? grantName(i) : null;
  const stats =
    profile.classId === 'vanguard'
      ? steelTalentStats(i, r, max)
      : profile.classId === 'ranger'
        ? rangerTalentStats(i, r)
        : '';
  const status = talentStatus(i);
  const meta = type + ' · Rank ' + r + ' / ' + max;
  const label = [
    name + '.',
    meta + '.',
    grant && 'Start each run with ' + grant + '.',
    desc,
    stats && stats + '.',
    status,
  ]
    .filter(Boolean)
    .join(' ');
  const effect = (grant ? 'Start each run with <b>' + grant + '</b>. ' : '') + desc;
  const html = `${iconArt(treeIcon(i))}
    <div><div class="meta">${meta}</div><h3>${name}</h3>
      <div class="effect">${effect}</div>
      ${stats ? '<div class="rankStats">' + stats + '</div>' : ''}
      <div class="condition">${status}</div>
    </div>`;
  return { label, html };
}

function skillLane(j, selected, info) {
  const { talents, paths } = activeTree();
  const ids = lanes[j],
    r = activeRanks();
  let wires = '',
    nodes = '';
  ids.forEach((i, k) => {
    const [x, y] = spots[k],
      [name, , max] = talents[i];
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
    nodes +=
      '<button id="node' +
      i +
      '" class="gem ' +
      state +
      (k === 2 ? ' spell' : k === 8 ? ' ultimate' : k > 8 ? ' mastery' : '') +
      '" aria-pressed="' +
      (selected === i) +
      '" aria-label="' +
      info[i].label +
      '" style="left:' +
      x +
      '%;top:' +
      y +
      '%"><span>' +
      iconArt(treeIcon(i)) +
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
    iconArt(profile.classId === 'mage' ? j * 10 + 9 : treeIcon(lanes[j][0])) +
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

// Hovering never changes which talent the Learn and Refund buttons affect.
// Touch uses the same content in the persistent panel after a tap.
function bindTalentTips(info) {
  const panel = $('panel');
  const tip = document.createElement('div');
  tip.hidden = true;
  tip.setAttribute('role', 'tooltip');
  panel.append(tip);
  const hide = () => (tip.hidden = true);
  info.forEach(({ html }, i) => {
    const node = $('node' + i);
    function show() {
      tip.className = 'talentTip school' + branchOf(i);
      tip.innerHTML = html;
      tip.hidden = false;
      const bounds = panel.getBoundingClientRect();
      const rect = node.firstElementChild.getBoundingClientRect();
      const { width, height } = tip.getBoundingClientRect();
      let left = rect.right + width + 24 <= innerWidth ? rect.right + 12 : rect.left - width - 12;
      let top = rect.top + (rect.height - height) / 2;
      if (left < 8) {
        left = (innerWidth - width) / 2;
        top = rect.top > height + 16 ? rect.top - height - 8 : rect.bottom + 28;
      }
      tip.style.left = left - bounds.left + 'px';
      tip.style.top = Math.max(8, Math.min(top, innerHeight - height - 8)) - bounds.top + 'px';
    }
    node.onpointerenter = (event) => {
      if (event.pointerType === 'mouse') show();
    };
    node.onfocus = () => {
      if (node.matches(':focus-visible')) show();
    };
    node.onpointerleave = node.onblur = hide;
    node.onkeydown = (event) => {
      if (event.key === 'Escape' && !tip.hidden) {
        hide();
        event.stopPropagation();
      }
    };
  });
}

function skillMenu(i = profile.hero === 'hexbinder' ? 6 : 0, undoRefund = null) {
  const { talents, paths } = activeTree();
  const necro = profile.classId === 'necromancer';
  const vanguard = profile.classId === 'vanguard';
  const ranger = profile.classId === 'ranger';
  const spec = necro
    ? `<div class="soulChoice" aria-live="polite">${profile.hero === 'gravecaller' ? 'Summoning · Grave Guard learned' : profile.hero === 'hexbinder' ? 'Curses · Withering Hex learned' : 'Learn Raise Dead for skeletons or Hexcraft for curses.'} <span>Soulcraft supports both.</span></div>`
    : '';
  const prev = mode === 'skills' ? $('overlay').scrollTop : 0;
  if (mode !== 'skills') {
    panel('skills', 'Skill Tree', '');
  }
  $('panel').className =
    'talentBook' +
    (vanguard ? ' steelTree' : ranger ? ' rangerTree' : necro ? ' soulTree ' + profile.hero : '');
  const j = branchOf(i),
    max = talents[i][2],
    r = activeRanks()[i];
  const info = talents.map((_, k) => talentInfo(k));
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
  const details = `<div class="detail school${j}" aria-live="polite">${info[i].html}</div>`;
  const actions =
    '<div class="edits"><button class="learn" id="learn" ' +
    (learn ? '' : 'disabled') +
    '>' +
    (r === max ? 'Learned' : !available(i) ? 'Locked' : r ? 'Upgrade · 1 ✦' : 'Learn · 1 ✦') +
    '</button><button id="undo" ' +
    (r && dependent(i) === -1 ? '' : 'disabled') +
    '>Refund</button></div>';
  const heading =
    '<header><button id="back">Build</button><h2>' +
    (vanguard ? 'Vanguard' : ranger ? 'Ranger' : necro ? 'Necromancer' : 'Skill Tree') +
    '</h2><button id="choose">Atlas</button></header>';
  const spent = profile.earned - freePoints();
  const ledger = `<div class="ledger">
    <b aria-live="polite">✦ ${freePoints()} available</b>
    <span>${profile.earned} / ${rankCap} earned</span>
    <div class="treeActions">${loadoutButton}<button id="refundAll" ${spent || undoRefund ? '' : 'disabled'}
      title="${undoRefund ? 'Restore the previous build' : 'Refund all talent points for ' + heroes[profile.hero].name}">
      ${undoRefund ? 'Undo Refund' : 'Refund All'}
    </button></div></div>`;
  const body =
    '<nav>' +
    tabs +
    '</nav><div class="groves">' +
    lanes.map((_, k) => skillLane(k, i, info)).join('') +
    '</div>';
  $('panel').innerHTML =
    heading +
    spec +
    ledger +
    body +
    '<footer>' +
    details +
    actions +
    '</footer>' +
    storageNote() +
    '<div class="notes">' +
    (adminMode
      ? 'Test builds reset on reload. Refunds are free.'
      : necro
        ? 'Refund the outer branch to keep Soulcraft. Refund All clears all three branches for this class.'
        : profile.earned === rankCap
          ? 'All 18 points earned. Refunds are free. Choose one upgrade per ultimate.'
          : 'Earn 1 point at level 4 each run. Win for 1 more, plus 1 on your first clear. Refunds are free.') +
    '</div>';
  $('overlay').scrollTop = prev;
  const select = (k) => {
    skillMenu(k, undoRefund);
    $('node' + k).focus({ preventScroll: true });
    if ($('panel').querySelector('footer').getBoundingClientRect().bottom > innerHeight)
      $('panel').querySelector('footer').scrollIntoView({ block: 'end' });
  };
  paths.forEach((_, k) => ($('path' + k).onclick = () => skillMenu(lanes[k][0], undoRefund)));
  talents.forEach((_, k) => ($('node' + k).onclick = () => select(k)));
  if (ranger || vanguard) bindTalentTips(info);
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
  $('openLoadouts').onclick = () =>
    openLoadouts('talents', () => {
      skillMenu(necro ? undefined : i);
      $('openLoadouts').focus({ preventScroll: true });
    });
  $('refundAll').onclick = () => {
    if (undoRefund) {
      undoRefund();
      skillMenu(i);
    } else {
      skillMenu(lanes[j][0], refundAll());
    }
    $('refundAll').focus({ preventScroll: true });
  };
}

function mageMenu() {
  const { talents, paths } = activeTree();
  const { soul, ranger, vanguard } = buildStats();
  const s = activeRanks();
  const staff = staffAttack(activeGear(), gearKey(profile.classId));
  const spells = [
    [staff.label, staff.icon],
    ...(vanguard
      ? [
          ['Shield Toss', 121],
          ['Rally', 123],
        ]
      : []),
    vanguard
      ? ['Counterguard', 122]
      : ranger
        ? ['Briarburst', 109]
        : soul
          ? [graveChill.name, graveChill.icon]
          : ['Winter Bell', 22],
    ['Veilstep', 26],
  ];
  for (const [j, id] of spellIds.entries()) {
    const ult = lanes[j][8];
    for (const k of soul || ranger || vanguard ? [id] : [id, ult])
      if (s[k]) spells.push([grantName(k), treeIcon(k)]);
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
        iconArt(profile.classId === 'mage' ? j * 10 + 9 : treeIcon(lanes[j][0])) +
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
      ((vanguard ? 120 : 100) + (soul ? 0 : 15 * s[3]) + gearStats(activeGear()).hp + (soul?.hp || 0)) +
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
