import { game } from '../core/session.js';
import { playTone } from '../core/audio.js';
import { TAU, sin, cos, dist, rand } from '../core/math.js';
import { camYaw, turnCamera } from '../render/camera.js';
import { burst, hurt, ripple } from './combat.js';

export const islandRadius = 12,
  gateRadius = 1.28,
  anchorRadius = 1.45;
// Two breaks per departure. Both gates and a narrow retreat from the
// shorter tides still fit on the central rock after five full crossings.
export const coreRadius = 8.5;
const layerWidth = 0.7;
const islandOrbit = 16.5;
const bossOffset = 2.85,
  landingOffset = 3.8;
export const brandRadius = 2.28,
  slashWidth = 0.94,
  waveWidth = 0.44;
export const fractureLimit = 3;
// Sun and Star leave space to retreat. Moon sends one longer tide at the
// same speed, reaching even the far edge opposite Nyra.
const waveRange = (r) => (r.island === 1 ? islandRadius + bossOffset + 0.15 : 10);
const waveDuration = (b) => waveRange(b.rift) * (b.phase === 3 ? 0.147 : 0.177);

// Local +z points away from the central abyss. The same transform drives
// collision, the three textured decks, the portal labels and the radar.
export const islands = ['Sun', 'Moon', 'Star'].map((name, i) => {
  const yaw = (i * TAU) / 3;
  const at = (x, z) => ({
    x: x * cos(yaw) - (islandOrbit + z) * sin(yaw),
    z: x * sin(yaw) + (islandOrbit + z) * cos(yaw),
  });
  return {
    name,
    yaw,
    at,
    ...at(0, 0),
    color: ['#ffb53d', '#61edff', '#e296ff'][i],
    gates: [-1, 1].map((side) => ({ ...at(side * 6, -2.35), side, to: (i + 3 - side) % 3 })),
  };
});

function enter(b, id, first = false) {
  const r = b.rift,
    deck = islands[id],
    p = game.player;
  r.island = id;
  Object.assign(b, deck.at(0, -bossOffset), { a: -deck.yaw });
  Object.assign(p, deck.at(0, landingOffset), { a: Math.PI - deck.yaw, dash: 0 });
  turnCamera(deck.yaw - camYaw);
  if (first) return;
  // A dash can enter a gate, but never fires out of the other side.
  // Bring companions along without resetting their attack timers.
  game.shots.length = 0;
  const pack = [...game.minions, ...(game.wolves || [])];
  pack.forEach((m, i) =>
    Object.assign(m, deck.at((i - (pack.length - 1) / 2) * 0.63, landingOffset - 0.79)),
  );
  if (game.bird) {
    Object.assign(game.bird, deck.at(1, landingOffset - 0.45));
    if (game.bird.dive) Object.assign(game.bird.dive, { startX: game.bird.x, startZ: game.bird.z });
  }
  r.arrival = game.time;
  burst(p.x, p.z, deck.color, 25);
  ripple(p, 3.8, deck.color);
  playTone(220, 1280, 0.42, 0.072, 'triangle');
}

function cast(r, kind, duration) {
  r.kind = kind;
  r.left = r.duration = duration;
}

function cycle(b, message) {
  const r = b.rift;
  r.message = message;
  r.sealed = b.phase > 1;
  r.route = [];
  r.lines = [];
  r.anchor = r.brand = null;
  cast(r, 'arrival', message ? 3.65 : 2.3);
}

export function setupRift(b) {
  const max = 96000;
  Object.assign(b, {
    max,
    hp: max,
    hpFloor: max * 0.7,
    s: 1.88,
    speed: 0,
    name: 'Nyra',
    phase: 1,
    rift: {
      island: 0,
      fractures: 0,
      crossings: 0,
      passed: false,
      anchorSide: 1,
      tideNext: true,
      shores: islands.map(() => ({ radius: islandRadius, breaks: 0 })),
    },
  });
  enter(b, 0, true);
  cycle(b);
}

