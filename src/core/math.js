const PI = Math.PI,
  TAU = 2 * PI,
  sin = Math.sin,
  cos = Math.cos,
  rand = Math.random,
  hyp = Math.hypot,
  clamp = (n, a, b) => Math.max(a, Math.min(n, b)),
  pick = (a) => a[Math.floor(rand() * a.length)];

const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);

function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function unit(a) {
  let d = hyp(...a) || 1;
  return a.map((v) => v / d);
}

function diff(a, b) {
  return a.map((v, k) => v - b[k]);
}

export { PI, TAU, clamp, cos, cross, diff, dist, hyp, pick, rand, sin, unit };
