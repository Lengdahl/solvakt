import test from 'node:test';
import assert from 'node:assert/strict';
import { finale, regions } from '../src/game/constants.js';
import { profile, reviewGear, reviewTier } from '../src/game/progression.js';
import { rollLoot } from '../src/game/gear.js';

test('stage picker separates the duel, remembers previews and saves only playable stages', async (t) => {
  const elements = new Map();
  const element = (id) => ({
    id,
    children: [],
    style: {},
    getContext() {},
    addEventListener() {},
    scrollIntoView() {},
    focus() {},
    setAttribute(name, value) {
      this[name] = value;
    },
    replaceChildren(...buttons) {
      for (const old of this.children) elements.delete(old.id);
      for (const button of buttons) elements.set(button.id, button);
      this.children = buttons;
    },
  });
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, element(id));
    return elements.get(id);
  };
  let modal;
  globalThis.document = {
    getElementById: get,
    createElement: element,
    body: {
      append(dialog) {
        assert.equal(dialog.id, 'dialog');
        dialog.showModal = () => (modal = dialog);
        dialog.remove = () => (modal = null);
      },
    },
  };
  t.after(() => {
    delete globalThis.document;
  });
  get('stick').firstChild = element('knob');
  get('stageGroups').children = [get('islands'), get('challenges')];
  const lobby = await import('../src/ui/lobby.js');
  profile.clears[0] = true;
  lobby.bindLobby();
  assert.equal(get('mapList').children.length, regions.length);
  for (const [i, region] of regions.entries()) {
    const card = get('region' + i);
    card.onclick();
    assert.ok(card.innerHTML.includes(`<span class="caption">${region.name}</span>`));
    const status = ['Cleared', 'Unlocked', 'Locked', 'Locked'][i];
    assert.equal(card['aria-label'], region.name + ', ' + status);
    assert.match(get('mapDetails').innerHTML, /6 waves · 3 bosses/);
    assert.match(get('mapDetails').innerHTML, /id="ascend" disabled/);
    assert.match(get('mapDetails').innerHTML, /How to unlock Ascension/);
    assert.equal(get('ascend').onclick, undefined);
  }
  get('ascendInfo').onclick();
  assert.match(modal.innerHTML, /1 of 4 islands cleared/);
  assert.match(modal.innerHTML, /Next up · Frostspire/);
  assert.match(modal.innerHTML, /Defeat the Prism Titan/);
  assert.match(modal.innerHTML, /Challenges › Skyvault/);
  modal.onclose();
  assert.equal(modal, null);
  assert.equal(lobby.previewMap, 3);
  assert.equal(profile.map, 1);
  get('region0').onclick();
  get('region0').onkeydown({ key: 'ArrowRight', preventDefault() {} });
  assert.equal(profile.map, 1);
  assert.equal(get('start').disabled, false);
  get('challenges').onclick();
  assert.deepEqual(
    get('mapList').children.map((card) => card.id),
    ['region' + finale, 'regionorrery', 'regionriftfall', 'regionendless'],
  );
  assert.equal(lobby.previewMap, finale);
  assert.match(get('mapDetails').innerHTML, /Mythic<\/span><i><\/i>Boss duel/);
  assert.match(get('mapDetails').innerHTML, /id="ascend" disabled/);
  assert.match(get('regionorrery').innerHTML, /Mythic\+/);
  assert.match(get('regionendless').innerHTML, /Survival/);
  assert.equal(get('start').disabled, true);
  get('regionorrery').onclick();
  assert.doesNotMatch(get('mapDetails').innerHTML, /id="ascend/);
  assert.match(get('requirement').textContent, /Prism Titan/);
  assert.equal(get('start').disabled, true);
  get('regionendless').onclick();
  assert.doesNotMatch(get('mapDetails').innerHTML, /id="ascend/);
  assert.match(get('requirement').textContent, /Prism Titan/);
  assert.equal(get('start').disabled, true);
  assert.equal(profile.map, 1);
  get('region' + finale).onclick();
  assert.equal(profile.map, 1);
  get('islands').onclick();
  assert.equal(lobby.previewMap, 1);
  get('region2').onclick();
  assert.equal(profile.map, 1);
  assert.equal(get('requirement').textContent, 'Clear Frostspire first.');
  profile.clears.fill(true, 0, finale);
  get('challenges').onclick();
  assert.match(get('mapDetails').innerHTML, /id="ascend" disabled/);
  get('ascendInfo').onclick();
  assert.match(modal.innerHTML, /4 of 4 islands cleared/);
  assert.match(modal.innerHTML, /Skyvault is open/);
  assert.doesNotMatch(modal.innerHTML, /Next up/);
  modal.onclose();
  profile.clears[finale] = true;
  lobby.menu();
  assert.doesNotMatch(get('mapDetails').innerHTML, /ascendInfo|id="ascend" disabled/);
  assert.match(get('mapDetails').innerHTML, /Choose Ascension difficulty/);
  assert.equal(typeof get('ascend').onclick, 'function');
  assert.equal(profile.map, finale);
  assert.equal(get('start').disabled, false);
  assert.equal(get('requirement').hidden, true);
  get('regionorrery').onclick();
  assert.equal(profile.map, 'orrery');
  assert.match(get('mapDetails').innerHTML, /Veyr/);
  assert.doesNotMatch(get('mapDetails').innerHTML, /id="ascend"/);
  assert.equal(get('start').disabled, false);
  get('regionriftfall').onclick();
  assert.equal(get('start').disabled, true);
  assert.match(get('requirement').textContent, /Veyr/);
  assert.equal(profile.map, 'orrery');
  profile.orreryBest.ranger = 133;
  get('regionriftfall').onclick();
  assert.equal(profile.map, 'riftfall');
  assert.match(get('mapDetails').innerHTML, /Nyra/);
  assert.doesNotMatch(get('mapDetails').innerHTML, /id="ascend"/);
  assert.equal(get('start').disabled, false);
  profile.bestWave.mage = 12;
  get('region' + finale).onkeydown({ key: 'End', preventDefault() {} });
  assert.equal(profile.map, 'endless');
  assert.match(get('mapDetails').innerHTML, /Wave 12/);
  assert.doesNotMatch(get('mapDetails').innerHTML, /id="ascend"/);
  assert.equal(get('start').disabled, false);
  assert.equal(get('scenery').className, 'eclipse');
  get('islands').onclick();
  assert.equal(lobby.previewMap, 2);
  assert.equal(get('region2')['aria-pressed'], 'true');

  profile.newAscension = true;
  rollLoot(profile.gear, 0, 0);
  lobby.menu();
  assert.equal(get('gear')['aria-label'], 'Gear · 1 new item');
  assert.equal(get('gear')['data-new'], 'true');
  assert.match(get('mapDetails').innerHTML, /Ascension 1 unlocked/);
  reviewTier(2);
  lobby.menu();
  assert.doesNotMatch(get('mapDetails').innerHTML, /tierNew/);
  assert.equal(get('gear')['data-new'], 'true');
  reviewGear();
  lobby.menu();
  assert.equal(get('gear')['data-new'], 'false');
  assert.equal(get('balance').textContent, 1);
  profile.ascensions[0].best = 2;
  lobby.menu();
  assert.match(get('region0').innerHTML, /Ascension 2 cleared/);
  assert.match(get('region0')['aria-label'], /Ascension 2 cleared/);
});
