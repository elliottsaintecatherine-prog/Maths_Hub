/**
 * Géométrie : cercle contre polygones quelconques, visibilité, capsules.
 *
 * Invariant : un cercle déplacé par moveCircle garde son centre à au moins r (− TOLERANCE) de toute arête.
 * Chaque sous-pas vaut au plus r/2, donc le centre ne peut ni traverser une paroi, ni finir dans la roche.
 */
const CELL = 96;
const TOLERANCE = 0.05;
const MAX_ITERATIONS = 8;

/**
 * Grille uniforme : chaque case liste les arêtes et les polygones qui la touchent.
 * L'objet rendu sert aussi de tampon de travail (nearest, contact), pour ne rien allouer par pas.
 * @param {import('../core/types.js').LevelConfig} level
 */
export function buildSolids(level) {
  const { width, depth } = level.world;
  const cols = Math.max(1, Math.ceil(width / CELL));
  const rows = Math.max(1, Math.ceil(depth / CELL));
  const edgeCells = Array.from({ length: cols * rows }, () => []);
  const polyCells = Array.from({ length: cols * rows }, () => []);
  const edges = [];
  const polys = [];
  const solids = {
    width, depth, cols, rows, polys, polyCells, edgeCells, edges: null,
    nearest: { d2: 0, x: 0, y: 0 },
    contact: { hit: false, nx: 0, ny: 0, impact: 0 }
  };
  const register = (cells, id, minX, minY, maxX, maxY) => {
    for (let cy = row(solids, minY); cy <= row(solids, maxY); cy++) {
      for (let cx = col(solids, minX); cx <= col(solids, maxX); cx++) cells[cy * cols + cx].push(id);
    }
  };
  for (const { points } of level.solids) {
    const poly = {
      pts: Float64Array.from(points.flat()),
      minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity
    };
    points.forEach(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      poly.minX = Math.min(poly.minX, ax);
      poly.maxX = Math.max(poly.maxX, ax);
      poly.minY = Math.min(poly.minY, ay);
      poly.maxY = Math.max(poly.maxY, ay);
      register(edgeCells, edges.length / 4, Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by));
      edges.push(ax, ay, bx, by);
    });
    register(polyCells, polys.length, poly.minX, poly.minY, poly.maxX, poly.maxY);
    polys.push(poly);
  }
  solids.edges = Float64Array.from(edges);
  return solids;
}

// Hors du monde, on retombe sur la case du bord : arêtes et requêtes suivent la même règle.
function col(solids, x) {
  return Math.min(solids.cols - 1, Math.max(0, Math.floor(x / CELL)));
}
function row(solids, y) {
  return Math.min(solids.rows - 1, Math.max(0, Math.floor(y / CELL)));
}

/** Cherche le point de roche le plus proche à moins de r ; résultat dans solids.nearest. */
function findNearest(solids, x, y, r) {
  const { edges, edgeCells, cols, nearest } = solids;
  nearest.d2 = r * r;
  let found = false;
  const x1 = col(solids, x + r);
  const y1 = row(solids, y + r);
  for (let cy = row(solids, y - r); cy <= y1; cy++) {
    for (let cx = col(solids, x - r); cx <= x1; cx++) {
      const cell = edgeCells[cy * cols + cx];
      for (let i = 0; i < cell.length; i++) {
        const e = cell[i] * 4;
        const ax = edges[e];
        const ay = edges[e + 1];
        const ex = edges[e + 2] - ax;
        const ey = edges[e + 3] - ay;
        const len2 = ex * ex + ey * ey;
        let t = len2 > 0 ? ((x - ax) * ex + (y - ay) * ey) / len2 : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ax + ex * t;
        const qy = ay + ey * t;
        const d2 = (x - qx) * (x - qx) + (y - qy) * (y - qy);
        if (d2 < nearest.d2) {
          nearest.d2 = d2;
          nearest.x = qx;
          nearest.y = qy;
          found = true;
        }
      }
    }
  }
  return found;
}

export function pointInSolids(solids, x, y) {
  const cell = solids.polyCells[row(solids, y) * solids.cols + col(solids, x)];
  for (let i = 0; i < cell.length; i++) {
    const poly = solids.polys[cell[i]];
    if (x >= poly.minX && x <= poly.maxX && y >= poly.minY && y <= poly.maxY && insidePolygon(poly.pts, x, y)) return true;
  }
  return false;
}

function insidePolygon(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const yi = pts[i + 1];
    const yj = pts[j + 1];
    if ((yi > y) !== (yj > y) && x < ((pts[j] - pts[i]) * (y - yi)) / (yj - yi) + pts[i]) inside = !inside;
  }
  return inside;
}

export function circleHitsSolids(solids, x, y, r) {
  return findNearest(solids, x, y, r) || pointInSolids(solids, x, y);
}

