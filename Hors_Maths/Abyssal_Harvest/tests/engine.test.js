/** Moteur : règles, équité, robustesse et sensations, sur un niveau d'essai puis sur les vrais biomes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGE, HIT_AIR, BASE_STATS, COMBO, LOOP, PHYSICS } from '../src/core/config.js';
import { createEventBus, EVENTS } from '../src/core/eventBus.js';
import { createRng } from '../src/core/rng.js';
import { getItem } from '../src/data/items.js';
import { LEVELS } from '../src/data/levels.js';
import { computeStats } from '../src/data/upgrades.js';
import { abandonDive, createDive, resizeView, stepDive, answerChallenge, nextChallenge } from '../src/engine/entities.js';
import { reward } from '../src/core/currency.js';
import { buildSolids, circleHitsSolids, moveCircle, pointInSolids } from '../src/engine/collisions.js';
import { createLoop } from '../src/engine/loop.js';

const DT = LOOP.step;
/** Les prix appartiennent à l'agent Données : on les lit au lieu de les recopier. */
const WHITE = getItem('pearl_white').value;
const VIEW = { w: 1280, h: 720 };
const IDLE = Object.freeze({ x: 0, y: 0, dash: false, action: false, actionHeld: false, drop: false });
const press = (patch) => ({ ...IDLE, ...patch });
const box = (x, y, w, h) => ({ kind: 'rock', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });

/** Bassin vide de 4000 × 2000, départ en (600, 60) ; chaque essai n'ajoute que ce qu'il vérifie. */
function basin(patch = {}) {
  return {
    id: 'lagon', index: 0, name: '', tagline: '', world: { width: 4000, depth: 2000 }, boat: { x: 600 }, spawn: [600, 60],
    pressure: 2, darkness: { start: 0, full: 1, max: 0 }, recommended: { oxygen: 0, fins: 0 }, unlock: { level: null, banked: 0 },
    stars: [], solids: [], airPockets: [], currents: [], clams: [], pearls: [], chests: [], relic: null, kelp: [], mines: [],
    vents: [], creatures: [], eventSpots: { goldfish: [], updraft: [], goldenChest: [] }, signs: [], decor: [], ...patch
  };
}

function setup({ level = basin(), stats = {}, gear = 'harpoon', seed = 7, grade = '6e', at } = {}) {
  const bus = createEventBus();
  const log = [];
  for (const type of Object.values(EVENTS)) bus.on(type, (payload) => log.push({ type, ...payload }));
  const dive = createDive({ level, stats: { ...BASE_STATS, ...stats }, gear, bus, view: VIEW, seed, grade });
  if (at) teleport(dive, at[0], at[1]);
  const run = (seconds, input = IDLE, each) => {
    for (let i = 0; i < Math.round(seconds / DT) && !dive.over; i++) {
      stepDive(dive, typeof input === 'function' ? input(i) : input, DT);
      each?.(i);
    }
  };
  return { dive, log, run, of: (type) => log.filter((e) => e.type === type) };
}

/** Entrées aléatoires : un coffre ouvert par hasard ne doit pas figer la partie. */
function skipChallenge(dive) {
  if (!dive.challenge) return;
  answerChallenge(dive, dive.challenge.index % 2 === 0, 'angles');
  nextChallenge(dive);
}

function teleport(dive, x, y) {
  Object.assign(dive.player, { x, y, px: x, py: y, vx: 0, vy: 0 });
}

/** Entrées aléatoires avec une préférence pour la descente, sinon tout se jouerait en surface. */
function monkey(seed) {
  const rng = createRng(seed);
  const input = press({});
  let hold = 0;
  return () => {
    if (--hold <= 0) {
      const a = rng.range(0, Math.PI * 2);
      input.x = Math.cos(a);
      input.y = rng.chance(0.45) ? Math.abs(Math.sin(a)) : Math.sin(a);
      input.actionHeld = rng.chance(0.35);
      hold = rng.int(15, 150);
    }
    input.dash = rng.chance(0.012);
    input.action = rng.chance(0.012);
    input.drop = rng.chance(0.002);
    return input;
  };
}

/* ------------------------------------------------------------------ Boucle */

test('boucle : pas fixe, plafond de frame, pause sans saut, hitstop, une seule demande d’image', () => {
  const queue = new Map();
  let id = 0;
  let steps = 0;
  const alphas = [];
  const loop = createLoop({
    step: (dt) => { assert.equal(dt, LOOP.step); steps++; },
    render: (alpha) => alphas.push(alpha),
    request: (fn) => { queue.set(++id, fn); return id; },
    cancel: (handle) => queue.delete(handle)
  });
  let now = 0;
  const tick = (ms) => {
    now += ms;
    assert.equal(queue.size, 1);
    const [[handle, fn]] = queue;
    queue.delete(handle);
    fn(now);
  };
  loop.start();
  loop.start();
  tick(0);
  for (let i = 0; i < 144; i++) tick(1000 / 144);
  assert.ok(Math.abs(steps - 60) <= 1, `${steps} pas en 1 s à 144 Hz`);
  assert.ok(alphas.every((a) => a >= 0 && a <= 1));

  steps = 0;
  tick(5000);
  assert.ok(steps <= LOOP.maxSubSteps);

  loop.pause();
  steps = 0;
  tick(16);
  tick(60000);
  assert.equal(steps, 0);
  assert.equal(alphas.at(-1), 1);
  loop.resume();
  loop.resume();
  tick(60000);
  assert.ok(steps <= 1, 'aucun rattrapage après la pause');

  loop.hitstop(0.1);
  steps = 0;
  const frozen = alphas.at(-1);
  for (let i = 0; i < 5; i++) tick(16);
  assert.equal(steps, 0);
  assert.equal(alphas.at(-1), frozen);
  for (let i = 0; i < 10; i++) tick(16);
  assert.ok(steps > 0);

  loop.stop();
  assert.equal(queue.size, 0);
  assert.equal(loop.running, false);
  loop.start();
  assert.equal(queue.size, 1);
});

/* ------------------------------------------------------------------ Sensations */

