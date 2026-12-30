/**
 * Thème graphique d'Abyssal Harvest : la seule source de couleurs, d'épaisseurs et de durées.
 * JS pur, sans DOM. Les intentions et les règles d'emploi sont dans docs/ART_BIBLE.md.
 */

/** Gèle un objet et tout ce qu'il contient. */
function freeze(object) {
  for (const value of Object.values(object)) {
    if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) freeze(value);
  }
  return Object.freeze(object);
}

/* ------------------------------------------------------------------ Trait et lumière */

/** Contours. Jamais de noir pur : l'encre est toujours teintée. */
export const INK = freeze({
  sea: '#14262e',    // contour par défaut : plongeur, bateau, métal
  warm: '#321a14',   // bois, corail, rouille
  moss: '#16261b',   // végétaux
  deep: '#060c14',   // fosse
  ember: '#140a0c',  // faille
  pale: '#f3ead6'    // liseré clair : silhouettes sombres sur fond sombre
});

/** Épaisseurs de trait en px logiques, constantes à l'écran quelle que soit l'échelle de l'objet. */
export const LINE = freeze({ hair: 1, thin: 1.75, body: 3, bold: 4.5 });

/** Vecteur unitaire vers la source de lumière : en haut, légèrement à gauche. */
export const LIGHT = freeze({ x: -0.37, y: -0.93 });

/* ------------------------------------------------------------------ Biomes */

export const BIOMES = freeze({
  // Turquoise plein soleil contre terre cuite.
  lagon: {
    palette: ['#52c0ba', '#8adbcb', '#9a4f3c', '#f6e0b0', '#e9806a'],
    danger: '#7f1236', loot: '#fff7d6',
    water: ['#8adbcb', '#52c0ba', '#2c9ea3'],
    sky: ['#a9dbe0', '#fbeecb'],
    far: '#74cfc4', mid: '#3aa9a8', near: '#17646c',
    rock: '#9a4f3c', rockShade: '#6f3430', rockLight: '#f6e0b0', rockInk: '#3a1a1c',
    flora: ['#e9806a', '#f3b95f', '#2f7f5f'],
    accent: '#e9806a', dark: '#0f4a55',
    rayAlpha: 0.2, causticAlpha: 0.2, particle: '#fdf6dc'
  },
  // Sous-bois : olive doré en surface, vert bouteille au pied, terre d'ombre.
  kelp: {
    palette: ['#4a7a42', '#97a24a', '#3a281d', '#c99a45', '#215038'],
    danger: '#ff6a3d', loot: '#fff3b8',
    water: ['#97a24a', '#4a7a42', '#215038'],
    sky: ['#d9cf9a', '#f3e3ae'],
    far: '#6f8c45', mid: '#33633c', near: '#12301f',
    rock: '#3a281d', rockShade: '#251812', rockLight: '#c99a45', rockInk: '#170f0b',
    flora: ['#8f8a2c', '#c99a45', '#5d6b22'],
    accent: '#c99a45', dark: '#0c2318',
    rayAlpha: 0.24, causticAlpha: 0.08, particle: '#e9dc9a'
  },
  // Mer du Nord : gris-bleu couvert, vase pâle, tôle rouillée.
  epaves: {
    palette: ['#5a7484', '#93a9b4', '#a39e8e', '#8a4a30', '#2a3f4e'],
    danger: '#ff6b52', loot: '#fff3c9',
    water: ['#93a9b4', '#5a7484', '#2a3f4e'],
    sky: ['#b4bfc4', '#dfddd0'],
    far: '#768e9b', mid: '#445c6b', near: '#182731',
    rock: '#a39e8e', rockShade: '#6d6c66', rockLight: '#d8d2bd', rockInk: '#1b2830',
    flora: ['#8a4a30', '#5f7a6c', '#b57a4a'],
    accent: '#8a4a30', dark: '#101d27',
    rayAlpha: 0.12, causticAlpha: 0.04, particle: '#d3d6cc'
  },
  // Encre bleue, os et lichen luminescent, sans halo.
  fosse: {
    palette: ['#142a45', '#24476b', '#53657c', '#a8d6a4', '#070f1b'],
    danger: '#ff7460', loot: '#fff6cf',
    water: ['#24476b', '#142a45', '#070f1b'],
    sky: ['#33445c', '#7d8a92'],
    far: '#1d3855', mid: '#10223a', near: '#040911',
    rock: '#53657c', rockShade: '#313f54', rockLight: '#a9b9c0', rockInk: '#060c14',
    flora: ['#a8d6a4', '#5f9a86', '#38566a'],
    accent: '#a8d6a4', dark: '#03070e',
    rayAlpha: 0.05, causticAlpha: 0, particle: '#b9c9c4'
  },
  // Dégradé inversé : l'eau s'éclaire par le fond. Cendre et braise.
  faille: {
    palette: ['#4a2528', '#8a3219', '#7a7274', '#d14a1c', '#2c2830'],
    danger: '#ff962e', loot: '#e2fbf3',
    water: ['#2c2830', '#4a2528', '#8a3219'],
    sky: ['#4a4248', '#a5786a'],
    far: '#6a2f24', mid: '#351b1f', near: '#100a0e',
    rock: '#7a7274', rockShade: '#4b444a', rockLight: '#c4b7ae', rockInk: '#140a0c',
    flora: ['#d14a1c', '#8c5a4a', '#cbb79a'],
    accent: '#d14a1c', dark: '#0c0709',
    rayAlpha: 0, causticAlpha: 0.05, particle: '#d9a184'
  }
});

