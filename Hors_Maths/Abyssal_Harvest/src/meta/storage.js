/**
 * Sauvegarde locale : localStorage et rien d'autre.
 *
 * Rien ici ne lève d'erreur. Une sauvegarde absente, illisible, hostile ou interdite donne une
 * sauvegarde saine ; si l'écriture échoue, la partie continue en mémoire.
 */
import { SAVE_KEY, SAVE_SCHEMA } from '../core/config.js';
import { M_GRADE } from '../core/currency.js';
import { ITEMS } from '../data/items.js';
import { LEVELS } from '../data/levels.js';
import { UPGRADES } from '../data/upgrades.js';
import { ACHIEVEMENTS } from '../data/achievements.js';

/** Copie locale de la dernière sauvegarde illisible, pour un dépannage à la main. */
export const BACKUP_KEY = `${SAVE_KEY}:illisible`;
export const PSEUDO_MAX = 16;
const MAX_COUNT = 1e9;
const MAX_TIME = 8.64e15;

/** Contenu connu du jeu : toute clé absente d'ici est ignorée à la lecture. */
export const CATALOG = Object.freeze({ items: ITEMS, levels: LEVELS, upgrades: UPGRADES, achievements: ACHIEVEMENTS });

const STAT_KEYS = ['dives', 'banked', 'lost', 'deaths', 'nearMisses', 'stuns', 'chests', 'clams',
  'right', 'wrong', 'goldEarned', 'maxDepth', 'playTime', 'bestCombo'];
