/**
 * Créatures : patrol → alert → chase → recover → patrol, plus stunned.
 *
 * Règle d'équité : un prédateur ne blesse qu'en 'chase', donc toujours après une alerte visible.
 * Les méduses n'attaquent pas : elles piquent au contact, sauf étourdies.
 * Champs propres au moteur, en plus du contrat : body (rayon solide), half / hit (capsule de contact),
 * trail (miettes de retour), et les minuteries. stateTime = secondes écoulées dans l'état courant.
 */
import { PHYSICS } from '../core/config.js';
import { EVENTS } from '../core/eventBus.js';
import { findFree, hasLineOfSight, isBlocked, moveCircle } from './collisions.js';
import { clamp, ease, turnToward } from './physics.js';

/** r : gabarit visuel ; body : collision avec la roche ; half, hit : capsule qui blesse (avant indulgence). */
const SHAPES = Object.freeze({
  jellyfish: { r: 24, body: 18, half: 0, hit: 20 },
  moray: { r: 20, body: 12, half: 0, hit: 17 },
  shark: { r: 46, body: 28, half: 46, hit: 21 },
  anglerfish: { r: 46, body: 30, half: 14, hit: 30 },
  leviathan: { r: 110, body: 58, half: 120, hit: 50 }
});

const ALERT_TIME = Object.freeze({ moray: 0.6, shark: 0.65, anglerfish: 0.6, leviathan: 0.95 });
/** Portée utile du leurre et vitesse qu'il inspire. */
const LURE_RANGE = 1.7;
const LOOK_EVERY = 0.12;
const MAX_HUNTERS = 2;
/** Pause ajoutée après une attaque réussie. */
const SATED = 4;
const TRAIL_MAX = 64;
const TRAIL_STEP = 40;
/** Longueur de miettes (× TRAIL_STEP px) au-delà de laquelle un prédateur rentre au lieu de relancer une attaque. */
const LEASH = Object.freeze({ moray: Infinity, shark: 22, anglerfish: 7, leviathan: 40 });
/** Les créatures restent sous cette profondeur : la surface est un refuge. */
const CEILING = 80;
const SAFE_SPAWN = 260;
const SAFE_SURFACE = 40;
const AVOID_ANGLES = [0, 0.55, -0.55, 1.1, -1.1, 1.75, -1.75, 2.5, -2.5];

/** Autour du départ, du bateau et à la surface, rien ne peut blesser ni viser le plongeur. */
export function isSafe({ level, player }) {
  if (player.y < SAFE_SURFACE) return true;
  if (Math.hypot(player.x - level.spawn[0], player.y - level.spawn[1]) < SAFE_SPAWN) return true;
  return player.y < 160 && Math.abs(player.x - level.boat.x) < 200;
}

/* ------------------------------------------------------------------ Création */

export function createCreature(def, id, solids, rng) {
  const shape = SHAPES[def.kind];
  const points = def.path.length ? def.path : [[def.x, def.y]];
  const minY = Math.max(shape.body, Math.min(CEILING, def.y - 10, ...points.map((p) => p[1] - 10)));
  const free = (x, y) => {
    const out = { x, y };
    findFree(solids, x, y, shape.body + 2, out, minY);
    return out;
  };
  const start = def.kind === 'moray' ? { x: def.x, y: def.y } : free(def.x, def.y);
  const c = {
    id, kind: def.kind, x: start.x, y: start.y, px: start.x, py: start.y, dead: false,
    r: shape.r, body: shape.body, half: shape.half, hit: shape.hit * PHYSICS.hitboxForgiveness,
    state: 'patrol', stateTime: 0, vx: 0, vy: 0, facing: 1, angle: 0, anim: rng.range(0, Math.PI * 2),
    originX: start.x, originY: start.y, sight: def.sight, speed: def.speed, minY,
    path: [], loop: false, leg: 0, dir: 1, legTime: 0, legBudget: 12,
    sees: false, lure: null, look: rng.range(0, LOOK_EVERY), lost: 0, cooldown: 0, sated: 0, stun: 0, heading: 0, lured: false,
    avoid: 0, avoidSide: rng.chance(0.5) ? 1 : -1, avoidTick: id % 5,
    trail: new Float64Array(TRAIL_MAX * 2), crumbs: 0, homeCheck: 0,
    near: false, touched: false, nearCd: 0, lastShot: 0,
    ext: 0, reach: 0, axis: 0, length: 0
  };
  if (def.kind === 'moray') digLair(c, points, solids);
  else {
    c.path = points.map(([x, y]) => free(x, y));
    const first = c.path[0];
    const end = c.path[c.path.length - 1];
    // Boucle fermée si le retour direct est dégagé, sinon aller-retour.
    c.loop = c.path.length > 2 && isCorridorClear(solids, end.x, end.y, first.x, first.y, c.body);
    c.leg = nearestLeg(c);
    const ahead = c.path[Math.min(1, c.path.length - 1)];
    c.facing = ahead.x < c.x ? -1 : 1;
    c.angle = c.facing > 0 ? 0 : Math.PI;
  }
  return c;
}

