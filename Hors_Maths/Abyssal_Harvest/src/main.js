/** Abyssal Harvest : point d'entrée. Seul fichier qui relie le moteur, le rendu, l'audio et l'interface. */
import { createDeck } from './data/questions/index.js';
import { LEADERBOARD_URL, LEADERBOARD_TIMEOUT_MS, GAME_VERSION, PX_PER_M, O2_LOW, COMBO, PHYSICS, DEBUG } from './core/config.js';
import { createEventBus, EVENTS } from './core/eventBus.js';
import { createAssets } from './core/assets.js';
import { createInput } from './core/input.js';
import { getLevel } from './data/levels.js';
import { createDive, stepDive, abandonDive, resizeView, answerChallenge, nextChallenge } from './engine/entities.js';
import { createLoop } from './engine/loop.js';
import { createRenderer } from './render/renderer.js';
import { createSprites } from './render/sprites.js';
import { createAudio } from './audio/synth.js';
import { createStorage } from './meta/storage.js';
import { createProgression } from './meta/progression.js';
import { createHub } from './meta/hub.js';
import { createLeaderboard } from './meta/leaderboard.js';
import { createExercisePanel } from './ui/exercise.js';
import { createHud } from './ui/hud.js';
import { createMenus } from './ui/menus.js';

const $ = (id) => document.getElementById(id);
const canvas = /** @type {HTMLCanvasElement} */ ($('view'));
const touch = $('touch');
const params = new URLSearchParams(location.search);

const bus = createEventBus();
// ?sprites=0 force le dessin procédural, pour vérifier le mode de secours.
const assets = createAssets({ enabled: params.get('sprites') !== '0' });
const progression = createProgression({ storage: createStorage({}), bus });
const getSettings = () => progression.save.settings;
const sprites = createSprites({ assets });
const renderer = createRenderer({ canvas, assets, sprites, bus, getSettings });
const audio = createAudio({ bus, getSettings });
const leaderboard = createLeaderboard({
  url: LEADERBOARD_URL, version: GAME_VERSION, progression, timeoutMs: LEADERBOARD_TIMEOUT_MS
});
const hub = createHub({ getPseudo: () => progression.save.pseudo });
const hud = createHud({ root: $('hud'), toastRoot: $('toasts'), bus, sprites, getSettings });

/** @type {'title'|'dive'|'paused'|'ending'} 'title' couvre tous les menus hors plongée. */
let mode = 'title';
/** @type {import('./core/types.js').GameState|null} */
let dive = null;
let lastLevel = 'lagon';
let lastTraining = false;
/** Tire les exercices de la plongée en cours, sans répétition. */
let deck = null;
let exercise = null;
let titleTime = 0;
let endTimer = 0;
let touchUsed = matchMedia('(pointer: coarse)').matches;
/** Durée pendant laquelle on voit encore la scène après la fin de la plongée. */
const END_DELAY = { banked: 0.9, drowned: 1.7, killed: 1.7 };

const menus = createMenus({
  root: $('menus'), bus, progression, sprites, hub,
  actions: {
    startDive,
    resume: resumeDive,
    restart: () => startDive(lastLevel, { training: lastTraining }),
    abandon() {
      if (!dive || dive.over) return;
      abandonDive(dive);
      finishDive();
    },
    quitToTitle
  }
});

const exercises = createExercisePanel({
  root: $('exercise'), bus, getSettings,
  actions: {
    answer: (correct, theme) => { if (dive && mode === 'dive') answerChallenge(dive, correct, theme); },
    next() {
      if (!dive || mode !== 'dive') return;
      nextChallenge(dive);
      if (dive.challenge) showExercise(); else closeExercise();
    }
  }
});

function showExercise() {
  const { delta, index, total, limit } = dive.challenge;
  exercise = deck.next();
  input.clear();
  touch.hidden = true;
  exercises.show({ exercise, index, total, limit, delta, grade: dive.grade, training: dive.training });
}

function closeExercise() {
  exercise = null;
  exercises.hide();
  input.clear();
  touch.hidden = !touchUsed || mode !== 'dive';
}

