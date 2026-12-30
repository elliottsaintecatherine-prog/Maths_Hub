import { createHub, mathSkillsOf, skillsOf } from '../src/meta/hub.js';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAVE_KEY, SAVE_SCHEMA } from '../src/core/config.js';
import { createEventBus, EVENTS } from '../src/core/eventBus.js';
import { BACKUP_KEY, cleanPseudo, createStorage, defaultSave } from '../src/meta/storage.js';
import { createProgression } from '../src/meta/progression.js';
import { createLeaderboard } from '../src/meta/leaderboard.js';
import { LEVELS } from '../src/data/levels.js';
import { UPGRADES } from '../src/data/upgrades.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { UI } from '../src/render/theme.js';

function memoryBackend(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); }
  };
}
const refuse = () => { throw new DOMException('refusé', 'SecurityError'); };
const forbidden = { getItem: refuse, setItem: refuse, removeItem: refuse };
const load = (text) => createStorage({ backend: memoryBackend({ [SAVE_KEY]: text }) }).load();

function setup(backend = memoryBackend()) {
  const bus = createEventBus();
  const events = [];
  for (const type of [EVENTS.ACHIEVEMENT, EVENTS.PURCHASE, EVENTS.SETTINGS, EVENTS.STAR]) {
    bus.on(type, (payload) => events.push([type, payload]));
  }
  return { backend, events, bus, progression: createProgression({ storage: createStorage({ backend }), bus }) };
}

const item = (itemId, gain = 10) => ({ itemId, value: gain, gain, weight: 1 });
function dive(patch = {}) {
  const items = patch.items ?? [item('pearl_white')];
  const won = (patch.outcome ?? 'banked') === 'banked';
  const gold = won ? items.reduce((sum, i) => sum + i.gain, 0) : 0;
  return {
    levelId: 'lagon', outcome: 'banked', items, gold, score: gold, lootScore: gold, depthScore: 0,
    bestCombo: 1, maxDepth: 500, time: 60, ...patch,
    tally: { nearMisses: 0, hits: 1, stuns: 0, clams: 0, chests: 0, ballast: 0, dashes: 0, airPockets: 0, events: 0, ...patch.tally }
  };
}

/* ---------------------------------------------------------------- Sauvegarde */

test('sauvegarde neuve : complète et saine', () => {
  const save = createStorage({ backend: memoryBackend() }).load();
  assert.deepEqual(save, defaultSave());
  assert.equal(save.schema, SAVE_SCHEMA);
  assert.equal(Object.keys(save.levels).length, 5);
  assert.equal(Object.keys(save.upgrades).length, 6);
  assert.deepEqual(save.record, { best: 0, sent: 0 });
});

test('aller-retour fidèle', () => {
  const backend = memoryBackend();
  const storage = createStorage({ backend });
  const save = storage.load();
  save.gold = 321;
  save.collection.pearl_blue = 4;
  save.levels.lagon.stars = [LEVELS[0].stars[1].id];
  save.pseudo = 'Zoé';
  assert.equal(storage.save(save), true);
  assert.deepEqual(createStorage({ backend }).load(), save);
});

test('sauvegarde corrompue : valeurs par défaut et copie locale', () => {
  for (const text of ['{"gold": 12', '', 'null', '42', '[]', '"abc"']) {
    const backend = memoryBackend({ [SAVE_KEY]: text });
    assert.deepEqual(createStorage({ backend }).load(), defaultSave(), text);
    assert.equal(backend.data.get(BACKUP_KEY), text);
  }
});

test('stockage interdit : la partie continue en mémoire', () => {
  for (const backend of [forbidden, null]) {
    const { progression } = setup(backend);
    assert.equal(createStorage({ backend }).available, false);
    progression.applyResult(dive());
    assert.equal(progression.save.gold, 10);
    progression.reset();
    assert.equal(progression.save.gold, 0);
  }
});

test('localStorage dont le simple accès lève une erreur', () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: refuse });
  try {
    const storage = createStorage({});
    assert.equal(storage.available, false);
    assert.deepEqual(storage.load(), defaultSave());
  } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before);
    else delete globalThis.localStorage;
  }
});