test('nage : réactive, glisse mesurée, dash net', (t) => {
  for (const fins of [0, 5]) {
    const stats = computeStats({ fins });
    const { dive, run } = setup({ stats, at: [1000, 800] });
    let t90 = 0;
    run(2, press({ x: 1 }), () => { if (dive.player.vx < stats.speed * 0.9) t90 += DT; });
    assert.ok(t90 >= 0.3 && t90 <= 0.45, `90 % de la vitesse en ${t90.toFixed(2)} s`);
    assert.ok(Math.abs(dive.player.vx - stats.speed) < 1);
    const from = dive.player.x;
    run(4);
    const slide = dive.player.x - from;
    assert.ok(slide > 40 && slide < stats.speed * 0.55, `arrêt en ${slide.toFixed(0)} px`);

    const other = setup({ stats, at: [1000, 800] });
    other.run(PHYSICS.dashDuration, (i) => press({ x: 1, dash: i === 0 }));
    const burst = other.dive.player.x - 1000;
    assert.ok(burst > 1.4 * stats.speed * PHYSICS.dashDuration);
    t.diagnostic(`palmes ${fins} : 90 % en ${t90.toFixed(2)} s, arrêt ${slide.toFixed(0)} px, dash ${burst.toFixed(0)} px en 0,2 s`);
  }
});

test('poids : pénalité entière en remontée, partielle ailleurs', () => {
  const speedOf = (weight, input, key) => {
    const { dive, run } = setup({ at: [1500, 1000] });
    dive.player.weight = weight;
    run(1.5, press(input));
    return Math.abs(dive.player[key]);
  };
  const { weightPenaltyMax: max, weightPenaltySide: side } = PHYSICS;
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1.5, `${a} ≈ ${b}`);
  near(speedOf(0, { y: -1 }, 'vy'), 200);
  near(speedOf(10, { y: -1 }, 'vy'), 200 * (1 - max));
  near(speedOf(10, { x: 1 }, 'vx'), 200 * (1 - max * side));
});

test('surface : le plongeur flotte, respire et ne vole pas', () => {
  const { dive, run, of } = setup({ at: [2000, 300] });
  dive.player.o2 = 20;
  let top = Infinity;
  run(4, (i) => press({ y: -1, dash: i % 80 === 0 }), () => { top = Math.min(top, dive.player.y); });
  assert.ok(top >= -18.01);
  run(2, press({ y: -1 }));
  assert.ok(Math.abs(dive.player.y) < 4, `y = ${dive.player.y}`);
  let wobble = 0;
  const y = dive.player.y;
  run(1, IDLE, () => { wobble = Math.max(wobble, Math.abs(dive.player.y - y)); });
  assert.ok(wobble < 3);
  assert.ok(dive.player.breathing);
  assert.equal(dive.player.o2, dive.stats.o2Max);
  assert.ok(of(EVENTS.AIR).length >= 1);
});

test('courant : entraîne un corps passif, se remonte toujours, même chargé', () => {
  const current = { x: 0, y: 0, w: 4000, h: 2000, fx: 0, fy: 5000, period: 4, active: 4, phase: 0 };
  const { dive, run } = setup({ level: basin({ currents: [current] }), at: [2000, 800] });
  dive.player.weight = 10;
  run(1);
  assert.ok(dive.player.vy > 40);
  run(2, press({ y: -1 }));
  assert.ok(dive.player.vy < -30);
});

test('caméra : bornée, ciel visible, monde étroit centré', () => {
  const { dive, run } = setup();
  assert.equal(dive.camera.y, -200);
  run(5, press({ x: -1 }));
  assert.ok(dive.camera.x >= 0);
  resizeView(dive, { w: 5000, h: 720 });
  assert.equal(dive.camera.x, -500);
});

/* ------------------------------------------------------------------ Collisions */

test('collisions : pas de tunnel en dash, coin concave stable, glissement', () => {
  const wall = basin({ solids: [box(1000, 200, 6, 900)] });
  const hit = setup({ level: wall, stats: { speed: 330 }, at: [900, 600] });
  hit.run(2, (i) => press({ x: 1, dash: i % 70 === 0 }));
  assert.ok(hit.dive.player.x < 1000 - PHYSICS.playerRadius + 0.1);
  assert.ok(hit.of(EVENTS.WALL).length <= 6);

  const corner = { kind: 'rock', points: [[1000, 400], [1400, 400], [1400, 800], [1000, 800], [1300, 600]] };
  const stuck = setup({ level: basin({ solids: [corner] }), at: [1100, 600] });
  stuck.run(3, press({ x: 1 }));
  const { x, y } = stuck.dive.player;
  let shake = 0;
  stuck.run(1, press({ x: 1 }), () => { shake = Math.max(shake, Math.hypot(stuck.dive.player.x - x, stuck.dive.player.y - y)); });
  assert.ok(shake < 0.5, `tremblement ${shake}`);
  stuck.run(1, press({ x: -1 }));
  assert.ok(stuck.dive.player.x < x - 100, 'on ressort du coin');

  const slide = setup({ level: wall, at: [980, 400] });
  slide.run(1, press({ x: Math.SQRT1_2, y: Math.SQRT1_2 }));
  assert.ok(slide.dive.player.y > 480, 'glisse le long de la paroi');
});

test('collisions : 20 000 trajets rapides sans finir dans la roche', () => {
  const rng = createRng(5);
  for (const level of LEVELS) {
    const solids = buildSolids(level);
    const body = { x: level.spawn[0], y: level.spawn[1], vx: 0, vy: 0 };
    for (let i = 0; i < 4000; i++) {
      if (i % 25 === 0) { body.gx = rng.range(-900, 900); body.gy = rng.range(-700, 900); }
      body.vx = body.gx;
      body.vy = body.gy;
      moveCircle(solids, body, 15, DT);
      assert.ok(!circleHitsSolids(solids, body.x, body.y, 14.9), `${level.id} (${body.x}, ${body.y})`);
    }
  }
});

/* ------------------------------------------------------------------ O2 et fins de plongée */

