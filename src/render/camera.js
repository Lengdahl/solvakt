import { clamp } from '../core/math.js';

let camYaw = 0,
  elevation = 0.12,
  zoom = 4.32;

// Orbit around the character. Shoulder offset is measured in world units
// along the camera's right vector, never in the character's movement axes.
let duel = false,
  wideView = false,
  desiredZoom = zoom,
  desiredPitch = elevation;
try {
  wideView = localStorage.solvaktView === 'wide';
} catch {}

function setView(wide, instant = false) {
  wideView = wide;
  desiredZoom = duel ? (wide ? 14 : 9.8) : wide ? 8.4 : 4.32;
  desiredPitch = duel ? (wide ? 0.49 : 0.3) : wide ? 0.38 : 0.12;
  if (instant) {
    zoom = desiredZoom;
    elevation = desiredPitch;
  }
}

function follow(dt, lift = 0) {
  const ease = 1 - Math.exp(-11 * dt);
  zoom += (desiredZoom + 1.2 * lift - zoom) * ease;
  elevation += (desiredPitch - 0.036 * lift - elevation) * ease;
}

function resetCamera(isDuel = false) {
  duel = isDuel;
  camYaw = 0;
  setView(wideView, true);
}

function turnCamera(yaw, pitch = 0) {
  camYaw += yaw;
  desiredPitch = clamp(desiredPitch + pitch, 0.045, 0.57);
}

function scrollZoom(delta) {
  desiredZoom = clamp(desiredZoom + 0.004 * delta, 3.8, duel ? 16 : 10.2);
}

export { camYaw, elevation, follow, resetCamera, scrollZoom, setView, turnCamera, wideView, zoom };
