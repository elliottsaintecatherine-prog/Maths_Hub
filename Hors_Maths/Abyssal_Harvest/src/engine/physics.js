/**
 * Nage, eau en mouvement, pression et caméra.
 * Les courants (fx, fy en px/s²) sont traités comme une eau qui se déplace à f / idleDrag : c'est la vitesse
 * limite d'un corps passif soumis à cette force, et on nage relativement à cette eau.
 */
import { BASE_STATS, PHYSICS } from '../core/config.js';
import { moveCircle } from './collisions.js';

/** Gain d'approche de la vitesse cible (1/s) : adoucit la fin de l'accélération, limitée par accelFactor. */
const SETTLE = 8;
/** Freinage supplémentaire de la vitesse au-delà de la nage normale (fin de dash, recul). */
const EXCESS_DRAG = 7;
/** Le plongeur ralentit en approchant de la surface, pour s'y poser au lieu de la percer. */
const SURFACE_SOFT = 26;
const AIR_GRAVITY = 1400;
/** Bond maximal hors de l'eau. */
const HOP = -18;
/** Part de la vitesse de nage qu'un courant contraire peut prendre : on peut toujours le remonter. */
const CURRENT_CAP = 0.7;
const STRENGTH_RATE = 3;
const TURN_RATE = 9;

export const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
/** Fraction rattrapée en dt par un lissage exponentiel : indépendante du découpage en pas. */
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

export function turnToward(angle, target, k) {
  const d = Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
  const next = angle + d * k;
  return Math.atan2(Math.sin(next), Math.cos(next));
}

/** Vitesse de nage selon le poids ; dirY = composante verticale de la direction (−1 = remontée). */
export function swimSpeed(stats, weight, dirY) {
  const load = Math.min(1, weight / stats.capacity);
  const side = PHYSICS.weightPenaltySide;
  const share = side + (1 - side) * clamp(-dirY, 0, 1);
  return stats.speed * (1 - PHYSICS.weightPenaltyMax * load * share);
}

/** Le dash suit les palmes : il doit rester nettement plus rapide que la nage améliorée. */
export const dashSpeed = (stats) => PHYSICS.dashImpulse + 0.8 * (stats.speed - BASE_STATS.speed);

/** Consommation d'O2 par seconde : 1 à la surface, level.pressure au fond, corrigée par la résistance. */
export function pressureAt(level, stats, y) {
  const ratio = clamp(y / level.world.depth, 0, 1);
  return 1 + (level.pressure - 1) * ratio * (1 - stats.pressureResist);
}

/** Position dans un cycle, toujours positive. */
export const cycle = (time, phase, period) => (((time + phase) % period) + period) % period;

export function stepCurrents(dive, dt) {
  for (const c of dive.currents) {
    if (c.ttl !== undefined) {
      c.ttl -= dt;
      c.on = c.ttl > 1;
      c.dead = c.ttl <= 0;
    } else {
      c.on = c.active >= c.period || cycle(dive.time, c.phase, c.period) < c.active;
    }
    c.strength += ((c.on ? 1 : 0) - c.strength) * ease(STRENGTH_RATE, dt);
  }
}

/** Vitesse de l'eau autour du plongeur, écrite dans dive.sim.water. */
function sampleWater(dive) {
  const { player, stats, sim: { water } } = dive;
  water.x = 0;
  water.y = 0;
  for (const c of dive.currents) {
    if (player.x < c.x || player.x > c.x + c.w || player.y < c.y || player.y > c.y + c.h) continue;
    water.x += (c.fx * c.strength) / PHYSICS.idleDrag;
    water.y += (c.fy * c.strength) / PHYSICS.idleDrag;
  }
  for (const v of dive.vents) {
    if (v.phase === 'active' && inJet(v, player.x, player.y, 0)) water.y -= v.push / PHYSICS.idleDrag;
  }
  const side = CURRENT_CAP * swimSpeed(stats, player.weight, 0);
  water.x = clamp(water.x, -side, side);
  water.y = clamp(water.y, -1.2 * stats.speed, CURRENT_CAP * swimSpeed(stats, player.weight, -1));
  // Au bord de l'air, une eau montante ne doit pas éjecter le plongeur.
  if (water.y < 0) water.y *= clamp(player.y / SURFACE_SOFT, 0, 1);
  return water;
}

function inJet(vent, x, y, margin) {
  return Math.abs(x - vent.x) < vent.w / 2 + margin && y < vent.y + margin && y > vent.y - vent.h - margin;
}

