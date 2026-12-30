/**
 * Une plongée : création, pas de simulation, butin, dangers, événements et bilan.
 *
 * Tout l'état vit dans l'objet rendu par createDive ; dive.sim regroupe l'interne du moteur (roche, hasard,
 * minuteries) et ne concerne ni le rendu ni l'interface.
 */
import { reward } from '../core/currency.js';
import { CHALLENGE, HIT_AIR, SCORE_PER_METRE, challengeRules, BOAT_ZONE, COMBO, DIVE_ARM_DEPTH_M, O2_LOW, PHYSICS, PX_PER_M, SURFACE_BREATH_RATE } from '../core/config.js';
import { EVENTS } from '../core/eventBus.js';
import { createRng } from '../core/rng.js';
import { FIND_CHANCE, drawFind } from '../data/finds.js';
import { getItem } from '../data/items.js';
import { createCreature, endAttack, isDangerous, isSafe, provoke, stepCreatures, stunCreature } from './ai.js';
import { buildSolids, distanceToCapsule, findFree, hasLineOfSight, isBlocked, moveCircle } from './collisions.js';
import { clamp, cycle, ease, pressureAt, snapCamera, startDash, stepCamera, stepCurrents, stepSwim } from './physics.js';

const R = PHYSICS.playerRadius;
/** Rayon de contact du plongeur face aux dangers. */
const HIT_R = R * PHYSICS.hitboxForgiveness;

const CLAM = Object.freeze({ r: 31, lift: 16, opening: 0.45, closing: 0.16, pinch: 17, grab: 9 });
const CHEST = Object.freeze({ r: 32, lift: 20, reach: 40, release: 0.7, notify: 0.1 });
const LOOT = Object.freeze({ r: 11, body: 9, gravity: 110, drag: 1.7, pull: 330, ejectDelay: 0.45, dropDelay: 1.5 });
const MINE = Object.freeze({ r: 30, trigger: 95, fuse: 0.9, blast: 125, chainRange: 1.35, chainFuse: 0.22, bob: 3 });
/** Secondes d'exposition au jet, sans résistance, avant de perdre un cœur. */
const VENT_BURN = 0.4;
const SONIC = Object.freeze({ time: 0.3, halfAngle: 0.8 });
const DECOY = Object.freeze({ speed: 380, drag: 2.2, r: 10 });
const BREATH = Object.freeze({ pocketShare: 0.7, gap: 0.8 });
const O2_LOW_EXIT = O2_LOW + 0.06;
/** Esquives récompensées par danger et par plongée. */
const NEAR_MISS_CAP = 2;
/** Filet vide : durée du maintien, et vitesse sous laquelle le plongeur est tenu pour immobile. */
const EMPTY_BOAT = Object.freeze({ holdTime: 1.5, speed: 30 });
/** Répit après un coup : aucune nouvelle attaque ne démarre. */
const CALM = 2;
const WORLD = Object.freeze({ first: [18, 30], every: [26, 44], retry: 3, near: 1700 });
const FISH = Object.freeze({ count: 6, ttl: 24, r: 14, body: 8, fear: 130, share: 0.45 });
const UPDRAFT = Object.freeze({ width: 170, height: 760, force: -460, ttl: 15 });
const GOLDEN = Object.freeze({ ttl: 30, hold: 1 });

/* ------------------------------------------------------------------ Création */

/** @returns {import('../core/types.js').GameState} */
export function createDive({ level, stats, gear, bus, view, seed = 1, grade = '6e', training = false, finds = false }) {
  const rng = createRng(seed);
  const solids = buildSolids(level);
  let lastId = 0;
  const nextId = () => ++lastId;
  const at = (kind, x, y, r, extra) => ({ id: nextId(), kind, x, y, px: x, py: y, r, dead: false, ...extra });
  const spawn = { x: 0, y: 0 };
  findFree(solids, level.spawn[0], level.spawn[1], R + 1, spawn);

  const dive = {
    level, stats, gear, bus, time: 0,
    grade, delta: level.index + 1, training, finds, challenge: null, answers: [],
    player: at('player', spawn.x, spawn.y, R, {
      vx: 0, vy: 0, angle: 0, facing: 1, kick: 0, hp: stats.hpMax, o2: stats.o2Max,
      invuln: 0, dashTime: 0, dashCd: 0, gearCd: 0, breathing: false, weight: 0, net: []
    }),
    camera: { x: 0, y: 0, px: 0, py: 0, w: view.w, h: view.h },
    clams: level.clams.map((c) => at('clam', c.x, c.y, CLAM.r, {
      rarity: c.rarity, itemId: c.itemId, phase: 'closed', openness: 0, taken: false, def: c, spent: false
    })),
    chests: level.chests.map((c) => makeChest(at, c.x, c.y, c.hold, c.loot, false, Infinity)),
    loot: [],
    mines: level.mines.map((m) => at('mine', m.x, m.y, MINE.r, {
      chain: m.chain, anchorX: m.x, anchorY: m.y + m.chain, armed: false, fuse: MINE.fuse,
      homeX: m.x, homeY: m.y, sway: rng.range(0, 6), nearCd: 0
    })),
    vents: level.vents.map((v) => at('vent', v.x, v.y, v.w / 2, {
      w: v.w, h: v.h, phase: 'idle', t: 0, ratio: 0, push: v.push, def: v, near: false, touched: false, nearCd: 0
    })),
    creatures: level.creatures.map((c) => createCreature(c, nextId(), solids, rng)),
    airPockets: level.airPockets.map((p) => at('airPocket', p.x, p.y, p.r, { air: p.air, airMax: p.air, used: false })),
    currents: level.currents.map((c) => at('current', c.x, c.y, 0, {
      w: c.w, h: c.h, fx: c.fx, fy: c.fy, period: c.period, active: c.active, phase: c.phase, on: false, strength: 0
    })),
    fish: [], shots: [],
    combo: { count: 0, multiplier: 1, best: 1 },
    pressure: 1, maxDepth: 0, armed: false, boatHold: 0,
    tally: { nearMisses: 0, grazes: 0, hits: 0, stuns: 0, clams: 0, chests: 0, ballast: 0, dashes: 0, airPockets: 0, events: 0 },
    over: false, result: null,
    sim: {
      solids, rng, at,
      water: { x: 0, y: 0 }, look: { x: 0, y: 0 },
      stagger: 0, hurtLeft: 0, calm: 0, hunters: 0, heat: 0,
      o2Low: false, breath: '', breathGap: 0, wallCd: 0, fullCd: 0,
      eventIn: rng.range(...WORLD.first), schoolScored: true
    }
  };
  const free = { x: 0, y: 0 };
  for (const p of [...level.pearls, ...(level.relic ? [level.relic] : [])]) {
    findFree(solids, p.x, p.y, LOOT.body, free);
    const itemId = finds && p !== level.relic && rng.chance(FIND_CHANCE) ? drawFind(level.id, rng) : p.itemId;
    dive.loot.push(makeLoot(dive, itemId, free.x, free.y, { floats: true, settle: true }));
  }
  // Les cycles partent de leur vraie phase, pour ne pas émettre d'événement au premier pas.
  for (const clam of dive.clams) updateClamPhase(clam, 0);
  for (const vent of dive.vents) updateVentPhase(vent, 0);
  snapCamera(dive);
  return dive;
}

