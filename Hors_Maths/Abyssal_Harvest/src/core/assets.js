/**
 * Chargement des sprites Blender décrits par assets/manifest.json.
 *
 * Contrat : rien ici ne lève d'erreur ni n'écrit en console. Un manifeste absent, vide ou
 * invalide, une image manquante ou trop lente donnent simplement `get(id) === null`, et
 * l'appelant dessine alors sa version procédurale.
 *
 * Manifeste : { "version": 1, "sprites": { "<id>": { "file": "sprites/x.png", "w": 256, "h": 256,
 *               "pivot": [0.5, 0.5], "worldWidth": 96 } } }
 *  - file       chemin relatif à assets/
 *  - pivot      point d'ancrage normalisé (0..1), posé sur la position de l'entité
 *  - worldWidth largeur d'affichage du cadre PNG complet, en px logiques
 *
 * Identifiants : voir SPRITE_IDS.
 */
export const SPRITE_IDS = Object.freeze([
  'boat', 'clam_closed', 'clam_half', 'clam_open', 'chest_closed', 'chest_open', 'mine',
  'pearl_white', 'pearl_blue', 'pearl_gold', 'pearl_black', 'pearl_mythic',
  'shark', 'anglerfish', 'jellyfish'
]);

const BASE = new URL('../../assets/', import.meta.url);
const TIMEOUT_MS = 6000;

function isValid(entry) {
  return entry && typeof entry.file === 'string' && !/^[a-z]+:|\.\.|^\//i.test(entry.file)
    && entry.w > 0 && entry.h > 0 && entry.worldWidth > 0
    && Array.isArray(entry.pivot) && entry.pivot.length === 2;
}

function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => done(null), TIMEOUT_MS);
    function done(value) {
      clearTimeout(timer);
      img.onload = img.onerror = null;
      resolve(value);
    }
    img.onload = () => done(img.naturalWidth > 0 ? img : null);
    img.onerror = () => done(null);
    img.src = url;
  });
}

/** @returns {import('./types.js').AssetStore} */
export function createAssets({ enabled = true } = {}) {
  /** @type {Map<string, import('./types.js').Sprite>} */
  const sprites = new Map();
  let ready = null;

  async function loadAll() {
    if (!enabled) return;
    let manifest;
    try {
      const response = await fetch(new URL('manifest.json', BASE));
      if (!response.ok) return;
      manifest = await response.json();
    } catch { return; }
    const entries = Object.entries(manifest?.sprites ?? {})
      .filter(([id, entry]) => SPRITE_IDS.includes(id) && isValid(entry));
    await Promise.all(entries.map(async ([id, entry]) => {
      const img = await loadImage(new URL(entry.file, BASE).href);
      if (img) sprites.set(id, { id, img, w: entry.w, h: entry.h, pivot: entry.pivot, worldWidth: entry.worldWidth });
    }));
  }

  return {
    load: () => (ready ??= loadAll()),
    get: (id) => sprites.get(id) ?? null,
    get count() { return sprites.size; }
  };
}
