/**
 * Contrôle des niveaux, utilisé par les tests seulement (le jeu ne charge pas ce fichier).
 * Inondation et plus courts chemins sur grille, pour un cercle de rayon donné.
 */
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

/** Distance signée simplifiée d'un point au relief : 0 si le point est dans un solide. */
export function clearance(solids, x, y) {
  let best = Infinity;
  for (const { points } of solids) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      const dx = bx - ax;
      const dy = by - ay;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
    }
    if (inside) return 0;
  }
  return best;
}

/** Vrai si un cercle de rayon r glisse de a à b sans toucher de paroi. */
export function clearPath(solids, a, b, r) {
  const parts = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10));
  for (let i = 0; i <= parts; i++) {
    const t = i / parts;
    if (clearance(solids, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) < r) return false;
  }
  return true;
}

/** Longueur du plus court chemin nageable depuis le départ : `reach(x, y, r)` = px, ou Infinity. */
export function survey(level, { cell = 12, radius = 17 } = {}) {
  const cols = Math.ceil(level.world.width / cell);
  const rows = Math.ceil(level.world.depth / cell);
  const at = (c, r) => r * cols + c;
  const free = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) free[at(c, r)] = clearance(level.solids, (c + 0.5) * cell, (r + 0.5) * cell) >= radius ? 1 : 0;
  }
  const dist = new Float64Array(cols * rows).fill(Infinity);
  const start = at(Math.floor(level.spawn[0] / cell), Math.floor(level.spawn[1] / cell));
  dist[start] = 0;
  // File par paliers de distance (Dial) : largement suffisante à cette échelle.
  const buckets = [[start]];
  for (let b = 0; b < buckets.length; b++) {
    for (const node of buckets[b] ?? []) {
      if (Math.floor(dist[node]) !== b) continue;
      const c = node % cols;
      const r = (node - c) / cols;
      for (const [dc, dr, cost] of STEPS) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const next = at(nc, nr);
        const total = dist[node] + cost;
        if (!free[next] || total >= dist[next] - 1e-9) continue;
        dist[next] = total;
        (buckets[Math.floor(total)] ??= []).push(next);
      }
    }
  }
  /** Meilleure distance parmi les cases à moins de `within` px (portée de ramassage). */
  const reach = (x, y, within = 30) => {
    let best = Infinity;
    const span = Math.ceil(within / cell);
    const cc = Math.floor(x / cell);
    const cr = Math.floor(y / cell);
    for (let r = Math.max(0, cr - span); r <= Math.min(rows - 1, cr + span); r++) {
      for (let c = Math.max(0, cc - span); c <= Math.min(cols - 1, cc + span); c++) {
        const d = Math.hypot((c + 0.5) * cell - x, (r + 0.5) * cell - y);
        if (d <= within && dist[at(c, r)] < Infinity) best = Math.min(best, dist[at(c, r)] * cell + d);
      }
    }
    return best;
  };
  return { cell, cols, rows, free, dist, reach };
}
