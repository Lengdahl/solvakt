import { RH, RW, resetBuffers, resize } from './viewport.js';
import { makeRenderer } from './webgl.js';

let slowFrames = 0,
  budget = 1800000;

// Keep the camera and spell projection shared between WebGL and the software path.
let quality = 'Auto',
  gpu = null,
  fastFrames = 0;
try {
  const saved = localStorage.solvaktQuality;
  if (['HD', 'Auto', 'Lite'].includes(saved)) quality = saved;
} catch {}

function detailBudget() {
  return quality === 'HD' ? 3686400 : quality === 'Lite' ? 810000 : gpu ? 2560000 : 1800000;
}

function changeQuality() {
  quality = quality === 'Auto' ? 'HD' : quality === 'HD' ? 'Lite' : 'Auto';
  try {
    localStorage.solvaktQuality = quality;
  } catch {}
  budget = detailBudget();
  slowFrames = fastFrames = 0;
  resize(quality);
}

function adapt(elapsed) {
  if (quality !== 'Auto') return;
  slowFrames = elapsed > 30 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
  fastFrames = elapsed < 18 ? fastFrames + 1 : 0;
  if (slowFrames > 24) {
    budget = Math.max(675000, Math.floor(Math.min(RW * RH, budget) * 0.78));
    slowFrames = fastFrames = 0;
  }
  if (fastFrames > 110) {
    budget = Math.min(detailBudget(), Math.ceil(budget * 1.22));
    fastFrames = 0;
  }
}

function initGraphics() {
  try {
    gpu = makeRenderer();
  } catch (e) {
    console.warn('Using software graphics', e);
    gpu = null;
  }
  if (gpu)
    gpu.canvas.addEventListener('webglcontextlost', () => {
      gpu = null;
      resetBuffers();
      budget = detailBudget();
    });
  budget = detailBudget();
  resize(quality);
}

export { adapt, budget, changeQuality, gpu, initGraphics, quality };
