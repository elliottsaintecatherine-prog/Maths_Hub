/**
 * Relief : texture dessinée à la plume, cuite par tuiles hors écran.
 * Une tuile n'est jamais refaite tant qu'elle reste en mémoire ; les tuiles vides ne coûtent rien.
 */
import { BIOMES, PROPS, LINE, OPACITY, LIGHT, alpha, mix } from '../theme.js';
import { createRng } from '../../core/rng.js';
import { TAU, hash, clamp, curve, hatch, setLine, makeCanvas } from './shapes.js';

/** Côté d'une tuile en pixels réels : posée telle quelle, sans mise à l'échelle. */
const PIXELS = 512;
const MAX_TILES = 64;
const STEP = 26;

/** Épaisseurs propres à chaque matière. */
const STYLE = {
  lagon: { crest: 11, drip: 6, band: 58, jitter: 2.6, round: true },
  kelp: { crest: 10, drip: 9, band: 46, jitter: 3, round: true },
  epaves: { crest: 9, drip: 3, band: 62, jitter: 1.8, round: true },
  fosse: { crest: 8, drip: 4, band: 40, jitter: 2.4, round: true },
  faille: { crest: 7, drip: 2, band: 48, jitter: 1.6, round: false }
};

function materialOf(kind, biome) {
  const b = BIOMES[biome];
  if (kind === 'hull') {
    const w = PROPS.wreck;
    return { base: w.base, shade: w.shade, deep: w.shade, light: w.light, ink: w.ink, hull: true };
  }
  if (kind === 'coral') {
    const c = PROPS.coral;
    return { base: c.base, shade: c.shade, deep: mix(c.shade, c.ink, 0.25), light: c.light, ink: c.ink, coral: true };
  }
  return { base: b.rock, shade: b.rockShade, deep: mix(b.rockShade, b.rockInk, 0.5), light: b.rockLight, ink: b.rockInk };
}

/** Éloigne les bords hors du monde : leurs bandes de ton ne remontent pas dans l'image. */
function pushOut(solid, world) {
  if (solid.kind !== 'ground') return solid;
  const out = ([x, y]) => [x < -40 ? x - 400 : x > world.width + 40 ? x + 400 : x, y > world.depth + 40 ? y + 400 : y];
  return { kind: solid.kind, points: solid.points.map(out) };
}

