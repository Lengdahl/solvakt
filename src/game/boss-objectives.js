import { game, hint } from '../core/session.js';
import { cos, sin, dist, hyp, TAU, clamp } from '../core/math.js';
import { playTone } from '../core/audio.js';
import { burst, ripple, hurt } from './combat.js';
import { arena } from './constants.js';

// One uninterrupted challenge between regular attacks. The same markers drive
// collisions, the world-space effects, and the radar.
const objectives = {
  'Bell Keeper': {
    name: 'Silent Chime',
    kind: 'seal',
    cue: 'Hold the gold seal',
    duration: 6,
    color: '#ffcf51',
  },
  Redwing: {
    name: 'Blood Flock',
    kind: 'flock',
    cue: 'Defeat the fledglings',
    duration: 7,
    color: '#ff7356',
  },
  'Oni King': {
    name: 'Iron Guard',
    kind: 'dash',
    cue: 'Dash through the king',
    duration: 6,
    color: '#ffbf54',
  },
  'Rime Stag': {
    name: 'Spirit Offering',
    kind: 'wisps',
    cue: 'Catch the healing wisps',
    duration: 7,
    color: '#73ffcd',
  },
  'Snow Harrier': {
    name: 'Whiteout',
    kind: 'run',
    cue: 'Run to stay warm',
    duration: 6,
    color: '#88edff',
  },
  'Glacier Warden': {
    name: 'Frost Locks',
    kind: 'locks',
    cue: 'Touch both crystals',
    duration: 6,
    color: '#5eefff',
  },
  'Cinder Bull': {
    name: 'Overheat',
    kind: 'rage',
    cue: 'Deal damage to stop the rage',
    duration: 6,
    color: '#ff8844',
  },
  'Pyre Kite': {
    name: 'Fireheart',
    kind: 'freeze',
    cue: 'Use Winter Bell near the kite',
    duration: 6,
    color: '#ffad3d',
  },
  'Ash Tyrant': {
    name: 'Broodfire',
    kind: 'eggs',
    cue: 'Run over the eggs',
    duration: 8,
    color: '#ff9955',
  },
  Rootbinder: {
    name: 'Life Siphon',
    kind: 'tether',
    cue: 'Break the link · Run 9m away',
    duration: 5,
    color: '#87f680',
  },
  'Dusk Moth': {
    name: 'Moon Dust',
    kind: 'still',
    cue: 'Stand still for 1.5s',
    duration: 5,
    color: '#ccb0ff',
  },
  'Violet Empress': {
    name: 'Royal Court',
    kind: 'court',
    cue: 'Kill both linked guards',
    duration: 8,
    color: '#ff9cee',
  },
};

// Search around the mage so the whole formation is reachable even at the rim.
export function formation(b, count, distance, spread, offset = 0) {
  const p = game.player;
  const aim = Math.atan2(b.x - p.x, b.z - p.z) + offset;
  for (let turn = 0; turn < 24; turn++) {
    const angle = aim + ((turn % 2 ? 1 : -1) * Math.ceil(turn / 2) * TAU) / 24;
    const points = Array.from({ length: count }, (_, i) => {
      const a = angle + (i - (count - 1) / 2) * spread;
      return { x: p.x + distance * sin(a), z: p.z + distance * cos(a) };
    });
    if (points.every((o) => hyp(o.x, o.z) < arena - 0.65)) return points;
  }
  // Facing the center always leaves room for these short arcs.
  return Array.from({ length: count }, (_, i) => ({ x: (i - (count - 1) / 2) * 3, z: 0 }));
}

function summon(b, at, type, spawn) {
  const f = spawn(type);
  Object.assign(f, at, { summoner: b, drake: b.trial.kind === 'eggs', attack: Infinity });
  f.hp = f.max = Math.round((type === 2 ? 125 : 28 + 10 * b.rank) * (1 + game.region * 0.25));
  f.s = type === 2 ? 1.18 : 0.78;
  f.speed = type === 2 ? 1.6 : 2.55;
  burst(f.x, f.z, b.trial.color, 10);
  return f;
}