test('O2 : interpolation selon la profondeur, résistance, alerte avec hystérésis, noyade unique', () => {
  const { dive, run, of } = setup({ at: [2000, 1000] });
  run(0.5);
  assert.ok(Math.abs(dive.pressure - 1.5) < 0.01);
  const suited = setup({ stats: { pressureResist: 0.5 }, at: [2000, 1000] });
  suited.run(0.5);
  assert.ok(Math.abs(suited.dive.pressure - 1.25) < 0.01);

  run(60);
  assert.equal(dive.result.outcome, 'drowned');
  assert.equal(dive.player.o2, 0);
  assert.equal(of(EVENTS.O2_LOW).length, 1);
  assert.equal(of(EVENTS.DIVE_END).length, 1);
  const { time } = dive;
  stepDive(dive, press({ x: 1 }), DT);
  abandonDive(dive);
  assert.equal(dive.time, time);
  assert.equal(of(EVENTS.DIVE_END).length, 1);
  assert.equal(dive.result.score, 0);
});

test('poche d’air : réserve finie', () => {
  const level = basin({ airPockets: [{ x: 2000, y: 1000, r: 60, air: 12 }] });
  const { dive, run } = setup({ level, at: [2000, 1000] });
  dive.player.o2 = 10;
  run(0.5);
  assert.ok(dive.player.o2 > 14 && dive.player.breathing);
  run(4);
  assert.equal(dive.airPockets[0].air, 0);
  assert.equal(dive.player.breathing, false);
  assert.equal(dive.tally.airPockets, 1);
});

test('bateau : rien avant d’avoir plongé, puis dépôt unique avec bonus', () => {
  const { dive, run, of } = setup({ level: basin({ pearls: [{ x: 600, y: 420, itemId: 'pearl_white' }] }) });
  run(2);
  assert.equal(dive.boatHold, 0);
  run(2.2, press({ y: 1 }));
  assert.ok(dive.armed);
  run(6, press({ y: -1 }));
  assert.equal(dive.result.outcome, 'banked');
  assert.equal(of(EVENTS.DEPOSIT).length, 1);
  assert.equal(of(EVENTS.DIVE_END).length, 1);
  const { gold, score, lootScore, depthScore, items } = dive.result;
  assert.equal(items.length, 1);
  assert.equal(gold, WHITE);
  assert.equal(lootScore, WHITE);
  assert.equal(depthScore, Math.round(10 * dive.maxDepth / 24));
  assert.equal(score, lootScore + depthScore);
});

test('bateau, filet vide : respirer ne termine pas la plongée, attendre à l’arrêt si', () => {
  const back = (o2) => {
    const s = setup({ stats: { o2Max: 60 } });
    s.dive.armed = true;
    s.dive.player.o2 = o2;
    return s;
  };
  const moving = back(30);
  moving.run(6, (i) => press({ x: i % 60 < 30 ? 1 : -1 }));
  assert.equal(moving.dive.over, false);
  assert.equal(moving.dive.boatHold, 0);

  const { dive, run } = back(16);
  teleport(dive, 600, 5);
  run(1.8);
  assert.ok(dive.player.o2 > 50 && dive.player.o2 < dive.stats.o2Max);
  assert.equal(dive.boatHold, 0, 'le plein d’air passe avant');
  run(1);
  const held = dive.boatHold;
  assert.ok(held > 0.3 && held < 1);
  run(0.2, press({ x: 1 }));
  assert.ok(dive.boatHold < held, 'repartir fait redescendre la jauge');
  run(5);
  assert.equal(dive.result.outcome, 'banked');
  assert.equal(dive.result.score, 0);

  const full = back(60);
  teleport(full.dive, 600, 5);
  full.run(1.4);
  assert.equal(full.dive.over, false);
  full.run(0.2);
  assert.equal(full.dive.over, true);
});

test('abandon et mort : une seule fin, rien n’est gagné', () => {
  const left = setup({ at: [2000, 900] });
  abandonDive(left.dive);
  abandonDive(left.dive);
  assert.equal(left.of(EVENTS.DIVE_END).length, 1);
  assert.equal(left.dive.result.outcome, 'abandoned');

  const level = basin({ creatures: [{ kind: 'jellyfish', x: 2000, y: 900, path: [[2000, 900]], speed: 10, sight: 0 }] });
  const dead = setup({ level, stats: { hpMax: 1 }, at: [2000, 900] });
  dead.run(3);
  assert.equal(dead.dive.result.outcome, 'killed');
  assert.equal(dead.dive.player.hp, 0);
  assert.equal(dead.dive.result.gold, 0);
  assert.equal(dead.of(EVENTS.DIVE_END).length, 1);
});

/* ------------------------------------------------------------------ Butin */

test('trouvailles : à la place de certaines perles, et une par coffre ouvert', () => {
  let finds = 0;
  let pearls = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const dive = createDive({ level: LEVELS[0], stats: BASE_STATS, gear: 'harpoon', bus: createEventBus(), view: VIEW, seed, finds: true });
    assert.equal(dive.loot.length, LEVELS[0].pearls.length + 1);
    finds += dive.loot.filter((l) => l.itemId.startsWith('find_lagon_')).length;
    pearls += LEVELS[0].pearls.length;
  }
  assert.ok(finds / pearls > 0.24 && finds / pearls < 0.36, `${finds / pearls}`);
  const [chest] = LEVELS[1].chests;
  const dive = createDive({ level: LEVELS[1], stats: BASE_STATS, gear: 'harpoon', bus: createEventBus(), view: VIEW, seed: 2, finds: true });
  teleport(dive, chest.x, chest.y - 45);
  const before = dive.loot.length;
  for (let i = 0; i < 60 && !dive.challenge; i++) stepDive(dive, press({ actionHeld: true }), DT);
  while (dive.challenge) { answerChallenge(dive, true, 'angles'); nextChallenge(dive); }
  const out = dive.loot.slice(before).map((l) => l.itemId);
  assert.equal(out.filter((id) => id.startsWith('find_kelp_')).length, 1);
  assert.equal(out.filter((id) => id.startsWith('treasure_')).length, 1);
});

test('aucun boost gratuit : changer de biome ne change ni l’air, ni la vitesse, ni les cœurs', () => {
  for (const upgrades of [{}, { oxygen: 2, fins: 1, suit: 1 }]) {
    const stats = computeStats(upgrades);
    for (const level of LEVELS) {
      const dive = createDive({ level, stats, gear: 'harpoon', bus: createEventBus(), view: VIEW, seed: 1, finds: true });
      assert.deepEqual([dive.stats, dive.player.o2, dive.player.hp], [stats, stats.o2Max, stats.hpMax], level.id);
    }
  }
  assert.equal(computeStats({}).o2Max, 20);
});