test('stockage plein : save() renvoie false et garde l’état en mémoire', () => {
  const backend = memoryBackend();
  const storage = createStorage({ backend });
  backend.setItem = () => { throw new DOMException('plein', 'QuotaExceededError'); };
  const save = storage.load();
  save.gold = 77;
  assert.equal(storage.save(save), false);
  assert.equal(storage.load().gold, 77);
});

test('ancien schéma migré, schéma futur mis de côté', () => {
  const old = load(JSON.stringify({ gold: 50, record: 420 }));
  assert.equal(old.schema, SAVE_SCHEMA);
  assert.equal(old.gold, 50);
  assert.deepEqual(old.record, { best: 420, sent: 0 });

  const text = JSON.stringify({ schema: SAVE_SCHEMA + 5, gold: 9, surprise: true });
  const backend = memoryBackend({ [SAVE_KEY]: text });
  const future = createStorage({ backend }).load();
  assert.equal(future.gold, 9);
  assert.equal(future.surprise, undefined);
  assert.equal(backend.data.get(BACKUP_KEY), text);
});

test('sauvegarde hostile : types, bornes, clés inconnues, prototype', () => {
  const save = load(`{
    "schema": 1, "gold": -50, "gear": "bazooka", "pseudo": "  <b>\\u202eUn pseudo bien trop long</b>\\n",
    "__proto__": { "pwned": true, "gold": 999 },
    "constructor": { "prototype": { "pwned": true } },
    "upgrades": { "oxygen": 99, "fins": "5", "lamp": 2.9, "suit": null, "__proto__": { "net": 5 } },
    "collection": { "pearl_white": 3, "pearl_blue": -2, "epee": 4, "__proto__": { "pwned": 1 }, "toString": 8 },
    "levels": { "lagon": { "banked": 1e99, "best": "x", "stars": ["faux", 3, null], "dives": 2 }, "kelp": [], "atlantis": {} },
    "achievements": { "inconnu": 1, "__proto__": 5 },
    "stats": { "dives": 1e400, "playTime": 12.5 },
    "record": { "best": 100, "sent": 5000 },
    "settings": { "volume": 7, "music": -1, "sfx": "fort", "muted": "oui", "layout": "dvorak", "pointerSwim": 1 }
  }`);
  assert.equal(save.gold, 0);
  assert.equal(save.gear, 'harpoon');
  assert.ok([...save.pseudo].length <= 16 && !/[\p{C}]/u.test(save.pseudo));
  assert.deepEqual(save.upgrades, { oxygen: 5, fins: 0, lamp: 2, suit: 0, gear: 0, net: 0 });
  assert.deepEqual(save.collection, { pearl_white: 3 });
  assert.deepEqual(save.levels.lagon, { banked: 1e9, right: 0, best: 0, stars: [], dives: 2 });
  assert.deepEqual(Object.keys(save.levels), LEVELS.map((l) => l.id));
  assert.deepEqual(save.achievements, {});
  assert.equal(save.stats.dives, 0);
  assert.equal(save.stats.playTime, 12.5);
  assert.deepEqual(save.record, { best: 100, sent: 100 });
  const { settings } = defaultSave();
  assert.deepEqual(save.settings, { ...settings, volume: 1, music: 0 });
  assert.equal({}.pwned, undefined);
  assert.equal(save.pwned, undefined);
  assert.equal(Object.getPrototypeOf(save), Object.prototype);
});

test('pseudo nettoyé', () => {
  assert.equal(cleanPseudo('  Marin \t d’eau\u0000 douce  '), 'Marin d’eau douce'.slice(0, 16).trim());
  assert.equal(cleanPseudo(null), '');
  assert.equal([...cleanPseudo('🐙'.repeat(40))].length, 16);
});

/* ---------------------------------------------------------------- Progression */

test('achats : prix, solde insuffisant, maximum, identifiant inconnu', () => {
  const { progression, events, backend } = setup();
  const { id, levels } = UPGRADES[0];
  assert.equal(progression.buy(id), false);
  assert.equal(progression.costOf(id), levels[0].cost);
  progression.save.gold = levels.reduce((sum, l) => sum + l.cost, 0) + 3;
  const before = progression.stats()[Object.keys(levels[0].effects)[0]];
  for (let i = 1; i <= levels.length; i++) assert.equal(progression.buy(id), true);
  assert.notEqual(progression.stats()[Object.keys(levels[0].effects)[0]], before);
  assert.equal(progression.save.gold, 3);
  assert.equal(progression.costOf(id), null);
  progression.save.gold = 1e6;
  assert.equal(progression.buy(id), false);
  assert.equal(progression.buy('__proto__'), false);
  assert.equal(progression.costOf('constructor'), null);
  assert.equal(events.filter(([t]) => t === EVENTS.PURCHASE).length, levels.length);
  assert.equal(JSON.parse(backend.data.get(SAVE_KEY)).upgrades[id], levels.length);
});