// A burst may reach the threshold early. Finish a complete route in this
// phase before opening the next health segment, including the final hit.
export function syncRift(b) {
  if (
    !b?.rift ||
    !b.rift.passed ||
    b.rift.route.length ||
    b.hp > b.hpFloor ||
    b.phase === 3 ||
    b.hp <= 0
  )
    return;
  b.phase++;
  b.rift.passed = false;
  b.hpFloor = b.phase === 2 ? Math.round(b.max * 0.35) : 1;
  cycle(b, b.phase === 2 ? 'Break the gold anchor' : 'Remember both gates');
  ripple(b, 5, '#ffb64a');
  playTone(130, 650, 0.7, 0.08, 'triangle');
}

export function keepOnIsland(p, id, dt = 0, radius = islandRadius) {
  const center = islands[id],
    limit = radius - 0.27;
  let d = dist(center, p);
  // Star pulls toward its core. Walking still beats the current.
  if (id === 2 && p.dash <= 0 && d > 0.01) {
    const pull = Math.min(d, dt * 1.35);
    for (const key of ['x', 'z']) p[key] += ((center[key] - p[key]) * pull) / d;
  }
  d = dist(center, p);
  if (d <= limit) return;
  for (const key of ['x', 'z']) p[key] = center[key] + ((p[key] - center[key]) * limit) / d;
}

function aim(b, second) {
  const r = b.rift,
    p = game.player;
  const angle = Math.atan2(p.z - b.z, p.x - b.x);
  // Cut the entire chord, including the space behind Nyra. Phase three
  // adds a perpendicular blade through the same locked position.
  const previous = r.lines;
  r.lines = (second && b.phase === 3 ? [angle, angle + Math.PI / 2] : [angle]).map((a) => ({
    x: p.x,
    z: p.z,
    dx: cos(a),
    dz: sin(a),
  }));
  // Sun keeps the first blade armed until both cuts resolve.
  if (second && r.island === 0) r.lines.push(...previous);
  cast(r, second ? 'cross' : 'cut', (second ? 1.31 : 1.62) - 0.125 * (b.phase - 1));
  playTone(270, 540, 0.24, 0.04);
}
export const onCut = (line, p) =>
  Math.abs((p.x - line.x) * line.dz - (p.z - line.z) * line.dx) < slashWidth;

// Alternate tides and a quiet window before the gates open. The second
// portal in a recall chain is part of the same round.
function beforeGates(r) {
  if (r.tideNext) cast(r, 'rise', 1.25);
  else cast(r, 'calm', 3.4);
  r.tideNext = !r.tideNext;
}

function openGate(b, second = false) {
  const r = b.rift;
  if (!second) {
    const next = (id) => islands[id].gates[rand() < 0.5 ? 0 : 1].to;
    const first = next(r.island);
    r.route = b.phase === 3 ? [first, next(first)] : [first];
  }
  const shore = r.shores[r.island];
  // The countdown belongs to the island we're leaving, including the
  // intermediate platform on a two-gate route.
  shore.collapse = {
    start: game.time,
    from: shore.radius,
    to: Math.max(coreRadius, islandRadius - (shore.breaks + 1) * layerWidth),
  };
  playTone(104, 32, 0.8, 0.085, 'triangle');
  // Standing inside a dormant gate is safe when it lights up.
  r.blocked = islands[r.island].gates.find((g) => dist(g, game.player) <= gateRadius);
  cast(r, second ? 'recall' : 'gate', second ? 3.35 : [5.1, 4.8, 4.55][b.phase - 1]);
  playTone(520, 1150, 0.3, 0.07, 'triangle');
}