/** Démarre un dash dans la direction demandée, sinon dans celle du corps. */
export function startDash(dive, input) {
  const { player, stats } = dive;
  const n = Math.hypot(input.x, input.y);
  const dx = n > 0.2 ? input.x / n : Math.cos(player.angle);
  const dy = n > 0.2 ? input.y / n : Math.sin(player.angle);
  const speed = dashSpeed(stats);
  player.vx = dx * speed;
  player.vy = dy * speed;
  player.angle = Math.atan2(dy, dx);
  if (Math.abs(dx) > 0.15) player.facing = Math.sign(dx);
  player.dashTime = PHYSICS.dashDuration;
  player.dashCd = PHYSICS.dashCooldown;
  player.invuln = Math.max(player.invuln, PHYSICS.dashInvuln);
  return { dx, dy };
}

/** Avance le plongeur d'un pas ; rend le contact avec la roche. */
export function stepSwim(dive, input, dt) {
  const { player, stats, sim } = dive;
  const water = sampleWater(dive);
  const n = Math.hypot(input.x, input.y);
  if (player.dashTime > 0) player.dashTime -= dt;
  else if (sim.stagger > 0) sim.stagger -= dt;
  else if (n > 0.05) swim(player, stats, input, n, water, dt);
  else glide(player, stats, water, dt);
  // Pesanteur progressive : pleine à 6 px au-dessus de l'eau, sinon la flottaison sautille.
  if (player.y < 0) player.vy += AIR_GRAVITY * Math.min(1, -player.y / 6) * dt;
  const contact = moveCircle(sim.solids, player, PHYSICS.playerRadius, dt, HOP);
  orient(player, stats, input, n, dt);
  return contact;
}

function swim(player, stats, input, n, water, dt) {
  const max = swimSpeed(stats, player.weight, input.y / n);
  let up = input.y * max;
  if (up < 0) up *= clamp(player.y / SURFACE_SOFT, 0, 1);
  const ex = water.x + input.x * max - player.vx;
  const ey = water.y + up - player.vy;
  const gap = Math.hypot(ex, ey);
  if (gap < 1e-6) return;
  const gain = Math.min(gap * Math.min(1, SETTLE * dt), stats.speed * PHYSICS.accelFactor * dt) / gap;
  player.vx += ex * gain;
  player.vy += ey * gain;
}

function glide(player, stats, water, dt) {
  const speed = Math.hypot(player.vx - water.x, player.vy - water.y);
  if (speed > stats.speed) {
    const keep = 1 - (1 - stats.speed / speed) * ease(EXCESS_DRAG, dt);
    player.vx = water.x + (player.vx - water.x) * keep;
    player.vy = water.y + (player.vy - water.y) * keep;
  }
  const k = ease(PHYSICS.idleDrag, dt);
  player.vx += (water.x - player.vx) * k;
  player.vy += (water.y - player.vy) * k;
  player.vy += PHYSICS.buoyancy * clamp(player.y / SURFACE_SOFT, 0, 1) * dt;
}

function orient(player, stats, input, n, dt) {
  const speed = Math.hypot(player.vx, player.vy);
  if (n > 0.05 && Math.abs(input.x) > 0.15) player.facing = Math.sign(input.x);
  let target = player.facing > 0 ? 0 : Math.PI;
  if (n > 0.05) target = Math.atan2(input.y, input.x);
  else if (speed > 70) target = Math.atan2(player.vy, player.vx);
  player.angle = turnToward(player.angle, target, ease(TURN_RATE, dt));
  player.kick += dt * (2.5 + (11 * Math.min(1.6, speed / stats.speed)));
}

/* ------------------------------------------------------------------ Caméra */

const SKY = 200;
const LOOK = Object.freeze({ gain: 0.42, x: 150, y: 110, rate: 2.4 });
const FOLLOW_RATE = 7;

export function stepCamera(dive, dt) {
  const { camera, player, sim: { look } } = dive;
  camera.px = camera.x;
  camera.py = camera.y;
  const k = ease(LOOK.rate, dt);
  look.x += (clamp(player.vx * LOOK.gain, -LOOK.x, LOOK.x) - look.x) * k;
  look.y += (clamp(player.vy * LOOK.gain, -LOOK.y, LOOK.y) - look.y) * k;
  const f = ease(FOLLOW_RATE, dt);
  camera.x += (player.x + look.x - camera.w / 2 - camera.x) * f;
  camera.y += (player.y + look.y - camera.h / 2 - camera.y) * f;
  boundCamera(dive);
}

/** Place la caméra d'emblée, sans traînée (création, changement de taille). */
export function snapCamera(dive) {
  const { camera, player, sim: { look } } = dive;
  camera.x = player.x + look.x - camera.w / 2;
  camera.y = player.y + look.y - camera.h / 2;
  boundCamera(dive);
  camera.px = camera.x;
  camera.py = camera.y;
}

function boundCamera({ camera, level: { world } }) {
  camera.x = camera.w >= world.width ? (world.width - camera.w) / 2 : clamp(camera.x, 0, world.width - camera.w);
  camera.y = clamp(camera.y, -SKY, Math.max(-SKY, world.depth - camera.h));
}
