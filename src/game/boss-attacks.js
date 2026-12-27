import { game, hint } from '../core/session.js';
import { PI, TAU, sin, cos, dist, hyp, clamp } from '../core/math.js';
import { playTone } from '../core/audio.js';
import { beginElement } from './boss-objectives.js';
import { arena, regions } from './constants.js';
import { hurt, burst, ripple } from './combat.js';

// Each shape stores world coordinates at the moment it is telegraphed.
// The renderer reads these same shapes, including the advancing edge of a wave.
function offset(p, a, r) {
  return { x: p.x + sin(a) * r, z: p.z + cos(a) * r };
}
function circle({ x, z }, r, at, inner = 0) {
  return { x, z, r, inner, at };
}
function strip({ x, z }, angle, length, width, at) {
  return { x, z, angle, length, width, at };
}
function wave(p, from, to, at, duration) {
  return { ...circle(p, from + 0.44, at, from - 0.44), from, to, duration };
}
function cone(p, angle, r, half, at) {
  return { ...circle(p, r, at), angle, half };
}
function charge(b, p, a, burning) {
  // Intersect the committed path with the arena boundary.
  const along = b.x * sin(a) + b.z * cos(a);
  const boundary = Math.sqrt(Math.max(0, along * along + arena ** 2 - b.x ** 2 - b.z ** 2)) - along;
  const length = Math.min(dist(b, p) + 4.8, Math.max(0, boundary));
  const lane = strip(b, a, length, burning ? 1.52 : 1.24, burning ? 1.35 : 1.12);
  lane.duration = Math.max(0.18, length / (burning ? 15 : 21));
  lane.charge = true;
  const zones = [lane];
  if (burning) {
    for (let d = 1; d < length; d += 2.35)
      zones.push(circle(offset(b, a, d), 1.48, lane.at + lane.duration + 0.68));
  }
  return zones;
}
const patterns = {
  'Prism Titan': (b, p, a, n) => {
    const fast = b.hp < b.max / 2;
    const reach = 20 + hyp(b.x, b.z);
    const waves = Array.from({ length: fast ? 3 : 2 }, (_, i) =>
      wave(b, 0.6, reach, 1.05 + i * (fast ? 1.18 : 1.55), reach / (fast ? 10 : 8)),
    );
    return ['Solar Tide', fast ? 'Jump all three rings' : 'Jump both rings', '#ff6329', waves];
  },
  'Bell Keeper': (b, p, a, n) => [
    'Bronze Chime',
    'Jump the ring',
    '#ffcb54',
    [wave(b, 0.6, Math.max(12, dist(b, p) + 3), 0.84, Math.max(1.65, dist(b, p) / 7 + 0.4))],
  ],
  Redwing: (b, p, a) => ['Crimson Rush', 'Sidestep the charge', '#ff6343', charge(b, p, a, false)],
  'Oni King': (b, p, a, n) =>
    n % 2
      ? ['Earthsplitter', 'Dodge the landing', '#ff963c', [{ ...circle(p, 3.55, 1.42), leap: true }]]
      : [
          'Iron Club',
          'Leave the cone',
          '#ff794b',
          [cone(b, a, Math.max(8, dist(b, p) + 2), 0.73, 1.15)],
        ],
  'Rime Stag': (b, p, a) => [
    'Hoarfrost',
    'Dodge the ice trail',
    '#6ceaff',
    [-2, -1, 0, 1, 2].map((i) => circle(offset(p, a, i * 2.35), 1.68, 1.45 + i * 0.25)),
  ],
  'Snow Harrier': (b, p, a, n) => {
    const dir = a + (n % 2 ? PI / 2 : 0);
    return [
      'Ice Talons',
      'Slip between lanes',
      '#96faff',
      [-1, 0, 1].map((i) =>
        strip(offset(offset(p, dir, -8), dir + PI / 2, i * 4.4), dir, 16, 1.04, 1.18),
      ),
    ];
  },
  'Glacier Warden': (b, p, a, n) =>
    n % 2
      ? ['Shatter', 'Jump the second burst', '#b1eeff', [circle(p, 2.4, 1), circle(p, 4.7, 2.03, 2.4)]]
      : ['Eye of Winter', 'Find the clear center', '#54caff', [circle(p, 7, 1.52, 2.08)]],
  'Cinder Bull': (b, p, a) => [
    'Scorched Earth',
    'Dodge, then avoid the trail',
    '#ff992d',
    charge(b, p, a, true),
  ],
  'Pyre Kite': (b, p, a) => [
    'Fire Rain',
    'Keep moving',
    '#ffb433',
    [0, 1, 2].map((i) => ({ ...circle(p, 1.89, 1 + i * 0.7), trackUntil: i * 0.7 })),
  ],
  'Ash Tyrant': (b, p, a, n) => {
    const dir = n % 2 ? -1 : 1;
    return [
      'Dragon Breath',
      'Dodge across the sweep',
      '#ff6f32',
      [-2, -1, 0, 1, 2].map((i) =>
        cone(b, a + dir * i * 0.42, Math.max(10, dist(b, p) + 3), 0.26, 1.69 + i * 0.35),
      ),
    ];
  },
  Rootbinder: (b, p, a, n) => [
    'Briar Cross',
    'Move diagonally',
    '#64f7b0',
    [0, PI / 2].map((v) => {
      const dir = a + v + ((n % 2) * PI) / 4;
      return strip(offset(p, dir, -9), dir, 18, 1.1, 1.3);
    }),
  ],
  'Dusk Moth': (b, p) => [
    'Moon Snare',
    'Jump the closing ring',
    '#e19bff',
    [wave(p, 8.5, 0, 0.66, 1.76)],
  ],
  'Violet Empress': (b, p, a, n) =>
    n % 2
      ? [
          'Thorn Waltz',
          'Dodge the turning vines',
          '#ff94da',
          [0, 1, 2, 3].map((i) => {
            const dir = a + (i * PI) / 4;
            return strip(offset(p, dir, -9), dir, 18, 0.96, 1 + i * 0.39);
          }),
        ]
      : [
          'Royal Bloom',
          'Escape through a gap',
          '#e298ff',
          [
            circle(p, 2.48, 1.15),
            ...Array.from({ length: 6 }, (_, i) =>
              circle(offset(p, a + (TAU * i) / 6, 3.9), 1.42, 1.78),
            ),
          ],
        ],
};

