import { nyra, nyraPose } from './models/nyra.js';
import { abyss, drawRift, riftRadar } from './rift-effects.js';
import { islands, islandRadius } from '../game/riftfall.js';
import { rim, rimPose, islandClips } from './models/crumbling-rim.js';
import { drawPack } from './ranger-effects.js';
import { keeper, keeperPose } from './models/keeper.js';
import { drawKeeper, keeperRadar } from './keeper-effects.js';
import { guard, pyre, guardPose } from './models/undead.js';
import { drawMarkers, drawObjective } from './objective-effects.js';
import { drawFireball, drawTitanPhase } from './titan-effects.js';
import { wardens, wardenPose } from './models/wardens.js';
import { titan } from './models/titan.js';
import { guardianPose, drawAttack, drawStrike } from './boss-effects.js';
import { attackFrame, attackGround } from './attack-ground.js';
import { PI, TAU, clamp, cos, hyp, rand, sin } from '../core/math.js';
import { mode } from '../core/session.js';
import { finale, arena, orrery, riftfall } from '../game/constants.js';
import { magePose } from './animation.js';
import { camYaw, zoom } from './camera.js';
import { mesh, point, ring, shadowAt, terrain } from './drawing.js';
import { loadRegion, props, regionId } from './environment.js';
import { adapt, budget, gpu, quality } from './graphics.js';
import { creatures, hatchling } from './models/enemies.js';
import { sweep } from './particles.js';
import { drawBones, drawSkullFire, drawFuneralFire } from './necromancer-effects.js';
import { drawMagic, iceCrown } from './spell-effects.js';
import {
  H,
  RH,
  RW,
  W,
  X0,
  Z0,
  ca,
  camOffset,
  circ,
  cp,
  ctx,
  fl,
  glow,
  img,
  out,
  project,
  sa,
  scale,
  screen3d,
  setupCamera,
  sp,
} from './viewport.js';

const motes = Array.from({ length: 270 }, () => [rand() * 42 - 21, rand() * 42 - 21, rand() * 6]);

const gardenSky = new Image();
gardenSky.src = new URL('../../assets/images/veilgarden.webp', import.meta.url);
const skies = new Image();
skies.src = new URL('../../assets/images/realms.webp', import.meta.url);

const sky = new Image();
sky.src = new URL('../../assets/images/sky.webp', import.meta.url);

function panorama() {
  const horizon = H * (0.5 - ((sp / cp) * fl) / RH);
  ctx.fillStyle = '#153653';
  ctx.fillRect(0, 0, W, H);
  if (!sky.naturalWidth) return;
  const sw = Math.max(W * 0.98, H * 1.78),
    sh = sw / 3;
  let offset = W * 0.5 - sw * (0.5 + (camYaw * 2) / TAU),
    y = horizon - sh * 0.742;
  let n = Math.floor(-offset / sw);
  for (let i = n; offset + i * sw < W; i++) {
    ctx.save();
    ctx.translate(offset + i * sw + (i % 2 ? sw : 0), y);
    if (i % 2) ctx.scale(-1, 1);
    if (regionId === finale || regionId === orrery || regionId === riftfall)
      ctx.drawImage(sky, 0, 0, sw + 1, sh);
    else if (regionId === 3 && gardenSky.naturalWidth) ctx.drawImage(gardenSky, 0, 0, sw + 1, sh);
    else if (regionId && skies.naturalWidth)
      ctx.drawImage(skies, 0, regionId === 1 ? 0 : 515, 1536, 507, 0, 0, sw + 1, sh);
    else ctx.drawImage(sky, 0, 0, sw + 1, sh);
    ctx.restore();
  }
}