test('plongée gagnée : or, collection, statistiques, record', () => {
  const { progression } = setup();
  const result = dive({ items: [item('pearl_white', 12), item('pearl_white', 24), item('pearl_blue', 30)], score: 100, bestCombo: 2, tally: { nearMisses: 3, clams: 2 } });
  const applied = progression.applyResult(result);
  assert.equal(applied.gold, 66);
  assert.equal(applied.newRecord, true);
  assert.deepEqual(applied.newItems, ['pearl_white', 'pearl_blue']);
  const { save } = progression;
  assert.equal(save.gold, 66);
  assert.deepEqual(save.collection, { pearl_white: 2, pearl_blue: 1 });
  assert.equal(save.levels.lagon.banked, 66);
  assert.equal(save.levels.lagon.best, 100);
  assert.equal(save.record.best, 100);
  assert.equal(save.stats.nearMisses, 3);
  assert.equal(save.stats.banked, 1);
  // Même résultat appliqué deux fois : rien de plus.
  assert.equal(progression.applyResult(result), applied);
  assert.equal(save.gold, 66);
  assert.equal(progression.applyResult(dive({ score: 100 })).newRecord, false);
});

test('plongée perdue : ni or ni collection, améliorations intactes', () => {
  for (const outcome of ['drowned', 'killed', 'abandoned']) {
    const { progression } = setup();
    progression.save.gold = 40;
    progression.save.upgrades.fins = 2;
    const applied = progression.applyResult(dive({ outcome, items: [item('pearl_gold', 500)], gold: 500, score: 0, bestCombo: 5, tally: { hits: 0 } }));
    assert.equal(applied.gold, 0);
    assert.deepEqual([applied.newItems, applied.newStars, applied.unlocked, applied.newRecord], [[], [], [], false]);
    assert.equal(progression.save.gold, 40);
    assert.equal(progression.save.upgrades.fins, 2);
    assert.deepEqual(progression.save.collection, {});
    assert.equal(progression.save.stats.lost, 1);
    assert.equal(progression.save.stats.deaths, outcome === 'abandoned' ? 0 : 1);
  }
});

test('étoiles : chaque objectif réel est atteignable, une seule fois', () => {
  for (const level of LEVELS) {
    for (const star of level.stars) {
      const { progression, events } = setup();
      const n = star.type === 'items' || star.type === 'noHit' ? Math.max(1, star.value) : 1;
      const items = Array.from({ length: n }, () => item('pearl_white'));
      if (star.type === 'relic') items.push(item(level.relic.itemId));
      const good = () => dive({
        levelId: level.id, items,
        score: star.type === 'score' ? star.value : 0,
        bestCombo: star.type === 'combo' ? star.value : 1,
        tally: { hits: star.type === 'noHit' ? 0 : 1 }
      });
      const applied = progression.applyResult(good());
      assert.ok(applied.newStars.includes(star.id), `${level.id}/${star.id}`);
      assert.ok(events.some(([t, p]) => t === EVENTS.STAR && p.levelId === level.id));
      assert.ok(!progression.applyResult(good()).newStars.includes(star.id));
    }
  }
});

test('les étoiles se cumulent d’une plongée à l’autre', () => {
  const { progression } = setup();
  const [level] = LEVELS;
  const relic = level.stars.find((s) => s.type === 'relic');
  const score = level.stars.find((s) => s.type === 'score');
  if (relic) progression.applyResult(dive({ items: [item(level.relic.itemId, 1)], score: 0 }));
  if (score) progression.applyResult(dive({ score: score.value }));
  progression.applyResult(dive({ items: [item('pearl_white', 1)], score: 0 }));
  for (const star of [relic, score]) if (star) assert.ok(progression.save.levels[level.id].stars.includes(star.id));
});

