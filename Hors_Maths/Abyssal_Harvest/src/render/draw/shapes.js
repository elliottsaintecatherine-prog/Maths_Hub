/**
 * Boîte à outils du trait : chemins mis en mémoire, aplats à 3 tons, cuisson hors écran.
 * Toutes les coordonnées sont en px logiques ; `g` est un contexte 2D.
 */
import { LINE, LIGHT } from '../theme.js';
import { createRng } from '../../core/rng.js';

export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

/** Bruit stable 0..1 à partir d'un entier. */
export function hash(n) {
  let t = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); t ^= t >>> 16;
  return (t >>> 0) / 4294967296;
}

const paths = new Map();
/** Path2D d'une chaîne SVG, construit une seule fois. */
export function P(d) {
  let path = paths.get(d);
  if (!path) paths.set(d, (path = new Path2D(d)));
  return path;
}

export function setLine(g, color, width = LINE.body) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = 'round';
  g.lineCap = 'round';
}

/**
 * Aplat à 3 tons : ombre en bas à droite, clair en haut à gauche, limites franches.
 * `under` place l'ombre sous le ventre, sans côté (créatures qui se retournent).
 */
export function cel(g, path, c, { lw = LINE.body, dark = 5, lit = 2.5, under = false, details = null } = {}) {
  const lx = under ? 0 : LIGHT.x;
  const ly = under ? -1 : LIGHT.y;
  g.save();
  g.clip(path);
  g.fillStyle = c.shade;
  g.fill(path);
  g.save();
  g.translate(lx * dark, ly * dark);
  g.fillStyle = c.base;
  g.fill(path);
  if (c.light && lit > 0) {
    // Le clair = la forme moins elle-même décalée vers l'ombre.
    g.clip(path);
    g.fillStyle = c.light;
    g.fill(path);
    g.translate(-lx * (dark + lit), -ly * (dark + lit));
    g.fillStyle = c.base;
    g.fill(path);
  }
  g.restore();
  details?.(g);
  g.restore();
  if (lw > 0) {
    setLine(g, c.ink, lw);
    g.stroke(path);
  }
}

/** Forme simple : aplat et contour. */
export function flat(g, path, fill, ink, lw = LINE.body) {
  g.fillStyle = fill;
  g.fill(path);
  if (ink) { setLine(g, ink, lw); g.stroke(path); }
}

export function disc(g, x, y, r, fill, ink, lw = LINE.thin) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (ink) { setLine(g, ink, lw); g.stroke(); }
}

export function line(g, x1, y1, x2, y2, color, width = LINE.thin) {
  setLine(g, color, width);
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}

export function strokeP(g, d, color, width = LINE.thin) {
  setLine(g, color, width);
  g.stroke(P(d));
}

/** Hachures à 60°, dans le découpage courant. */
export function hatch(g, x, y, w, h, color, gap = 7, width = LINE.hair) {
  setLine(g, color, width);
  g.beginPath();
  const run = h / Math.tan(Math.PI / 3);
  const first = Math.floor((x - run) / gap) * gap;
  for (let i = first; i < x + w; i += gap) {
    g.moveTo(i, y + h);
    g.lineTo(i + run, y);
  }
  g.stroke();
}

/** Courbe lisse qui passe par les points [x, y, x, y, …], ajoutée au chemin `t`. */
export function curve(t, pts, closed = true, tension = 0.17) {
  const n = pts.length / 2;
  const at = (i, k) => pts[(closed ? (i + n) % n : clamp(i, 0, n - 1)) * 2 + k];
  t.moveTo(pts[0], pts[1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const x1 = at(i, 0), y1 = at(i, 1), x2 = at(i + 1, 0), y2 = at(i + 1, 1);
    t.bezierCurveTo(
      x1 + (x2 - at(i - 1, 0)) * tension, y1 + (y2 - at(i - 1, 1)) * tension,
      x2 - (at(i + 2, 0) - x1) * tension, y2 - (at(i + 2, 1) - y1) * tension,
      x2, y2
    );
  }
  if (closed) t.closePath();
  return t;
}

/** Étoile à 4 branches (éclat de BD). */
export function sparkle(g, x, y, r, color) {
  const k = r * 0.2;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y - r);
  g.lineTo(x + k, y - k); g.lineTo(x + r, y); g.lineTo(x + k, y + k);
  g.lineTo(x, y + r);
  g.lineTo(x - k, y + k); g.lineTo(x - r, y); g.lineTo(x - k, y - k);
  g.closePath();
  g.fill();
}

