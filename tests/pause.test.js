import test from 'node:test';
import assert from 'node:assert/strict';
import { game, mode, changeMode } from '../src/core/session.js';
import { beginRun } from '../src/game/run.js';
import { profile } from '../src/game/progression.js';
import { staffSpell } from '../src/game/gear.js';
import { damageReport } from '../src/ui/damage-report.js';
import { endless } from '../src/game/endless.js';
import { orrery, riftfall } from '../src/game/constants.js';

test('pausing shows the current results breakdown and resuming preserves the run', async (t) => {
  const elements = new Map();
  // The run screens import the arena renderer, which paints a canvas on load.
  const ctx = new Proxy(
    {
      createRadialGradient: () => ({ addColorStop() {} }),
      getImageData: () => ({ data: new Uint8Array() }),
    },
    {
      get: (target, key) => target[key] ?? (() => {}),
    },
  );
  const element = () => ({ getContext: () => ctx, classList: { add() {} }, style: {} });
  const get = (id) => {
    if (!elements.has(id)) elements.set(id, element());
    return elements.get(id);
  };
  globalThis.document = { getElementById: get, createElement: element };
  globalThis.Image = class {};
  t.after(() => {
    delete globalThis.document;
    delete globalThis.Image;
  });
  get('stick').firstChild = element();
  const { pause } = await import('../src/ui/run-screens.js');

  for (const [hero, stage] of [
    ['mage', 0],
    ['necromancer', orrery],
    ['ranger', endless],
    ['ranger', riftfall],
  ]) {
    profile.classId = hero;
    beginRun(stage);
    changeMode('play');
    const run = game;
    pause();
    assert.equal(mode, 'pause');
    assert.ok(get('panel').innerHTML.includes(damageReport(run)));
    assert.doesNotMatch(get('panel').innerHTML, /NaN|Infinity|undefined/);
    get('go').onclick();
    assert.equal(mode, 'play');
    run.damage[staffSpell] = 90;
    run.damage.Veilstep = 30;
    run.healing[staffSpell] = 7;
    const updated = damageReport(run);
    pause();
    const html = get('panel').innerHTML;
    assert.ok(html.includes(updated));
    assert.match(html, /75%<\/td>/);
    assert.match(html, /Total<\/th><td>120<\/td>/);
    assert.match(html, /class="restored">7<\/td>/);
    pause();
    assert.equal(mode, 'play');
    assert.equal(game, run);
    assert.equal(damageReport(game), updated);
  }
});