function prepare(solid, biome, seed) {
  const style = STYLE[biome];
  const rng = createRng(seed);
  const hull = solid.kind === 'hull';
  const sharp = hull || solid.kind === 'basalt' || !style.round;
  const src = solid.points;
  let area = 0;
  for (let i = 0, j = src.length - 1; i < src.length; j = i++) area += src[j][0] * src[i][1] - src[i][0] * src[j][1];
  const turn = area > 0 ? 1 : -1;
  // Échantillons du bord : x, y et normale sortante.
  const xs = [], ys = [], nx = [], ny = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < src.length; i++) {
    const [ax, ay] = src[i];
    const [bx, by] = src[(i + 1) % src.length];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    const n = Math.max(1, Math.round(len / STEP));
    for (let k = 0; k < n; k++) {
      const j = k === 0 ? 0 : rng.range(-1, 1) * (sharp ? 0.8 : style.jitter);
      const x = ax + (bx - ax) * (k / n) + uy * turn * j;
      const y = ay + (by - ay) * (k / n) - ux * turn * j;
      xs.push(x); ys.push(y); nx.push(uy * turn); ny.push(-ux * turn);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  const n = xs.length;
  const flatPts = [];
  for (let i = 0; i < n; i++) flatPts.push(xs[i], ys[i]);
  const outline = new Path2D();
  if (sharp) { flatPts.forEach((v, i) => { if (i % 2 === 0) outline[i ? 'lineTo' : 'moveTo'](v, flatPts[i + 1]); }); outline.closePath(); } else curve(outline, flatPts, true, 0.17);

  const span = Math.min(x1 - x0, y1 - y0);
  const depth = hull ? 9 : clamp(span * 0.13, 14, 30);
  const lower = new Path2D(outline);
  lower.addPath(outline, new DOMMatrix([1, 0, 0, 1, LIGHT.x * depth, LIGHT.y * depth]));

  // Crête : bandeau clair sur tout ce qui regarde vers le haut.
  const crest = new Path2D(), under = new Path2D(), runs = [], fringe = new Path2D(), roots = new Path2D();
  const thick = hull ? 5 : style.crest;
  const up = (i) => ny[(i + n) % n] < -0.5;
  let start = 0;
  while (start < n && up(start)) start++;
  for (let c = 0; c < n; c++) {
    const i0 = (start + c) % n;
    if (!up(i0) || up(i0 - 1)) continue;
    let len = 0;
    while (len < n && up(i0 + len)) len++;
    const at = (k) => (i0 + k) % n;
    const top = [], bottom = [];
    for (let k = 0; k <= len; k++) {
      const i = at(k), q = at(Math.min(k, len - 1));
      top.push(xs[i], ys[i]);
      const taper = Math.min(1, Math.min(k, len - k) / 1.4);
      const th = (thick + (hull ? 0 : style.drip * hash(seed * 131 + i)) * (k % 2 ? 1 : 0.1)) * taper;
      bottom.push(xs[i] - nx[q] * th, ys[i] - ny[q] * th);
    }
    crest.moveTo(top[0], top[1]);
    for (let k = 2; k < top.length; k += 2) crest.lineTo(top[k], top[k + 1]);
    for (let k = bottom.length - 2; k >= 2; k -= 2) {
      const mx = (bottom[k] + bottom[k - 2]) / 2, my = (bottom[k + 1] + bottom[k - 1]) / 2;
      if (sharp) crest.lineTo(bottom[k], bottom[k + 1]); else crest.quadraticCurveTo(bottom[k], bottom[k + 1], mx, my);
    }
    crest.closePath();
    curve(under, bottom, false, 0.17);
    if (len > 2) runs.push({ x0: Math.min(...top.filter((_, k) => k % 2 === 0)), x1: Math.max(...top.filter((_, k) => k % 2 === 0)), y0: Math.min(...top.filter((_, k) => k % 2)), y1: Math.max(...top.filter((_, k) => k % 2)), path: curve(new Path2D(), top.map((v, k) => (k % 2 ? v + thick * 0.45 : v)), false) });
    // Brins sur la crête : herbe, mousse, lichen.
    if (!hull && biome !== 'faille') {
      for (let k = 1; k < len; k++) {
        const i = at(k);
        if (hash(seed * 17 + i) < (biome === 'kelp' ? 0.75 : 0.28)) {
          for (let b = -1; b <= 1; b++) {
            const hgt = 5 + 7 * hash(seed + i * 5 + b);
            fringe.moveTo(xs[i] + b * 4, ys[i] + 1);
            fringe.quadraticCurveTo(xs[i] + b * 5, ys[i] - hgt * 0.6, xs[i] + b * 7 + 2, ys[i] - hgt);
          }
        }
      }
    }
  }
  // Sous les surplombs : racines (kelp), coulures de rouille (coque), stalactites molles ailleurs.
  if (!hull && (biome === 'kelp' || biome === 'fosse')) {
    for (let i = 0; i < n; i++) {
      if (ny[i] < 0.6 || hash(seed * 7 + i) < 0.35) continue;
      const len = 10 + 26 * hash(seed * 3 + i);
      const sway = (hash(seed + i) - 0.5) * 12;
      roots.moveTo(xs[i], ys[i] - 2);
      roots.quadraticCurveTo(xs[i] + sway, ys[i] + len * 0.5, xs[i] + sway * 0.4, ys[i] + len);
    }
  }

  // Détails près du bord, dessinés dans le découpage.
  const lines = new Path2D(), pits = new Path2D(), glints = new Path2D(), dots = new Path2D(), cracks = new Path2D();
  for (let i = 0; i < n; i++) {
    const h = hash(seed * 53 + i), h2 = hash(seed * 59 + i), h3 = hash(seed * 61 + i);
    const x = xs[i], y = ys[i], ix = -nx[i], iy = -ny[i];
    const tx = -iy, ty = ix;
    if (hull) {
      if (i % 2 === 0) { dots.moveTo(x + ix * 7 + 2, y + iy * 7); dots.arc(x + ix * 7, y + iy * 7, 2, 0, TAU); }
      if (h > 0.72) { lines.moveTo(x, y); lines.lineTo(x + ix * 24, y + iy * 24); }
      continue;
    }
    if (solid.kind === 'coral') {
      const d = 16 + 40 * h2, r = 3 + 5 * h;
      if (h > 0.35) { pits.moveTo(x + ix * d + r, y + iy * d); pits.ellipse(x + ix * d, y + iy * d, r, r * 0.8, 0, 0, TAU); }
      continue;
    }
    if (biome === 'lagon') {
      const d = 26 + 46 * h2, r = 5 + 9 * h3, cx = x + ix * d, cy = y + iy * d;
      if (h > 0.62) {
        pits.moveTo(cx + r, cy); pits.ellipse(cx, cy, r, r * 0.72, 0.2, 0, TAU);
        glints.moveTo(cx - r * 0.8, cy + r * 0.62); glints.quadraticCurveTo(cx, cy + r * 1.15, cx + r * 0.9, cy + r * 0.5);
      } else if (h > 0.4) { lines.moveTo(cx - 12, cy - 3); lines.quadraticCurveTo(cx, cy + 5, cx + 13, cy - 2); }
    } else if (biome === 'kelp') {
      // Racines : longues fibres qui suivent le bord.
      const d = 14 + 40 * h2, len = 18 + 26 * h3;
      if (h > 0.3) { lines.moveTo(x + ix * d - tx * len, y + iy * d - ty * len); lines.quadraticCurveTo(x + ix * (d + 9), y + iy * (d + 9), x + ix * d + tx * len, y + iy * d + ty * len); }
      if (h > 0.88) { const cx = x + ix * 34, cy = y + iy * 34; lines.moveTo(cx + 8, cy); lines.ellipse(cx, cy, 8, 6, 0, 0, TAU); lines.moveTo(cx + 3.4, cy); lines.ellipse(cx, cy, 3.4, 2.4, 0, 0, TAU); }
    } else if (biome === 'fosse') {
      // Nervures d'os verticales et semis de lichen.
      const d = 10 + 14 * h2, len = 30 + 60 * h3;
      if (h > 0.25) { lines.moveTo(x + ix * d, y + iy * d - len * 0.3); lines.quadraticCurveTo(x + ix * d + 4, y + iy * d + len * 0.3, x + ix * d - 2, y + iy * d + len); }
      if (h > 0.86) for (let k = 0; k < 5; k++) {
        const a = hash(i * 9 + k) * TAU, r = 5 + 16 * hash(i * 11 + k), s = 1.6 + 2 * hash(i * 13 + k);
        const cx = x + ix * 24 + Math.cos(a) * r, cy = y + iy * 24 + Math.sin(a) * r;
        dots.moveTo(cx + s, cy); dots.arc(cx, cy, s, 0, TAU);
      }
    } else if (biome === 'faille') {
      if (h > 0.9 && y > 300) {
        let cx = x, cy = y;
        cracks.moveTo(cx, cy);
        for (let k = 0; k < 4; k++) { cx += ix * 20 + (hash(i * 7 + k) - 0.5) * 26; cy += iy * 20 + (hash(i * 5 + k) - 0.5) * 26; cracks.lineTo(cx, cy); }
      }
    }
  }
  const band = hull ? 40 : style.band, ring = { xs, ys, nx, ny };
  return { solid, biome, mat: materialOf(solid.kind, biome), hull, x0: x0 - 6, y0: y0 - 20, x1: x1 + 6, y1: y1 + 44, outline, lower, crest, under, fringe, roots, lines, pits, glints, dots, cracks, runs, xs, ys, big: span > 150, band, quillsIn: quills(ring, band * 1.7, seed), quillsOut: quills(ring, band * 0.95, seed + 9) };
}

/** Grands motifs réguliers, en coordonnées du monde pour se raccorder d'une tuile à l'autre. */
function pattern(g, s, x, y, w, h) {
  const { mat, biome } = s;
  if (s.hull || mat.coral) return;
  setLine(g, alpha(mat.ink, biome === 'kelp' ? 0.5 : 0.3), LINE.thin);
  g.beginPath();
  if (biome === 'epaves') {
    // Strates de vase
    for (let j = Math.floor(y / 27); j * 27 < y + h + 20; j++) {
      const base = j * 27 + 8 * hash(j);
      for (let i = Math.floor(x / 90) - 1; i * 90 < x + w; i++) {
        if (hash(i * 31 + j * 7) < 0.42) continue;
        const a = i * 90 + 30 * hash(i + j * 3);
        g.moveTo(a, base + 3 * Math.sin(a * 0.02 + j));
        g.quadraticCurveTo(a + 34, base + 5 * Math.sin(a * 0.02 + j + 1), a + 60 + 26 * hash(j * 5 + i), base + 3 * Math.sin(a * 0.02 + j + 2));
      }
    }
  } else if (biome === 'faille') {
    // Orgues : colonnes et joints
    for (let i = Math.floor(x / 34); i * 34 < x + w + 34; i++) {
      const cx = i * 34 + 7 * hash(i * 3);
      g.moveTo(cx, y - 4); g.lineTo(cx, y + h + 4);
      for (let j = Math.floor(y / 88) - 1; j * 88 < y + h; j++) {
        const cy = j * 88 + 70 * hash(i * 13 + j);
        g.moveTo(cx, cy); g.lineTo(cx + 17, cy + 6); g.lineTo(cx + 34 + 7 * (hash((i + 1) * 3) - hash(i * 3)), cy - 1);
      }
    }
  } else if (biome === 'lagon') {
    for (let j = Math.floor(y / 46) - 1; j * 46 < y + h; j++) for (let i = Math.floor(x / 74) - 1; i * 74 < x + w; i++) {
      if (hash(i * 19 + j * 101) < 0.55) continue;
      const cx = i * 74 + 40 * hash(i + j * 9), cy = j * 46 + 26 * hash(j + i * 7);
      g.moveTo(cx, cy); g.quadraticCurveTo(cx + 13, cy + 8, cx + 26, cy + 1);
    }
  }
  g.stroke();
}

/** Portion du bord assez proche d'une zone pour y peindre, en ligne brisée. */
function nearEdges(s, x, y, w, h, reach) {
  const { xs, ys } = s, n = xs.length, path = new Path2D();
  const near = (i) => { const k = i % n; return xs[k] > x - reach && xs[k] < x + w + reach && ys[k] > y - reach && ys[k] < y + h + reach; };
  for (let i = 0; i < n; i++) {
    if (!near(i)) continue;
    path.moveTo(xs[i], ys[i]);
    while (i < n && near(i)) { i++; path.lineTo(xs[i % n], ys[i % n]); }
  }
  return path;
}

/** Traits de plume perpendiculaires au bord, qui frangent la limite entre deux tons. */
function quills(s, depth, seed) {
  const path = new Path2D(), n = s.xs.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, len = Math.hypot(s.xs[j] - s.xs[i], s.ys[j] - s.ys[i]), count = Math.max(1, Math.round(len / 7));
    for (let k = 0; k < count; k++) {
      const u = (k + hash(seed + i * 31 + k) * 0.7) / count;
      const nx = s.nx[i] + (s.nx[j] - s.nx[i]) * u, ny = s.ny[i] + (s.ny[j] - s.ny[i]) * u, q = Math.hypot(nx, ny) || 1;
      const x = s.xs[i] + (s.xs[j] - s.xs[i]) * u, y = s.ys[i] + (s.ys[j] - s.ys[i]) * u;
      const far = depth + 5 + 23 * hash(seed + i * 17 + k * 3) ** 2;
      path.moveTo(x - (nx / q) * (depth - 5), y - (ny / q) * (depth - 5));
      path.lineTo(x - (nx / q) * far, y - (ny / q) * far);
    }
  }
  return path;
}

