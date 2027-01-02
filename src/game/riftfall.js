import { game } from '../core/session.js';
import { playTone } from '../core/audio.js';
import { TAU, sin, cos, dist } from '../core/math.js';
import { camYaw, turnCamera } from '../render/camera.js';
import { burst, hurt, ripple } from './combat.js';
import { ringDamagePercent } from './constants.js';

// Each entry is a real masonry seam, from the broad outer ledge to the
// exposed core. A sixth break leaves no floor or gates.
export const ringRadii = [12, 11, 10.15, 9.45, 8.9, 8.5];
export const islandRadius = ringRadii[0],
  coreRadius = ringRadii.at(-1),
  gateRadius = 1.28,
  anchorRadius = 1.45;
export const gatesOpen = (r) => r.kind === 'gate' || r.kind === 'relay';
export const nextSeam = (shore) => ringRadii[shore.breaks + 1] ?? 0;
export const breaking = (r) => gatesOpen(r) || r.kind === 'stand';
export const exits = (r) => islands[r.island].gates.filter((g) => r.shores[g.to].radius > 0);
const onLastIsland = (r) => !exits(r).length;
const ringDamage = (p) => Math.round((p.max * ringDamagePercent) / 100);
const fallDuration = 0.9;
export function islandLabel(r, id) {
  if (!r.shores[id].radius) return islands[id].name + ' · Gone';
  const count = ringRadii.length - 1 - r.shores[id].breaks;
  return islands[id].name + ' · ' + (count ? count + (count === 1 ? ' ring' : ' rings') : 'Core');
}
const islandOrbit = 16.5;
const bossOffset = 2.85,
  landingOffset = 3.8;
export const brandRadius = 2.28,
  slashWidth = 0.94,
  waveWidth = 0.44;
export const fractureLimit = 3;
export const windSpeed = 1.65;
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
  // Moon's wind is fixed to the island for the whole visit, including
  // missed gates and later phases. Only a fresh landing reverses it.
  if (id === 1) r.moonWind *= -1;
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
  r.blocked = null;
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
      moonWind: 1,
      fractures: 0,
      crossings: 0,
      passed: false,
      anchorSide: 1,
      tideNext: true,
      shores: islands.map(() => ({ radius: islandRadius, breaks: 0 })),
    },
  });
  // Keep the broken terrain visible behind the results when Nyra despawns.
  game.riftTerrain = b.rift;
  enter(b, 0, true);
  cycle(b);
}

// A burst may reach the threshold early. Finish a complete route in this
// phase before opening the next health segment, including the final hit.
export function syncRift(b) {
  if (
    !b?.rift ||
    !b.rift.passed ||
    breaking(b.rift) ||
    game.player.fall ||
    b.hp > b.hpFloor ||
    b.phase === 3 ||
    b.hp <= 0
  )
    return;
  b.phase++;
  b.rift.passed = false;
  b.hpFloor = b.phase === 2 ? Math.round(b.max * 0.35) : 1;
  cycle(b, b.phase === 2 || onLastIsland(b.rift) ? 'Break the gold anchor' : 'Two escapes in a row');
  ripple(b, 5, '#ffb64a');
  playTone(130, 650, 0.7, 0.08, 'triangle');
}

// World-space direction, shared by movement, the tide cue and the wind compass.
export function windDirection(b, p) {
  const { island, moonWind } = b.rift;
  const deck = islands[island];
  if (island === 1) return { x: moonWind * cos(deck.yaw), z: moonWind * sin(deck.yaw) };
  const origin = island === 2 ? b : deck;
  const d = dist(p, origin);
  if (d < 1e-6) return { x: 0, z: 0 };
  const scale = (island === 2 ? -1 : 1) / d;
  return { x: (p.x - origin.x) * scale, z: (p.z - origin.z) * scale };
}

export function applyWind(b, p, dt) {
  if (p.dash > 0) return;
  const wind = windDirection(b, p);
  const step = b.rift.island === 2 ? Math.min(windSpeed * dt, dist(p, b)) : windSpeed * dt;
  p.x += wind.x * step;
  p.z += wind.z * step;
}