/* ------------------------------------------------------------------ Personnages et objets */

/** Ciré jaune, manches marinière, palmes ivoire : reconnaissable partout. */
export const DIVER = freeze({
  suit: '#f4b62c', suitShade: '#c27a1b', suitLight: '#ffe08a',
  stripe: '#f6ecd4', stripeDark: '#284b63',
  skin: '#f0b78e', skinShade: '#c98263',
  mask: '#284b63', glass: '#bfe6e2', glassLight: '#f7fdf6',
  tank: '#3c6e86', tankShade: '#284b63', tankLight: '#8fbac4',
  fins: '#f1e6cc', finsShade: '#bfae88',
  strap: '#5a3322', brass: '#c9973f', lamp: '#fff1bd',
  ink: '#14262e', rim: '#f3ead6'
});

export const CREATURES = freeze({
  jellyfish: { body: '#a82c50', shade: '#6f1a3c', light: '#f2a9a0', accent: '#fbe3cf', eye: '#fbe3cf', ink: '#3a0f22' },
  moray: { body: '#8f8b33', shade: '#565521', light: '#e6da8e', accent: '#e4502f', eye: '#fdf3cf', ink: '#24220f' },
  shark: { body: '#3b5262', shade: '#243541', light: '#dfe4da', accent: '#c4574a', eye: '#fdf3cf', ink: '#101c24' },
  anglerfish: { body: '#7d4d47', shade: '#4a2b2e', light: '#c79a84', accent: '#d8f0a0', eye: '#fdf3cf', ink: '#170b10' },
  leviathan: { body: '#4b3f49', shade: '#2a2129', light: '#cbb79a', accent: '#ff962e', eye: '#ffe2a0', ink: '#120a0e' },
  goldfish: { body: '#f2a51f', shade: '#bd6516', light: '#ffe79a', accent: '#fff7d6', eye: '#14262e', ink: '#43210f' }
});

/** Une couleur ET un motif par rareté (voir la bible, « Butin »). */
export const LOOT = freeze({
  white: { base: '#f4eddc', shade: '#c0b8a6', light: '#fffdf4', ink: '#3a3a3c' },
  blue: { base: '#5b92cc', shade: '#335c94', light: '#cfe6f6', ink: '#14263f' },
  gold: { base: '#eab23a', shade: '#ab6c1c', light: '#fff0b4', ink: '#46260d' },
  black: { base: '#434955', shade: '#23262f', light: '#c3d0d3', ink: '#0d1016' },
  mythic: { base: '#f29ba0', shade: '#b8505f', light: '#fff0e6', ink: '#4a1524' },
  treasure: { base: '#d58a35', shade: '#8d4a1d', light: '#ffd995', ink: '#3a1a0c' },
  relic: { base: '#52a78e', shade: '#2a6659', light: '#cdeed6', ink: '#0f2f2a' },
  // Trouvailles : la couleur dit la rareté (étiquettes, éclats), pas celle de l'objet.
  common: { base: '#cdbf9f', shade: '#94866a', light: '#f6ecd2', ink: '#33291b' },
  uncommon: { base: '#8fae5a', shade: '#5a7434', light: '#dcebb0', ink: '#1f2b10' },
  rare: { base: '#5b92cc', shade: '#335c94', light: '#cfe6f6', ink: '#14263f' },
  epic: { base: '#b0628f', shade: '#743a5e', light: '#f3c9de', ink: '#361427' },
  legendary: { base: '#eab23a', shade: '#ab6c1c', light: '#fff0b4', ink: '#46260d' },
  ultra: { base: '#e4552f', shade: '#97291a', light: '#ffe3b0', ink: '#3d0f0a' }
});