function makeChest(at, x, y, hold, contents, golden, ttl) {
  return at('chest', x, y, CHEST.r, { opened: false, jammed: false, progress: 0, golden, ttl, hold, contents, notified: 0 });
}

function makeLoot(dive, itemId, x, y, extra) {
  return dive.sim.at('loot', x, y, LOOT.r, {
    itemId, rarity: getItem(itemId).rarity, vx: 0, vy: 0, age: 0, settle: false,
    floats: false, delay: 0, kept: null, earned: false, pulled: false, ...extra
  });
}

export function resizeView(dive, view) {
  dive.camera.w = view.w;
  dive.camera.h = view.h;
  snapCamera(dive);
}

/* ------------------------------------------------------------------ Pas de simulation */

/** @param {import('../core/types.js').GameState} dive @param {import('../core/types.js').InputState} input */
export function stepDive(dive, input, dt) {
  if (dive.over) return;
  if (dive.challenge) { stepChallenge(dive, dt); return; }
  dive.time += dt;
  savePositions(dive);
  tickTimers(dive, dt);
  stepCurrents(dive, dt);
  stepPlayer(dive, input, dt);
  stepClams(dive);
  if (dive.over) return;
  const busy = stepChests(dive, input, dt);
  if (input.action && !busy) fireGear(dive, input);
  if (input.drop) dropBallast(dive);
  stepLoot(dive, dt);
  stepShots(dive, dt);
  stepFish(dive, dt);
  stepCreatures(dive, dt);
  stepContacts(dive, dt);
  stepMines(dive, dt);
  stepVents(dive, dt);
  stepWorldEvents(dive, dt);
  sweepDead(dive);
  if (dive.over) return;
  stepBreath(dive, dt);
  if (dive.over) return;
  stepBoat(dive, input, dt);
  stepCamera(dive, dt);
}

function savePositions(dive) {
  keepPrevious(dive.player);
  for (const e of dive.loot) keepPrevious(e);
  for (const e of dive.mines) keepPrevious(e);
  for (const e of dive.fish) keepPrevious(e);
  for (const e of dive.shots) keepPrevious(e);
}

function keepPrevious(e) {
  e.px = e.x;
  e.py = e.y;
}

function tickTimers({ player, sim, bus }, dt) {
  player.invuln = Math.max(0, player.invuln - dt);
  player.dashCd = Math.max(0, player.dashCd - dt);
  sim.hurtLeft = Math.max(0, sim.hurtLeft - dt);
  sim.calm = Math.max(0, sim.calm - dt);
  sim.wallCd -= dt;
  sim.fullCd -= dt;
  sim.breathGap -= dt;
  if (player.gearCd > 0) {
    player.gearCd = Math.max(0, player.gearCd - dt);
    if (player.gearCd === 0) bus.emit(EVENTS.GEAR_READY, {});
  }
}

function stepPlayer(dive, input, dt) {
  const { player, sim, bus, level } = dive;
  // Un dash ne doit jamais noyer celui qui le demande.
  if (input.dash && player.dashCd <= 0 && player.o2 > PHYSICS.dashO2) {
    const { dx, dy } = startDash(dive, input);
    player.o2 -= PHYSICS.dashO2;
    dive.tally.dashes++;
    bus.emit(EVENTS.DASH, { x: player.x, y: player.y, dx, dy });
  }
  const contact = stepSwim(dive, input, dt);
  if (contact.hit && contact.impact > 130 && sim.wallCd <= 0) {
    sim.wallCd = 0.35;
    bus.emit(EVENTS.WALL, { x: player.x - contact.nx * R, y: player.y - contact.ny * R, speed: contact.impact });
  }
  dive.maxDepth = clamp(player.y, dive.maxDepth, level.world.depth);
  if (dive.maxDepth > DIVE_ARM_DEPTH_M * PX_PER_M) dive.armed = true;
}

/** Retire les entités mortes sur place, sans créer de tableau. */
function sweepDead(dive) {
  sweep(dive.loot);
  sweep(dive.chests);
  sweep(dive.mines);
  sweep(dive.fish);
  sweep(dive.shots);
  sweep(dive.currents);
}

function sweep(list) {
  let kept = 0;
  for (let i = 0; i < list.length; i++) if (!list[i].dead) list[kept++] = list[i];
  list.length = kept;
}

