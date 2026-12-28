import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { profile } from '../src/game/progression.js';
import { beginRun } from '../src/game/run.js';
import { updateNecromancy } from '../src/game/necromancy.js';
import { autoAttack, updateShots } from '../src/game/projectiles.js';
import { nova } from '../src/game/spells.js';
import { magePose } from '../src/render/animation.js';

function castSpells() {
  profile.classId = 'necromancer';
  profile.soulRanks.fill(0);
  profile.soulRanks[6] = 1;
  changeMode('play');
  beginRun(0);
  const p = game.player;
  for (const name of Object.keys(p.spellRanks)) p.spellRanks[name] = 2;
  p.moving = true;
  p.cd = 0;
  game.foes.length = 3;
  game.foes.forEach((f, i) => Object.assign(f, { x: i - 1, z: -4 - i, hp: 5000 - i, max: 5000, s: 1 }));
  autoAttack(1 / 60);
  nova();
  updateNecromancy(1 / 60);
}

test('simultaneous Necromancer casts retain separate bone, curse and tether effects', () => {
  castSpells();
  const links = game.spells.filter((e) => e.kind === 'soulLink').map((e) => e.source);
  for (const name of ['Soul Rend', 'Death Chain', 'Withering Hex', 'Marrow Spike'])
    assert.ok(links.includes(name), name);
  for (const kind of ['dread', 'hex', 'marrowSpike', 'boneSpikes', 'bloodMoon', 'pyreRing'])
    assert.ok(
      game.spells.some((e) => e.kind === kind),
      kind,
    );
});

test('HD and Lite render finite spell paths and solid bones without changing combat state', async (t) => {
  let depth = 0,
    curves = 0;
  const ctx = new Proxy(
    {
      save() {
        depth++;
      },
      restore() {
        assert.ok(depth-- > 0);
      },
      getImageData() {
        return { data: new Uint8ClampedArray(4) };
      },
      createImageData(w, h) {
        return { data: new Uint8ClampedArray(w * h * 4) };
      },
      createRadialGradient() {
        return { addColorStop() {} };
      },
    },
    {
      get(target, key) {
        return (
          target[key] ??
          ((...args) => {
            if (key === 'bezierCurveTo') curves++;
            for (const n of args) if (typeof n === 'number') assert.ok(Number.isFinite(n), key);
          })
        );
      },
    },
  );
  const canvas = { getContext: () => ctx };
  const globals = {
    document: { getElementById: () => canvas, createElement: () => canvas },
    innerWidth: 640,
    innerHeight: 360,
    devicePixelRatio: 1,
  };
  Object.assign(globalThis, globals);
  t.after(() => {
    for (const k of Object.keys(globals)) delete globalThis[k];
  });
  const view = await import('../src/render/viewport.js');
  const graphics = await import('../src/render/graphics.js');
  const { drawBones } = await import('../src/render/necromancer-effects.js');
  const { drawMagic } = await import('../src/render/spell-effects.js');
  for (const quality of ['HD', 'Lite']) {
    castSpells();
    graphics.changeQuality();
    assert.equal(graphics.quality, quality);
    curves = 0;
    for (let i = 1; i <= 21; i++) {
      game.time = i / 60;
      updateShots(1 / 60);
      game.shots = game.shots.filter((b) => b.life > 0);
      if (i !== 9 && i !== 21) continue;
      const before = structuredClone([game.foes, game.spells, game.player.cooldowns]);
      view.setupCamera(game.player, null, 500000);
      for (const e of game.spells)
        if (['boneSpikes', 'marrowSpike'].includes(e.kind)) drawBones(e, game.time);
      assert.ok(view.pix.some(Boolean));
      drawMagic(game, magePose(game));
      assert.equal(depth, 0);
      assert.deepEqual([game.foes, game.spells, game.player.cooldowns], before);
    }
    assert.ok(curves > 0);
    assert.ok(game.spells.some((e) => e.kind === 'impact'));
  }
});