test('déblocage des biomes par les perles déposées', () => {
  const { progression } = setup();
  assert.equal(progression.isUnlocked(LEVELS[0].id), true);
  assert.equal(progression.isUnlocked('atlantis'), false);
  for (const level of LEVELS.slice(1)) {
    assert.equal(progression.isUnlocked(level.id), false);
    const { need } = progression.unlockProgress(level.id);
    assert.equal(need, level.unlock.banked);
    const half = Math.ceil(need / 2);
    progression.save.levels[level.unlock.level].right = level.unlock.right;
    const bank = (gold) => progression.applyResult(dive({ levelId: level.unlock.level, items: [item('pearl_white', gold)] }));
    assert.deepEqual(bank(half).unlocked, []);
    assert.equal(progression.unlockProgress(level.id).have, half);
    assert.deepEqual(bank(need).unlocked, [level.id]);
    assert.equal(progression.isUnlocked(level.id), true);
  }
});

test('succès : émis une fois, conservés, un test défaillant est ignoré', () => {
  const bus = createEventBus();
  const heard = [];
  bus.on(EVENTS.ACHIEVEMENT, (a) => heard.push(a));
  const storage = createStorage({ backend: memoryBackend() });
  const catalog = {
    items: { pearl_white: {} }, levels: LEVELS, upgrades: UPGRADES,
    achievements: [
      { id: 'casse', name: '', description: '', test() { throw new Error('boum'); } },
      { id: 'plonge', name: 'Premier bain', description: 'd', test: (save, result) => result !== null && save.stats.dives > 0 },
      { id: 'achat', name: 'Client', description: 'd', test: (save) => save.upgrades.oxygen > 0 }
    ]
  };
  const progression = createProgression({ storage, bus, catalog });
  assert.deepEqual(progression.applyResult(dive()).achievements, ['plonge']);
  assert.deepEqual(progression.applyResult(dive()).achievements, []);
  progression.save.gold = 1e4;
  progression.buy('oxygen');
  assert.deepEqual(heard.map((a) => a.id), ['plonge', 'achat']);
  assert.ok(progression.save.achievements.plonge > 0);
});

test('succès réels : aucun acquis au départ, aucun ne lève d’erreur', () => {
  assert.ok(ACHIEVEMENTS.length >= 12);
  for (const a of ACHIEVEMENTS) {
    assert.equal(a.test(defaultSave(), null), false, a.id);
    for (const outcome of ['banked', 'drowned', 'killed', 'abandoned']) assert.equal(typeof a.test(defaultSave(), dive({ outcome })), 'boolean', a.id);
  }
});

test('réglages : bornés, annoncés, conservés après réinitialisation', () => {
  const { progression, events, backend } = setup();
  progression.setSettings({ volume: 3, muted: true, layout: 'qwerty', inconnu: 1 });
  const { settings } = progression.save;
  assert.equal(settings.volume, 1);
  assert.equal(settings.muted, true);
  assert.equal(settings.layout, 'qwerty');
  assert.equal('inconnu' in settings, false);
  assert.equal(events.at(-1)[1].settings, settings);
  progression.setGear('decoy');
  progression.setGear('canon');
  assert.equal(progression.save.gear, 'decoy');
  progression.save.gold = 500;
  progression.setPseudo('Nemo');
  progression.reset();
  assert.equal(progression.save.gold, 0);
  assert.equal(progression.save.pseudo, '');
  assert.equal(progression.save.settings.layout, 'qwerty');
  assert.equal(JSON.parse(backend.data.get(SAVE_KEY)).gold, 0);
});

test('deux onglets : chacun repart de la dernière sauvegarde', () => {
  const backend = memoryBackend();
  const a = setup(backend).progression;
  const b = setup(backend).progression;
  a.applyResult(dive({ items: [item('pearl_gold', 500)] }));
  b.setSettings({ volume: 0.3 });
  assert.equal(b.save.gold, 500);
  assert.equal(JSON.parse(backend.data.get(SAVE_KEY)).gold, 500);
  assert.equal(a.buy('oxygen'), true);
  assert.equal(a.save.settings.volume, 0.3);
  b.applyResult(dive({ items: [item('pearl_white', 10)] }));
  assert.equal(b.save.upgrades.oxygen, 1);
  assert.equal(b.save.gold, 510 - UPGRADES[0].levels[0].cost);
  b.reset();
  a.setGear('decoy');
  assert.equal(a.save.gold, 0);
});