/** Seules ces statistiques gardent leurs décimales. */
const DECIMAL_STATS = new Set(['maxDepth', 'playTime']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** Lecture d'une propriété propre uniquement : ni prototype, ni accesseur hérité. */
const own = (object, key) => (isObject(object) && Object.hasOwn(object, key) ? object[key] : undefined);

function number(value, min, max, fallback) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
const count = (value, max = MAX_COUNT) => Math.floor(number(value, 0, max, 0));
const flag = (value, fallback) => (typeof value === 'boolean' ? value : fallback);
const oneOf = (value, list, fallback) => (list.includes(value) ? value : fallback);

/** Pseudo : une ligne, sans caractère de contrôle ni de mise en forme invisible. */
export function cleanPseudo(value) {
  if (typeof value !== 'string') return '';
  const text = value.slice(0, 200).normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
  return [...text].slice(0, PSEUDO_MAX).join('').trim();
}

function defaultSettings() {
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  return { volume: 0.8, music: 0.6, sfx: 0.8, muted: false, layout: 'azerty', pointerSwim: true, reducedMotion: calm };
}

/** @returns {import('../core/types.js').Settings} */
export function cleanSettings(raw, base = defaultSettings()) {
  return {
    volume: number(own(raw, 'volume'), 0, 1, base.volume),
    music: number(own(raw, 'music'), 0, 1, base.music),
    sfx: number(own(raw, 'sfx'), 0, 1, base.sfx),
    muted: flag(own(raw, 'muted'), base.muted),
    layout: oneOf(own(raw, 'layout'), ['azerty', 'qwerty'], base.layout),
    pointerSwim: flag(own(raw, 'pointerSwim'), base.pointerSwim),
    reducedMotion: flag(own(raw, 'reducedMotion'), base.reducedMotion)
  };
}

/**
 * Reconstruit une sauvegarde complète à partir de n'importe quelle valeur.
 * On ne copie jamais l'objet reçu : on lit les clés connues, une par une.
 * @returns {import('../core/types.js').SaveData}
 */
export function cleanSave(raw, catalog = CATALOG) {
  const save = { schema: SAVE_SCHEMA, gold: count(own(raw, 'gold')), upgrades: {}, gear: 'harpoon', collection: {}, levels: {}, achievements: {}, stats: {} };
  for (const { id, levels } of catalog.upgrades) save.upgrades[id] = count(own(own(raw, 'upgrades'), id), levels.length);
  save.grade = oneOf(own(raw, 'grade'), Object.keys(M_GRADE), '6e');
  save.gear = oneOf(own(raw, 'gear'), ['harpoon', 'decoy'], 'harpoon');
  for (const id of Object.keys(catalog.items)) {
    const n = count(own(own(raw, 'collection'), id));
    if (n > 0) save.collection[id] = n;
  }
  for (const level of catalog.levels) {
    const entry = own(own(raw, 'levels'), level.id);
    const stars = own(entry, 'stars');
    save.levels[level.id] = {
      banked: count(own(entry, 'banked')),
      right: count(own(entry, 'right')),
      best: count(own(entry, 'best')),
      stars: Array.isArray(stars) ? level.stars.map((s) => s.id).filter((id) => stars.includes(id)) : [],
      dives: count(own(entry, 'dives'))
    };
  }
  for (const { id } of catalog.achievements) {
    const at = number(own(own(raw, 'achievements'), id), 0, MAX_TIME, 0);
    if (at > 0) save.achievements[id] = at;
  }
  for (const key of STAT_KEYS) {
    const value = number(own(own(raw, 'stats'), key), 0, MAX_COUNT, 0);
    save.stats[key] = DECIMAL_STATS.has(key) ? value : Math.floor(value);
  }
  const best = count(own(own(raw, 'record'), 'best'));
  save.record = { best, sent: count(own(own(raw, 'record'), 'sent'), best) };
  save.pseudo = cleanPseudo(own(raw, 'pseudo'));
  save.settings = cleanSettings(own(raw, 'settings'));
  return save;
}

export function defaultSave() {
  return cleanSave(null);
}

/**
 * MIGRATIONS[n] transforme un objet de schéma n en schéma n + 1. Le nettoyage passe ensuite.
 * Schéma 0 : prototypes sans numéro, où le record était un simple nombre.
 */
const MIGRATIONS = {
  0: (raw) => {
    const record = own(raw, 'record');
    return typeof record === 'number' ? { ...raw, record: { best: record, sent: 0 } } : raw;
  }
};

function migrate(raw) {
  let schema = count(own(raw, 'schema'), 1e6);
  let data = raw;
  for (; schema < SAVE_SCHEMA; schema++) data = MIGRATIONS[schema]?.(data) ?? data;
  return data;
}

/** Le simple accès à localStorage peut lever une erreur (cookies bloqués, iframe isolée). */
function defaultBackend() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function createStorage({ backend = defaultBackend() } = {}) {
  /** Dernier état connu, si le stockage refuse de lire ou d'écrire. */
  let memory = null;
  /** Dernier texte lu ou écrit ici : s'il change, un autre onglet a enregistré. */
  let known = null;
  const attempt = (fn, fallback) => { try { return fn(); } catch { return fallback; } };
  const probe = `${SAVE_KEY}:essai`;
  const available = backend !== null && attempt(() => {
    backend.setItem(probe, '1');
    backend.removeItem(probe);
    return true;
  }, false);

  const setAside = (text) => attempt(() => backend.setItem(BACKUP_KEY, text));

  const read = () => attempt(() => backend?.getItem(SAVE_KEY), null) ?? null;

  return {
    available,
    /** Stockage utilisable, ou null : sert au portefeuille partagé du hub. */
    backend: available ? backend : null,
    load() {
      const text = known = read();
      if (typeof text !== 'string') return cleanSave(memory);
      let raw;
      try { raw = JSON.parse(text); } catch { raw = undefined; }
      if (!isObject(raw)) {
        setAside(text);
        return cleanSave(memory);
      }
      // Sauvegarde d'une version future : on garde l'original avant de le réduire à ce qu'on connaît.
      if (number(own(raw, 'schema'), 0, 1e6, 0) > SAVE_SCHEMA) setAside(text);
      return attempt(() => cleanSave(migrate(raw)), null) ?? defaultSave();
    },
    save(data) {
      const text = attempt(() => JSON.stringify(data), null);
      if (text === null) return false;
      const written = backend !== null && attempt(() => { backend.setItem(SAVE_KEY, text); return true; }, false);
      memory = written ? null : JSON.parse(text);
      if (written) known = text;
      return written;
    },
    /** Vrai si un autre onglet a écrit depuis notre dernière lecture ou écriture. */
    changedElsewhere() {
      if (memory) return false;
      const text = read();
      return text !== null && text !== known;
    },
    /** Prévient quand un autre onglet enregistre ; rend la fonction d'arrêt. */
    watch(fn) {
      if (typeof window === 'undefined') return () => {};
      const listener = (event) => { if (event.key === SAVE_KEY && event.newValue !== null) fn(); };
      window.addEventListener('storage', listener);
      return () => window.removeEventListener('storage', listener);
    },
    reset() {
      memory = known = null;
      attempt(() => backend?.removeItem(SAVE_KEY));
      attempt(() => backend?.removeItem(BACKUP_KEY));
      return defaultSave();
    }
  };
}