export function beginElement(b, move) {
  const seeds = move === 'seeds';
  const fast = b.stage === 2 || b.hp < b.max / 2;
  const config = seeds
    ? {
        kind: 'seeds',
        name: 'Heartseed',
        cue: fast ? 'Collect all three seeds' : 'Collect both seeds',
        count: fast ? 3 : 2,
        color: '#65ff95',
        duration: fast ? 3.95 : 4.5,
      }
    : {
        kind: 'shelter',
        name: 'Winterfall',
        cue: 'Be in the blue ring at impact',
        color: '#69dfff',
        duration: fast ? 2.05 : 2.65,
        radius: fast ? 1.35 : 1.75,
      };
  begin(b, null, config);
}

function begin(b, spawn, config = objectives[b.name]) {
  const p = game.player;
  b.objectiveUsed = true;
  const t = (b.trial = {
    ...config,
    time: 0,
    initial: b.hp,
    progress: 0,
    marks: [],
    adds: [],
    x: p.x,
    z: p.z,
  });
  switch (t.kind) {
    case 'seeds':
      t.marks = formation(b, t.count, 4.6, t.count === 3 ? 0.96 : 1.58);
      if (t.count === 3) {
        // Keep the middle seed in front of the Titan after a charge.
        const center = t.marks[1];
        center.x = (p.x + center.x) / 2;
        center.z = (p.z + center.z) / 2;
      }
      t.radius = 1.28;
      break;
    case 'shelter':
      t.marks = formation(b, 1, 6, 0, Math.PI / 3);
      break;
    case 'seal':
      t.marks = formation(b, 1, 3.8, 0);
      t.radius = 1.6;
      break;
    case 'wisps':
    case 'locks':
      t.marks = formation(b, 2, 4, 1.55);
      t.radius = 1.25;
      break;
    case 'eggs':
      t.marks = formation(b, 3, 4.6, 0.96);
      t.radius = 1.22;
      break;
    case 'court':
    case 'flock': {
      const royal = t.kind === 'court';
      t.adds = formation(b, royal ? 2 : 3, 4.8, royal ? 1.9 : 1.04).map((at) =>
        summon(b, at, royal ? 2 : 1, spawn),
      );
      break;
    }
    case 'freeze':
      p.novaCD = 0;
      break;
    case 'dash':
      p.dashCD = 0;
      break;
  }
  for (const o of t.marks) {
    o.startX = o.x;
    o.startZ = o.z;
    ripple(o, t.radius, t.color);
  }
  ripple(b, b.s, t.color);
  playTone(235, 690, 0.44, 0.055, 'triangle');
}

function complete(b, success, spawn) {
  const t = b.trial;
  let message;
  if (success) {
    b.exposed = 3;
    message = 'Staggered · +35% damage for 3s';
    burst(b.x, b.z, '#ffec82', 21);
    playTone(550, 1100, 0.35, 0.054);
  } else if (t.kind === 'seeds') {
    const missed = t.marks.filter((o) => !o.done).length;
    b.hp = Math.min(b.max, b.hp + Math.round(b.max * 0.025 * missed));
    hurt(22 * missed, { hazard: true });
    message = 'Seeds drained · Titan heals ' + 2.5 * missed + '%';
    ripple(b, b.s, t.color);
  } else if (t.kind === 'shelter') {
    hurt(44, { hazard: true });
    game.player.chillUntil = game.time + 2.4;
    message = 'Winterfall · Chilled for 2.4s';
  } else if (t.kind === 'eggs') {
    const left = t.marks.filter((o) => !o.done);
    for (const o of left) summon(b, { x: o.x, z: o.z }, 1, spawn);
    message = left.length === 1 ? 'One drake hatched' : 'Eggs hatched · ' + left.length + ' drakes';
  } else if (t.kind === 'flock') {
    message = 'Fledglings remain';
  } else if (t.kind === 'run') {
    game.player.chillUntil = game.time + 3;
    message = 'Chilled · Movement slowed';
  } else if (t.kind === 'rage' || t.kind === 'freeze') {
    b.enraged = 8;
    message = 'Enraged · Faster attacks for 8s';
  } else {
    const fraction =
      t.kind === 'wisps'
        ? 0.05 * t.marks.filter((o) => !o.done).length
        : t.kind === 'court'
          ? 0.05 * t.adds.filter((f) => f.hp > 0).length
          : 0.07;
    b.hp = Math.min(b.max, b.hp + Math.round(b.max * fraction));
    message = 'Boss healed · +' + Math.round(100 * fraction) + '% HP';
    ripple(b, b.s * 1.35, '#69ffb5');
  }
  hint(message, success ? 3 : 1.7);
  b.trial = null;
  b.attack = success ? 0.65 : 1.2;
}