test('saved signale un enregistrement impossible, puis son retour', () => {
  assert.equal(setup(forbidden).progression.saved, false);
  const { progression, backend } = setup();
  assert.equal(progression.saved, true);
  const { setItem } = backend;
  backend.setItem = refuse;
  progression.setSettings({ volume: 0.2 });
  assert.equal(progression.saved, false);
  backend.setItem = setItem;
  progression.setSettings({ volume: 0.4 });
  assert.equal(progression.saved, true);
  assert.equal(progression.save.settings.volume, 0.4);
});

test('aucun vouvoiement dans l’interface', () => {
  const root = new URL('../src/', import.meta.url);
  for (const file of readdirSync(root, { recursive: true }).filter((f) => /^(ui|data)\b.*\.js$/.test(f))) {
    const text = readFileSync(new URL(file, root), 'utf8');
    assert.doesNotMatch(text, /\b(vous|votre|vos)\b|\p{L}{3,}ez\b(?<!assez|chez)/iu, file);
  }
});

/* ---------------------------------------------------------------- Classement */

const URL_TEST = 'https://exemple.invalid/scores';
function board(fetchImpl, patch = {}) {
  const { progression, backend } = setup();
  progression.save.record.best = 900;
  return { progression, backend, leaderboard: createLeaderboard({ url: URL_TEST, version: '1.0.0', progression, fetchImpl, ...patch }) };
}

test('classement désactivé sans URL', async () => {
  let calls = 0;
  const { leaderboard } = board(async () => { calls++; return { ok: true }; }, { url: '' });
  assert.equal(leaderboard.enabled, false);
  assert.equal(await leaderboard.submitIfNeeded(), false);
  assert.equal(calls, 0);
});

test('classement : charge utile exacte, puis plus rien tant que le record tient', async () => {
  const calls = [];
  const { leaderboard, progression, backend } = board(async (url, init) => { calls.push([url, init]); return { ok: true }; });
  assert.equal(await leaderboard.submitIfNeeded(), true);
  assert.equal(await leaderboard.submitIfNeeded(), false);
  assert.equal(calls.length, 1);
  const [url, init] = calls[0];
  assert.equal(url, URL_TEST);
  assert.equal(init.method, 'POST');
  assert.equal(init.credentials, 'omit');
  assert.equal(init.referrerPolicy, 'no-referrer');
  assert.deepEqual(Object.keys(init.headers), ['Content-Type']);
  assert.equal(init.body, '{"score":900,"version":"1.0.0"}');
  assert.equal(JSON.parse(backend.data.get(SAVE_KEY)).record.sent, 900);
  progression.setPseudo('Nemo');
  progression.save.record.best = 950;
  await leaderboard.submitIfNeeded();
  assert.deepEqual(JSON.parse(calls[1][1].body), { score: 950, version: '1.0.0', pseudo: 'Nemo' });
});

test('classement : échec silencieux puis nouvel essai', async (t) => {
  const error = t.mock.method(console, 'error', () => {});
  const answers = [() => { throw new TypeError('hors ligne'); }, () => ({ ok: false, status: 500 }), () => ({ ok: true })];
  const { leaderboard, progression } = board(async () => answers.shift()());
  assert.equal(await leaderboard.submitIfNeeded(), false);
  assert.equal(await leaderboard.submitIfNeeded(), false);
  assert.equal(progression.save.record.sent, 0);
  assert.equal(await leaderboard.submitIfNeeded(), true);
  assert.equal(progression.save.record.sent, 900);
  assert.equal(error.mock.callCount(), 0);
});

test('classement : délai respecté, même si fetch ignore le signal', async () => {
  let signal;
  const { leaderboard } = board((url, init) => { signal = init.signal; return new Promise(() => {}); }, { timeoutMs: 30 });
  const start = performance.now();
  assert.equal(await leaderboard.submitIfNeeded(), false);
  assert.ok(performance.now() - start < 1000);
  assert.equal(signal.aborted, true);
});

