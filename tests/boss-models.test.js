import test from 'node:test';
import assert from 'node:assert/strict';
import { creatures } from '../src/render/models/enemies.js';
import { wardens, wardenPose } from '../src/render/models/wardens.js';
import { titan, titanPose } from '../src/render/models/titan.js';
import { dragonPose } from '../src/render/dragon-pose.js';
import { smoothNormals } from '../src/render/smooth-normals.js';
import { triangle } from '../src/render/raster.js';

test('boss skin has smooth normals while caps and wing membranes retain hard edges', () => {
  const models = [...creatures.flatMap((group) => group.slice(3)), titan, ...Object.values(wardens)];
  assert.equal(models.length, 15);
  for (const body of models) {
    const normals = smoothNormals(body, body.p);
    assert.ok(body.rounded);
    assert.ok(body.f.some((face) => !face.smooth));
    const curved = body.f.filter((face) => face.smooth);
    assert.ok(curved.length > 0);
    for (const id of new Set(curved.flatMap((face) => face.ids))) {
      assert.ok(Math.abs(Math.hypot(...normals.subarray(id * 3, id * 3 + 3)) - 1) < 1e-5);
    }
    for (const face of body.f) assert.ok(Math.hypot(...face.normal) > 0.99);
  }
  for (const group of creatures) assert.ok(group.slice(0, 3).every((m) => !m.rounded));
});

test('lighting follows animated poses and reuses the same working buffer', () => {
  const b = { x: 0, z: 0, a: 0.3, s: 1.55, motion: 1.2 };
  const dragon = creatures[2][5];
  for (const [body, pose] of [
    [dragon, dragonPose(b, dragon)],
    [titan, titanPose(b)],
    ...Object.entries(wardens).map(([name, m]) => [m, wardenPose({ ...b, name })]),
  ]) {
    const buffer = smoothNormals(body, body.p);
    const before = buffer.slice();
    const after = smoothNormals(
      body,
      body.p.map((p, i) => pose.vertex(p, i)),
    );
    assert.equal(after, buffer);
    assert.ok(after.every(Number.isFinite));
    assert.ok(after.some((v, i) => Math.abs(v - before[i]) > 0.01));
  }
});

test('software shading interpolates only when requested and respects the depth buffer', () => {
  const depth = new Float32Array(100),
    pixels = new Uint32Array(100);
  const draw = (z, smooth) =>
    triangle([0, 0, z, 0.5], [0, 9, z, 0.5], [9, 0, z, 1.4], 0xff909090, 10, 10, depth, pixels, smooth);
  draw(0.2, false);
  assert.equal(pixels[11], pixels[16]);
  draw(0.4, true);
  const shaded = pixels.slice();
  assert.ok(pixels[11] < pixels[14] && pixels[14] < pixels[16]);
  draw(0.3, false);
  assert.deepEqual(pixels, shaded);
});