bus.on(EVENTS.CHALLENGE_START, showExercise);
bus.on(EVENTS.CHALLENGE_ANSWER, ({ correct, timeout }) => {
  // Temps écoulé : personne n'a répondu, on note quand même le thème manqué.
  if (timeout) answerChallenge(dive, false, exercise.theme);
  exercises.reveal({ correct, timeout });
});

const input = createInput({
  surface: canvas,
  touchRoot: touch,
  isPlaying: () => mode === 'dive' && !dive?.challenge,
  getSettings,
  toDiver(clientX, clientY) {
    if (!dive) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (renderer.view.w / rect.width) + dive.camera.x - dive.player.x,
      y: (clientY - rect.top) * (renderer.view.h / rect.height) + dive.camera.y - dive.player.y
    };
  },
  actions: {
    pause: goBack,
    mute: () => progression.setSettings({ muted: !getSettings().muted }),
    touch() {
      touchUsed = true;
      touch.hidden = mode !== 'dive' || Boolean(dive?.challenge);
    }
  }
});

/** Échap, P ou bouton Retour : pause en plongée, sinon écran précédent. */
function goBack() {
  if (mode === 'dive') pauseDive();
  else if (!menus.back() && mode === 'paused') resumeDive();
}

/**
 * Bouton Retour d'Android : une entrée d'historique « tampon » le retient hors de l'écran titre.
 * Sur l'écran titre, il quitte le jeu normalement (retour au hub).
 */
let buffered = false;
function holdBackButton() {
  if (buffered || menus.current === 'title') return;
  history.pushState({ abyssal: true }, '');
  buffered = true;
}
for (const type of ['click', 'keyup', 'pointerup']) window.addEventListener(type, holdBackButton);
window.addEventListener('popstate', () => {
  if (!buffered) return;
  buffered = false;
  if (menus.current === 'title') { history.back(); return; }
  goBack();
  holdBackButton();
});

/** @type {import('./core/types.js').HudSnapshot} */
const snapshot = {};
function updateSnapshot() {
  const { player, stats, combo, level } = dive;
  let value = 0;
  for (const item of player.net) value += item.gain;
  snapshot.o2 = Math.max(0, player.o2);
  snapshot.o2Max = stats.o2Max;
  snapshot.breathing = player.breathing;
  snapshot.o2Low = player.o2 < stats.o2Max * O2_LOW;
  snapshot.hp = player.hp;
  snapshot.hpMax = stats.hpMax;
  snapshot.depthM = Math.max(0, player.y) / PX_PER_M;
  snapshot.pressure = dive.pressure;
  snapshot.weight = player.weight;
  snapshot.capacity = stats.capacity;
  snapshot.netValue = value;
  snapshot.netCount = player.net.length;
  snapshot.combo = combo.multiplier;
  snapshot.comboProgress = combo.multiplier >= COMBO.max ? 1 : (combo.count % COMBO.perStep) / COMBO.perStep;
  snapshot.dashReady = 1 - Math.max(0, player.dashCd) / PHYSICS.dashCooldown;
  snapshot.gearReady = 1 - Math.max(0, player.gearCd) / stats.gearCooldown;
  snapshot.gear = dive.gear;
  snapshot.boatDx = level.boat.x - player.x;
  snapshot.boatDy = -player.y;
  snapshot.boatHold = dive.boatHold;
  snapshot.training = dive.training;
}

const audioState = { depthRatio: 0, o2Low: false, o2Ratio: 1, paused: false };

const loop = createLoop({
  step(dt) {
    if (mode !== 'dive' || dive.over) return;
    stepDive(dive, input.sample(), dt);
    input.consume();
  },
  render(alpha, frameDt) {
    if (!dive) {
      titleTime += frameDt;
      renderer.renderTitle(titleTime, frameDt);
      return;
    }
    renderer.render(dive, dive.over ? 1 : alpha, frameDt);
    updateSnapshot();
    hud.update(snapshot);
    if (dive.challenge && mode === 'dive') exercises.tick(dive.challenge.time, dive.challenge.limit);
    audioState.depthRatio = Math.max(0, dive.player.y) / dive.level.world.depth;
    audioState.o2Low = snapshot.o2Low && !dive.over;
    audioState.o2Ratio = snapshot.o2 / snapshot.o2Max;
    audioState.paused = mode === 'paused';
    audio.update(audioState);
    if (mode === 'ending' && (endTimer -= frameDt) <= 0) finishDive();
  }
});