/** Roche ou bord du monde. */
export function isBlocked(solids, x, y, r, minY = r) {
  return x < r || x > solids.width - r || y < minY || y > solids.depth - r || circleHitsSolids(solids, x, y, r);
}

/** Vrai si le segment ne coupe aucune arête. */
export function hasLineOfSight(solids, ax, ay, bx, by) {
  const { edges, edgeCells, cols } = solids;
  const x0 = col(solids, Math.min(ax, bx));
  const x1 = col(solids, Math.max(ax, bx));
  const y0 = row(solids, Math.min(ay, by));
  const y1 = row(solids, Math.max(ay, by));
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const cell = edgeCells[cy * cols + cx];
      for (let i = 0; i < cell.length; i++) {
        const e = cell[i] * 4;
        if (segmentsCross(ax, ay, bx, by, edges[e], edges[e + 1], edges[e + 2], edges[e + 3])) return false;
      }
    }
  }
  return true;
}

function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
  const side = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  return side(ax, ay, bx, by, cx, cy) > 0 !== side(ax, ay, bx, by, dx, dy) > 0
    && side(cx, cy, dx, dy, ax, ay) > 0 !== side(cx, cy, dx, dy, bx, by) > 0;
}

/**
 * Déplace un corps {x, y, vx, vy} selon sa vitesse, en glissant sur les parois.
 * La composante de vitesse dirigée vers la paroi est annulée. Le contact le plus fort est dans solids.contact.
 */
export function moveCircle(solids, body, r, dt, minY = r) {
  const { contact } = solids;
  contact.hit = false;
  contact.impact = 0;
  const distance = Math.hypot(body.vx, body.vy) * dt;
  if (distance === 0) return contact;
  const n = Math.max(1, Math.ceil(distance / (r * 0.5)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const x = body.x;
    const y = body.y;
    body.x += body.vx * h;
    body.y += body.vy * h;
    if (!pushOut(solids, body, r, minY)) {
      // Coin trop serré pour converger : la position d'avant était bonne, on la garde.
      body.x = x;
      body.y = y;
      body.vx = body.vy = 0;
      break;
    }
  }
  return contact;
}

/** Repousse le corps hors de la roche et du bord ; faux si aucune position valable n'est trouvée. */
function pushOut(solids, body, r, minY) {
  const { nearest } = solids;
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    clampToWorld(solids, body, r, minY);
    if (!findNearest(solids, body.x, body.y, r)) return true;
    const d = Math.sqrt(nearest.d2);
    if (r - d < TOLERANCE && i > 0) return true;
    if (d < 1e-6) return false;
    const nx = (body.x - nearest.x) / d;
    const ny = (body.y - nearest.y) / d;
    body.x = nearest.x + nx * r;
    body.y = nearest.y + ny * r;
    touch(solids.contact, body, nx, ny);
  }
  clampToWorld(solids, body, r, minY);
  return !findNearest(solids, body.x, body.y, r - TOLERANCE);
}

function clampToWorld(solids, body, r, minY) {
  if (body.x < r) { body.x = r; touch(solids.contact, body, 1, 0); }
  if (body.x > solids.width - r) { body.x = solids.width - r; touch(solids.contact, body, -1, 0); }
  if (body.y > solids.depth - r) { body.y = solids.depth - r; touch(solids.contact, body, 0, -1); }
  if (body.y < minY) { body.y = minY; body.vy = Math.max(0, body.vy); }
}

function touch(contact, body, nx, ny) {
  const into = -(body.vx * nx + body.vy * ny);
  if (!contact.hit || into > contact.impact) {
    contact.nx = nx;
    contact.ny = ny;
    contact.impact = Math.max(0, into);
  }
  contact.hit = true;
  if (into > 0) {
    body.vx += nx * into;
    body.vy += ny * into;
  }
}

/** Position libre la plus proche de (x, y), en spirale ; écrit dans out. Sert à la création seulement. */
export function findFree(solids, x, y, r, out, minY = r) {
  out.x = x;
  out.y = y;
  for (let ring = 0; ring < 60; ring++) {
    const slots = ring === 0 ? 1 : 24;
    for (let i = 0; i < slots; i++) {
      // Départ vers le haut : l'eau libre est plus souvent au-dessus du sol.
      const a = -Math.PI / 2 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI * 2 / 24);
      const px = x + Math.cos(a) * ring * 10;
      const py = y + Math.sin(a) * ring * 10;
      if (isBlocked(solids, px, py, r, minY)) continue;
      out.x = px;
      out.y = py;
      return true;
    }
  }
  return false;
}

/** Distance d'un point à l'axe d'une capsule centrée en (cx, cy), d'orientation angle et de demi-longueur half. */
export function distanceToCapsule(px, py, cx, cy, angle, half) {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const t = Math.max(-half, Math.min(half, (px - cx) * ux + (py - cy) * uy));
  return Math.hypot(px - cx - ux * t, py - cy - uy * t);
}