/** Les bruits du monde ne sont émis que près de l'écran : inutile d'entendre une palourde à 100 m. */
function isAudible({ camera }, x, y) {
  return Math.abs(x - camera.x - camera.w / 2) < camera.w * 0.55 && Math.abs(y - camera.y - camera.h / 2) < camera.h * 0.6;
}

const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

/* ------------------------------------------------------------------ Souffle, bateau, fin */

function stepBreath(dive, dt) {
  const { player, stats, level, sim, bus } = dive;
  dive.pressure = pressureAt(level, stats, player.y);
  const pocket = findPocket(dive);
  const kind = player.y < R + 5 ? 'surface' : pocket ? 'pocket' : '';
  if (kind === 'surface') player.o2 += SURFACE_BREATH_RATE * dt;
  else if (pocket) breatheIn(dive, pocket, dt);
  else player.o2 -= dive.pressure * dt;
  player.o2 = clamp(player.o2, 0, stats.o2Max);
  player.breathing = kind !== '';
  if (kind && kind !== sim.breath && sim.breathGap <= 0) bus.emit(EVENTS.AIR, { x: player.x, y: player.y, kind });
  if (kind) sim.breathGap = BREATH.gap;
  sim.breath = kind;

  const ratio = player.o2 / stats.o2Max;
  if (ratio < O2_LOW !== sim.o2Low && (ratio < O2_LOW || ratio > O2_LOW_EXIT)) {
    sim.o2Low = !sim.o2Low;
    bus.emit(EVENTS.O2_LOW, { active: sim.o2Low });
  }
  if (player.o2 <= 0) endDive(dive, 'drowned');
}

function findPocket({ airPockets, player }) {
  for (const p of airPockets) {
    if (p.air > 0 && distance(p.x, p.y, player.x, player.y) < p.r + R * 0.5) return p;
  }
  return null;
}

/** La réserve paie aussi la respiration courante : on ne campe pas sans fin dans une poche. */
function breatheIn(dive, pocket, dt) {
  const { player, stats } = dive;
  const wanted = Math.min(SURFACE_BREATH_RATE * BREATH.pocketShare * dt, stats.o2Max - player.o2) + dive.pressure * dt;
  const taken = Math.min(pocket.air, wanted);
  pocket.air -= taken;
  player.o2 += taken - dive.pressure * dt;
  if (!pocket.used) {
    pocket.used = true;
    dive.tally.airPockets++;
  }
}

function stepBoat(dive, input, dt) {
  const { player, level } = dive;
  const inside = dive.armed && player.y < BOAT_ZONE.depth && Math.abs(player.x - level.boat.x) < BOAT_ZONE.halfWidth;
  const empty = player.net.length === 0;
  const holding = inside && (!empty || isWaiting(dive, input));
  dive.boatHold = clamp(dive.boatHold + (holding ? dt : -2 * dt) / (empty ? EMPTY_BOAT.holdTime : BOAT_ZONE.holdTime), 0, 1);
  if (dive.boatHold >= 1) endDive(dive, 'banked');
}

/** Filet vide, on ne rentre que si on le veut : immobile, sans direction, et le plein d'air terminé. */
function isWaiting({ player, stats }, input) {
  const still = Math.hypot(input.x, input.y) < 0.05 && Math.hypot(player.vx, player.vy) < EMPTY_BOAT.speed;
  return still && !(player.breathing && player.o2 < stats.o2Max);
}

/**
 * Perles et score sont deux comptes séparés.
 * Score : S = Σ (valeur × combo ×1 à ×5) + 10 × profondeur maximale en mètres ; nul si le filet revient vide.
 */
function endDive(dive, outcome) {
  if (dive.over) return;
  const { player, combo, tally, level, bus } = dive;
  const banked = outcome === 'banked';
  const gold = banked ? player.net.reduce((sum, item) => sum + item.gain, 0) : 0;
  const scored = banked && player.net.length > 0;
  const lootScore = scored ? player.net.reduce((sum, item) => sum + item.points, 0) : 0;
  const depthScore = scored ? Math.round(SCORE_PER_METRE * dive.maxDepth / PX_PER_M) : 0;
  dive.over = true;
  dive.result = {
    levelId: level.id, outcome, items: player.net.map((item) => ({ ...item })), gold,
    score: lootScore + depthScore, lootScore, depthScore,
    grade: dive.grade, delta: dive.delta, training: dive.training, answers: dive.answers.map((a) => ({ ...a })),
    bestCombo: combo.best, maxDepth: dive.maxDepth, time: dive.time, tally: { ...tally }
  };
  if (banked) bus.emit(EVENTS.DEPOSIT, { x: level.boat.x, y: 0, value: gold, count: player.net.length });
  bus.emit(EVENTS.DIVE_END, { result: dive.result });
}

export function abandonDive(dive) {
  endDive(dive, 'abandoned');
}

/* ------------------------------------------------------------------ Dégâts, combo, esquives */

/** Rend vrai si le coup a porté. (fromX, fromY) = origine du choc, pour le recul. */
function hurt(dive, source, fromX, fromY) {
  const { player, sim, bus } = dive;
  if (dive.over || player.invuln > 0 || (source !== 'clam' && isSafe(dive))) return false;
  const d = distance(player.x, player.y, fromX, fromY);
  const ux = d > 1 ? (player.x - fromX) / d : 0;
  const uy = d > 1 ? (player.y - fromY) / d : -1;
  const air = Math.min(player.o2, dive.stats.o2Max * (HIT_AIR[source] ?? 0));
  player.hp -= 1;
  player.o2 -= air;
  player.vx = ux * PHYSICS.knockback;
  player.vy = uy * PHYSICS.knockback;
  player.dashTime = 0;
  player.invuln = sim.hurtLeft = PHYSICS.hurtInvuln;
  sim.stagger = 0.14;
  sim.calm = CALM;
  dive.tally.hits++;
  setCombo(dive, 0);
  bus.emit(EVENTS.HURT, { x: player.x, y: player.y, hp: player.hp, air, source });
  if (player.hp <= 0) endDive(dive, 'killed');
  else if (player.o2 <= 0) endDive(dive, 'drowned');
  return true;
}