// The outer lip gives way first. Crossing early tears off both pieces
// together. Only leaving commits a full layer of lasting damage.
function crumble(r, leaving, missed = false) {
  const shore = r.shores[r.island],
    fall = shore.collapse;
  if (fall.split == null && (leaving || game.time - fall.start >= 0.72)) {
    fall.split = game.time;
    shore.spireFallAt ??= game.time;
    shore.radius = (fall.from + fall.to) / 2;
    if (!leaving) keepOnIsland(game.player, r.island, 0, shore.radius);
    game.shake = Math.max(game.shake, 0.13);
    playTone(85, 28, 0.55, 0.072, 'sawtooth');
  }
  if (!leaving) return;
  fall.departed = game.time;
  fall.missed = missed;
  shore.radius = fall.to;
  shore.breaks++;
  game.shake = Math.max(game.shake, missed ? 0.34 : 0.19);
  playTone(140, 32, 0.73, 0.105, 'triangle');
}

function breakGate(b, wrong) {
  const r = b.rift;
  r.fractures++;
  const ceiling = [1, 0.7, 0.35][b.phase - 1] * b.max;
  b.hp = Math.min(ceiling, b.hp + 0.04 * b.max);
  hurt(72);
  if (r.fractures >= fractureLimit) game.player.hp = 0;
  burst(game.player.x, game.player.z, '#ff426a', 22);
  playTone(300, 45, 0.64, 0.08, 'triangle');
  cycle(
    b,
    (wrong ? 'Wrong gate' : 'Island fell') + ' · ' + r.fractures + '/' + fractureLimit + ' fractures',
  );
}

function gateStep(b) {
  const r = b.rift;
  if (r.blocked && dist(r.blocked, game.player) > gateRadius) r.blocked = null;
  const gate = islands[r.island].gates.find(
    (g) => g !== r.blocked && dist(g, game.player) <= gateRadius,
  );
  if (!gate && r.left > 0) return crumble(r, false);
  // A collapse throws survivors onto the next island but never completes
  // the route, awards a stagger or skips the current phase.
  crumble(r, true, !gate);
  enter(b, gate?.to ?? r.route[0]);
  if (!gate) return breakGate(b, false);
  if (gate.to !== r.route.shift()) return breakGate(b, true);
  if (r.route.length) return openGate(b, true);
  if (!r.sealed) {
    r.passed = true;
    r.crossings++;
    if (b.phase === 3) b.hpFloor = 0;
    // Let players benefit from the opening while crossing the larger deck.
    b.exposed = 4.5;
  }
  cycle(b, r.sealed ? 'Anchor missed · Try again' : 'Gate linked · +35% damage');
  syncRift(b);
}

export function updateRift(b, dt) {
  if (b.hp <= 0) return;
  syncRift(b);
  const r = b.rift,
    p = game.player;
  b.motion += dt;
  b.flash -= dt;
  b.exposed = Math.max(0, (b.exposed || 0) - dt);
  b.frozen = Math.max(0, b.frozen - dt);
  b.a = Math.atan2(p.x - b.x, p.z - b.z);
  r.left -= dt;
  if (r.route.length) return gateStep(b);
  if (r.kind === 'wave') {
    r.radius = waveRange(r) * Math.min(1, 1 - r.left / r.duration);
    if (!r.touched && Math.abs(dist(p, b) - r.radius) <= waveWidth) {
      r.touched = true;
      if (p.y < 0.5) hurt(52);
    }
  }
  if (r.left > 0) return;
  switch (r.kind) {
    case 'arrival':
      aim(b, false);
      break;
    case 'cut':
    case 'cross':
      if (r.lines.some((l) => onCut(l, p))) hurt(49);
      r.strike = { lines: r.lines, at: game.time };
      playTone(770, 92, 0.16, 0.056, 'triangle');
      if (r.kind === 'cut') aim(b, true);
      else if (b.phase > 1) {
        r.anchorSide *= -1;
        r.anchor = islands[r.island].at(4 * r.anchorSide, 1.45);
        cast(r, 'bait', b.phase === 2 ? 4.1 : 3.85);
      } else beforeGates(r);
      if (r.kind !== 'cross') r.lines = [];
      break;
    case 'bait':
      r.brand = { x: p.x, z: p.z };
      r.aligned = dist(p, r.anchor) <= anchorRadius;
      cast(r, 'brand', b.phase === 2 ? 1.18 : 0.98);
      playTone(490, 120, 0.8, 0.06);
      break;
    case 'brand':
      if (dist(p, r.brand) < brandRadius) hurt(63);
      r.sealed = !r.aligned;
      ripple(r.brand, brandRadius, '#ff407c');
      burst(r.anchor.x, r.anchor.z, r.sealed ? '#f65065' : '#ffce53', 18);
      r.brand = r.anchor = null;
      beforeGates(r);
      break;
    case 'rise':
      r.radius = 0;
      r.touched = false;
      cast(r, 'wave', waveDuration(b));
      playTone(90, 420, 0.5, 0.06, 'triangle');
      break;
    case 'calm':
    case 'wave':
      openGate(b);
      break;
  }
}

