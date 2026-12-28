import { $ } from '../core/dom.js';
import { soulPath } from '../game/soul-tree.js';
import { heroes } from '../game/classes.js';
import { profile, saveProgress } from '../game/progression.js';
import { portrait } from '../render/portrait.js';
import { menu } from './lobby.js';
import { iconArt, panel, button, storageNote } from './panels.js';

export function chooseClass(showBuild, showTree) {
  const options = [
    { id: 'mage', name: 'Star Mage', tag: 'Elementalist', key: 'mage', gear: profile.gear },
    {
      id: 'necromancer',
      name: 'Necromancer',
      tag: 'Soul magic',
      key: soulPath(profile.soulRanks),
      gear: profile.shroud,
    },
  ];
  const cards = options
    .map(
      ({ id, name, tag, key }) => `
    <button id="hero-${id}" style="--soul:${heroes[key].color}" aria-pressed="${id === profile.classId}">
      <canvas id="model-${id}" width="360" height="414" aria-hidden="true"></canvas>
      <small>${tag}</small><strong>${name}</strong>
    </button>`,
    )
    .join('');
  panel(
    'mage',
    'Choose a class',
    `
    <div class="heroOptions">${cards}</div>
    <div id="heroInfo" aria-live="polite"></div>
    <p class="sharedBuild">Classes share talent points, stages and Ascension tiers. Each keeps its own build and gear.</p>
    ${storageNote()}
    <div class="heroActions">${button('Back', 'cancelClass', true)}${button('Select', 'confirmClass')}${button('My build', 'myBuild', true)}</div>
  `,
    'Character',
  );
  $('panel').classList.add('classPicker');
  let choice = profile.classId;
  const preview = (id) => {
    choice = id;
    for (const option of options)
      $('hero-' + option.id).setAttribute('aria-pressed', String(option.id === id));
    const necro = id === 'necromancer';
    $('heroInfo').innerHTML = necro
      ? `<div class="signature"><span>${iconArt(36)}Summoning</span><span>${iconArt(38)}Curses</span></div>
      <p>Learn Raise Dead to summon skeletons or Hexcraft to drain life. Both can invest in Soulcraft.</p>
      <small>11 damage per bolt · Talent-based spells · Hollow King gear</small>`
      : `<div class="signature"><span>${iconArt(25)}Glacial Lance</span><span>${iconArt(4)}Cinder Brand</span></div>
      <p>Fire powerful staff bolts. Shatter frozen foes with Glacial Lance or burn down a boss with Cinder Brand.</p>
      <small>15 damage per bolt · All five slots open before Pacts</small>`;
    $('confirmClass').textContent =
      id !== profile.classId ? 'Select' : necro ? 'Skill Tree' : 'Continue';
    $('myBuild').disabled = id !== profile.classId;
  };
  for (const { id, key, gear } of options) {
    portrait($('model-' + id), gear.worn, { value: -0.18 }, key);
    $('hero-' + id).onclick = () => preview(id);
  }
  preview(choice);
  $('cancelClass').onclick = menu;
  $('myBuild').onclick = showBuild;
  $('confirmClass').onclick = () => {
    profile.classId = choice;
    saveProgress();
    if (choice === 'necromancer') showTree();
    else menu();
  };
}