function setCombo(dive, count) {
  const { combo, player, bus } = dive;
  const previous = combo.multiplier;
  combo.count = count;
  combo.multiplier = Math.min(COMBO.max, 1 + Math.floor(count / COMBO.perStep));
  combo.best = Math.max(combo.best, combo.multiplier);
  if (combo.multiplier !== previous) {
    bus.emit(EVENTS.COMBO, { x: player.x, y: player.y, combo: combo.multiplier, previous });
  }
}

/**
 * Esquive rasante : entrer dans la marge, en ressortir sans avoir été touché.
 * gap = distance entre le plongeur et la zone qui blesse ; live = le danger est réel en ce moment.
 */
function trackNearMiss(dive, e, source, gap, live, dt) {
  e.nearCd -= dt;
  if (live && gap <= 0) e.touched = e.touched || dive.sim.hurtLeft > 0;
  if (gap < PHYSICS.nearMissMargin) {
    if (live && !isSafe(dive)) e.near = true;
    return;
  }
  // Un peu d'hystérésis, sinon frôler le bord de la marge compterait en rafale.
  if (!e.near || gap < PHYSICS.nearMissMargin + 10) return;
  const earned = !e.touched && e.nearCd <= 0 && dive.sim.hurtLeft <= 0;
  e.near = e.touched = false;
  if (earned) nearMiss(dive, e, source);
}

/**
 * Au-delà du plafond, seul `grazes` avance : ni combo, ni annonce, ni `nearMisses`, qui alimente un succès.
 * Le compte ne se remet pas à zéro après un dégât, sinon un coup rouvrirait la source de combo.
 */
function nearMiss(dive, e, source) {
  e.nearCd = PHYSICS.nearMissCooldown;
  e.nearCount = (e.nearCount ?? 0) + 1;
  dive.tally.grazes++;
  if (e.nearCount > NEAR_MISS_CAP) return;
  dive.tally.nearMisses++;
  dive.bus.emit(EVENTS.NEAR_MISS, { x: dive.player.x, y: dive.player.y, source });
  setCombo(dive, dive.combo.count + 1);
}

function stepContacts(dive, dt) {
  const { player, sim } = dive;
  for (const c of dive.creatures) {
    const reach = c.half + c.hit + HIT_R + PHYSICS.nearMissMargin + 40;
    if (!c.near && (Math.abs(c.x - player.x) > reach || Math.abs(c.y - player.y) > reach)) { c.nearCd -= dt; continue; }
    const gap = distanceToCapsule(player.x, player.y, c.x, c.y, c.kind === 'jellyfish' ? 0 : c.angle, c.half) - c.hit - HIT_R;
    const live = isDangerous(c);
    if (gap <= 0 && hasLineOfSight(sim.solids, c.x, c.y, player.x, player.y)) {
      if (!live) provoke(dive, c);
      else if (hurt(dive, c.kind, c.x, c.y)) {
        c.touched = true;
        endAttack(c);
        if (dive.over) return;
      }
    }
    trackNearMiss(dive, c, c.kind, gap, live, dt);
  }
}

/* ------------------------------------------------------------------ Butin */

/** Gain et points au combo courant, avant que cette prise ne compte. `kept` : objet largué puis repris ;
 * `earned` : sorti d'un coffre, donc gagné par des exercices, ce que la classe récompense. */
function collect(dive, itemId, x, y, { kept = null, earned = false, weight, value } = {}) {
  const item = getItem(itemId);
  const { player, combo, bus } = dive;
  const base = value ?? item.value;
  const carried = {
    itemId, value: base, weight: weight ?? item.weight,
    gain: kept?.gain ?? reward(base, { grade: earned ? dive.grade : null, delta: dive.delta, combo: combo.count }),
    points: kept?.points ?? base * combo.multiplier
  };
  player.net.push(carried);
  player.weight += carried.weight;
  bus.emit(EVENTS.PICKUP, { x, y, itemId, rarity: item.rarity, value: base, gain: carried.gain, combo: combo.multiplier });
  // Un objet repris garde ses gains d'origine et ne nourrit pas le combo.
  if (!kept) setCombo(dive, combo.count + 1);
  return item;
}

const fits = ({ player, stats }, itemId) => player.weight + getItem(itemId).weight <= stats.capacity + 1e-6;

function refuse(dive, x, y) {
  if (dive.sim.fullCd <= 0) dive.bus.emit(EVENTS.NET_FULL, { x, y });
  // Tant qu'on reste au contact, le rappel ne se répète pas.
  dive.sim.fullCd = 1.2;
}

function stepLoot(dive, dt) {
  const { player, stats, sim } = dive;
  for (const loot of dive.loot) {
    loot.age += dt;
    loot.delay -= dt;
    const d = distance(loot.x, loot.y, player.x, player.y);
    const touching = d < R + loot.r;
    const near = d < R + loot.r + stats.magnet;
    if (near && loot.delay <= 0 && fits(dive, loot.itemId)) {
      if (touching) { takeLoot(dive, loot); continue; }
      attract(sim.solids, loot, player, d, dt);
      continue;
    }
    if (touching && loot.delay <= 0) refuse(dive, loot.x, loot.y);
    if (loot.pulled) {
      loot.pulled = false;
      loot.settle = loot.floats;
      loot.vx = loot.vy = 0;
    }
    if (!loot.settle) sink(sim.solids, loot, dt);
  }
}

function takeLoot(dive, loot) {
  loot.dead = true;
  const item = collect(dive, loot.itemId, loot.x, loot.y, { kept: loot.kept, earned: loot.earned });
  if (item.rarity === 'relic' && !loot.kept) dive.bus.emit(EVENTS.RELIC, { x: loot.x, y: loot.y, itemId: loot.itemId });
}