// Test the feet against the same disc as the renderer. A jumper may steer
// back before landing, unless the entire island has just shattered.
export function checkFooting(r, broke = false) {
  const p = game.player,
    deck = islands[r.island],
    radius = r.shores[r.island].radius;
  const d = dist(p, deck);
  if (p.fall || (radius && (p.jumpTime > 0 || d <= radius))) return;
  const drift = radius ? 2.7 / d : 0;
  p.fall = {
    at: game.time,
    height: p.y,
    dx: (p.x - deck.x) * drift,
    dz: (p.z - deck.z) * drift,
    cause: !radius ? 'The core shattered' : broke ? 'The ring broke beneath you' : 'Fell off the island',
  };
  p.hp = p.immune = p.jumpTime = p.dash = p.run = p.landing = 0;
  game.shots.length = game.spells.length = 0;
  game.hurt = 0.3;
  r.lines = [];
  r.anchor = r.brand = null;
  cast(r, 'fall', fallDuration);
  playTone(265, 26, fallDuration, 0.085, 'triangle');
}

// Falling is terminal. Only debris and the descent advance before Defeat.
export function descend(p, dt) {
  const age = game.time - p.fall.at;
  p.x += p.fall.dx * dt;
  p.z += p.fall.dz * dt;
  p.y = p.fall.height - 13 * age ** 2;
  if (age >= fallDuration) return 'defeat';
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
// portal in a relay is part of the same round.
function beforeGates(r) {
  if (r.tideNext) cast(r, 'rise', 1.25);
  else cast(r, 'calm', 3.4);
  r.tideNext = !r.tideNext;
}

function openGate(b, second = false) {
  const r = b.rift;
  playTone(104, 32, 0.8, 0.085, 'triangle');
  const gates = exits(r);
  if (!gates.length) {
    // No unreachable portal objectives. Hold the remaining rock through
    // normal cycles, then get one guaranteed damage window on the bare core.
    const lastCore = !nextSeam(r.shores[r.island]);
    if (lastCore) {
      r.sealed = false;
      b.hpFloor = 0;
      b.exposed = 8;
    }
    cast(r, 'stand', lastCore ? 8 : 4.55);
    return;
  }
  // Standing inside a dormant gate is safe when it lights up.
  r.blocked = gates.find((g) => dist(g, game.player) <= gateRadius);
  cast(r, second ? 'relay' : 'gate', second ? 3.35 : [5.1, 4.8, 4.55][b.phase - 1]);
  playTone(520, 1150, 0.3, 0.07, 'triangle');
}

function breakFloor(r) {
  const shore = r.shores[r.island];
  const to = nextSeam(shore);
  shore.fall = { at: game.time, from: shore.radius, to };
  shore.spireFallAt ??= game.time;
  shore.radius = to;
  shore.breaks++;
  game.shake = Math.max(game.shake, to ? 0.19 : 0.39);
  playTone(85, 28, to ? 0.63 : 1.05, to ? 0.078 : 0.13, 'sawtooth');
}

// Everyone still on the island feels the break, even in midair.
// A missed gate and the shock resolve as one hit, never two.
function ringShock(r, attack = 0) {
  const damage = hurt(attack, { minimum: ringDamage(game.player) });
  r.pulse = { at: game.time, damage, lethal: game.player.hp === 0 };
}

function missGate(b) {
  const r = b.rift;
  r.fractures++;
  const ceiling = [1, 0.7, 0.35][b.phase - 1] * b.max;
  b.hp = Math.min(ceiling, b.hp + 0.04 * b.max);
  ringShock(r, 72);
  if (r.fractures >= fractureLimit) game.player.hp = 0;
  burst(game.player.x, game.player.z, '#ff426a', 22);
  playTone(300, 45, 0.64, 0.08, 'triangle');
  cycle(b, 'Too late · ' + r.fractures + '/' + fractureLimit + ' fractures');
}

function gateStep(b) {
  const r = b.rift;
  const stand = r.kind === 'stand';
  if (r.blocked && dist(r.blocked, game.player) > gateRadius) r.blocked = null;
  const gate = !stand && exits(r).find((g) => g !== r.blocked && dist(g, game.player) <= gateRadius);
  if (!gate && r.left > 0) return;
  breakFloor(r);
  if (r.left <= 0) {
    checkFooting(r, true);
    if (game.player.fall) return;
    if (!stand) return missGate(b);
    ringShock(r);
    if (r.pulse.lethal) return;
  } else {
    enter(b, gate.to);
    // If the first escape left only one island, the relay ends here.
    if (b.phase === 3 && r.kind === 'gate' && !onLastIsland(r)) return openGate(b, true);
  }
  if (!r.sealed) {
    r.passed = true;
    if (!stand) r.crossings++;
    if (b.phase === 3) b.hpFloor = 0;
    // Let players benefit from the opening while crossing the larger deck.
    b.exposed = 4.5;
  }
  const success = onLastIsland(r) ? 'Last island' : 'Gate linked';
  cycle(b, r.sealed ? 'Anchor missed · Try again' : success + ' · +35% damage');
  syncRift(b);
}

export function updateRift(b, dt) {
  if (b.hp <= 0 || game.player.fall) return;
  syncRift(b);
  const r = b.rift,
    p = game.player;
  b.motion += dt;
  b.flash -= dt;
  b.exposed = Math.max(0, (b.exposed || 0) - dt);
  b.frozen = Math.max(0, b.frozen - dt);
  b.a = Math.atan2(p.x - b.x, p.z - b.z);
  r.left -= dt;
  if (breaking(r)) return gateStep(b);
  if (r.kind === 'wave') {
    r.radius = waveRange(r) * Math.min(1, 1 - r.left / r.duration);
    if (!r.touched && Math.abs(dist(p, b) - r.radius) <= waveWidth) {
      r.touched = true;
      if (p.y < 0.5) hurt(52, { hazard: true });
    }
  }
  if (r.left > 0) return;
  switch (r.kind) {
    case 'arrival':
      aim(b, false);
      break;
    case 'cut':
    case 'cross':
      if (r.lines.some((l) => onCut(l, p))) hurt(49, { hazard: true });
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
      if (dist(p, r.brand) < brandRadius) hurt(63, { hazard: true });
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
      return timed(islandLabel(r, r.island), r.message || 'Outward wind · Keep moving', deck.color);
    case 'cut':
    case 'cross': {
      const unsafe = r.lines.some((l) => onCut(l, p));
      return timed(
        r.lines.length > 1 ? 'Crosscut' : 'Silk cut',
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
        onLastIsland(r) ? 'Stay on the island' : 'No wave · Get ready to flee',
        mint,
      );
    case 'rise':
    case 'wave': {
      const rising = r.kind === 'rise';
      if (!rising && r.touched)
        return onLastIsland(r)
          ? timed('Last island', 'Watch the floor', mint)
          : timed('Gates opening', 'Watch for the gates', '#80ebff');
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
      // The wind carries a jumper too. Use its radial component to
      // estimate when the wave will meet them, updating as they steer.
      const remaining = Math.max(0, distance - (rising ? 0 : r.radius));
      const delay = rising ? r.left : 0;
      const wind = windDirection(b, p);
      const drift = (windSpeed * ((p.x - b.x) * wind.x + (p.z - b.z) * wind.z)) / (dist(p, b) || 1);
      const speed = range / waveDuration(b);
      const eta = Math.max(delay, (remaining + delay * speed) / (speed - drift));
      return timed(
        title,
        eta <= 0.53 ? 'Jump now!' : 'Get ready to jump',
        eta <= 0.53 ? mint : '#80ebff',
        eta,
        Math.max(1.5, eta),
      );
    }
    case 'fall':
      return ['Falling', p.fall.cause, '#ff697e', 0];
    case 'stand':
      return nextSeam(r.shores[r.island])
        ? timed('Last island', 'Stay inside · −' + ringDamage(p) + ' HP', '#ff9779')
        : timed('Final collapse', 'Defeat Nyra now!', '#ff697e');
    case 'gate':
    case 'relay': {
      const core = !nextSeam(r.shores[r.island]);
      const title = core ? 'Core shattering' : 'Ring breaking';
      const gates = exits(r);
      const single = gates.length === 1;
      const leg =
        b.phase === 3 && (r.kind === 'relay' || !single || !core)
          ? r.kind === 'relay'
            ? ' · 2/2'
            : ' · 1/2'
          : '';
      const action = single ? 'Escape to ' + islands[gates[0].to].name : 'Take either gate';
      return timed(title + leg, r.blocked ? 'Step out and re-enter' : action, core ? '#ff697e' : gold);
    }
  }
}