function beginAttack(b, a) {
  const [name, cue, color, zones] = patterns[b.name](b, game.player, a, b.pattern++);
  b.cast = {
    name,
    cue,
    color,
    zones,
    time: 0,
    x: b.x,
    z: b.z,
    end: Math.max(...zones.map((z) => z.at + (z.duration || 0))),
  };
  b.a = a;
  playTone(b.name === 'Bell Keeper' ? 720 : 220, 440, 0.47, 0.045);
}

function contains(z, p) {
  const dx = p.x - z.x,
    dz = p.z - z.z;
  if (z.length != null) {
    const forward = dx * sin(z.angle) + dz * cos(z.angle);
    return (
      forward >= 0 && forward <= z.length && Math.abs(dx * cos(z.angle) - dz * sin(z.angle)) <= z.width
    );
  }
  const r = hyp(dx, dz);
  if (r > z.r || r < z.inner) return false;
  return !z.half || dx * sin(z.angle) + dz * cos(z.angle) >= r * cos(z.half);
}

function strike(b, z) {
  if (z.hit || (!z.charge && game.player.y > 0.58)) return;
  z.hit = true;
  if (b.titan) return hurt(40);
  const frost = game.region === 1;
  if (frost && game.player.immune <= 0) {
    game.player.chillUntil = game.time + 1.6;
    hint('Chilled · Movement slowed', 1.6);
  }
  hurt(z.charge ? 34 : frost ? 19 : b.rank === 2 ? 29 : 23);
}

function applyZone(b, z, c, dt) {
  const p = game.player,
    t = c.time - z.at;
  if (c.time < z.trackUntil) {
    z.x = p.x;
    z.z = p.z;
  }
  if (z.leap) {
    const u = clamp((c.time - 0.34) / (z.at - 0.34), 0, 1);
    b.x = c.x + (z.x - c.x) * u;
    b.z = c.z + (z.z - c.z) * u;
    b.lift = 3.45 * sin(PI * u);
  }
  if (t < 0 || z.done || b.hp <= 0) return;
  const u = z.duration ? Math.min(t / z.duration, 1) : 1;
  if (z.charge) {
    // Swept collision, so the charge cannot skip a player on a slow frame.
    const prev = Math.max(0, (t - dt) / z.duration) * z.length;
    const d = z.length * u;
    const pos = offset(z, z.angle, d);
    b.x = pos.x;
    b.z = pos.z;
    const along = (p.x - z.x) * sin(z.angle) + (p.z - z.z) * cos(z.angle);
    if (contains(z, p) && along >= prev - z.width && along <= d + z.width) strike(b, z);
    if (Math.floor(prev) !== Math.floor(d)) burst(b.x, b.z, c.color, 4);
  } else {
    if (z.from != null) {
      const r = z.from + (z.to - z.from) * u;
      z.r = r + 0.44;
      z.inner = Math.max(0, r - 0.44);
    }
    if (contains(z, p) || (b.titan && z.inner < 0.5 && dist(p, z) < 0.6)) strike(b, z);
  }
  if (u === 1) {
    z.done = true;
    const impact = z.charge ? b : z;
    if (!z.length && !z.half && !z.inner) ripple(impact, z.r, c.color);
    burst(impact.x, impact.z, c.color, 10);
    playTone(z.charge ? 180 : 125, 47, 0.23, 0.04, 'triangle');
  }
}

// Return true while the attack owns movement and collision. A short recovery
// lets the mage punish a missed charge or landing without taking contact damage.
function bossTurn(b, dt, angle) {
  b.motion += dt;
  if (b.trial || b.exposed > 0) return true;
  if (!b.cast) {
    b.attack -= dt * (b.enraged > 0 ? 2 : 1);
    if (b.attack > 0 || (!b.titan && b.root > 0)) return false;
    if (b.titan && b.pattern % 3 !== 0) {
      beginElement(b);
      return true;
    }
    beginAttack(b, angle);
  }
  const c = b.cast;
  c.time += dt;
  for (const z of c.zones) applyZone(b, z, c, dt);
  if (c.time > c.end + (c.zones[0].charge ? 0.86 : 0.34)) {
    b.cast = null;
    b.lift = 0;
    b.attack = b.titan
      ? b.hp < b.max / 2
        ? 0.9
        : 1.4
      : (b.hp < b.max * 0.5 ? 0.77 : 1.18) / regions[game.region].pace;
  }
  return true;
}
export { bossTurn };