function attract(solids, loot, player, d, dt) {
  const k = ease(9, dt);
  loot.vx += (((player.x - loot.x) / d) * LOOT.pull - loot.vx) * k;
  loot.vy += (((player.y - loot.y) / d) * LOOT.pull - loot.vy) * k;
  loot.pulled = true;
  moveCircle(solids, loot, LOOT.body, dt);
}

function sink(solids, loot, dt) {
  const keep = Math.exp(-LOOT.drag * dt);
  loot.vx *= keep;
  loot.vy = loot.vy * keep + LOOT.gravity * dt;
  const contact = moveCircle(solids, loot, LOOT.body, dt);
  if (contact.hit && contact.ny < -0.5 && Math.abs(loot.vx) < 14) {
    loot.settle = true;
    loot.vx = loot.vy = 0;
  }
}

/** Largue l'objet au gain le plus faible ; à gain égal, le plus lourd. */
function dropBallast(dive) {
  const { player, bus } = dive;
  let worst = -1;
  player.net.forEach((item, i) => {
    // Un gain sans poids (poisson doré) n'allège rien : on ne le jette pas.
    if (item.weight <= 0) return;
    const best = player.net[worst];
    if (!best || item.gain < best.gain || (item.gain === best.gain && item.weight > best.weight)) worst = i;
  });
  if (worst < 0) return;
  const [item] = player.net.splice(worst, 1);
  player.weight = player.net.reduce((sum, other) => sum + other.weight, 0);
  dive.loot.push(makeLoot(dive, item.itemId, player.x, player.y, {
    vx: player.vx * 0.2 - player.facing * 40, vy: 70, delay: LOOT.dropDelay, kept: item
  }));
  dive.tally.ballast++;
  bus.emit(EVENTS.BALLAST, { x: player.x, y: player.y, itemId: item.itemId, gain: item.gain });
}

/* ------------------------------------------------------------------ Palourdes */

/** Phase selon l'horloge : 0 → open ouverte (dont `warn` s en tremblant), puis fermeture et repos. */
function updateClamPhase(clam, time) {
  const { period, open, warn, phase } = clam.def;
  const t = cycle(time, phase, period);
  if (clam.spent || t >= open + CLAM.closing) { clam.phase = 'closed'; clam.openness = 0; }
  else if (t < CLAM.opening) { clam.phase = 'opening'; clam.openness = t / CLAM.opening; }
  else if (t < open - warn) { clam.phase = 'open'; clam.openness = 1; }
  else if (t < open) { clam.phase = 'warn'; clam.openness = 1; }
  else { clam.phase = 'closing'; clam.openness = 1 - (t - open) / CLAM.closing; }
}

function stepClams(dive) {
  const { player, stats, bus } = dive;
  for (const clam of dive.clams) {
    if (clam.spent) continue;
    const before = clam.phase;
    updateClamPhase(clam, dive.time);
    const y = clam.y - CLAM.lift;
    const d = distance(clam.x, y, player.x, player.y);
    if (clam.phase !== before) {
      if (clam.phase === 'warn' && isAudible(dive, clam.x, y)) bus.emit(EVENTS.CLAM_WARN, { x: clam.x, y });
      if (clam.phase === 'closing') {
        shutClam(dive, clam, y, d);
        if (dive.over) return;
      }
      // Vidée, elle se referme une dernière fois et ne présente plus de danger.
      if (clam.phase === 'closed' && clam.taken) clam.spent = true;
    }
    const open = clam.phase === 'open' || clam.phase === 'warn';
    if (!open || clam.taken || d > R + CLAM.grab + stats.magnet * 0.25) continue;
    if (!fits(dive, clam.itemId)) { refuse(dive, clam.x, y); continue; }
    clam.taken = true;
    dive.tally.clams++;
    collect(dive, clam.itemId, clam.x, y);
  }
}

function shutClam(dive, clam, y, d) {
  const inside = d < CLAM.pinch + HIT_R;
  const caught = inside && hurt(dive, 'clam', clam.x, clam.y + 10);
  if (caught || isAudible(dive, clam.x, y)) dive.bus.emit(EVENTS.CLAM_SHUT, { x: clam.x, y, caught });
  // Retirer la main au dernier moment vaut une esquive.
  if (!inside && clam.taken && d < CLAM.pinch + HIT_R + PHYSICS.nearMissMargin) nearMiss(dive, clam, 'clam');
}

/* ------------------------------------------------------------------ Coffres */

/** Rend vrai si un coffre fermé est à portée : la touche d'action lui est alors réservée. */
function stepChests(dive, input, dt) {
  const { player } = dive;
  let target = null;
  let best = CHEST.r + R + CHEST.reach;
  for (const chest of dive.chests) {
    const d = distance(chest.x, chest.y - CHEST.lift, player.x, player.y);
    if (!chest.opened && !chest.jammed && d < best) { best = d; target = chest; }
  }
  for (const chest of dive.chests) {
    if (chest.ttl !== Infinity && !(chest === target && input.actionHeld)) {
      chest.ttl -= dt;
      if (chest.ttl <= 0) { chest.dead = true; continue; }
    }
    if (chest.opened || chest.jammed) continue;
    if (chest === target && input.actionHeld) chest.progress += dt / chest.hold;
    else if (chest.progress > 0) chest.progress = Math.max(0, chest.progress - (CHEST.release * dt) / chest.hold);
    if (chest.progress >= 1) startChallenge(dive, chest);
    notifyProgress(dive, chest);
  }
  return target !== null;
}

function notifyProgress({ bus }, chest) {
  const done = chest.progress <= 0 || chest.progress >= 1;
  if (chest.progress === chest.notified || (!done && Math.abs(chest.progress - chest.notified) < CHEST.notify)) return;
  chest.notified = chest.progress;
  bus.emit(EVENTS.CHEST_PROGRESS, { x: chest.x, y: chest.y, ratio: chest.progress });
}

/* ------------------------------------------------------------------ Exercices */