export function riftCue(b) {
  const r = b.rift,
    deck = islands[r.island],
    p = game.player;
  const timed = (label, action, color = '#ff997c', left = r.left, duration = r.duration) => [
    label + ' · ' + (Math.ceil(10 * left) / 10).toFixed(1) + 's',
    action,
    color,
    left / duration,
  ];
  const mint = '#74ffcf',
    gold = '#ffdc78';
  switch (r.kind) {
    case 'arrival':
      return timed(deck.name + ' isle', r.message || 'Dodge the red cuts', deck.color);
    case 'cut':
    case 'cross': {
      const unsafe = r.lines.some((l) => onCut(l, p));
      return timed(
        r.island === 2 ? 'Gravity pull' : r.lines.length > 1 ? 'Crosscut' : 'Silk cut',
        unsafe ? 'Leave the red lines!' : 'Clear of blades',
        unsafe ? '#ff697e' : mint,
      );
    }
    case 'bait':
      return timed(
        'Gold anchor',
        dist(p, r.anchor) <= anchorRadius ? 'Hold until marked' : 'Stand on gold',
        gold,
      );
    case 'brand':
      return timed(r.aligned ? 'Anchor marked' : 'Missed anchor', 'Escape the blast!');
    case 'calm':
      return timed(
        b.phase === 1 ? 'Calm tide' : r.sealed ? 'Ward intact' : 'Ward broken',
        'No wave · Get ready to flee',
        mint,
      );
    case 'rise':
    case 'wave': {
      const rising = r.kind === 'rise';
      if (!rising && r.touched) return timed('Gates opening', 'Watch for the gates', '#80ebff');
      const range = waveRange(r);
      const distance = dist(p, b) - waveWidth;
      const title =
        rising && b.phase > 1
          ? r.sealed
            ? 'Ward intact'
            : 'Ward broken'
          : r.island === 1
            ? 'Moon tide'
            : 'Rift tide';
      if (distance > range) return timed(title, 'Outside wave range', mint);
      // Track the leading edge at the player's current position.
      const remaining = Math.max(0, distance - (rising ? 0 : r.radius));
      const eta = (rising ? r.left : 0) + (remaining * waveDuration(b)) / range;
      return timed(
        title,
        eta <= 0.53 ? 'Jump now!' : 'Get ready to jump',
        eta <= 0.53 ? mint : '#80ebff',
        eta,
        Math.max(1.5, eta),
      );
    }
    case 'gate':
      return timed(
        r.route.length === 2 ? 'Collapse · Remember' : 'Island collapsing',
        (r.blocked ? 'Step out · ' : 'Escape via ') + r.route.map((i) => islands[i].name).join(' → '),
        islands[r.route[0]].color,
      );
    case 'recall':
      return timed('Island collapsing', 'Take the second gate', gold);
  }
}
