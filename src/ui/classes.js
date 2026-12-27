import { $ } from '../core/dom.js';
import { heroes, graveMagic } from '../game/classes.js';
import { profile, saveProgress } from '../game/progression.js';
import { portrait } from '../render/portrait.js';
import { menu } from './lobby.js';
import { iconArt, panel, button, storageNote } from './panels.js';

export function chooseClass(showBuild) {
  const cards = Object.entries(heroes)
    .map(
      ([key, h]) => `
    <button id="hero-${key}" style="--soul:${h.color}" aria-pressed="${key === profile.hero}">
      <canvas id="model-${key}" width="360" height="414" aria-hidden="true"></canvas>
      <small>${h.starter ? h.name : 'Elementalist'}</small><strong>${h.title}</strong>
    </button>`,
    )
    .join('');
  panel(
    'mage',
    'Choose a class',
    `
    <div class="heroOptions">${cards}</div>
    <div id="heroInfo" aria-live="polite"></div>
    <p class="sharedBuild">Both classes share gear, talents and stage progress.</p>
    ${storageNote()}
    <div class="heroActions">${button('Back', 'cancelClass', true)}${button('Select', 'confirmClass')}${button('My build', 'myBuild', true)}</div>
  `,
    'Character',
  );
  $('panel').classList.add('classPicker');
  let choice = profile.hero;
  const preview = (key) => {
    choice = key;
    for (const id of Object.keys(heroes))
      $('hero-' + id).setAttribute('aria-pressed', String(key === id));
    const h = heroes[key];
    const kit = h.starter
      ? [
          [graveMagic[h.starter].icon, h.starter],
          [graveMagic[h.secondary].icon, h.secondary],
        ]
      : [
          [25, 'Glacial Lance'],
          [4, 'Cinder Brand'],
        ];
    $('heroInfo').innerHTML = `
      <div class="signature">${kit.map(([icon, name]) => `<span>${iconArt(icon)}${name}</span>`).join('')}</div>
      <p>${h.description || 'Fire powerful staff bolts. Learn Glacial Lance to shatter frozen foes or Cinder Brand to burn down a boss.'}</p>
      <small>${h.bolt} base damage per bolt · ${h.starter ? h.starter + ' uses one of five slots' : 'All five slots open before Pacts'}</small>`;
    $('confirmClass').textContent = choice === profile.hero ? 'Continue' : 'Select';
    $('myBuild').disabled = choice !== profile.hero;
  };
  for (const key of Object.keys(heroes)) {
    portrait($('model-' + key), profile.gear.worn, { value: -0.18 }, key);
    $('hero-' + key).onclick = () => preview(key);
  }
  preview(choice);
  $('cancelClass').onclick = menu;
  $('myBuild').onclick = showBuild;
  $('confirmClass').onclick = () => {
    if (choice !== profile.hero) {
      profile.hero = choice;
      saveProgress();
    }
    menu();
  };
}
