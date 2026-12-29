import { game } from '../core/session.js';
import { dist } from '../core/math.js';
import { hit, ripple, targetable } from './combat.js';
import { heal } from './gear.js';

// Snapshot position and base power at cast time. No retriggering other casts.
export function aftershock(name, target, values, interval, count, fraction, color, drain = false) {
  game.spells.push({
    kind: 'aftershock',
    start: game.time,
    duration: interval * count + 0.12,
    next: interval,
    x: target.x,
    z: target.z,
    r: values.radius,
    power: values.power * fraction,
    interval,
    count,
    name,
    color,
    drain,
  });
}
export function updateAftershocks() {
  for (const e of game.spells) {
    if (e.kind !== 'aftershock') continue;
    while (e.count > 0 && game.time - e.start >= e.next) {
      e.next += e.interval;
      e.count--;
      ripple(e, e.r, e.color);
      let dealt = false;
      for (const f of game.foes)
        if (targetable(f) && dist(f, e) <= e.r && hit(f, e.power, e.name) > 0) dealt = true;
      if (e.drain && dealt) heal(game, 1, e.name);
    }
  }
}