test('coup reçu : une part de la bouteille s’échappe, et elle peut suffire à noyer', () => {
  const sting = (o2, o2Max) => {
    const level = basin({ creatures: [{ kind: 'jellyfish', x: 1500, y: 900, path: [[1500, 900], [1500, 901]], speed: 1, sight: 0 }] });
    const s = setup({ level, stats: { o2Max }, at: [1500, 900] });
    s.dive.player.o2 = o2;
    s.run(0.1);
    return s;
  };
  for (const o2Max of [20, 80]) {
    const { of, dive } = sting(o2Max, o2Max);
    const [hit] = of(EVENTS.HURT);
    assert.equal(hit.source, 'jellyfish');
    assert.ok(Math.abs(hit.air - o2Max * HIT_AIR.jellyfish) < 1e-9);
    assert.ok(dive.player.o2 < o2Max - hit.air + 1e-9);
  }
  const last = sting(1.5, 20);
  assert.equal(last.dive.result.outcome, 'drowned');
  assert.equal(last.of(EVENTS.DIVE_END).length, 1);
});

test('capacité, largage du moins cher et reprise sans gonfler le gain', () => {
  const pearls = [['pearl_white', 0], ['pearl_blue', 60], ['pearl_gold', 120], ['pearl_black', 180]]
    .map(([itemId, dx]) => ({ x: 2000 + dx, y: 1000, itemId }));
  const { dive, run, of } = setup({ level: basin({ pearls }), stats: { capacity: 4 }, at: [1900, 1000] });
  run(1.6, press({ x: 1 }));
  assert.deepEqual(dive.player.net.map((i) => i.itemId), ['pearl_white', 'pearl_blue', 'pearl_gold']);
  assert.equal(dive.player.weight, 4);
  teleport(dive, 2180, 1000);
  run(4);
  assert.equal(of(EVENTS.NET_FULL).length, 1, 'un seul rappel tant qu’on reste au contact');

  const { count } = dive.combo;
  teleport(dive, 1500, 1000);
  run(DT, press({ drop: true }));
  assert.equal(of(EVENTS.BALLAST)[0].itemId, 'pearl_white');
  assert.equal(dive.player.weight, 3);
  run(1);
  assert.equal(dive.player.net.length, 2, 'pas de reprise immédiate');
  const dropped = dive.loot.find((l) => l.itemId === 'pearl_white');
  assert.ok(dropped.y > 1020, 'le lest coule');
  run(1);
  teleport(dive, dropped.x, dropped.y);
  run(0.2);
  assert.equal(dive.player.net.length, 3);
  assert.equal(dive.player.net.at(-1).gain, WHITE);
  assert.equal(dive.combo.count, count);
});

test('combo : un palier toutes les 3 prises, remis à 1 par un dégât', () => {
  const pearls = Array.from({ length: 16 }, (_, i) => ({ x: 1500 + i * 70, y: 1000, itemId: 'pearl_white' }));
  const creatures = [{ kind: 'jellyfish', x: 3500, y: 1000, path: [[3500, 1000]], speed: 10, sight: 0 }];
  const { dive, run, of } = setup({ level: basin({ pearls, creatures }), stats: { capacity: 99 }, at: [1400, 1000] });
  run(7, press({ x: 1 }));
  assert.equal(dive.player.net.length, 16);
  assert.equal(dive.combo.multiplier, COMBO.max);
  assert.deepEqual(dive.player.net.slice(0, 7).map((i) => i.points / WHITE), [1, 1, 1, 2, 2, 2, 3]);
  // Les perles suivent leur propre combo, bien plus sage : +10 % toutes les 4 prises.
  assert.deepEqual(dive.player.net.slice(0, 9).map((i) => i.gain), [0, 1, 2, 3, 4, 5, 6, 7, 8].map((c) => reward(WHITE, { grade: '6e', delta: 1, combo: c })));
  assert.deepEqual(of(EVENTS.COMBO).map((e) => e.combo), [2, 3, 4, 5]);
  teleport(dive, 3500, 1000);
  run(0.2);
  assert.equal(dive.player.hp, 2);
  assert.equal(dive.combo.multiplier, 1);
  assert.equal(dive.combo.best, COMBO.max);
});

test('palourde : prise seulement ouverte, tremblement puis pincement', () => {
  const clams = [{ x: 2000, y: 1000, rarity: 'gold', itemId: 'pearl_gold', period: 5, open: 2, warn: 0.6, phase: 2.5 }];
  const { dive, run, of } = setup({ level: basin({ clams }), at: [2000, 984] });
  const stay = () => teleport(dive, 2000, 984);
  run(2.3, IDLE, stay);
  assert.equal(dive.player.net.length, 0);
  assert.equal(dive.player.hp, 3);
  run(1, IDLE, stay);
  assert.equal(dive.player.net.length, 1);
  run(1.6, IDLE, stay);
  assert.equal(of(EVENTS.CLAM_WARN).length, 1);
  assert.equal(of(EVENTS.CLAM_SHUT)[0].caught, true);
  assert.equal(of(EVENTS.HURT)[0].source, 'clam');
  run(10, IDLE, stay);
  assert.equal(dive.player.hp, 2, 'une palourde vidée ne repince pas');
  assert.equal(dive.tally.clams, 1);
});