export function star(g, x, y, r, inner = 0.5, points = 5, turn = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = turn + (i * Math.PI) / points;
    const k = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  g.closePath();
}

export function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  return canvas;
}

/**
 * Cuisson d'un dessin dans une image, au format des sprites Blender.
 * Le cadre va de (-ox, -oy) à (w - ox, h - oy) autour du point d'ancrage.
 */
export function bakeImage(w, h, ox, oy, scale, draw) {
  const img = makeCanvas(w * scale, h * scale);
  const g = img.getContext('2d');
  g.scale(scale, scale);
  g.translate(ox, oy);
  draw(g);
  return { id: '', img, w: img.width, h: img.height, pivot: [ox / w, oy / h], worldWidth: w };
}

/** Retire les marges vides : moins de pixels transparents à parcourir à chaque pose. */
export function trimImage(s) {
  // La mesure se fait sur une copie réduite : l'image finale n'est jamais relue, elle peut rester sur la carte graphique.
  const k = Math.min(1, 160 / Math.max(s.w, s.h)), mw = Math.max(1, Math.ceil(s.w * k)), mh = Math.max(1, Math.ceil(s.h * k));
  const probe = makeCanvas(mw, mh).getContext('2d', { willReadFrequently: true });
  probe.drawImage(s.img, 0, 0, mw, mh);
  const { data } = probe.getImageData(0, 0, mw, mh);
  let x0 = mw, y0 = mh, x1 = -1, y1 = -1;
  for (let y = 0, i = 3; y < mh; y++) for (let x = 0; x < mw; x++, i += 4) if (data[i]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return s;
  const left = Math.max(0, Math.floor((x0 - 1) / k)), top = Math.max(0, Math.floor((y0 - 1) / k));
  const w = Math.min(s.w, Math.ceil((x1 + 2) / k)) - left, h = Math.min(s.h, Math.ceil((y1 + 2) / k)) - top;
  const img = makeCanvas(w, h);
  img.getContext('2d').drawImage(s.img, left, top, w, h, 0, 0, w, h);
  return { ...s, img, w, h, pivot: [(s.pivot[0] * s.w - left) / w, (s.pivot[1] * s.h - top) / h], worldWidth: (s.worldWidth * w) / s.w };
}

/** Pose une image cuite, ancrée sur l'origine courante. */
export function put(g, s) {
  const h = (s.worldWidth * s.h) / s.w;
  g.drawImage(s.img, -s.pivot[0] * s.worldWidth, -s.pivot[1] * h, s.worldWidth, h);
}

/**
 * Pose une image par tranches verticales déformées : nage souple d'un corps rigide.
 * amp(u) = décalage vertical pour u de 0 (gauche) à 1 (droite).
 */
export function putWavy(g, s, slices, amp) {
  const w = s.worldWidth;
  const h = (w * s.h) / s.w;
  const x0 = -s.pivot[0] * w;
  const y0 = -s.pivot[1] * h;
  const sw = s.w / slices;
  const dw = w / slices;
  for (let i = 0; i < slices; i++) {
    const extra = i < slices - 1 ? 1 : 0;
    const a = amp(i / slices);
    const b = amp((i + 1) / slices);
    g.save();
    // Cisaillement : les tranches se raccordent sans marche.
    g.transform(1, (b - a) / dw, 0, 1, x0 + i * dw, y0 + a);
    g.drawImage(s.img, i * sw, 0, sw + extra, s.h, 0, 0, dw + (extra * dw) / sw, h);
    g.restore();
  }
}

/** Petits points de texture à graine fixe. */
export function speckle(g, seed, count, x, y, w, h, color, r = 1.2) {
  const rng = createRng(seed);
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < count; i++) {
    const px = x + rng.next() * w, py = y + rng.next() * h, pr = r * (0.6 + rng.next() * 0.9);
    g.moveTo(px + pr, py);
    g.arc(px, py, pr, 0, TAU);
  }
  g.fill();
}