export const PROPS = freeze({
  boat: {
    base: '#c8452f', shade: '#8a2a24', light: '#e8775a', ink: '#14262e',
    band: '#f3ead6', bandShade: '#c9b993', keel: '#284b63',
    cabin: '#f3ead6', cabinShade: '#c9b993', roof: '#3c6e86',
    deck: '#a8713f', glass: '#bfe6e2', brass: '#c9973f', rope: '#d9c08a', flag: '#f4b62c'
  },
  clam: {
    base: '#7f6a86', shade: '#4f3f5a', light: '#c6b3b8', ink: '#241a2b',
    lip: '#efe0cf', flesh: '#e9a49a', fleshShade: '#b9646a', algae: '#6f8c45'
  },
  chest: {
    base: '#8a552f', shade: '#54301d', light: '#bd8347', ink: '#2a150d',
    metal: '#c9973f', metalShade: '#7d5520', metalLight: '#f0d08a',
    inside: '#2f1a14', gold: '#eab23a', goldLight: '#fff0b4',
    goldenBase: '#eab23a', goldenShade: '#ab6c1c', goldenLight: '#fff0b4'
  },
  mine: {
    base: '#4a5560', shade: '#2b333c', light: '#8d9aa0', ink: '#0f161c',
    rust: '#9a5233', horn: '#c9b993', hornShade: '#8f7f5c',
    band: '#f3ead6', lampOff: '#7a2a24', lampOn: '#ff6b52', chain: '#6d6c66'
  },
  vent: {
    base: '#5a4c4c', shade: '#322a2e', light: '#a08c80', ink: '#140a0c',
    mouth: '#c8431b', warn: '#ff962e', jet: '#f7dcae', jetCore: '#fff6df', smoke: '#7a6a68'
  },
  kelp: { base: '#6d7426', shade: '#3f4a1c', light: '#b9a63f', ink: '#16261b', bulb: '#d0a648' },
  coral: { base: '#e9806a', shade: '#b04a4a', light: '#fbc6a4', ink: '#3a1a1c', alt: '#f3b95f', altShade: '#b97a35' },
  wreck: { base: '#8a4a30', shade: '#532c22', light: '#c07f52', ink: '#241410', plate: '#5b6a70', plateShade: '#38454c', rivet: '#d8b07a' },
  bubble: { base: '#cfeee6', shade: '#7fbdb8', light: '#fbfff8', ink: '#2b6a70' }
});

/* ------------------------------------------------------------------ Interface */

export const UI = freeze({
  brass: '#c2913f', brassDark: '#6e4a1c', brassLight: '#f0d08a',
  wood: '#6b4128', woodDark: '#3b2317', woodLight: '#96643a',
  glass: '#173b45', glassLight: '#3a6d76',
  paper: '#f1e6cc', paperDark: '#d8c59b', paperLine: '#a9c0b6',
  ink: '#1f2f38', inkSoft: '#475352',
  textOnWood: '#f8edd2', textOnBrass: '#2b1b0c',
  danger: '#b3271e', dangerLight: '#ff7a5e', ok: '#2f6b4a',
  o2: '#6cc4b8', o2Low: '#ff7a5e', o2Track: '#0f2a32',
  hp: '#d8452f', hpEmpty: '#5b4a40',
  dash: '#f4b62c', gear: '#e9d9ae', gold: '#eab23a',
  brassHover: '#d9ab55', paperHover: '#fbf4e0', dangerHover: '#bd3226',
  paperShadow: '#a08c62', dangerShadow: '#6d1712',
  focus: '#ffe08a', focusOnPaper: '#1d5d73',
  disabled: '#958770', veil: '#0c1b22'
});

export const FONTS = freeze({
  title: '"Alfa Slab One", "Rockwell Extra Bold", Rockwell, "Bookman Old Style", Georgia, serif',
  body: '"Barlow Semi Condensed", "DIN Alternate", "Avenir Next Condensed", "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  numeric: '"Barlow Semi Condensed", "DIN Alternate", "Avenir Next Condensed", "Segoe UI", "Helvetica Neue", Arial, sans-serif'
});

/** Grain de papier, en `multiply` sur l'image finie. scale = px logiques par texel. */
export const GRAIN = freeze({ opacity: 0.035, scale: 1.5 });

/** Opacités des couches, de l'arrière vers l'avant. */
export const OPACITY = freeze({
  far: 0.55, mid: 0.8, near: 0.94,
  hatch: 0.16, shadow: 0.28, particle: 0.45, bubble: 0.75,
  current: 0.3, lampCone: 0.16, veil: 0.72, hurtFlash: 0.3
});

/** Durées en secondes. `css` pour les transitions, `ease` pour le canvas. */
export const MOTION = freeze({
  instant: 0.08, fast: 0.14, base: 0.22, slow: 0.42, page: 0.55, toast: 3.2,
  pulse: 1.6, sway: 5.2, swell: 6.5, drawFps: 12,
  css: {
    out: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    inOut: 'cubic-bezier(0.6, 0, 0.3, 1)',
    back: 'cubic-bezier(0.3, 1.4, 0.5, 1)'
  },
  ease: {
    out: (t) => 1 - (1 - t) ** 3,
    inOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2),
    back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2
  }
});