/** La murène repose au premier point du rail où sa tête est hors de la roche. */
function digLair(c, points, solids) {
  const lair = points[0];
  const tip = points[points.length - 1];
  const length = Math.hypot(tip[0] - lair[0], tip[1] - lair[1]) || 1;
  const ux = (tip[0] - lair[0]) / length;
  const uy = (tip[1] - lair[1]) / length;
  let t = 0;
  while (t < length && isBlocked(solids, lair[0] + ux * t, lair[1] + uy * t, c.body)) t += 3;
  c.originX = c.x = c.px = lair[0] + ux * t;
  c.originY = c.y = c.py = lair[1] + uy * t;
  if (t >= length) {
    findFree(solids, lair[0], lair[1], c.body, c);
    c.originX = c.px = c.x;
    c.originY = c.py = c.y;
  }
  c.axis = c.angle = Math.atan2(uy, ux);
  c.length = Math.max(40, length - t);
  c.facing = ux < 0 ? -1 : 1;
}

function nearestLeg(c) {
  let best = 0;
  let bestD = Infinity;
  c.path.forEach((p, i) => {
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

function isCorridorClear(solids, ax, ay, bx, by, r) {
  const d = Math.hypot(bx - ax, by - ay);
  const n = Math.ceil(d / r);
  for (let i = 1; i <= n; i++) {
    if (isBlocked(solids, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, r)) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ Boucle */

export function stepCreatures(dive, dt) {
  const { sim, creatures } = dive;
  sim.hunters = 0;
  for (const c of creatures) if (c.kind !== 'moray' && (c.state === 'alert' || c.state === 'chase') && !c.lure) sim.hunters++;
  for (const c of creatures) {
    c.px = c.x;
    c.py = c.y;
    c.stateTime += dt;
    c.cooldown -= dt;
    c.anim += dt * (3 + Math.hypot(c.vx, c.vy) / 28);
    if (c.state === 'stunned') { stepStunned(dive, c, dt); continue; }
    c.look -= dt;
    if (c.look <= 0) {
      c.look = LOOK_EVERY;
      perceive(dive, c);
    }
    BRAINS[c.kind](dive, c, dt);
  }
}

function setState(c, state) {
  c.state = state;
  c.stateTime = 0;
}

function perceive(dive, c) {
  c.lure = findLure(dive, c);
  const { player, sim } = dive;
  c.sees = false;
  if (isSafe(dive) || sim.calm > 0) return;
  const dx = player.x - c.x;
  const dy = player.y - c.y;
  const d = Math.hypot(dx, dy);
  const hunting = c.state === 'alert' || c.state === 'chase';
  // On peut se faufiler derrière un prédateur ; une fois en chasse, il voit plus loin.
  const behind = c.kind !== 'moray' && dx * Math.cos(c.angle) + dy * Math.sin(c.angle) < 0;
  const range = c.sight * (hunting ? 1.25 : behind ? 0.6 : 1);
  c.sees = d < range && hasLineOfSight(sim.solids, c.x, c.y, player.x, player.y);
}

function findLure(dive, c) {
  for (const shot of dive.shots) {
    if (shot.gear !== 'decoy' || shot.dead) continue;
    if (Math.hypot(shot.x - c.x, shot.y - c.y) > dive.stats.gearRange * LURE_RANGE) continue;
    if (hasLineOfSight(dive.sim.solids, c.x, c.y, shot.x, shot.y)) return shot;
  }
  return null;
}

function startAlert(dive, c) {
  setState(c, 'alert');
  dive.bus.emit(EVENTS.CREATURE_ALERT, { x: c.x, y: c.y, kind: c.kind });
}

/** Contact avec un prédateur calme : il se retourne au lieu de blesser sans prévenir. */
export function provoke(dive, c) {
  if (c.state === 'patrol' && c.cooldown <= 0 && dive.sim.calm <= 0 && c.kind !== 'jellyfish') {
    c.sees = true;
    startAlert(dive, c);
  }
}

/** Un prédateur occupé par un leurre n'a prévenu personne : il ne blesse pas. */
export const isDangerous = (c) => (c.state === 'chase' && !c.lured) || (c.kind === 'jellyfish' && c.state !== 'stunned');

/** Une attaque qui a touché s'arrête là, et son auteur se tient tranquille un moment : pas de dégâts en chaîne. */
export function endAttack(c) {
  if (c.kind === 'jellyfish' || c.state !== 'chase') return;
  c.sated = SATED;
  setState(c, 'recover');
}

export function stunCreature(dive, c, seconds, fromX, fromY) {
  const d = Math.hypot(c.x - fromX, c.y - fromY) || 1;
  const push = c.kind === 'leviathan' ? 90 : c.kind === 'moray' ? 0 : 260;
  c.vx = ((c.x - fromX) / d) * push;
  c.vy = ((c.y - fromY) / d) * push;
  c.stun = c.kind === 'leviathan' ? seconds * 0.6 : seconds;
  dropCrumb(c);
  setState(c, 'stunned');
  dive.bus.emit(EVENTS.CREATURE_STUN, { x: c.x, y: c.y, kind: c.kind });
}

function stepStunned(dive, c, dt) {
  const keep = Math.exp(-3 * dt);
  c.vx *= keep;
  c.vy *= keep;
  if (c.kind !== 'moray') {
    moveCircle(dive.sim.solids, c, c.body, dt, c.minY);
    dropCrumb(c);
  }
  if (c.stateTime >= c.stun) {
    c.cooldown = 0.8;
    setState(c, 'recover');
  }
}

/* ------------------------------------------------------------------ Déplacement commun */

/** Fait tendre la vitesse vers (dx, dy) × speed en contournant la roche, puis avance. */
function cruise(dive, c, dx, dy, speed, agility, dt) {
  const d = Math.hypot(dx, dy) || 1;
  const heading = Math.atan2(dy, dx) + avoidance(dive, c, Math.atan2(dy, dx), Math.min(d, clamp(speed * 0.45, 45, 130)));
  const k = ease(agility, dt);
  c.vx += (Math.cos(heading) * speed - c.vx) * k;
  c.vy += (Math.sin(heading) * speed - c.vy) * k;
  return advance(dive, c, dt);
}

/** Écart d'angle vers la première direction dégagée ; recalculé un pas sur cinq, avec mémoire du côté. */
function avoidance(dive, c, heading, reach) {
  if (++c.avoidTick % 5) return c.avoid;
  const { solids } = dive.sim;
  for (const offset of AVOID_ANGLES) {
    const a = heading + offset * c.avoidSide;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    if (isBlocked(solids, c.x + ux * reach, c.y + uy * reach, c.body, c.minY)) continue;
    if (isBlocked(solids, c.x + ux * reach * 0.5, c.y + uy * reach * 0.5, c.body, c.minY)) continue;
    if (offset < 0) c.avoidSide = -c.avoidSide;
    c.avoid = Math.abs(offset) * c.avoidSide * (offset === 0 ? 0 : 1);
    return c.avoid;
  }
  return (c.avoid = 0);
}

function advance(dive, c, dt) {
  const contact = moveCircle(dive.sim.solids, c, c.body, dt, c.minY);
  const speed = Math.hypot(c.vx, c.vy);
  if (speed > 6) c.angle = turnToward(c.angle, Math.atan2(c.vy, c.vx), ease(6, dt));
  face(c);
  return contact;
}

/** Changement de côté avec seuil, pour ne pas clignoter à la verticale. */
function face(c) {
  const side = Math.cos(c.angle);
  if (side > 0.12) c.facing = 1;
  else if (side < -0.12) c.facing = -1;
}

function brake(dive, c, dt) {
  const keep = Math.exp(-5 * dt);
  c.vx *= keep;
  c.vy *= keep;
  moveCircle(dive.sim.solids, c, c.body, dt, c.minY);
}

function lookAt(c, x, y, dt) {
  c.angle = turnToward(c.angle, Math.atan2(y - c.y, x - c.x), ease(7, dt));
  face(c);
}

/** Miettes : hors de sa ronde, une créature note son chemin et le remonte pour rentrer. */
function dropCrumb(c) {
  if (c.crumbs >= TRAIL_MAX) return;
  const i = c.crumbs * 2;
  if (c.crumbs > 0 && Math.hypot(c.x - c.trail[i - 2], c.y - c.trail[i - 1]) < TRAIL_STEP) return;
  c.trail[i] = c.x;
  c.trail[i + 1] = c.y;
  c.crumbs++;
}

/** Ronde : rentre d'abord par ses miettes, puis suit ses points. */
function patrol(dive, c, speed, agility, dt) {
  const goal = c.path[c.leg];
  let { x: tx, y: ty } = goal;
  c.legTime += dt;
  if (c.crumbs > 0) {
    c.homeCheck -= dt;
    if (c.homeCheck <= 0) {
      c.homeCheck = 0.5;
      if (isCorridorClear(dive.sim.solids, c.x, c.y, goal.x, goal.y, c.body)) c.crumbs = 0;
    }
  }
  if (c.crumbs > 0) {
    tx = c.trail[c.crumbs * 2 - 2];
    ty = c.trail[c.crumbs * 2 - 1];
    if (Math.hypot(tx - c.x, ty - c.y) < 34 || c.legTime > 6) {
      c.crumbs--;
      c.legTime = 0;
    }
  } else if (Math.hypot(tx - c.x, ty - c.y) < 26 || c.legTime > c.legBudget) nextLeg(c);
  return cruise(dive, c, tx - c.x, ty - c.y, speed, agility, dt);
}

function nextLeg(c) {
  const n = c.path.length;
  c.legTime = 0;
  if (n < 2) { c.legBudget = Infinity; return; }
  if (c.loop) c.leg = (c.leg + 1) % n;
  else {
    if (c.leg + c.dir < 0 || c.leg + c.dir >= n) c.dir = -c.dir;
    c.leg += c.dir;
  }
  const goal = c.path[c.leg];
  // Point inaccessible : on renonce après un délai large, la ronde continue.
  c.legBudget = 3 + (2.5 * Math.hypot(goal.x - c.x, goal.y - c.y)) / Math.max(20, c.speed);
}

/** Tourne autour du leurre tant qu'il sonne. */
function chaseLure(dive, c, speed, dt) {
  if (c.state !== 'chase') setState(c, 'chase');
  dropCrumb(c);
  const dx = c.lure.x - c.x;
  const dy = c.lure.y - c.y;
  const d = Math.hypot(dx, dy) || 1;
  const orbit = c.body + 30;
  const turn = clamp((orbit * 2 - d) / orbit, 0, 1);
  cruise(dive, c, dx * (1 - turn) - dy * turn, dy * (1 - turn) + dx * turn, speed, 4, dt);
}

/** Vrai si le leurre a pris la main sur ce pas. À son extinction, la chasse s'arrête : jamais de report sur le plongeur. */
function followLure(dive, c, speed, dt) {
  if (c.lure && !c.lure.dead) {
    c.lured = true;
    chaseLure(dive, c, speed, dt);
    return true;
  }
  if (!c.lured) return false;
  c.lured = false;
  setState(c, 'recover');
  return true;
}

const canAttack = (dive, c) => c.sees && c.cooldown <= 0
  && c.crumbs < LEASH[c.kind] && (c.kind === 'moray' || dive.sim.hunters < MAX_HUNTERS);

/** Direction de charge, avec une légère anticipation. */
function aim(c, player, lead) {
  c.heading = Math.atan2(player.y + player.vy * lead - c.y, player.x + player.vx * lead - c.x);
}

/** Vire vers le plongeur à vitesse angulaire bornée : on lui échappe en tournant. */
function homing(c, player, maxTurn, dt) {
  const want = Math.atan2(player.y - c.y, player.x - c.x);
  const d = Math.atan2(Math.sin(want - c.heading), Math.cos(want - c.heading));
  c.heading += clamp(d, -maxTurn * dt, maxTurn * dt);
}

/** Phase d'alerte commune ; vrai quand l'attaque part. */
function stepAlert(dive, c, dt) {
  const { player } = dive;
  brake(dive, c, dt);
  lookAt(c, player.x, player.y, dt);
  if (c.stateTime < ALERT_TIME[c.kind]) return false;
  c.lost = 0;
  setState(c, c.sees ? 'chase' : 'recover');
  return c.sees;
}

/* ------------------------------------------------------------------ Un cerveau par espèce */

function jellyfish(dive, c, dt) {
  if (c.lure && !c.lure.dead) {
    dropCrumb(c);
    cruise(dive, c, c.lure.x - c.x, c.lure.y - c.y, c.speed * 1.2, 2, dt);
    return;
  }
  if (c.state !== 'patrol' && c.stateTime > 0.6) setState(c, 'patrol');
  // Contraction puis glisse ; la moyenne vaut environ c.speed.
  const pulse = 0.3 + 2.2 * Math.max(0, Math.sin(c.anim));
  const angle = c.angle;
  patrol(dive, c, c.speed * pulse, 2.2, dt);
  c.angle = turnToward(angle, clamp(c.vx / 90, -0.35, 0.35), ease(2, dt));
}

function shark(dive, c, dt) {
  if (followLure(dive, c, Math.max(150, c.speed * 1.4), dt)) return;
  if (c.state === 'patrol') {
    patrol(dive, c, c.speed, 2.5, dt);
    if (canAttack(dive, c)) startAlert(dive, c);
  } else if (c.state === 'alert') {
    if (stepAlert(dive, c, dt)) aim(c, dive.player, 0.22);
  } else if (c.state === 'chase') {
    dropCrumb(c);
    homing(c, dive.player, 1.1, dt);
    const speed = clamp(c.speed * 2.4, 260, 380);
    const contact = charge(dive, c, speed, dt);
    if (c.stateTime > 1.1 || contact.impact > 80) setState(c, 'recover');
  } else rest(dive, c, 1.4, 0.4, dt);
}

function leviathan(dive, c, dt) {
  if (followLure(dive, c, Math.max(150, c.speed * 1.2), dt)) return;
  if (c.state === 'patrol') {
    patrol(dive, c, c.speed, 1.6, dt);
    if (canAttack(dive, c)) startAlert(dive, c);
  } else if (c.state === 'alert') {
    if (stepAlert(dive, c, dt)) aim(c, dive.player, 0);
  } else if (c.state === 'chase') {
    dropCrumb(c);
    homing(c, dive.player, 1.35, dt);
    c.lost = c.sees ? 0 : c.lost + dt;
    // Toujours un peu plus lent que le plongeur sans lest : fuir reste possible.
    const speed = Math.min(clamp(c.speed * 1.5, 180, 300), dive.stats.speed * 0.95);
    cruise(dive, c, Math.cos(c.heading) * 200, Math.sin(c.heading) * 200, speed, 3, dt);
    if (c.stateTime > 4.5 || c.lost > 1 || c.crumbs >= TRAIL_MAX) setState(c, 'recover');
  } else rest(dive, c, 2.6, 1, dt);
}

function anglerfish(dive, c, dt) {
  if (followLure(dive, c, Math.max(110, c.speed), dt)) return;
  const { player, sim } = dive;
  if (c.state === 'patrol') {
    hover(dive, c, dt);
    if (canAttack(dive, c) && Math.hypot(player.x - c.x, player.y - c.y) < Math.min(c.sight, 210)) startAlert(dive, c);
  } else if (c.state === 'alert') {
    inhale(c, player, sim, dt);
    if (stepAlert(dive, c, dt)) aim(c, player, 0.1);
  } else if (c.state === 'chase') {
    dropCrumb(c);
    const contact = charge(dive, c, 360, dt);
    if (c.stateTime > 0.55 || contact.impact > 80) setState(c, 'recover');
  } else rest(dive, c, 1.8, 0.8, dt);
}

/** Immobile autour de son point : seul le leurre trahit sa présence. */
function hover(dive, c, dt) {
  const home = c.path[0];
  const ty = home.y + Math.sin(dive.time * 0.8 + c.id) * 7;
  const d = Math.hypot(home.x - c.x, ty - c.y);
  if (d > 30 || c.crumbs > 0) { c.leg = 0; patrol(dive, c, Math.max(60, c.speed), 2, dt); return; }
  c.vx += ((home.x - c.x) * 1.5 - c.vx) * ease(3, dt);
  c.vy += ((ty - c.y) * 1.5 - c.vy) * ease(3, dt);
  moveCircle(dive.sim.solids, c, c.body, dt, c.minY);
  c.angle = turnToward(c.angle, c.facing > 0 ? 0 : Math.PI, ease(2, dt));
}

/** Aspiration avant la morsure : sensible, mais bien plus faible que la nage. */
function inhale(c, player, sim, dt) {
  const d = Math.hypot(c.x - player.x, c.y - player.y);
  if (d < 60 || d > 230 || player.dashTime > 0) return;
  player.vx += ((c.x - player.x) / d) * 170 * dt;
  player.vy += ((c.y - player.y) / d) * 170 * dt;
}

function moray(dive, c, dt) {
  const { player, sim } = dive;
  const target = c.lure && !c.lure.dead ? c.lure : player;
  const alerted = target !== player || c.sees;
  if (c.state === 'patrol') {
    c.ext = approach(c.ext, 5 + 3 * Math.sin(dive.time * 1.3 + c.id), 30 * dt);
    c.angle = turnToward(c.angle, c.axis, ease(4, dt));
    const d = Math.hypot(target.x - c.originX, target.y - c.originY);
    if (alerted && c.cooldown <= 0 && d < c.length + 55 && offAxis(c, target) < 1.1) startAlert(dive, c);
  } else if (c.state === 'alert') {
    c.ext = approach(c.ext, 0, 30 * dt);
    // Visée figée un peu avant la fente : bouger au dernier moment suffit à l'éviter.
    if (c.stateTime < ALERT_TIME.moray - 0.15) c.angle = turnToward(c.angle, limitedAim(c, target), ease(10, dt));
    if (c.stateTime >= ALERT_TIME.moray) {
      c.reach = clearReach(sim.solids, c);
      setState(c, 'chase');
    }
  } else if (c.state === 'chase') {
    c.ext = approach(c.ext, c.reach, clamp(c.speed, 300, 400) * dt);
    if (c.ext >= c.reach && c.stateTime > 0.35) setState(c, 'recover');
  } else {
    c.ext = approach(c.ext, 0, 110 * dt);
    if (c.ext <= 0 && c.stateTime > 0.8) {
      c.cooldown = 1 + c.sated;
      c.sated = 0;
      setState(c, 'patrol');
    }
  }
  const x = c.originX + Math.cos(c.angle) * c.ext;
  const y = c.originY + Math.sin(c.angle) * c.ext;
  c.vx = (x - c.x) / dt;
  c.vy = (y - c.y) / dt;
  c.x = x;
  c.y = y;
  face(c);
}

/** Rapproche v de goal d'au plus step. */
const approach = (v, goal, step) => v + clamp(goal - v, -step, step);

function offAxis(c, target) {
  const a = Math.atan2(target.y - c.originY, target.x - c.originX) - c.axis;
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
}

function limitedAim(c, target) {
  const a = Math.atan2(target.y - c.originY, target.x - c.originX) - c.axis;
  return c.axis + clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.5, 0.5);
}

function clearReach(solids, c) {
  let t = 0;
  while (t + 6 <= c.length
    && !isBlocked(solids, c.originX + Math.cos(c.angle) * (t + 6), c.originY + Math.sin(c.angle) * (t + 6), c.body)) t += 6;
  return t;
}

/** Charge tout droit : c'est au prédateur de rater, pas de contournement. */
function charge(dive, c, speed, dt) {
  const k = ease(6, dt);
  c.vx += (Math.cos(c.heading) * speed - c.vx) * k;
  c.vy += (Math.sin(c.heading) * speed - c.vy) * k;
  return advance(dive, c, dt);
}

/** Récupération : élan perdu, inoffensif, avant de reprendre la ronde. */
function rest(dive, c, time, cooldown, dt) {
  dropCrumb(c);
  cruise(dive, c, Math.cos(c.angle) * 100, Math.sin(c.angle) * 100, c.speed * 0.45, 2.2, dt);
  if (c.stateTime < time) return;
  c.cooldown = cooldown + c.sated;
  c.sated = 0;
  c.legTime = 0;
  c.leg = nearestLeg(c);
  c.legBudget = 12;
  setState(c, 'patrol');
}

const BRAINS = Object.freeze({ jellyfish, shark, leviathan, anglerfish, moray });