test('classement : jamais deux envois simultanés', async () => {
  let calls = 0;
  let release;
  const { leaderboard, progression } = board(() => { calls++; return new Promise((resolve) => { release = () => resolve({ ok: true }); }); });
  const first = leaderboard.submitIfNeeded();
  progression.save.record.best = 1200;
  assert.equal(await leaderboard.submitIfNeeded(), false);
  release();
  assert.equal(await first, true);
  assert.equal(calls, 1);
  // Seul le score envoyé est marqué : le nouveau record partira à la prochaine occasion.
  assert.equal(progression.save.record.sent, 900);
});

/* ---------------------------------------------------------------- Habillage */

test('style.css reprend exactement les couleurs du thème', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const root = css.slice(css.indexOf(':root'), css.indexOf('--title:'));
  const colors = [...root.matchAll(/--(\w+): (#[0-9a-f]{6});/g)];
  assert.ok(colors.length > 25);
  for (const [, name, value] of colors) assert.equal(value, UI[name], name);
});

/* ------------------------------------------------------------------ Lien avec le Maths Hub */

const dived = (patch = {}) => ({
  levelId: 'kelp', outcome: 'banked', items: [{ itemId: 'pearl_blue', value: 24, gain: 48, weight: 5 }], gold: 48, score: 60,
  bestCombo: 3, maxDepth: 975, tally: { hits: 1, nearMisses: 1, stuns: 0 }, ...patch
});
const CONTEXT = { capacity: 10, depth: 1950 };

function hubDouble({ user = null, auth = true, online = true } = {}) {
  const calls = [];
  const ranking = {
    init: (config) => calls.push(['init', config]),
    saveScore: async (entry, options) => { calls.push(['save', entry, options]); return { ...entry, online: online && !options.skipOnline }; },
    loadLocal: () => [{ name: 'Invité', score: 60 }],
    loadOnline: async () => [{ name: 'lea', score: 900 }, { name: 'tom', score: 60 }],
    calculerRang: () => ({ grade: 'F', label: 'Recrue' })
  };
  let loads = 0;
  const hub = createHub({
    enabled: true, getPseudo: () => '',
    load: async () => { loads++; return { ranking, auth: auth ? { getCurrentUser: async () => user && { username: user }, saveGameScore() {}, getLeaderboard() {} } : null }; }
  });
  return { hub, calls, loads: () => loads };
}

test('hub : compétences d’une plongée, seulement si elle est réussie', () => {
  const points = Object.fromEntries(skillsOf(dived(), CONTEXT).map((s) => [s.competence, s.points]));
  assert.deepEqual(points, { gestion_ressources: 50, prise_de_risque: 38, reactivite: 60 });
  for (const outcome of ['drowned', 'killed', 'abandoned']) assert.deepEqual(skillsOf(dived({ outcome }), CONTEXT), []);
  assert.deepEqual(skillsOf(dived({ items: [] }), CONTEXT), []);
  for (const s of skillsOf(dived({ bestCombo: 5, maxDepth: 9999, tally: { hits: 9, nearMisses: 99, stuns: 9 } }), CONTEXT)) {
    assert.ok(s.points > 0 && s.points <= 100);
  }
});

test('hub : score envoyé sous le compte, invité gardé en local, rien pour une plongée perdue', async () => {
  const known = hubDouble({ user: 'lea' });
  assert.equal(await known.hub.submit(dived({ score: 99999 }), CONTEXT), 'online');
  const [, entry, options] = known.calls.find(([kind]) => kind === 'save');
  assert.deepEqual(entry, { name: 'lea', score: 15600, biome: 'kelp' });
  assert.equal(options.skipOnline, false);
  assert.equal(options.competencies.length, 3);

  assert.equal(await hubDouble().hub.submit(dived(), CONTEXT), 'guest');
  assert.equal(await hubDouble({ user: 'lea', online: false }).hub.submit(dived(), CONTEXT), 'offline');
  const lost = hubDouble({ user: 'lea' });
  assert.equal(await lost.hub.submit(dived({ outcome: 'drowned' }), CONTEXT), null);
  assert.equal(lost.loads(), 0, 'aucun chargement inutile');
});

test('hub : sans réseau le jeu continue, et le lien est retenté ensuite', async () => {
  const cut = hubDouble({ auth: false });
  assert.equal(await cut.hub.submit(dived(), CONTEXT), 'offline');
  assert.equal(await cut.hub.board('global'), null);
  assert.equal((await cut.hub.board('local')).rows.length, 1);
  assert.equal(cut.loads(), 3);
  const broken = createHub({ enabled: true, getPseudo: () => '', load: async () => { throw new Error('absent'); } });
  assert.equal(await broken.submit(dived(), CONTEXT), null);
  assert.equal(await broken.board('local'), null);
  assert.equal(await createHub({ enabled: false, getPseudo: () => '' }).submit(dived(), CONTEXT), null);
});

test('hub : le classement mondial signale la ligne du joueur', async () => {
  const { rows, user } = await hubDouble({ user: 'tom' }).hub.board('global');
  assert.equal(user, 'tom');
  assert.deepEqual(rows.map((r) => [r.rank, r.name, r.me]), [[1, 'lea', false], [2, 'tom', true]]);
});

test('hub : exercices réussis versés à la compétence du bon thème, même si la plongée est perdue', async () => {
  const answers = [{ theme: 'pythagore', correct: true }, { theme: 'pythagore', correct: true }, { theme: 'thales', correct: false }, { theme: 'moyennes', correct: true }];
  assert.deepEqual(mathSkillsOf({ answers, grade: '4e' }), [
    { annee: 'quatrieme', chapitre: 'programme', competence: 'pythagore', points: 20 },
    { annee: 'quatrieme', chapitre: 'programme', competence: 'moyennes', points: 10 }
  ]);
  const sent = [];
  const hub = createHub({
    enabled: true, getPseudo: () => '',
    load: async () => ({ ranking: { init() {}, saveScore() { throw new Error('aucun score attendu'); } }, auth: { getCurrentUser: async () => ({ username: 'lea' }), saveCompetencies: async (...args) => sent.push(args) } })
  });
  assert.equal(await hub.submit(dived({ outcome: 'drowned', score: 0, answers, grade: '4e' }), CONTEXT), null);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1].length, 2);
  assert.equal(await hub.submit(dived({ training: true, answers, grade: '4e' }), CONTEXT), null);
  assert.equal(sent.length, 1, 'l’entraînement n’envoie rien');
});

