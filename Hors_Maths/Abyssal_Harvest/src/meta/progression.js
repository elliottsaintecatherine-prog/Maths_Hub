/**
 * Progression du joueur : perles, améliorations, étoiles, collection, record, succès et réglages.
 * Chaque changement est enregistré aussitôt, en local. Une plongée perdue ne rapporte rien et ne coûte rien.
 */
import { M_GRADE, createWallet } from '../core/currency.js';
import { EVENTS } from '../core/eventBus.js';
import { computeStats } from '../data/upgrades.js';
import { CATALOG, cleanPseudo, cleanSettings } from './storage.js';

const GEAR_IDS = ['harpoon', 'decoy'];
const LOST = new Set(['drowned', 'killed']);

/** Règle de chaque type d'étoile ; seules les plongées ramenées au bateau comptent. */
const STAR_RULES = {
  score: (star, result) => result.score >= star.value,
  relic: (star, result, level) => result.items.some((item) => item.itemId === level.relic.itemId),
  items: (star, result) => result.items.length >= star.value,
  // value : nombre minimal d'objets rapportés sans une égratignure.
  noHit: (star, result) => result.tally.hits === 0 && result.items.length >= Math.max(1, star.value),
  combo: (star, result) => result.bestCombo >= star.value
};

/**
 * @param {Object} o
 * @param {ReturnType<import('./storage.js').createStorage>} o.storage
 * @param {Object} o.bus
 * @param {typeof CATALOG=} o.catalog   remplacé dans les tests
 * @param {ReturnType<typeof createWallet>=} o.wallet
 */
