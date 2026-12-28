import test from 'node:test';
import assert from 'node:assert/strict';
import { game, changeMode } from '../src/core/session.js';
import { profile } from '../src/game/progression.js';
import { beginRun } from '../src/game/run.js';
import { updateNecromancy } from '../src/game/necromancy.js';
import { autoAttack, updateShots } from '../src/game/projectiles.js';
import { nova } from '../src/game/spells.js';
import { magePose } from '../src/render/animation.js';
import { soulFire } from '../src/render/models/soul-fire.js';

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

test('soul fire curls above a fixed base and reuses a full cycle of valid 3D meshes', () => {
  const roots = (m) => m.p.filter((p) => p[1] === 0);
  const base = roots(soulFire(0));
  assert.ok(base.length > 0);
  assert.notDeepEqual(soulFire(0).p, soulFire(0.25).p);
  for (let i = 0; i < 80; i++) {
    const phase = (i + 0.5) / 80;
    const fire = soulFire(phase);
    assert.equal(soulFire(phase + 3), fire);
    assert.deepEqual(roots(fire), base);
    assert.ok(fire.p.every((p) => p.every(Number.isFinite)));
    for (const f of fire.f) {
      assert.ok(f.ids.every((id) => fire.p[id]));
      assert.match(f.color, /^!#[a-f0-9]{6}$/i);
      assert.ok(Math.abs(Math.hypot(...f.normal) - 1) < 1e-5);
    }
  }
});

test('HD and Lite render solid fire, bones and finite spell paths without changing combat state', async (t) => {
  let depth = 0;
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
  const { drawBones, drawFuneralFire, drawSkullFire } = await import(
    '../src/render/necromancer-effects.js'
  );
  const { drawMagic } = await import('../src/render/spell-effects.js');
  for (const quality of ['HD', 'Lite']) {
    castSpells();
    graphics.changeQuality();
    assert.equal(graphics.quality, quality);
    const ring = game.spells.find((e) => e.kind === 'pyreRing');
    view.setupCamera(game.player, null, 500000);
    drawFuneralFire(ring, ring.start);
    drawFuneralFire(ring, ring.start + ring.duration);
    assert.ok(!view.pix.some(Boolean));
    drawFuneralFire(ring, ring.start + 0.36);
    assert.ok(view.pix.some(Boolean));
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
    assert.ok(game.spells.some((e) => e.kind === 'impact'));

    profile.soulRanks.fill(0);
    profile.soulRanks[0] = profile.soulRanks[9] = 1;
    beginRun(0);
    game.foes.length = 1;
    Object.assign(game.foes[0], { x: 2, z: -5, hp: 1000, max: 1000 });
    updateNecromancy(1 / 60);
    assert.ok(game.spells.some((e) => e.source === 'Soul Pyre'));
    const before = structuredClone([game.skull, game.spells, game.player.cooldowns]);
    for (const t of [0.04, 0.16, 0.32]) {
      game.time = t;
      view.setupCamera(game.player, null, 500000);
      drawSkullFire(game.skull, t);
      assert.ok(view.pix.some(Boolean));
      drawMagic(game, magePose(game));
      assert.equal(depth, 0);
    }
    assert.deepEqual([game.skull, game.spells, game.player.cooldowns], before);
  }
});
