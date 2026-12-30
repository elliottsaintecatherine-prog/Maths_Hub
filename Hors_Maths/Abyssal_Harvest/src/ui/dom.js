/** Petite boîte à outils DOM de l'interface. Aucun HTML n'est jamais interprété : tout passe par textContent. */

/**
 * Crée un élément. `props` : class, text, on ({type: fn}), dataset, et tout autre attribut.
 * Une valeur null, undefined ou false n'écrit pas l'attribut.
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'on') for (const [type, fn] of Object.entries(value)) node.addEventListener(type, fn);
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

/** Marge de 25 % : l'interface est agrandie sur les grands écrans (voir style.css). */
const pixelRatio = () => Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1) * 1.25);

/** Prépare un canvas de w × h px CSS et rend son contexte, déjà à l'échelle. */
export function sizeCanvas(canvas, w, h) {
  const dpr = pixelRatio();
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  return ctx;
}

/**
 * Icône dessinée par le moteur de rendu sur un petit canvas décoratif.
 * `silhouette` : couleur unie, pour les objets inconnus ou les cœurs perdus.
 */
export function icon(sprites, id, size, silhouette = null) {
  const canvas = el('canvas', { class: 'icon', 'aria-hidden': 'true' });
  canvas.style.width = canvas.style.height = `${size}px`;
  const ctx = sizeCanvas(canvas, size, size);
  ctx.save();
  // Une icône ratée ne doit jamais empêcher un écran de s'ouvrir.
  try { sprites.drawIcon(ctx, id, 0, 0, size); } catch { /* icône vide */ }
  ctx.restore();
  if (silhouette) {
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = silhouette;
    ctx.fillRect(0, 0, size, size);
  }
  return canvas;
}

/** Flèches et coches dessinées : la police n'en contient pas. */
const GLYPHS = {
  next: 'M3 8h9M8.5 4l4 4-4 4',
  back: 'M13 8H4M7.5 4l-4 4 4 4',
  check: 'M3 8.5l3.5 3.5L13 4.5',
  cross: 'M4 4l8 8M12 4l-8 8',
  up: 'M8 13V4M4 7.5l4-4 4 4'
};
export function glyph(name, size = 16) {
  return svg('svg', { class: 'glyph', viewBox: '0 0 16 16', width: size, height: size, 'aria-hidden': 'true', focusable: 'false' },
    svg('path', { d: GLYPHS[name], fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
}

/* ---------------------------------------------------------------- Textes */

const integer = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
/** L'espace fine insécable (U+202F) manque à la police : on la remplace. */
export const number = (value) => integer.format(value).replaceAll('\u202f', '\u00a0');
export const plural = (n, one, many = `${one}s`) => `${number(n)}\u00a0${Math.abs(n) < 2 ? one : many}`;
export const clock = (seconds) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const duration = (seconds) => {
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes}\u00a0min` : `${Math.floor(minutes / 60)}\u00a0h ${String(minutes % 60).padStart(2, '0')}`;
};

/* ---------------------------------------------------------------- Composants communs */

/** Bouton : kind = 'brass' (principal), 'paper' (secondaire) ou 'danger'. */
export function button(label, { kind = 'paper', onClick, sound, ...props } = {}, ...before) {
  return el('button', { type: 'button', ...props, class: `btn btn--${kind} ${props.class ?? ''}`.trim(), dataset: sound ? { sound } : {}, on: { click: onClick } },
    ...before, el('span', { text: label }));
}

/** Un bouton indisponible reste atteignable au clavier : il peut ainsi expliquer pourquoi. */
export function setBlocked(node, blocked) {
  if (blocked) node.setAttribute('aria-disabled', 'true'); else node.removeAttribute('aria-disabled');
}

/** Panneau de bois à filet de laiton. Seul le corps défile : titre et pied (`foot`) restent visibles. */
export function panel({ title, onBack, aside, foot, className = '' }, ...content) {
  const heading = el('h2', { class: 'panel__title', text: title, id: 'screen-title' });
  const head = el('header', { class: 'panel__head' },
    onBack && button('Retour', { class: 'btn--back', sound: 'none', onClick: onBack }, glyph('back', 18)),
    heading, aside);
  return el('section', { class: `panel ${className}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'screen-title' },
    head, el('div', { class: 'panel__body' }, ...content), foot && el('footer', { class: 'panel__foot' }, foot));
}

/** Avertissement affiché quand l'appareil refuse d'enregistrer la partie. */
export const saveWarning = (advice = '') => el('p', { class: 'unsaved', role: 'status' },
  el('strong', { text: 'Sauvegarde impossible. ' }), `Ta partie sera perdue à la fermeture. ${advice}`);

/** Bourse : pièce et solde. */
export function purse(sprites, amount) {
  const value = el('span', { class: 'purse__value', text: number(amount) });
  const node = el('p', { class: 'purse' }, icon(sprites, 'coin', 26), value, el('span', { class: 'sr', text: ' pièces d’or' }));
  return { node, set: (n) => { value.textContent = number(n); } };
}

/** Rangée d'étoiles ; la légende porte l'information pour les lecteurs d'écran. */
export function stars(sprites, earned, total, size = 20) {
  return el('span', { class: 'stars', role: 'img', 'aria-label': `${earned} étoile${earned > 1 ? 's' : ''} sur ${total}` },
    Array.from({ length: total }, (_, i) => el('span', { class: i < earned ? null : 'star--empty' }, icon(sprites, i < earned ? 'star' : 'star_empty', size))));
}