/** Le cadenas du coffre : δ exercices. Le moteur ne connaît que le temps et le résultat, jamais les énoncés. */
function startChallenge(dive, chest) {
  const { total, limit } = challengeRules(dive.delta);
  dive.challenge = { chest, delta: dive.delta, index: 0, total, time: limit, limit, status: 'asking' };
  dive.bus.emit(EVENTS.CHALLENGE_START, { x: chest.x, y: chest.y, delta: dive.delta, total });
}

/** Le monde est figé ; seul l'air baisse, lentement, et jamais jusqu'à la noyade. Lire une correction est gratuit. */
function stepChallenge(dive, dt) {
  const { challenge, player } = dive;
  savePositions(dive);
  if (challenge.status !== 'asking') return;
  dive.time += dt;
  if (player.o2 > CHALLENGE.reserve) player.o2 = Math.max(CHALLENGE.reserve, player.o2 - CHALLENGE.airPerSecond * dt);
  challenge.time = Math.max(0, challenge.time - dt);
  if (challenge.time <= 0) settle(dive, false, true);
}

function settle(dive, correct, timeout) {
  const { challenge, bus } = dive;
  challenge.status = correct ? 'right' : 'wrong';
  bus.emit(EVENTS.CHALLENGE_ANSWER, { correct, timeout, index: challenge.index, total: challenge.total });
}

/** `theme` : thème de l'exercice, noté pour le bilan et le profil. À appeler aussi après un temps écoulé, pour le noter. */
export function answerChallenge(dive, correct, theme) {
  if (!dive.challenge || dive.over) return;
  const { challenge } = dive;
  if (challenge.noted === challenge.index) return;
  const late = challenge.status === 'wrong';
  if (challenge.status === 'right') return;
  challenge.noted = challenge.index;
  dive.answers.push({ theme, correct: correct && !late });
  if (!late) settle(dive, correct, false);
}

export function nextChallenge(dive) {
  const { challenge, player, bus } = dive;
  if (!challenge || challenge.status === 'asking') return;
  const { chest, status } = challenge;
  if (status === 'right' && ++challenge.index < challenge.total) {
    challenge.time = challenge.limit;
    challenge.status = 'asking';
    return;
  }
  dive.challenge = null;
  // Le temps de se resituer : rien ne peut mordre juste au retour.
  player.invuln = Math.max(player.invuln, CHALLENGE.graceAfter);
  // Un coffre ouvert au dernier souffle ne doit pas noyer juste après la lecture.
  player.o2 = Math.max(player.o2, Math.min(CHALLENGE.reserve, dive.stats.o2Max));
  if (status === 'right') openChest(dive, chest);
  else { chest.jammed = true; chest.progress = 0; if (chest.golden) chest.ttl = 5; }
  bus.emit(EVENTS.CHALLENGE_END, { x: chest.x, y: chest.y, success: status === 'right' });
}

function openChest(dive, chest) {
  chest.progress = 1;
  chest.opened = true;
  if (chest.golden) { chest.ttl = 5; dive.tally.events++; }
  dive.tally.chests++;
  const start = { x: 0, y: 0 };
  findFree(dive.sim.solids, chest.x, chest.y - CHEST.lift - 6, LOOT.body, start);
  // La trouvaille prend la place de la perle du coffre, ou s'ajoute au trésor s'il est seul.
  const contents = dive.finds ? [...chest.contents.filter((id) => !id.startsWith('pearl_')), drawFind(dive.level.id, dive.sim.rng)] : chest.contents;
  const n = contents.length;
  contents.forEach((itemId, i) => {
    // Éventail vers le haut, 100° d'ouverture.
    const a = -Math.PI / 2 + (n > 1 ? i / (n - 1) - 0.5 : 0) * 1.75;
    const speed = dive.sim.rng.range(190, 240);
    dive.loot.push(makeLoot(dive, itemId, start.x, start.y, {
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, delay: LOOT.ejectDelay, earned: true
    }));
  });
  dive.bus.emit(EVENTS.CHEST_OPEN, { x: chest.x, y: chest.y, golden: chest.golden });
}

/* ------------------------------------------------------------------ Harpon et leurre */

function fireGear(dive, input) {
  const { player, stats, gear, bus } = dive;
  if (player.gearCd > 0) return;
  const n = Math.hypot(input.x, input.y);
  const dirX = n > 0.2 ? input.x / n : Math.cos(player.angle);
  const dirY = n > 0.2 ? input.y / n : Math.sin(player.angle);
  const harpoon = gear === 'harpoon';
  player.gearCd = stats.gearCooldown;
  dive.shots.push(dive.sim.at('shot', player.x, player.y, harpoon ? R : DECOY.r, {
    gear, dirX, dirY,
    vx: harpoon ? 0 : dirX * DECOY.speed, vy: harpoon ? 0 : dirY * DECOY.speed,
    ttl: harpoon ? SONIC.time : 1.5 + stats.gearStun * 1.3
  }));
  bus.emit(EVENTS.GEAR_FIRE, { x: player.x, y: player.y, dx: dirX, dy: dirY, gear, range: stats.gearRange });
}

function stepShots(dive, dt) {
  for (const shot of dive.shots) {
    shot.ttl -= dt;
    if (shot.gear === 'harpoon') spreadWave(dive, shot);
    else driftDecoy(dive, shot, dt);
    if (shot.ttl <= 0) shot.dead = true;
  }
}

/** Le front d'onde part du plongeur et grandit jusqu'à gearRange (shot.r = rayon courant). */
function spreadWave(dive, shot) {
  const { stats, sim } = dive;
  shot.r = Math.max(R, stats.gearRange * Math.min(1, 1 - shot.ttl / SONIC.time));
  for (const c of dive.creatures) {
    if (c.lastShot === shot.id || !inWave(sim.solids, shot, c.x, c.y, c.body + c.half * 0.5)) continue;
    c.lastShot = shot.id;
    if (c.state === 'stunned') continue;
    stunCreature(dive, c, stats.gearStun, shot.x, shot.y);
    dive.tally.stuns++;
  }
  for (const mine of dive.mines) {
    if (inWave(sim.solids, shot, mine.x, mine.y, mine.r)) { mine.armed = true; mine.fuse = Math.min(mine.fuse, 0.05); }
  }
}

