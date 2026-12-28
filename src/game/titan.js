import { game, hint } from '../core/session.js';
import { playTone } from '../core/audio.js';
import { cos, sin, clamp, hyp } from '../core/math.js';
import { arena } from './constants.js';
import { formation } from './boss-objectives.js';
import { burst, ripple } from './combat.js';

export const flightDuration = 15;
export const healingPerWarden = 216;
const travel = 0.72;

export function setupTitan(b) {
  const max = 48000;
  Object.assign(b, {
    x: 0,
    z: 0,
    a: 0,
    s: 2.85,
    speed: 2.72,
    hp: max,
    max,
    titan: true,
    // Damage stops at the next transition even if several spells land in one frame.
    hpFloor: max * 0.65,
    stage: 0,
  });
}

function interrupt(b) {
  b.cast = null;
  b.trial = null;
  b.exposed = 0;
  b.frozen = b.root = b.lift = 0;
  b.attack = 1.35;
  game.warnings = [];
  ripple(b, 4, '#ffec93');
}

function takeOff(b) {
  interrupt(b);
  // Keep the aerial phase and both wardens targetable without a dormant rival.
  if (b.echo) b.echo.hp = 0;
  b.stage = 1;
  b.hpFloor = b.max * 0.3;
  b.flight = { time: 0, next: 0.65, volley: 0 };
  playTone(104, 820, 0.75, 0.08, 'triangle');
}

function summonWardens(b, spawn) {
  interrupt(b);
  b.stage = 2;
  b.hpFloor = 0;
  b.wardens = formation(b, 2, 6, 1.48).map((pos, i) => {
    const w = spawn(2);
    Object.assign(w, pos, {
      name: i ? 'Rime Herald' : 'Thornweaver',
      warden: true,
      summoner: b,
      color: i ? '#67dfff' : '#74ff99',
      hp: Math.round(2800 * game.rules.hp),
      max: Math.round(2800 * game.rules.hp),
      s: 1.55,
      attack: i ? 2.45 : 0.9,
      pattern: 0,
      motion: 0,
      speed: 2.35 * game.rules.speed,
    });
    burst(w.x, w.z, w.color, 18);
    return w;
  });
  playTone(165, 1120, 0.62, 0.09, 'triangle');
}

// Reconcile both direct spell hits and impacts that arrive after the enemy turn.
// A healed Titan never repeats a threshold it has already crossed.
export function syncTitan(b, spawn) {
  if (!b?.titan) return;
  if (b.wardens) {
    if (b.wardens.every((w) => w.hp > 0)) return;
    b.wardens = b.wardens.filter((w) => w.hp > 0);
    if (!b.wardens.length) {
      b.wardens = null;
      b.attack = 1.35;
      burst(b.x, b.z, '#a4fff2', 24);
      hint('Shield broken · Attack the Titan', 1.35);
      playTone(820, 185, 0.45, 0.08, 'triangle');
    }
    return;
  }
  if (b.flight || b.hp > b.hpFloor) return;
  if (b.stage === 0) takeOff(b);
  else if (b.stage === 1) summonWardens(b, spawn);
}

// The fireball and its warning share a fixed landing point and clock.
function volley(b, flight) {
  const p = game.player;
  const fan = ++flight.volley % 4 === 0;
  for (const side of fan ? [-1, 0, 1] : [0]) {
    const x = p.x + side * 3.65 * cos(b.a),
      z = p.z - side * 3.65 * sin(b.a);
    if (side && hyp(x, z) > arena + 0.5) continue;
    game.warnings.push({
      x,
      z,
      r: side ? 1.38 : 1.65,
      life: travel,
      full: travel,
      fireball: { x: b.x + 1.4 * sin(b.a), y: b.lift + 3.1, z: b.z + 1.4 * cos(b.a) },
    });
  }
  playTone(fan ? 640 : 410, 85, 0.19, 0.04, 'triangle');
}

export function updateTitan(b, dt, spawn) {
  syncTitan(b, spawn);
  if (b.wardens) {
    b.hp = Math.min(b.max, b.hp + dt * healingPerWarden * b.wardens.length);
    return;
  }
  const f = b.flight;
  if (!f) return;
  f.time += dt;
  b.a = Math.atan2(game.player.x - b.x, game.player.z - b.z);
  const u = clamp(Math.min(f.time, flightDuration - f.time) / 0.65, 0, 1);
  b.lift = (3.25 + 0.22 * sin(f.time * 3.7)) * u * u * (3 - 2 * u);
  if (f.time >= f.next && f.next + travel < flightDuration) {
    volley(b, f);
    f.next += f.time < 7.5 ? 0.6 : 0.47;
  }
  if (f.time >= flightDuration - 1e-8) {
    b.flight = null;
    b.lift = 0;
    game.warnings = [];
    ripple(b, 4, '#ff9b48');
    hint('Titan grounded', 1.25);
    syncTitan(b, spawn);
  }
}