function startDive(levelId, { training = false } = {}) {
  // L'entraînement ouvre tous les lieux : il ne rapporte et ne coûte rien.
  if (!training && !progression.isUnlocked(levelId)) return;
  lastLevel = levelId;
  lastTraining = training;
  const level = getLevel(levelId);
  input.clear();
  const seed = (Math.random() * 2 ** 32) >>> 0;
  const { grade, gear } = progression.save;
  deck = createDeck({ grade, biome: levelId, seed });
  closeExercise();
  dive = createDive({ level, stats: progression.stats(), gear, bus, view: renderer.view, seed, grade, training, finds: true });
  renderer.setLevel(level);
  audio.setScene('dive', levelId);
  menus.hide();
  hud.show();
  touch.hidden = !touchUsed;
  mode = 'dive';
  loop.resume();
  bus.emit(EVENTS.DIVE_START, { levelId });
}

function pauseDive() {
  if (mode !== 'dive') return;
  mode = 'paused';
  input.clear();
  loop.pause();
  touch.hidden = true;
  menus.show('pause');
}

function resumeDive() {
  if (mode !== 'paused') return;
  menus.hide();
  input.clear();
  mode = 'dive';
  touch.hidden = !touchUsed || Boolean(dive.challenge);
  loop.resume();
}

function finishDive() {
  if (!dive?.result) return;
  const { result } = dive;
  const applied = progression.applyResult(result);
  leaderboard.submitIfNeeded();
  const ranked = hub.submit(result, { capacity: dive.stats.capacity, depth: dive.level.world.depth });
  leaveDive('menu');
  menus.show('summary', { result, applied, ranked });
}

function leaveDive(scene) {
  closeExercise();
  dive = null;
  mode = 'title';
  input.clear();
  hud.hide();
  touch.hidden = true;
  audio.setScene(scene);
  loop.resume();
}

function quitToTitle() {
  leaveDive('title');
  menus.show('title');
}

bus.on(EVENTS.DIVE_END, ({ result }) => {
  if (result.outcome === 'abandoned') return;
  mode = 'ending';
  endTimer = END_DELAY[result.outcome];
  touch.hidden = true;
});

// Arrêts sur image : brefs, et coupés si le joueur préfère moins de mouvement.
const freeze = (seconds) => { if (!getSettings().reducedMotion) loop.hitstop(seconds); };
bus.on(EVENTS.HURT, () => freeze(0.07));
bus.on(EVENTS.CHEST_OPEN, () => freeze(0.06));
bus.on(EVENTS.RELIC, () => freeze(0.09));
bus.on(EVENTS.PICKUP, ({ rarity }) => { if (rarity === 'legendary') freeze(0.15); else if (rarity === 'ultra') freeze(0.45); });
bus.on(EVENTS.MINE_EXPLODE, () => freeze(0.05));

function resize() {
  renderer.resize();
  if (dive) resizeView(dive, renderer.view);
}
// Une rotation ou un redimensionnement émet des rafales d'événements : un seul recalcul par image.
let resizeFrame = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(resize);
});
window.addEventListener('blur', pauseDive);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pauseDive();
    loop.pause();
    audio.suspend();
  } else {
    if (mode !== 'paused') loop.resume();
    audio.resume();
  }
});
// Le navigateur n'autorise le son qu'après un geste du joueur.
for (const type of ['pointerdown', 'keydown']) {
  window.addEventListener(type, () => audio.unlock(), { once: true, capture: true });
}

resize();
audio.setScene('title');
menus.show('title');
loop.start();
assets.load();

if (DEBUG || params.has('debug')) {
  globalThis.__abyssal = {
    bus, progression, loop, renderer, menus, input, assets, startDive,
    get dive() { return dive; }, get mode() { return mode; }
  };
}