function inWave(solids, shot, x, y, size) {
  const dx = x - shot.x;
  const dy = y - shot.y;
  const d = Math.hypot(dx, dy);
  if (d > shot.r + size) return false;
  // Au contact, l'angle n'a plus de sens : la cible est touchée.
  if (d > size + R && dx * shot.dirX + dy * shot.dirY < Math.cos(SONIC.halfAngle + Math.atan2(size, d)) * d) return false;
  return hasLineOfSight(solids, shot.x, shot.y, x, y);
}

function driftDecoy(dive, shot, dt) {
  const keep = Math.exp(-DECOY.drag * dt);
  shot.vx *= keep;
  shot.vy = shot.vy * keep + 16 * dt;
  moveCircle(dive.sim.solids, shot, DECOY.r, dt);
}

/* ------------------------------------------------------------------ Mines et évents */

function stepMines(dive, dt) {
  const { player, bus } = dive;
  for (const mine of dive.mines) {
    if (mine.dead) continue;
    mine.x = mine.homeX + Math.sin(dive.time * 0.9 + mine.sway) * MINE.bob;
    mine.y = mine.homeY + Math.sin(dive.time * 1.3 + mine.sway) * MINE.bob;
    const d = distance(mine.x, mine.y, player.x, player.y);
    if (!mine.armed && ((d < MINE.trigger && !isSafe(dive)) || decoyNear(dive, mine))) {
      mine.armed = true;
      bus.emit(EVENTS.MINE_ARM, { x: mine.x, y: mine.y });
    }
    if (!mine.armed) continue;
    mine.fuse -= dt;
    if (mine.fuse <= 0) explode(dive, mine);
    if (dive.over) return;
  }
}

function decoyNear({ shots }, mine) {
  for (const shot of shots) {
    if (shot.gear === 'decoy' && distance(shot.x, shot.y, mine.x, mine.y) < MINE.trigger * 0.7) return true;
  }
  return false;
}

function explode(dive, mine) {
  const { player, sim, bus } = dive;
  mine.dead = true;
  mine.fuse = 0;
  bus.emit(EVENTS.MINE_EXPLODE, { x: mine.x, y: mine.y, r: MINE.blast });
  for (const other of dive.mines) {
    if (other.dead || distance(other.x, other.y, mine.x, mine.y) > MINE.blast * MINE.chainRange) continue;
    if (!other.armed) bus.emit(EVENTS.MINE_ARM, { x: other.x, y: other.y });
    other.fuse = other.armed ? Math.min(other.fuse, MINE.chainFuse) : MINE.chainFuse;
    other.armed = true;
  }
  for (const c of dive.creatures) {
    if (c.state !== 'stunned' && distance(c.x, c.y, mine.x, mine.y) < MINE.blast + c.body) stunCreature(dive, c, 2, mine.x, mine.y);
  }
  const gap = distance(mine.x, mine.y, player.x, player.y) - MINE.blast * PHYSICS.hitboxForgiveness - HIT_R;
  if (gap < PHYSICS.nearMissMargin && hasLineOfSight(sim.solids, mine.x, mine.y, player.x, player.y)) {
    if (gap > 0 && !isSafe(dive)) nearMiss(dive, mine, 'mine');
    else hurt(dive, 'mine', mine.x, mine.y);
  }
}

/** Phase selon l'horloge : repos, puis `warn`, puis `active`. ratio = avancement dans la phase. */
function updateVentPhase(vent, time) {
  const { period, warn, active, phase } = vent.def;
  const idle = Math.max(0, period - warn - active);
  const t = cycle(time, phase, period);
  const name = t < idle ? 'idle' : t < idle + warn ? 'warn' : 'active';
  const start = name === 'idle' ? 0 : name === 'warn' ? idle : idle + warn;
  const length = name === 'idle' ? idle : name === 'warn' ? warn : active;
  const changed = name !== vent.phase;
  vent.phase = name;
  vent.t = t - start;
  vent.ratio = length > 0 ? Math.min(1, vent.t / length) : 0;
  return changed;
}

function stepVents(dive, dt) {
  const { player, stats, sim, bus } = dive;
  let burning = null;
  for (const vent of dive.vents) {
    const changed = updateVentPhase(vent, dive.time);
    if (changed && isAudible(dive, vent.x, vent.y)) bus.emit(EVENTS.VENT, { x: vent.x, y: vent.y, phase: vent.phase });
    const live = vent.phase === 'active';
    const width = (vent.w / 2) * PHYSICS.hitboxForgiveness;
    const inHeight = player.y < vent.y && player.y > vent.y - vent.h;
    const gap = inHeight ? Math.abs(player.x - vent.x) - width - HIT_R : Infinity;
    if (live && gap <= 0) {
      burning = vent;
      vent.touched = true;
    }
    trackNearMiss(dive, vent, 'vent', gap, live, dt);
  }
  // La résistance retarde la brûlure : 0,4 s sans combinaison, bien plus avec.
  if (player.invuln > 0) sim.heat = 0;
  else sim.heat = burning ? sim.heat + dt * (1 - stats.pressureResist) : Math.max(0, sim.heat - dt);
  if (burning && sim.heat >= VENT_BURN) hurt(dive, 'vent', burning.x, player.y);
}

/* ------------------------------------------------------------------ Événements dynamiques */