export function createProgression({ storage, bus, catalog = CATALOG, wallet: given = null }) {
  let save = storage.load();
  const wallet = given ?? createWallet({ getSave: () => save, backend: storage.backend ?? null });
  /** Une même plongée ne se crédite qu'une fois. */
  const applied = new WeakMap();

  /** Faux dès qu'un enregistrement échoue : la partie ne survivrait pas à la fermeture. */
  let saved = storage.available;
  const reloadListeners = new Set();

  const persist = () => { saved = storage.save(save); };
  /** Un autre onglet a pu avancer : on repart toujours de la dernière sauvegarde avant de la modifier. */
  function sync() {
    if (!storage.changedElsewhere()) return false;
    save = storage.load();
    return true;
  }
  const unwatch = storage.watch(() => {
    if (!sync()) return;
    bus.emit(EVENTS.SETTINGS, { settings: save.settings });
    for (const fn of reloadListeners) fn();
  });
  const upgrade = (id) => catalog.upgrades.find((u) => u.id === id);
  const level = (id) => catalog.levels.find((l) => l.id === id);

  function costOf(id) {
    return upgrade(id)?.levels[save.upgrades[id]]?.cost ?? null;
  }

  function unlockProgress(id) {
    const rule = level(id)?.unlock;
    if (!rule?.level) return { have: 0, need: 0, right: 0, rightNeed: 0 };
    const { banked, right } = save.levels[rule.level];
    const rightNeed = rule.right ?? 0;
    return { have: Math.min(rule.banked, banked), need: rule.banked, right: Math.min(rightNeed, right), rightNeed };
  }

  function isUnlocked(id) {
    if (!level(id)) return false;
    // Un lieu déjà visité reste ouvert, même si les règles ont changé depuis.
    if (save.levels[id].dives > 0) return true;
    const { have, need, right, rightNeed } = unlockProgress(id);
    return have >= need && right >= rightNeed;
  }

  function checkAchievements(result) {
    const earned = [];
    for (const { id, name, description, test } of catalog.achievements) {
      if (save.achievements[id]) continue;
      let done = false;
      try { done = Boolean(test(save, result)); } catch { /* un succès mal formé ne bloque pas la fin de plongée */ }
      if (!done) continue;
      save.achievements[id] = Date.now();
      earned.push({ id, name, description });
    }
    return earned;
  }

  function announce(earned) {
    for (const achievement of earned) bus.emit(EVENTS.ACHIEVEMENT, achievement);
  }

  function addStats(result) {
    const { stats } = save;
    const { tally } = result;
    stats.dives += 1;
    if (result.outcome === 'banked') stats.banked += 1; else stats.lost += 1;
    if (LOST.has(result.outcome)) stats.deaths += 1;
    for (const key of ['nearMisses', 'stuns', 'chests', 'clams']) stats[key] += tally[key] ?? 0;
    for (const { correct } of result.answers ?? []) {
      stats[correct ? 'right' : 'wrong'] += 1;
      if (correct) save.levels[result.levelId].right += 1;
    }
    stats.maxDepth = Math.max(stats.maxDepth, result.maxDepth);
    stats.bestCombo = Math.max(stats.bestCombo, result.bestCombo);
    stats.playTime += result.time;
  }

  /** Un ultra-rare ne se perd jamais : une chance sur 100 000 ne doit pas finir au fond de l'eau. */
  function keepUltra(result) {
    const kept = result.items.map((item) => item.itemId).filter((id) => catalog.items[id]?.rarity === 'ultra');
    const fresh = kept.filter((id) => !save.collection[id]);
    for (const id of kept) save.collection[id] = (save.collection[id] ?? 0) + 1;
    return fresh;
  }

  function bank(result, definition) {
    const entry = save.levels[definition.id];
    const newItems = [];
    wallet.credit(result.gold);
    save.stats.goldEarned += result.gold;
    entry.banked += result.gold;
    entry.best = Math.max(entry.best, result.score);
    for (const { itemId } of result.items) {
      if (!Object.hasOwn(catalog.items, itemId)) continue;
      if (!save.collection[itemId]) newItems.push(itemId);
      save.collection[itemId] = (save.collection[itemId] ?? 0) + 1;
    }
    const newStars = definition.stars
      .filter((star) => !entry.stars.includes(star.id) && STAR_RULES[star.type]?.(star, result, definition))
      .map((star) => star.id);
    entry.stars.push(...newStars);
    const newRecord = result.score > save.record.best;
    if (newRecord) save.record.best = result.score;
    return { newItems, newStars, newRecord };
  }

  return {
    get save() { return save; },
    get saved() { return saved; },
    /** Perles disponibles. */
    get balance() { return wallet.balance; },
    /** `fn` est appelée quand la sauvegarde vient d'être relue depuis un autre onglet. */
    onReload(fn) { reloadListeners.add(fn); return () => reloadListeners.delete(fn); },
    costOf,
    unlockProgress,
    isUnlocked,
    stats: () => computeStats(save.upgrades),

    buy(id) {
      sync();
      const cost = costOf(id);
      if (cost === null || !wallet.debit(cost)) return false;
      save.upgrades[id] += 1;
      const earned = checkAchievements(null);
      persist();
      bus.emit(EVENTS.PURCHASE, { id, level: save.upgrades[id] });
      announce(earned);
      return true;
    },

    setGear(id) {
      sync();
      if (!GEAR_IDS.includes(id) || save.gear === id) return;
      save.gear = id;
      persist();
    },

    /** Classe des exercices, de la 6e à la 3e. */
    setGrade(grade) {
      sync();
      if (!Object.hasOwn(M_GRADE, grade) || save.grade === grade) return;
      save.grade = grade;
      persist();
    },

    setSettings(patch) {
      sync();
      save.settings = cleanSettings(patch, save.settings);
      persist();
      bus.emit(EVENTS.SETTINGS, { settings: save.settings });
    },

    setPseudo(text) {
      sync();
      save.pseudo = cleanPseudo(text);
      persist();
    },

    /** Appelé par le classement quand le serveur a accepté un score. */
    markSent(score) {
      sync();
      save.record.sent = Math.min(save.record.best, Math.max(save.record.sent, score));
      persist();
    },

    /** @param {import('../core/types.js').DiveResult} result */
    applyResult(result) {
      if (applied.has(result)) return applied.get(result);
      // Entraînement : on lit le bilan, rien n'est gagné, perdu ni compté.
      if (result.training) return { gold: 0, newRecord: false, newStars: [], unlocked: [], newItems: [], achievements: [] };
      sync();
      const definition = level(result.levelId);
      const lockedBefore = catalog.levels.filter((l) => !isUnlocked(l.id)).map((l) => l.id);
      addStats(result);
      save.levels[definition.id].dives += 1;
      const won = result.outcome === 'banked';
      const { newItems, newStars, newRecord } = won
        ? bank(result, definition)
        : { newItems: keepUltra(result), newStars: [], newRecord: false };
      const earned = checkAchievements(result);
      const summary = {
        gold: won ? result.gold : 0,
        newRecord,
        newStars,
        unlocked: lockedBefore.filter(isUnlocked),
        newItems,
        achievements: earned.map((a) => a.id)
      };
      applied.set(result, summary);
      persist();
      if (newStars.length) bus.emit(EVENTS.STAR, { levelId: definition.id, count: newStars.length });
      announce(earned);
      return summary;
    },

    /** Efface toute la progression. Les réglages (son, clavier, confort) sont gardés. */
    reset() {
      const { settings } = save;
      save = storage.reset();
      save.settings = settings;
      persist();
      bus.emit(EVENTS.SETTINGS, { settings });
    },

    destroy() { unwatch(); reloadListeners.clear(); }
  };
}