function touchMarks(b, t, dt) {
  for (const o of t.marks) {
    if (o.done) continue;
    if (t.kind === 'wisps') {
      const u = clamp(t.time / t.duration, 0, 1);
      o.x = o.startX + (b.x - o.startX) * u;
      o.z = o.startZ + (b.z - o.startZ) * u;
    }
    const inside = dist(game.player, o) <= t.radius;
    if (t.kind === 'seal') {
      t.progress = inside ? t.progress + dt / 1.25 : 0;
      if (t.progress < 1) continue;
    } else if (!inside) continue;
    o.done = true;
    burst(o.x, o.z, t.color, 12);
    ripple(o, t.radius, t.color);
    playTone(640, 970, 0.15, 0.035);
  }
  const done = t.marks.filter((o) => o.done).length;
  if (t.kind !== 'seal') t.progress = done / t.marks.length;
  return done === t.marks.length;
}

export function updateObjective(b, dt, spawn) {
  if (!b || b.hp <= 0) return;
  if (b.enraged > 0) b.enraged = Math.max(0, b.enraged - dt);
  if (b.exposed > 0) b.exposed = Math.max(0, b.exposed - dt);
  // Wait for the player to be within reach before asking them to interact.
  if (!b.objectiveUsed && !b.cast && b.hp <= b.max * 0.67 && objectives[b.name]) {
    const distance = dist(game.player, b);
    if (distance <= (b.name === 'Rootbinder' ? 7.5 : 14)) begin(b, spawn);
  }
  const t = b.trial;
  if (!t) return;
  const p = game.player;
  t.time += dt;
  let success = false;
  if (t.kind === 'shelter') {
    t.progress = dist(p, t.marks[0]) <= t.radius ? 1 : 0;
    if (t.time < t.duration) return;
    success = !!t.progress;
    ripple(t.marks[0], 9, t.color);
    burst(p.x, p.z, t.color, 22);
  } else if (t.marks.length) success = touchMarks(b, t, dt);
  else if (t.adds.length) {
    t.progress = t.adds.filter((f) => f.hp <= 0).length / t.adds.length;
    success = t.progress === 1;
  } else {
    switch (t.kind) {
      case 'dash':
        success = p.dash > 0 && dist(p, b) < 1.26 + b.s * 0.46;
        break;
      case 'freeze':
        success = !!t.interrupted;
        break;
      case 'tether':
        t.progress = dist(p, b) / 9;
        if (t.time >= 2 && !t.drained && t.progress < 1) {
          t.drained = true;
          hurt(12, { hazard: true });
        }
        break;
      case 'rage':
        t.progress = (t.initial - b.hp) / (b.max * 0.075);
        break;
      case 'run':
        t.progress += dist(p, t) / 14;
        t.x = p.x;
        t.z = p.z;
        break;
      case 'still':
        t.progress = p.moving || p.jumpTime > 0 ? 0 : t.progress + dt / 1.5;
        break;
    }
    success ||= t.progress >= 1;
  }
  if (success || t.time >= t.duration) complete(b, success, spawn);
}

export function objectiveCue(t) {
  let extra = '';
  if (t.kind === 'shelter')
    return (
      (t.progress ? 'Sheltered · Stay inside' : 'Enter the blue ring') +
      ' · ' +
      (t.duration - t.time).toFixed(1) +
      's'
    );
  if (t.adds.length || t.marks.length > 1) {
    const count = t.adds.length || t.marks.length;
    extra = ' ' + Math.round(count * t.progress) + '/' + count;
  } else if (!['dash', 'freeze'].includes(t.kind)) extra = ' ' + Math.floor(100 * t.progress) + '%';
  return (
    (game?.vanguard && t.kind === 'freeze'
      ? 'Use Counterguard near the kite'
      : game?.ranger && t.kind === 'freeze'
        ? 'Use Briarburst near the kite'
        : game?.soul && t.kind === 'freeze'
          ? 'Use Grave Chill near the kite'
          : t.cue) +
    extra +
    ' · ' +
    Math.ceil(t.duration - t.time) +
    's'
  );
}