function paint(g, s, x, y, w, h) {
  const { mat } = s;
  g.save();
  g.clip(s.outline);
  g.fillStyle = mat.deep;
  g.fillRect(x, y, w, h);
  // Trois tons du cœur vers le bord ; l'épaisseur de trait fait office de marge intérieure.
  const edge = nearEdges(s, x, y, w, h, s.band * 1.7 + 60);
  setLine(g, mat.shade, s.band * 3.4); g.stroke(edge);
  g.lineCap = 'butt'; g.lineWidth = 3.6; g.stroke(s.quillsIn);
  setLine(g, mat.base, s.band * 1.9); g.stroke(edge);
  g.lineCap = 'butt'; g.lineWidth = 3.6; g.stroke(s.quillsOut);
  pattern(g, s, x, y, w, h);
  g.fillStyle = mat.shade; g.fill(s.lower, 'evenodd');
  setLine(g, s.hull ? alpha(mat.ink, 0.6) : mix(mat.shade, mat.ink, 0.25), LINE.thin); g.stroke(s.lines);
  g.fillStyle = mix(mat.shade, mat.ink, 0.5); g.fill(s.pits);
  setLine(g, mix(mat.base, mat.light, 0.5), LINE.thin); g.stroke(s.glints);
  if (s.hull) { g.fillStyle = PROPS.wreck.rivet; g.fill(s.dots); }
  else if (s.biome === 'fosse') { g.fillStyle = BIOMES.fosse.flora[0]; g.fill(s.dots); }
  if (s.biome === 'faille' && !s.hull) {
    setLine(g, mat.ink, 10); g.stroke(s.cracks);
    setLine(g, BIOMES.faille.accent, 5); g.stroke(s.cracks);
    setLine(g, BIOMES.faille.danger, 1.75); g.stroke(s.cracks);
  }
  g.save();
  g.clip(s.lower, 'evenodd');
  hatch(g, x, y, w, h, alpha(mat.ink, OPACITY.hatch + 0.12));
  g.restore();
  // Crête : aplat clair, dessous ourlé.
  g.fillStyle = mat.light; g.fill(s.crest);
  setLine(g, alpha(mat.ink, 0.55), LINE.thin); g.stroke(s.under);
  g.restore();
  if (s.biome === 'kelp' || s.biome === 'fosse') {
    setLine(g, mat.ink, 5.4); g.stroke(s.roots);
    setLine(g, mat.base, 1.75); g.stroke(s.roots);
  }
  setLine(g, mat.ink, 4.6); g.stroke(s.fringe);
  setLine(g, mat.light, 1.75); g.stroke(s.fringe);
  setLine(g, mat.ink, LINE.body + 0.4); g.stroke(s.outline);
}