function radar(game) {
  let size = clamp(Math.min(W, H) * 0.078, 37, 67),
    x = W - Math.max(0.03 * W, 20) - size,
    y = (H < 540 ? 64 : 88) + size;
  ctx.save();
  ctx.translate(x, y);
  circ(ctx, 0, 0, size, '#061329c2');
  ctx.strokeStyle = '#e7b76fa6';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  if (game.boss?.keeper || game.boss?.rift) {
    if (game.boss.rift) riftRadar(game.boss, game.player, size);
    else keeperRadar(game, size);
    ctx.restore();
    return;
  }
  circ(ctx, 0, 0, size * 0.53, '#28426644');
  ctx.strokeStyle = '#9fcaed42';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, size, -PI / 2 - Math.atan(RW / 2 / fl), -PI / 2 + Math.atan(RW / 2 / fl));
  ctx.fillStyle = '#8de4ff2e';
  ctx.fill();
  let p = game.player;
  for (let f of [...game.drops, ...game.foes]) {
    let dx = f.x - p.x,
      dz = f.z - p.z,
      d = hyp(dx, dz),
      k = (size * 0.92) / Math.max(14, d);
    if (d > 14 && f.type !== 3) continue;
    circ(
      ctx,
      k * (dx * ca + dz * sa),
      k * (dz * ca - dx * sa),
      f.type == null ? 1.55 : f.type === 3 ? 5 : 3,
      f.type == null
        ? f.heal
          ? '#7eff97'
          : '#65f6ff'
        : f.type === 3
          ? '#ffc249'
          : f.warden
            ? f.color
            : f.summoner
              ? '#ffaad9'
              : '#ff6557',
    );
  }
  for (const o of game.boss?.trial?.marks || []) {
    if (o.done) continue;
    const dx = o.x - p.x,
      dz = o.z - p.z,
      k = (size * 0.92) / Math.max(14, hyp(dx, dz));
    const u = k * (dx * ca + dz * sa),
      v = k * (dz * ca - dx * sa);
    circ(ctx, u, v, 5.5, '#071323');
    circ(ctx, u, v, 4.2, game.boss.trial.color);
    circ(ctx, u, v, 2, '#fff');
  }
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 5);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 5);
  ctx.closePath();
  ctx.fillStyle = '#fff3c0';
  ctx.fill();
  ctx.restore();
}