test('coffre : maintien, relâchement, éventail ; l’action à portée ne tire pas', () => {
  const chests = [{ x: 2000, y: 1000, hold: 1, loot: ['treasure_coins', 'pearl_gold', 'pearl_white'] }];
  const { dive, run, of } = setup({ level: basin({ chests, solids: [box(1500, 1000, 1000, 200)] }), at: [2000, 940] });
  const [chest] = dive.chests;
  const stay = () => teleport(dive, 2000, 940);
  run(0.5, (i) => press({ actionHeld: true, action: i === 0 }), stay);
  assert.ok(Math.abs(chest.progress - 0.5) < 0.03);
  assert.equal(of(EVENTS.GEAR_FIRE).length, 0);
  run(0.3, IDLE, stay);
  assert.ok(chest.progress < 0.4);
  run(1, press({ actionHeld: true }), stay);
  assert.equal(chest.opened, false, 'le cadenas pose d’abord ses exercices');
  answerChallenge(dive, true, 'angles');
  nextChallenge(dive);
  assert.ok(chest.opened);
  assert.equal(of(EVENTS.CHEST_OPEN).length, 1);
  assert.ok(of(EVENTS.CHEST_PROGRESS).length < 25);
  teleport(dive, 1000, 700);
  run(4);
  assert.equal(dive.loot.length, 3);
  assert.ok(dive.loot.every((l) => l.settle && !circleHitsSolids(dive.sim.solids, l.x, l.y, 8)));
  const xs = dive.loot.map((l) => l.x);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 60);
  run(DT, press({ action: true }));
  assert.equal(of(EVENTS.GEAR_FIRE).length, 1);
});

/* ------------------------------------------------------------------ Dangers */

test('exercices : monde figé, air dix fois plus lent, jamais de noyade ni de cœur perdu', () => {
  const chests = [{ x: 2000, y: 1000, hold: 0.5, loot: ['treasure_coins'] }, { x: 3000, y: 1000, hold: 0.5, loot: ['treasure_coins'] }];
  const creatures = [{ kind: 'shark', x: 2500, y: 700, path: [[2500, 700], [2900, 700]], speed: 90, sight: 0 }];
  const level = { ...basin({ chests, creatures, solids: [box(1500, 1000, 2000, 200)] }), index: 2 };
  const s = setup({ level, at: [2000, 940] });
  const { dive, run, of } = s;
  run(1, press({ actionHeld: true }));
  assert.deepEqual([dive.challenge.total, dive.challenge.limit, dive.challenge.status], [3, 48, 'asking']);
  const [shark] = dive.creatures;
  const before = { o2: dive.player.o2, hp: dive.player.hp, x: shark.x, px: dive.player.x };
  run(10, press({ x: 1, actionHeld: true, action: true, dash: true }));
  assert.ok(Math.abs(before.o2 - dive.player.o2 - 1) < 0.02);
  assert.deepEqual([shark.x, dive.player.x, of(EVENTS.GEAR_FIRE).length], [before.x, before.px, 0]);

  // Trois réussites ouvrent le coffre ; lire une correction ne coûte rien.
  for (let i = 0; i < 3; i++) {
    assert.equal(dive.challenge.index, i);
    answerChallenge(dive, true, 'thales');
    answerChallenge(dive, false, 'thales');
    const { o2 } = dive.player;
    run(30);
    assert.equal(dive.player.o2, o2);
    nextChallenge(dive);
  }
  assert.ok(dive.chests[0].opened && dive.challenge === null && dive.player.invuln > 1);
  assert.equal(dive.answers.length, 3);

  // Air presque épuisé et temps écoulé : une erreur, ni noyade ni blessure.
  teleport(dive, 3000, 940);
  dive.player.o2 = 6;
  run(0.6, press({ actionHeld: true }));
  run(100);
  assert.equal(dive.over, false);
  assert.ok(dive.player.o2 >= CHALLENGE.reserve - 0.2);
  assert.equal(dive.player.hp, before.hp);
  assert.deepEqual(of(EVENTS.CHALLENGE_ANSWER).at(-1), { type: EVENTS.CHALLENGE_ANSWER, correct: false, timeout: true, index: 0, total: 3 });
  answerChallenge(dive, true, 'moyennes');
  assert.deepEqual(dive.answers.at(-1), { theme: 'moyennes', correct: false }, 'une réponse tardive compte comme une erreur');
  nextChallenge(dive);
  assert.ok(dive.chests[1].jammed && !dive.chests[1].opened);
  dive.player.o2 = 20;
  run(1, press({ actionHeld: true }), () => teleport(dive, 3000, 940));
  assert.equal(dive.challenge, null, 'un coffre bloqué ne repose pas ses exercices');
  assert.equal(of(EVENTS.CHALLENGE_END).filter((e) => e.success).length, 1);
});

test('exercices : la classe et le biome multiplient les perles, pas le score', () => {
  const haul = (grade, index) => {
    const level = { ...basin({ pearls: [{ x: 1500, y: 1000, itemId: 'pearl_gold' }] }), index };
    const bus = createEventBus();
    const dive = createDive({ level, stats: { ...BASE_STATS }, gear: 'harpoon', bus, view: VIEW, seed: 1, grade });
    teleport(dive, 1500, 1000);
    stepDive(dive, IDLE, DT);
    return dive.player.net[0];
  };
  // Une perle libre ne dépend pas de la classe : seul le butin des coffres se gagne en calculant.
  assert.deepEqual([haul('6e', 0).gain, haul('3e', 4).gain], [52, Math.round(52 * 1.7)]);
  const chest = { x: 2000, y: 1000, hold: 0.1, loot: ['pearl_gold'] };
  const s = setup({ level: { ...basin({ chests: [chest], solids: [box(1500, 1000, 1000, 200)] }), index: 0 }, at: [2000, 940], grade: '3e' });
  s.run(0.3, press({ actionHeld: true }));
  answerChallenge(s.dive, true, 'thales');
  nextChallenge(s.dive);
  s.run(3, IDLE, () => { const [l] = s.dive.loot; if (l && l.delay <= 0) teleport(s.dive, l.x, l.y - 10); });
  assert.deepEqual(s.dive.player.net.map((i) => i.gain), [Math.round(52 * 1.3)]);
  assert.equal(haul('6e', 0).points, haul('3e', 4).points);
});

test('mine : signal avant le souffle, réaction en chaîne, harpon à distance', () => {
  const mines = [{ x: 2000, y: 1000, chain: 100 }, { x: 2150, y: 1000, chain: 100 }];
  const far = setup({ level: basin({ mines }), at: [1700, 1000] });
  far.run(3);
  assert.equal(far.of(EVENTS.MINE_ARM).length, 0);

  const near = setup({ level: basin({ mines }), at: [1930, 1000] });
  near.run(0.8, IDLE, () => teleport(near.dive, 1930, 1000));
  assert.equal(near.dive.player.hp, 3, 'la mèche laisse le temps de fuir');
  near.run(0.8);
  assert.equal(near.dive.player.hp, 2);
  assert.equal(near.of(EVENTS.MINE_EXPLODE).length, 2);
  assert.equal(near.dive.mines.length, 0);
  assert.equal(near.dive.tally.hits, 1);

  const flee = setup({ level: basin({ mines }), at: [1910, 1000] });
  flee.run(3, press({ x: -1 }));
  assert.equal(flee.dive.player.hp, 3, 'fuir en nageant suffit');

  const shot = setup({ level: basin({ mines }), at: [1845, 1000] });
  shot.run(1, (i) => press({ action: i === 0 }));
  assert.equal(shot.of(EVENTS.MINE_EXPLODE).length, 2);
  assert.equal(shot.dive.player.hp, 3);
});

