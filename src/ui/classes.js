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
    { id: 'vanguard', name: 'Vanguard', tag: 'Sword & Shield', key: 'vanguard', gear: profile.armory },
    { id: 'ranger', name: 'Ranger', tag: 'Bow & beasts', key: 'ranger', gear: profile.quiver },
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
    $('heroInfo').innerHTML =
      id === 'vanguard'
        ? `<div class="signature"><span>${iconArt(123)}Rally</span><span>${iconArt(122)}Counterguard</span></div>
      <p>Cut through a crowd and block direct hits. Strike back within four seconds to recover the amber part of your health bar.</p>
      <small>120 HP · Three-hit combo · Throw your shield at distant foes</small>`
        : id === 'ranger'
          ? `<div class="signature"><span>${iconArt(75)}Comet Shaft</span><span>${iconArt(86)}Duskfang</span></div>
    <p>Loose arrows on the move. Pierce a line of enemies, hunt with a wolf and falcon, or lure foes into traps.</p>
    <small>${heroes.ranger.bolt} damage per arrow · 12.5 m range · 10% critical chance</small>`
          : necro
            ? `<div class="signature"><span>${iconArt(36)}Summoning</span><span>${iconArt(38)}Curses</span></div>
      <p>Learn Raise Dead to summon skeletons or Hexcraft to drain life. Both can invest in Soulcraft.</p>
      <small>11 damage per bolt · Talent-based spells · Hollow King gear</small>`
            : `<div class="signature"><span>${iconArt(25)}Glacial Lance</span><span>${iconArt(4)}Cinder Brand</span></div>
      <p>Fire powerful staff bolts. Shatter frozen foes with Glacial Lance or burn down a boss with Cinder Brand.</p>
      <small>15 damage per bolt · All five slots open before Pacts</small>`;
    $('confirmClass').textContent =
      id !== profile.classId ? 'Select' : id !== 'mage' ? 'Skill Tree' : 'Continue';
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
    if (choice !== 'mage') showTree();
    else menu();
  };
}
