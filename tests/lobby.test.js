import test from 'node:test';
import assert from 'node:assert/strict';
import { finale, regions } from '../src/game/constants.js';
import { profile } from '../src/game/progression.js';

test('stage picker separates the duel, remembers previews and saves only playable stages', async (t) => {
  const elements = new Map();
  const element = (id) => ({
    id,
    children: [],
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
  globalThis.document = { getElementById: get, createElement: element };
  t.after(() => {
    delete globalThis.document;
  });
  get('stageGroups').children = [get('islands'), get('challenges')];
  const lobby = await import('../src/ui/lobby.js');
  profile.clears[0] = true;
  lobby.bindLobby();
  assert.equal(get('mapList').children.length, regions.length);
  get('region0').onkeydown({ key: 'ArrowRight', preventDefault() {} });
  assert.equal(profile.map, 1);
  assert.equal(get('start').disabled, false);
  get('challenges').onclick();
  assert.deepEqual(
    get('mapList').children.map((card) => card.id),
    ['region' + finale],
  );
  assert.equal(lobby.previewMap, finale);
  assert.equal(get('start').disabled, true);
  assert.equal(profile.map, 1);
  get('islands').onclick();
  assert.equal(lobby.previewMap, 1);
  get('region2').onclick();
  assert.equal(profile.map, 1);
  assert.equal(get('requirement').textContent, 'Clear Frostspire first.');
  profile.clears.fill(true);
  get('challenges').onclick();
  assert.equal(profile.map, finale);
  assert.equal(get('start').disabled, false);
  assert.equal(get('requirement').hidden, true);
  get('islands').onclick();
  assert.equal(lobby.previewMap, 2);
  assert.equal(get('region2')['aria-pressed'], 'true');
});