test('classe et entraînement : la classe est gardée, l’entraînement ne change rien à la sauvegarde', () => {
  const { progression, backend } = setup();
  assert.equal(progression.save.grade, '6e');
  progression.setGrade('4e');
  progression.setGrade('CM2');
  assert.equal(createStorage({ backend }).load().grade, '4e');
  const before = JSON.stringify(progression.save);
  const applied = progression.applyResult(dive({ training: true, answers: [{ theme: 'thales', correct: true }] }));
  assert.equal(applied.gold, 0);
  assert.equal(JSON.stringify(progression.save), before);
  progression.applyResult(dive({ answers: [{ theme: 'thales', correct: true }, { theme: 'thales', correct: false }] }));
  assert.deepEqual([progression.save.stats.right, progression.save.stats.wrong], [1, 1]);
  assert.equal(progression.balance, progression.save.gold);
});

test('déblocage : perles et exercices réussis, sans refermer un lieu déjà visité', () => {
  const { progression } = setup();
  progression.save.levels.lagon.banked = 9999;
  assert.equal(progression.isUnlocked('kelp'), false, 'les perles ne suffisent pas');
  const right = Array.from({ length: 3 }, () => ({ theme: 'angles', correct: true }));
  // Une plongée perdue compte aussi : l'élève a bien répondu.
  progression.applyResult(dive({ outcome: 'drowned', items: [], answers: right }));
  assert.deepEqual(progression.unlockProgress('kelp'), { have: 450, need: 450, right: 3, rightNeed: 3 });
  assert.equal(progression.isUnlocked('kelp'), true);
  const old = setup().progression;
  old.save.levels.kelp.dives = 2;
  assert.equal(old.isUnlocked('kelp'), true);
});

test('ultra-rare : gardé au musée même si la plongée est perdue, sauf en entraînement', () => {
  const { progression } = setup();
  const items = [item('find_lagon_larme'), item('find_lagon_cauri')];
  const applied = progression.applyResult(dive({ outcome: 'drowned', items, gold: 0, score: 0 }));
  assert.deepEqual(applied.newItems, ['find_lagon_larme']);
  assert.deepEqual(progression.save.collection, { find_lagon_larme: 1 });
  assert.ok(progression.save.achievements.ultra);
  progression.applyResult(dive({ training: true, items }));
  assert.equal(progression.save.collection.find_lagon_larme, 1);
});