test('évent : phases, poussée, brûlure retardée par la résistance', () => {
  const vents = [{ x: 2000, y: 1500, w: 90, h: 500, period: 4, warn: 1, active: 2, phase: 0, push: 700 }];
  const burn = (pressureResist) => {
    const s = setup({ level: basin({ vents }), stats: { pressureResist }, at: [2000, 1400] });
    s.run(1.95, IDLE, () => teleport(s.dive, 2000, 1400));
    assert.equal(s.dive.player.hp, 3);
    s.run(0.6);
    assert.ok(s.dive.player.y < 1390, 'le jet pousse vers le haut');
    s.run(0.8, IDLE, () => { s.dive.player.x = 2000; s.dive.player.y = Math.max(s.dive.player.y, 1100); });
    return s;
  };
  const bare = burn(0);
  assert.equal(bare.dive.player.hp, 2);
  assert.deepEqual(bare.of(EVENTS.VENT).map((e) => e.phase), ['warn', 'active']);
  assert.equal(burn(0.78).dive.player.hp, 3);
});

test('esquive rasante : dans la marge sans contact, une fois par recharge', () => {
  const creatures = [{ kind: 'jellyfish', x: 2000, y: 1000, path: [[2000, 1000]], speed: 1, sight: 0 }];
  const pass = (dy) => {
    const s = setup({ level: basin({ creatures }), at: [1850, 1000 + dy] });
    s.run(1.5, press({ x: 1 }));
    return s;
  };
  const graze = pass(48);
  assert.equal(graze.dive.player.hp, 3);
  assert.equal(graze.dive.tally.nearMisses, 1);
  assert.equal(graze.dive.combo.count, 1);
  graze.run(1.2, press({ x: -1 }));
  assert.equal(graze.dive.tally.nearMisses, 1, 'recharge par créature');
  assert.equal(pass(120).dive.tally.nearMisses, 0);
  const hit = pass(5);
  assert.equal(hit.dive.player.hp, 2);
  assert.equal(hit.dive.tally.nearMisses, 0);
});

test('esquives : deux récompenses par danger et par plongée, méduse, évent ou mine', () => {
  const at = { x: 2000, y: 1000 };
  const vent = { ...at, y: 1300, w: 80, h: 600, period: 1, warn: 0, active: 1, phase: 0, push: 0 };
  const cases = {
    jellyfish: { creatures: [{ kind: 'jellyfish', ...at, path: [[2000, 1000]], speed: 1, sight: 0 }] },
    vent: { vents: [vent] }
  };
  for (const [source, patch] of Object.entries(cases)) {
    const s = setup({ level: basin(patch), stats: { o2Max: 1e6 } });
    const graze = source === 'vent' ? 2000 + 31.2 + 11.7 + 12 : 2048;
    for (let i = 0; i < 6; i++) {
      teleport(s.dive, graze, 1000);
      s.run(2 * DT);
      teleport(s.dive, 2300, 1000);
      s.run(3);
    }
    assert.equal(s.dive.player.hp, 3);
    assert.equal(s.dive.tally.grazes, 6, source);
    assert.equal(s.dive.tally.nearMisses, 2, source);
    assert.equal(s.of(EVENTS.NEAR_MISS).length, 2);
    assert.equal(s.dive.combo.count, 2);
  }
  // Une mine ne saute qu'une fois : le plafond y est respecté d'office, et chaque mine compte à part.
  const mines = [1000, 1600, 2200].map((x) => ({ x, y: 1000, chain: 50 }));
  const s = setup({ level: basin({ mines }), stats: { o2Max: 1e6 } });
  for (const { x } of mines) {
    teleport(s.dive, x + 80, 1000);
    s.run(1.2, IDLE, () => teleport(s.dive, x + (s.dive.mines.some((m) => m.homeX === x && m.fuse < 0.5) ? 122 : 80), 1000));
  }
  assert.equal(s.dive.player.hp, 3);
  assert.equal(s.dive.tally.nearMisses, 3);
  assert.equal(s.dive.combo.multiplier, 2);
});

test('prédateurs : alerte lisible avant tout dégât, jamais deux coups d’affilée, repos autour du départ', () => {
  for (const kind of ['shark', 'anglerfish', 'leviathan', 'moray']) {
    const path = kind === 'moray' ? [[2000, 1000], [1850, 1000]] : [[2000, 1000], [1700, 1000]];
    const creatures = [{ kind, x: 2000, y: 1000, path, speed: kind === 'moray' ? 330 : 90, sight: 500 }];
    const s = setup({ level: basin({ creatures }), stats: { o2Max: 500, hpMax: 9 }, at: [1870, 1010] });
    const times = { alert: null, hurt: [] };
    s.run(20, IDLE, () => {
      if (times.alert === null && s.of(EVENTS.CREATURE_ALERT).length) times.alert = s.dive.time;
      if (s.of(EVENTS.HURT).length > times.hurt.length) times.hurt.push(s.dive.time);
    });
    assert.ok(times.hurt.length >= 1, `${kind} finit par toucher une cible immobile`);
    assert.ok(times.hurt[0] - times.alert >= 0.45, `${kind} : alerte de ${times.hurt[0] - times.alert}`);
    for (let i = 1; i < times.hurt.length; i++) assert.ok(times.hurt[i] - times.hurt[i - 1] > 2);
  }
  const creatures = [{ kind: 'shark', x: 760, y: 300, path: [[760, 300], [500, 300]], speed: 90, sight: 600 }];
  const calm = setup({ level: basin({ creatures }), at: [600, 200] });
  calm.run(20, IDLE, () => teleport(calm.dive, 600, 200));
  assert.equal(calm.of(EVENTS.CREATURE_ALERT).length, 0);
  assert.equal(calm.dive.player.hp, 3);
});