function stepWorldEvents(dive, dt) {
  const { sim, level } = dive;
  if (isEventRunning(dive)) return;
  sim.eventIn -= dt;
  if (sim.eventIn > 0) return;
  const kinds = Object.keys(STARTERS).filter((kind) => level.eventSpots?.[kind]?.length);
  const kind = kinds.length ? sim.rng.pick(kinds) : null;
  const spot = kind && pickSpot(dive, level.eventSpots[kind]);
  sim.eventIn = spot || !kind ? sim.rng.range(...WORLD.every) : WORLD.retry;
  if (!spot) return;
  STARTERS[kind](dive, spot[0], spot[1]);
  dive.bus.emit(EVENTS.WORLD_EVENT, { x: spot[0], y: spot[1], kind });
}

function isEventRunning(dive) {
  if (dive.fish.length) return true;
  for (const chest of dive.chests) if (chest.golden) return true;
  for (const c of dive.currents) if (c.ttl !== undefined) return true;
  return false;
}

/** Lieu hors de l'image, le plus souvent à portée de nage ; null si tout est visible. */
function pickSpot(dive, spots) {
  const { camera, player, sim } = dive;
  const margin = 90;
  const hidden = spots.filter(([x, y]) => x < camera.x - margin || x > camera.x + camera.w + margin
    || y < camera.y - margin || y > camera.y + camera.h + margin);
  const close = hidden.filter(([x, y]) => distance(x, y, player.x, player.y) < WORLD.near);
  return close.length ? sim.rng.pick(close) : hidden.length ? sim.rng.pick(hidden) : null;
}

const STARTERS = Object.freeze({
  goldfish(dive, x, y) {
    const { sim } = dive;
    sim.schoolScored = false;
    const free = { x: 0, y: 0 };
    for (let i = 0; i < FISH.count; i++) {
      findFree(sim.solids, x + sim.rng.range(-60, 60), y + sim.rng.range(-40, 40), FISH.body, free, 60);
      dive.fish.push(sim.at('fish', free.x, free.y, FISH.r, {
        vx: 0, vy: 0, facing: 1, ttl: FISH.ttl + sim.rng.range(0, 2),
        homeX: x, homeY: y, offX: sim.rng.range(-55, 55), offY: sim.rng.range(-34, 34), beat: sim.rng.range(0, 6)
      }));
    }
  },
  updraft(dive, x, y) {
    // La colonne s'arrête sous le premier plafond de roche.
    let h = 40;
    while (h < UPDRAFT.height && y - h > 40 && !isBlocked(dive.sim.solids, x, y - h - 30, R)) h += 30;
    dive.currents.push(dive.sim.at('current', x - UPDRAFT.width / 2, y - h, 0, {
      w: UPDRAFT.width, h, fx: 0, fy: UPDRAFT.force, on: true, strength: 0, ttl: UPDRAFT.ttl, ridden: false
    }));
  },
  goldenChest(dive, x, y) {
    dive.chests.push(makeChest(dive.sim.at, x, y, GOLDEN.hold, goldenContents(dive), true, GOLDEN.ttl));
  }
});

/** Le trésor le plus riche déjà présent dans les coffres du biome, plus sa perle la plus rare hors mythique. */
function goldenContents({ level }) {
  const value = (id) => getItem(id).value;
  const best = (ids) => ids.reduce((a, b) => (a && value(a) >= value(b) ? a : b), null);
  const pearls = [...level.clams, ...level.pearls].map((c) => c.itemId).filter((id) => getItem(id).rarity !== 'mythic');
  const picks = [best(level.chests.flatMap((c) => c.loot)), best(pearls)].filter(Boolean);
  return picks.length ? picks : ['pearl_gold'];
}

function fishValue({ level }) {
  const common = level.clams.map((c) => getItem(c.itemId)).filter((item) => item.rarity !== 'mythic');
  const mean = common.length ? common.reduce((sum, item) => sum + item.value, 0) / common.length : getItem('pearl_white').value;
  return Math.max(5, Math.round(mean * FISH.share));
}

function stepFish(dive, dt) {
  const { player, stats, sim } = dive;
  for (const fish of dive.fish) {
    fish.ttl -= dt;
    fish.beat += dt;
    if (fish.ttl <= 0) { fish.dead = true; continue; }
    const dx = fish.x - player.x;
    const dy = fish.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < R + fish.r + stats.magnet * 0.35) { catchFish(dive, fish); continue; }
    const scared = d < FISH.fear;
    let tx = fish.homeX + Math.sin(dive.time * 0.5) * 130 + fish.offX - fish.x;
    let ty = fish.homeY + Math.sin(dive.time * 0.83) * 45 + fish.offY - fish.y;
    let speed = Math.min(110, Math.hypot(tx, ty) * 1.4);
    if (scared) {
      // Fuite nettement plus lente que la nage : le banc s'attrape sans dash.
      tx = dx + Math.sin(fish.beat * 5) * 40;
      ty = dy + Math.cos(fish.beat * 4) * 40;
      speed = stats.speed * 0.62;
    }
    const n = Math.hypot(tx, ty) || 1;
    const k = ease(scared ? 6 : 2.5, dt);
    fish.vx += ((tx / n) * speed - fish.vx) * k;
    fish.vy += ((ty / n) * speed - fish.vy) * k;
    moveCircle(sim.solids, fish, FISH.body, dt, 50);
    if (Math.abs(fish.vx) > 12) fish.facing = Math.sign(fish.vx);
  }
  for (const c of dive.currents) {
    if (c.ttl === undefined || c.ridden || c.strength < 0.5) continue;
    if (player.x > c.x && player.x < c.x + c.w && player.y > c.y && player.y < c.y + c.h) {
      c.ridden = true;
      dive.tally.events++;
    }
  }
}

/** Un poisson doré rend une perle sans poids : il ne prend pas de place dans le filet. */
function catchFish(dive, fish) {
  fish.dead = true;
  collect(dive, 'pearl_white', fish.x, fish.y, { weight: 0, value: fishValue(dive) });
  if (dive.sim.schoolScored) return;
  dive.sim.schoolScored = true;
  dive.tally.events++;
}