export function createTerrain() {
  let shapes = [];
  let res = 1, side = PIXELS;
  /** Densité des tuiles égale à celle de l'écran : elles se posent en pixels entiers. */
  let exact = true;
  /** @type {Map<number, {canvas: HTMLCanvasElement|null, used: number}>} */
  const tiles = new Map();
  const spare = [];
  let frame = 0;
  /** Dernière tuile préparée d'avance, pas encore affichée. */
  let fresh = null;
  const keyOf = (i, j) => (j + 64) * 4096 + i + 64;

  function touches(s, x, y, size) {
    if (s.x1 < x || s.x0 > x + size || s.y1 < y || s.y0 > y + size) return false;
    if (!s.big) return true;
    for (let i = 0; i < s.xs.length; i++) {
      if (s.xs[i] > x - 40 && s.xs[i] < x + size + 40 && s.ys[i] > y - 50 && s.ys[i] < y + size + 40) return true;
    }
    return probe.isPointInPath(s.outline, x + size / 2, y + size / 2);
  }
  const probe = makeCanvas(1, 1).getContext('2d');

  function build(i, j) {
    const x = i * side, y = j * side;
    const list = shapes.filter((s) => touches(s, x, y, side));
    const entry = { canvas: null, used: frame };
    tiles.set(keyOf(i, j), entry);
    if (!list.length) return entry;
    const canvas = (entry.canvas = spare.pop() ?? makeCanvas(PIXELS, PIXELS));
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.setTransform(res, 0, 0, res, -x * res, -y * res);
    for (const s of list) paint(g, s, x - 2, y - 2, side + 4, side + 4);
    return entry;
  }

  function trim() {
    let count = 0;
    for (const t of tiles.values()) if (t.canvas) count++;
    if (count <= MAX_TILES) return;
    let oldest = null, key = 0;
    for (const [k, t] of tiles) if (t.canvas && t.used < frame - 2 && (!oldest || t.used < oldest.used)) { oldest = t; key = k; }
    if (oldest) { spare.push(oldest.canvas); tiles.delete(key); }
  }

  function clear() {
    for (const t of tiles.values()) if (t.canvas) spare.push(t.canvas);
    tiles.clear();
    spare.length = Math.min(spare.length, MAX_TILES);
  }

  return {
    setLevel(level) {
      clear();
      shapes = level.solids.map((s, i) => prepare(pushOut(s, level.world), level.id, i * 1000 + 17));
      this.runs = shapes.filter((s) => !s.hull).flatMap((s) => s.runs).filter((r) => r.y0 < level.world.depth / 3);
    },
    runs: [],
    setResolution(scale) {
      exact = scale <= 2 && scale >= 0.5;
      const next = clamp(scale, 0.5, 2);
      if (Math.abs(next - res) < 1e-4) return;
      res = next;
      side = PIXELS / res;
      clear();
      spare.length = 0;
    },
    /** Prépare les tuiles autour d'un point (à appeler hors de la boucle, au départ). */
    warm(x, y, w, h) {
      for (let j = Math.floor(y / side); j <= Math.floor((y + h) / side); j++) {
        for (let i = Math.floor(x / side); i <= Math.floor((x + w) / side); i++) if (!tiles.has(keyOf(i, j))) build(i, j);
      }
    },
    /**
     * À appeler avant de peindre le fond : pose un pixel de la tuile préparée, ce qui oblige le navigateur
     * à la rastériser maintenant, seule, et non avec ses voisines au moment où elle entre dans l'écran.
     */
    settle(g) {
      if (fresh) g.drawImage(fresh, 0, 0, 1, 1, 0, 0, 1, 1);
      fresh = null;
    },
    draw(g, x, y, w, h, vx, vy) {
      if (exact) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); }
      frame++;
      let built = false;
      const i0 = Math.floor(x / side), i1 = Math.floor((x + w) / side), j0 = Math.floor(y / side), j1 = Math.floor((y + h) / side);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        let t = tiles.get(keyOf(i, j));
        if (!t) { t = build(i, j); built = true; }
        t.used = frame;
        if (!t.canvas) continue;
        if (exact) g.drawImage(t.canvas, Math.round(i * PIXELS - x * res), Math.round(j * PIXELS - y * res));
        else g.drawImage(t.canvas, i * side, j * side, side, side);
      }
      if (exact) g.restore();
      // Une tuile d'avance par image : d'abord dans le sens du mouvement, puis tout le tour, coins compris.
      if (!built) {
        const di = vx >= 0 ? i1 + 1 : i0 - 1, dj = vy >= 0 ? j1 + 1 : j0 - 1;
        let bi = 0, bj = 0, best = 9;
        for (let j = j0 - 1; j <= j1 + 1; j++) for (let i = i0 - 1; i <= i1 + 1; i++) {
          if (tiles.has(keyOf(i, j))) continue;
          const cost = (i === di ? 0 : i >= i0 && i <= i1 ? 1 : 2) + (j === dj ? 0 : j >= j0 && j <= j1 ? 1 : 2);
          if (cost < best) { best = cost; bi = i; bj = j; }
        }
        if (best < 9) fresh = build(bi, bj).canvas;
      }
      trim();
    },
    destroy() { clear(); spare.length = 0; shapes = []; }
  };
}

/** Un rocher isolé, hors du jeu (écran titre, vignettes). */
export function paintSolid(g, points, biome, seed, kind = 'rock') {
  const s = prepare({ kind, points }, biome, seed);
  paint(g, s, s.x0 - 4, s.y0 - 4, s.x1 - s.x0 + 8, s.y1 - s.y0 + 8);
}