/**
 * Règles de lisibilité. « Effectif » = le meilleur contraste entre l'aplat et son contour :
 * un signal est toujours dessiné avec les deux.
 *  - contour       couleur du contour à poser autour des signaux danger et loot
 *  - minEffective  contraste minimal garanti contre les 3 eaux et la roche
 *  - rim           second liseré clair (LINE.thin) autour du signal danger, ou null quand l'eau est assez sombre
 *  - pierce        opacité minimale des signaux redessinés AU-DESSUS du calque d'obscurité (0 = inutile)
 */
export const CONTRAST = freeze({
  minEffective: 3, minDangerVsLoot: 1.8, minText: 4.5,
  lagon: { contour: '#2a0c18', rim: '#fff7d6', pierce: 0 },
  kelp: { contour: '#170f0b', rim: '#f3ead6', pierce: 0.75 },
  epaves: { contour: '#101a21', rim: '#f3ead6', pierce: 0.75 },
  fosse: { contour: '#060c14', rim: null, pierce: 0.75 },
  faille: { contour: '#140a0c', rim: null, pierce: 0.75 }
});

/* ------------------------------------------------------------------ Fonctions de couleur */

/** Extrémités de shade() : ivoire chaud et encre marine, jamais blanc ni noir purs. */
const LIGHTEST = '#fff8e6';
const DARKEST = '#0b161d';

/** Au-delà, un cache est vidé : le thème compte bien moins de couleurs. */
const CACHE_LIMIT = 512;
/** Les proportions sont arrondies au centième, ce qui borne chaque ligne de cache à 101 cases. */
const STEPS = 100;

const rgbCache = new Map();
const alphaCache = new Map();
const mixCache = new Map();

function remember(cache, key, value) {
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, value);
  return value;
}

function toStep(t) {
  return t <= 0 ? 0 : t >= 1 ? STEPS : Math.round(t * STEPS);
}

/** '#rrggbb' -> entier 0xrrggbb. */
function parse(hex) {
  return rgbCache.get(hex) ?? remember(rgbCache, hex, Number.parseInt(hex.slice(1), 16));
}

/** Mélange en RVB : t = 0 donne hexA, t = 1 donne hexB. */
export function mix(hexA, hexB, t) {
  const row = mixCache.get(hexA) ?? remember(mixCache, hexA, new Map());
  const line = row.get(hexB) ?? remember(row, hexB, []);
  const step = toStep(t);
  if (line[step] !== undefined) return line[step];
  const a = parse(hexA);
  const b = parse(hexB);
  const k = step / STEPS;
  let out = 0;
  for (let shift = 16; shift >= 0; shift -= 8) {
    const from = (a >> shift) & 255;
    out |= Math.round(from + (((b >> shift) & 255) - from) * k) << shift;
  }
  return (line[step] = '#' + out.toString(16).padStart(6, '0'));
}

/** Éclaircit (amount > 0) vers l'ivoire ou assombrit (amount < 0) vers l'encre. */
export function shade(hex, amount) {
  return amount >= 0 ? mix(hex, LIGHTEST, amount) : mix(hex, DARKEST, -amount);
}

/** Chaîne rgba() ; l'opacité est arrondie au centième. */
export function alpha(hex, a) {
  const line = alphaCache.get(hex) ?? remember(alphaCache, hex, []);
  const step = toStep(a);
  if (line[step] !== undefined) return line[step];
  const c = parse(hex);
  return (line[step] = `rgba(${c >> 16}, ${(c >> 8) & 255}, ${c & 255}, ${step / STEPS})`);
}

function luminance(hex) {
  const c = parse(hex);
  const channel = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel((c >> 16) / 255) + 0.7152 * channel(((c >> 8) & 255) / 255) + 0.0722 * channel((c & 255) / 255);
}

/** Contraste WCAG, de 1 à 21. */
export function contrastRatio(hexA, hexB) {
  const a = luminance(hexA);
  const b = luminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Position de la couleur médiane dans la colonne d'eau. */
export const WATER_MID = 0.45;

/** Couleur de l'eau à une profondeur relative (0 = surface, 1 = fond). */
export function waterAt(biomeId, ratio) {
  const [top, middle, bottom] = BIOMES[biomeId].water;
  return ratio < WATER_MID
    ? mix(top, middle, ratio / WATER_MID)
    : mix(middle, bottom, (ratio - WATER_MID) / (1 - WATER_MID));
}
