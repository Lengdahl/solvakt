import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures } from '../src/render/models/enemies.js';
import { wardens, wardenPose } from '../src/render/models/wardens.js';
import { titan, titanPose } from '../src/render/models/titan.js';
import { dragonPose } from '../src/render/dragon-pose.js';
import { triangle } from '../src/render/raster.js';

test('each boss and warden has valid faces for flat shading', () => {
  const models = [...creatures.flatMap((group) => group.slice(3)), titan, ...Object.values(wardens)];
  assert.equal(models.length, 15);
  for (const body of models) {
    assert.ok(body.f.length > 0);
    for (const face of body.f) {
      assert.ok(face.ids.length >= 3 && face.ids.every((id) => body.p[id]));
      assert.ok(Math.abs(Math.hypot(...face.normal) - 1) < 1e-5);
    }
  }
});

test('dragon, Titan and warden poses animate without changing the source vertices', () => {
  const b = { x: 0, z: 0, a: 0.3, s: 1.55, motion: 1.2 };
  const dragon = creatures[2][5];
  for (const [body, pose] of [
    [dragon, dragonPose(b, dragon)],
    [titan, titanPose(b)],
    ...Object.entries(wardens).map(([name, m]) => [m, wardenPose({ ...b, name })]),
  ]) {
    const before = structuredClone(body.p);
    const posed = body.p.map((p, i) => pose.vertex(p, i));
    assert.deepEqual(body.p, before);
    assert.ok(posed.every((point) => point.every(Number.isFinite)));
    assert.notDeepEqual(posed, before);
  }
});

test('software shading keeps a flat face color and respects the depth buffer', () => {
  const depth = new Float32Array(100),
    pixels = new Uint32Array(100);
  const draw = (z, color) =>
    triangle([0, 0, z], [0, 9, z], [9, 0, z], color, 10, 10, depth, pixels);
  draw(0.2, 0xff909090);
  draw(0.4, 0xff336699);
  assert.equal(pixels[11], 0xff336699);
  assert.equal(pixels[16], 0xff336699);
  const shaded = pixels.slice();
  draw(0.3, 0xff112233);
  assert.deepEqual(pixels, shaded);
});