function danger(p, foes) {
  let occupied = new Set(),
    center = project(p.x, 1.16, p.z)[0] / scale;
  for (let f of foes) {
    const u = f.x - p.x,
      v = f.z - p.z,
      side = u * ca + v * sa,
      front = u * sa - v * ca,
      d = hyp(u, v);
    if (d > 3.7 || (front > 0 && Math.abs(side) < (front * RW) / (2 * fl))) continue;
    const a = Math.atan2(side, front),
      id = Math.round(a * 5);
    if (occupied.has(id)) continue;
    occupied.add(id);
    const x = center + sin(a) * Math.min(0.24 * W, 0.23 * H),
      y = H * 0.61 - cos(a) * H * 0.155;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = f.frozen > 0 ? '#62dfff' : d < 1.6 ? '#ff3e37' : '#ffaf5d';
    ctx.strokeStyle = '#411930';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(9, 6);
    ctx.lineTo(0, 2);
    ctx.lineTo(-9, 6);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

function renderScene(game) {
  loadRegion(game.challenge?.id ?? game.region);
  const startTime = performance.now();
  const { player: p, foes, warnings, fx, drops, time: t } = game;
  setupCamera(p, gpu, budget, regionId === riftfall);
  panorama();
  const rift = game.riftTerrain;
  if (rift) abyss(game.time, islands[rift.island].color);
  const pose = magePose(game);
  const attacks = attackFrame(game);
  const art = attackGround(attacks, quality, !gpu);
  const clips = islandClips(rift);
  if (gpu) gpu.begin(game, pose, art, clips);
  else terrain(art, clips);
  const shattered = rift && !rift.shores[rift.island].radius;
  const companionY = shattered ? p.y - p.fall.height : 0;
  if (!shattered) {
    if (!p.fall) shadowAt(p.x, p.z, 0.54 - 0.113 * p.y);
    for (let f of foes) shadowAt(f.x, f.z, f.s * 0.43);
    for (const m of game.minions) shadowAt(m.x, m.z, 0.33);
    for (const w of game.wolves || []) shadowAt(w.x, w.z, 0.45);
    if (game.bird) shadowAt(game.bird.x, game.bird.z, 0.23);
  }
  if (gpu) gpu.solids();
  let lights = [];
  for (let o of props) {
    const shore = rift?.shores[o.id];
    if (o.t === 'isle') {
      if (shore?.radius !== 0) mesh(o.m, o.x, 0, o.z, 0, shore ? shore.radius / islandRadius : 1);
      const falling = rimPose(shore?.fall, t);
      if (falling) mesh(rim, o.x, 0, o.z, 0, 1, false, false, falling);
      continue;
    }
    if (shore && (!shore.radius || (o.t === 'portal' && !rift.shores[o.to].radius))) continue;
    let height = 0;
    if (shore?.spireFallAt != null && o.t === 'tree') {
      // The four outer spires are mounted on the first strip of masonry.
      const age = t - shore.spireFallAt;
      if (age > 1.8) continue;
      height -= 8 * age ** 2;
    }
    let x = o.x - X0,
      z = o.z - Z0,
      d = x * sa - z * ca,
      l = Math.abs(x * ca + z * sa),
      r = o.t === 'tree' ? 3 : o.t === 'gate' ? 4.5 : 1;
    if (d < 1.6 || l > r + ((d + 3) * RW * 0.56) / fl) continue;
    if (d < zoom + 2 && l < r + 0.7 + camOffset && o.t !== 'portal') continue;
    if (o.t === 'portal' && d < zoom && l < 1.95) continue;
    if (o.t === 'tree' && l < 2.8 + camOffset && d < zoom + 5.4) continue;
    mesh(o.m, o.x, height, o.z, o.a, o.s);
    if (o.t === 'light') lights.push(o);
  }
  const heroX = project(p.x, 1.16 + p.y, p.z)[0];
  for (let f of foes) {
    const q = project(f.x, 0.9 * f.s + (f.lift || 0), f.z);
    if (q[2] < 0 || q[2] > 0.5 || q[0] < -fl * f.s * q[2] || q[0] > RW + fl * f.s * q[2]) continue;
    // Keep the line of sight to the mage clear of enemies behind them.
    const behind = (f.z - p.z) * ca - (f.x - p.x) * sa;
    if (behind > 0.35 && Math.abs(q[0] - heroX) < fl * (f.s * 0.55 + 0.25) * q[2]) continue;
    if (gpu) gpu.occluder(f.x, 0.9 * f.s + (f.lift || 0), f.z, 0.34 * f.s, 0.59 * f.s);
    const body = f.rift
      ? nyra
      : f.keeper
        ? keeper
        : f.warden
          ? wardens[f.name]
          : f.titan
            ? titan
            : f.drake
              ? hatchling
              : creatures[f.island ?? regionId][f.type === 3 ? 3 + f.rank : f.type];
    const bossPose = f.rift
      ? nyraPose(f)
      : f.keeper
        ? keeperPose(f)
        : f.warden
          ? wardenPose(f)
          : f.type === 3
            ? guardianPose(f, body)
            : null;
    mesh(
      body,
      f.x,
      bossPose ? bossPose.y : 0.19 + 0.1 * sin(t * 4 + f.seed),
      f.z,
      f.a,
      f.s,
      !f.titan && !f.keeper && !f.rift && f.flash > 0,
      !f.titan && !f.keeper && !f.rift && f.frozen > 0,
      bossPose,
    );
  }
  for (const m of game.minions) {
    const q = project(m.x, 0.75, m.z);
    if (q[2] <= 0 || q[2] > 0.53 || (q[2] > 0.24 && Math.abs(q[0] - heroX) < fl * 0.11)) continue;
    mesh(
      guard,
      m.x,
      companionY + 0.03 + (m.moving ? 0.055 * Math.abs(sin(m.stride)) : 0),
      m.z,
      m.angle,
      m.knight ? 1.64 : 0.97,
      false,
      false,
      guardPose(m),
    );
  }
  if (game.skull) {
    const { x, y, z, angle } = game.skull;
    mesh(pyre, x, y, z, angle, 0.81);
    drawSkullFire(game.skull, t);
  }
  if (game.ranger) drawPack(game, companionY);
  for (const mark of attacks) drawStrike(mark);
  if (game.boss?.trial) drawMarkers(game.boss.trial, t);
  for (const e of game.spells) {
    if (e.kind === 'frost') iceCrown(e, t);
    if (e.kind === 'pyreRing') drawFuneralFire(e, t);
    if (e.kind === 'boneSpikes' || e.kind === 'marrowSpike') drawBones(e, t);
  }
  mesh(
    pose.m,
    p.x,
    pose.bob,
    p.z,
    pose.rot,
    1,
    p.immune > 0.4 && Math.floor(t * 12) % 2 === 0,
    false,
    pose,
  );
  if (!gpu) out.putImageData(img, 0, 0);
  ctx.drawImage(gpu ? gpu.canvas : screen3d, 0, 0, W, H);
  for (let o of lights) {
    let q = point(o.x, 1.22 * o.s, o.z);
    if (q)
      glow(
        ctx,
        q[0],
        q[1],
        q[2] * 1.05,
        regionId === 3 ? '#5cffe2' : regionId === 1 ? '#7cefff' : '#ff912a',
        0.65 + 0.08 * sin(t * 5 + o.x),
      );
  }
  for (let f of foes) {
    let q = point(f.x, f.s * (f.warden ? 2.12 : 1.65) + 0.3, f.z);
    if (!q || (f.type === 3 && !f.echo)) continue;
    let [x, y, k] = q,
      w = clamp(k * f.s * 0.98, 19, 66);
    ctx.fillStyle = '#210f24';
    ctx.fillRect(x - w / 2 - 1, y - 2, w + 2, 5);
    ctx.fillStyle = f.frozen > 0 ? '#84faff' : f.warden ? f.color : f.summoner ? '#ffcc53' : '#f25445';
    ctx.fillRect(x - w / 2, y - 1, (w * f.hp) / f.max, 3);
  }
  if (p.immune > 0) ring(p.x, p.z, 0.76, '#67fcff', 0.014);
  if (!p.fall && (game.boneShield || (game.powers?.shelter && t >= game.wardReady))) {
    for (const a of [0, PI])
      sweep(
        p.x,
        p.y + 0.22,
        p.z,
        0.83,
        a + t * 2,
        2.1,
        0.28,
        game.soul ? '#ce91ff' : '#ffce67',
        0.033,
        0.78,
      );
  }
  for (const e of game.spells) {
    if (e.kind === 'aftershock' && e.count > 0) {
      ring(e.x, e.z, e.r, e.color + 'aa', 0.017, e.color + '20');
      sweep(e.x, 0.08, e.z, e.r * 0.94, t * 3, 2.2, 0.16, e.color, 0.031, 0.72);
    }
  }
  if (!rift && arena - hyp(p.x, p.z) < 9) ring(0, 0, arena, '#ffbe61d6', 0.024);
  for (let d of drops) {
    let q = point(d.x, 0.38 + 0.1 * sin(t * 4 + d.x), d.z);
    if (!q) continue;
    let [x, y, s] = q,
      r = clamp((d.heal ? 0.155 : 0.108) * s, 2.4, 22);
    glow(ctx, x, y, r * 3.2, d.heal ? '#4bff76' : '#18edff', 0.6);
    ctx.fillStyle = d.heal ? '#94ffa2' : '#58faff';
    ctx.beginPath();
    ctx.moveTo(x, y - r * 1.57);
    ctx.lineTo(x + r * 0.75, y);
    ctx.lineTo(x, y + r * 1.57);
    ctx.lineTo(x - r * 0.75, y);
    ctx.fill();
    circ(ctx, x, y - r * 0.21, r * 0.32, 'white');
  }
  if (!p.fall) drawMagic(game, pose);
  for (let f of fx) {
    ctx.globalAlpha = Math.min(1, f.life * 4);
    if (f.r) {
      const u = 1 - f.life / f.full;
      ring(f.x, f.z, f.r * (1 - (1 - u) ** 2), f.color, 0.048);
      if (
        f.color === '#70faad' ||
        f.color === '#fff093' ||
        f.color === '#69ffb5' ||
        f.color === '#83ff7d'
      )
        sweep(f.x, u * 1.35, f.z, 0.62, u * 6, 4.2, 0.56, f.color, 0.036, 1 - u);
    } else {
      let q = point(f.x, f.y, f.z);
      if (q) circ(ctx, q[0], q[1], f.size * q[2], f.color);
    }
    ctx.globalAlpha = 1;
  }
  if (game.boss?.titan) {
    const b = game.boss;
    drawTitanPhase(b, t);
    if (b.frozen > 0) ring(b.x, b.z, 1.8, '#75eaff', 0.065);
    if (b.flash > 0) {
      const q = point(b.x + 1.5 * sin(b.a), b.s + (b.lift || 0), b.z + 1.5 * cos(b.a));
      if (q) glow(ctx, q[0], q[1], 0.74 * q[2], '#ffdc86', b.flash * 9);
    }
  }
  if (game.boss?.rift) drawRift(game.boss, p, t);
  else if (game.boss?.keeper) drawKeeper(game.boss, p, t);
  else if (game.boss) drawObjective(game.boss, p, t);
  drawAttack(attacks);
  for (let w of warnings) {
    ring(w.x, w.z, w.r, w.ice ? '#83ecff' : '#ff5233', 0.038, w.ice ? '#269fff76' : '#ef191846');
    ring(
      w.x,
      w.z,
      w.r * (1 - w.life / w.full),
      w.ice ? '#c5fbff' : '#ffb472',
      0.026,
      w.ice ? '#65daff80' : '#ff42384f',
    );
  }
  for (const w of warnings) if (w.fireball) drawFireball(w, t);
  for (let [x, z, b] of motes) {
    let q = point(
      x + sin(t * 0.72 + b),
      regionId === 1 ? 6 - ((b + t * 1.5) % 6) : regionId === 2 ? (b + t * 1.7) % 6 : 1.4 + sin(t + b),
      z,
    );
    if (q)
      circ(
        ctx,
        q[0],
        q[1],
        Math.min(3, q[2] * 0.021 * (1.1 + sin(b * 3 + t * 2))),
        regionId === 3
          ? '#f5aeff'
          : regionId === 1
            ? '#e4faffec'
            : regionId === 2
              ? '#ff8b38ec'
              : '#ffe994cd',
      );
  }
  let fade = ctx.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.26,
    W / 2,
    H / 2,
    hyp(W, H) * 0.53,
  );
  fade.addColorStop(0, '#05102c00');
  fade.addColorStop(1, game.hurt > 0 ? '#d5243094' : '#02082485');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, W, H);
  danger(p, foes);
  radar(game);
  if (mode === 'play') adapt(performance.now() - startTime);
}

export { renderScene };