test('fuite : un plongeur de base échappe au requin et au léviathan', () => {
  for (const kind of ['shark', 'leviathan']) {
    const creatures = [{ kind, x: 2000, y: 1000, path: [[2000, 1000], [1500, 1000]], speed: 120, sight: 520 }];
    const s = setup({ level: basin({ creatures }), at: [1650, 1000] });
    let alerted = false;
    s.run(8, () => {
      alerted ||= s.of(EVENTS.CREATURE_ALERT).length > 0;
      const c = s.dive.creatures[0];
      // Réflexe simple : s'écarter de travers pendant la charge.
      const chase = c.state === 'chase';
      return alerted ? press({ x: chase ? -0.6 : -1, y: chase ? 0.8 : 0, dash: chase && c.stateTime < 0.05 }) : IDLE;
    });
    assert.ok(alerted);
    assert.equal(s.dive.player.hp, 3, kind);
  }
});

test('outils : l’onde étourdit dans son cône, le leurre détourne', () => {
  const at = (x) => ({ kind: 'shark', x, y: 1000, path: [[x, 1000]], speed: 80, sight: 400 });
  const s = setup({ level: basin({ creatures: [at(2130), at(1870)] }), at: [2000, 1000] });
  s.run(0.5, (i) => press({ x: 1, action: i === 0 }));
  assert.equal(s.dive.creatures[0].state, 'stunned');
  assert.notEqual(s.dive.creatures[1].state, 'stunned');
  assert.equal(s.dive.tally.stuns, 1);
  s.run(8);
  assert.equal(s.of(EVENTS.GEAR_READY).length, 1);

  const lured = setup({ level: basin({ creatures: [at(2240)] }), gear: 'decoy', at: [2000, 1000] });
  lured.run(3, (i) => press({ y: 1, action: i === 0 }));
  const [shark] = lured.dive.creatures;
  assert.ok(shark.lured);
  assert.equal(lured.dive.player.hp, 3);
  lured.run(10, IDLE);
  assert.equal(lured.dive.shots.length, 0);
  assert.equal(shark.lured, false);
});

test('événements dynamiques : hors champ, bornés dans le temps, un seul à la fois', () => {
  const spots = { goldfish: [[2600, 1000]], updraft: [[2900, 1500]], goldenChest: [[3300, 1000]] };
  const kinds = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const s = setup({ level: basin({ eventSpots: spots }), stats: { o2Max: 1e6 }, seed, at: [1000, 800] });
    s.run(240, IDLE, () => {
      const active = (s.dive.fish.length > 0) + s.dive.chests.length + s.dive.currents.length;
      assert.ok(active <= 1);
    });
    const events = s.of(EVENTS.WORLD_EVENT);
    assert.ok(events.length >= 3 && events.length <= 10, `${events.length} événements en 4 min`);
    for (const e of events) {
      kinds.add(e.kind);
      assert.ok(e.x > s.dive.camera.x + VIEW.w);
    }
  }
  assert.equal(kinds.size, 3);
});

/* ------------------------------------------------------------------ Déterminisme et robustesse */

test('même graine, même plongée ; deux plongées entrelacées ne se gênent pas', () => {
  const level = LEVELS.at(-1);
  const trace = (dive) => JSON.stringify([dive.time, dive.player, dive.camera, dive.combo, dive.tally,
    dive.creatures.map((c) => [c.x, c.y, c.state]), dive.loot.map((l) => [l.x, l.y]), dive.fish.map((f) => f.x)]);
  const solo = (seed) => {
    const s = setup({ level, seed, stats: { o2Max: 400, hpMax: 99 } });
    s.run(60, monkey(3));
    return trace(s.dive);
  };
  const reference = solo(11);
  assert.equal(solo(11), reference);
  assert.notEqual(solo(12), reference);
  const a = setup({ level, seed: 11, stats: { o2Max: 400, hpMax: 99 } });
  const b = setup({ level, seed: 12, stats: { o2Max: 400, hpMax: 99 } });
  const inputA = monkey(3);
  const inputB = monkey(4);
  for (let i = 0; i < 3600; i++) {
    a.run(DT, inputA);
    b.run(DT, inputB);
  }
  assert.equal(trace(a.dive), reference);
});

for (const level of LEVELS) {
  test(`${level.id} : 10 minutes d'entrées aléatoires`, (t) => {
    for (const gear of ['harpoon', 'decoy']) {
      const stats = { ...computeStats({ fins: 3, oxygen: 2, net: 2 }), hpMax: 1e6 };
      const { dive, log } = setup({ level, stats, gear, seed: 21 });
      const input = monkey(level.index + 1);
      const { player, sim } = dive;
      let spent = 0;
      for (let i = 0; i < 36000; i++) {
        // Air renouvelé et dépôt bloqué : on veut dix minutes d'une seule plongée.
        if (player.o2 < stats.o2Max / 2) player.o2 = stats.o2Max;
        dive.boatHold = 0;
        skipChallenge(dive);
        const next = input();
        const start = performance.now();
        stepDive(dive, next, DT);
        spent += performance.now() - start;
        const sum = player.x + player.y + player.vx + player.vy + player.angle + player.o2 + player.weight + player.kick
          + dive.camera.x + dive.camera.y + dive.pressure + dive.boatHold;
        assert.ok(Number.isFinite(sum), `NaN au pas ${i}`);
        assert.ok(player.o2 >= 0 && player.o2 <= stats.o2Max && player.weight <= stats.capacity + 1e-6);
        assert.ok(!circleHitsSolids(sim.solids, player.x, player.y, PHYSICS.playerRadius - 0.1), `plongeur dans la roche au pas ${i}`);
        for (const c of dive.creatures) {
          assert.ok(Number.isFinite(c.x + c.y + c.vx + c.vy + c.angle + c.anim), c.kind);
          assert.ok(!pointInSolids(sim.solids, c.x, c.y), `${c.kind} dans la roche au pas ${i}`);
          assert.ok(!circleHitsSolids(sim.solids, c.x, c.y, c.body - 0.2), `${c.kind} mord la roche au pas ${i}`);
        }
        for (const l of dive.loot) assert.ok(Number.isFinite(l.x + l.y));
      }
      assert.equal(dive.over, false);
      assert.ok(log.length < 36000 / 10, `${log.length} événements en 10 min`);
      const mean = spent / 36000;
      assert.ok(mean < 0.3, `${mean.toFixed(3)} ms par pas`);
      t.diagnostic(`${gear} : ${(mean * 1000).toFixed(1)} µs par pas, ${log.length} événements`);
    }
  });

  test(`${level.id} : les créatures en ronde continuent d'avancer`, () => {
    const { dive, run } = setup({ level, stats: { o2Max: 1e6 }, seed: 2 });
    const seen = dive.creatures.map((c) => ({ x0: c.x, x1: c.x, y0: c.y, y1: c.y }));
    run(120, IDLE, () => dive.creatures.forEach((c, i) => {
      const s = seen[i];
      s.x0 = Math.min(s.x0, c.x); s.x1 = Math.max(s.x1, c.x);
      s.y0 = Math.min(s.y0, c.y); s.y1 = Math.max(s.y1, c.y);
    }));
    dive.creatures.forEach((c, i) => {
      if (c.kind === 'moray' || c.kind === 'anglerfish') return;
      const xs = c.path.map((p) => p.x);
      const ys = c.path.map((p) => p.y);
      const wanted = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      const done = Math.hypot(seen[i].x1 - seen[i].x0, seen[i].y1 - seen[i].y0);
      assert.ok(done > wanted * 0.75, `${c.kind} ${i} : ${done.toFixed(0)} px sur ${wanted.toFixed(0)}`);
    });
  });
}

