import test from 'node:test';
import assert from 'node:assert/strict';
import * as camera from '../src/render/camera.js';

for (const [name, duel, close, wide, pitch, max] of [
  ['islands and Endless', false, 4.32, 8.4, 0.38, 10.2],
  ['boss duels', true, 9.8, 14, 0.49, 16],
]) {
  test(name + ' keep Shoulder View and allow scrolling beyond Wide View', () => {
    camera.resetCamera(duel);
    camera.setView(false, true);
    assert.equal(camera.zoom, close);
    camera.setView(true);
    camera.follow(1 / 60);
    assert.ok(camera.zoom > close && camera.zoom < wide);
    camera.follow(5);
    assert.equal(camera.zoom, wide);
    assert.equal(camera.elevation, pitch);
    camera.scrollZoom(10000);
    camera.follow(5);
    assert.equal(camera.zoom, max);
    camera.scrollZoom(-10000);
    camera.follow(5);
    assert.ok(Math.abs(camera.zoom - 3.8) < 1e-10);
    camera.resetCamera(duel);
    assert.equal(camera.zoom, wide);
    camera.setView(false, true);
  });
}