test('après la chasse, chaque prédateur retrouve son poste', () => {
  for (const level of LEVELS) {
    const { dive, run } = setup({ level, stats: { ...computeStats({ fins: 3 }), hpMax: 1e6, o2Max: 1e6 }, seed: 4 });
    const input = monkey(8);
    run(400, () => { skipChallenge(dive); dive.boatHold = 0; dive.player.o2 = dive.stats.o2Max; return input(); });
    // En surface, à côté du bateau : hors de portée des prédateurs et du dépôt.
    teleport(dive, level.boat.x + 170, 10);
    run(100);
    assert.equal(dive.over, false);
    for (const c of dive.creatures) {
      if (c.kind === 'moray') continue;
      assert.equal(c.state, 'patrol', `${level.id} : ${c.kind} en ${c.state} (${c.x | 0}, ${c.y | 0})`);
      assert.equal(c.crumbs, 0, `${level.id} : ${c.kind} n'est pas rentré`);
    }
  }
});

/* ------------------------------------------------------------------ Robot */

/** Champ de distances sur grille vers (x, y), pour un robot qui sait seulement descendre la pente. */
function flowTo(solids, x, y) {
  const cell = 24;
  const cols = Math.ceil(solids.width / cell);
  const rows = Math.ceil(solids.depth / cell);
  const dist = new Float64Array(cols * rows).fill(Infinity);
  const start = Math.floor(y / cell) * cols + Math.floor(x / cell);
  dist[start] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    const c = node % cols;
    const r = (node - c) / cols;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc;
      const nr = r + dr;
      const next = nr * cols + nc;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || dist[next] < Infinity) continue;
      if (circleHitsSolids(solids, (nc + 0.5) * cell, (nr + 0.5) * cell, 19)) continue;
      dist[next] = dist[node] + 1;
      queue.push(next);
    }
  }
  return (px, py) => {
    const c = Math.floor(px / cell);
    const r = Math.floor(py / cell);
    let best = [x, y];
    let bestD = Infinity;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const d = dist[nr * cols + nc];
        if (d < bestD) { bestD = d; best = [(nc + 0.5) * cell, (nr + 0.5) * cell]; }
      }
    }
    if (bestD <= 1) best = [x, y];
    const n = Math.hypot(best[0] - px, best[1] - py) || 1;
    return [(best[0] - px) / n, (best[1] - py) / n];
  };
}

function robotDive(level, stats, seed) {
  const s = setup({ level, stats, seed });
  const { dive } = s;
  const { player, sim } = dive;
  const goals = [...level.pearls.map((p) => [p.x, p.y]), ...level.clams.map((c) => [c.x, c.y - 34])]
    .sort((a, b) => Math.hypot(a[0] - player.x, a[1] - player.y) - Math.hypot(b[0] - player.x, b[1] - player.y));
  const home = flowTo(sim.solids, level.boat.x, 30);
  // Loin du bateau, la surface rend l'air sans mettre fin à la plongée.
  const surface = flowTo(sim.solids, level.boat.x + 320, 14);
  let flow = null;
  let timer = 0;
  let breaths = 3;
  let gasping = false;
  s.run(240, () => {
    if (!gasping && player.o2 < stats.o2Max * 0.5) { gasping = true; breaths--; }
    if (gasping && player.o2 > stats.o2Max * 0.97) { gasping = false; timer = 0; }
    const leave = breaths < 0 || player.weight >= stats.capacity * 0.8 || !goals.length;
    if (gasping && !leave) {
      const [x, y] = surface(player.x, player.y);
      return press({ x, y });
    }
    if (!leave && --timer <= 0) {
      flow = flowTo(sim.solids, ...goals.shift());
      timer = 420;
    }
    const [x, y] = (leave ? home : flow)(player.x, player.y);
    return press({ x, y });
  });
  return s;
}

test('robot : descend, ramasse, remonte et dépose', (t) => {
  for (const level of LEVELS) {
    const { oxygen, fins } = level.recommended;
    const { dive, of } = robotDive(level, computeStats({ oxygen, fins }), 5);
    const { outcome, items, gold, time } = dive.result ?? { outcome: 'aucune', items: [] };
    t.diagnostic(`${level.id} : ${outcome}, ${items.length} objets, ${gold} or, ${time?.toFixed(0)} s, ${dive.tally.hits} coups (${of(EVENTS.HURT).map((e) => e.source)})`);
    if (level.id === 'lagon') {
      assert.equal(outcome, 'banked');
      assert.ok(items.length >= 3);
    }
  }
});
