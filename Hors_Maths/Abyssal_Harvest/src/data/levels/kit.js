/**
 * Boîte à outils des niveaux : relief organique et pose d'objets au contact des surfaces.
 * Fonctions pures et déterministes : même graine, même niveau.
 */
import { createRng } from '../../core/rng.js';

/** Marge du relief hors du monde, pour qu'aucun bord ne soit visible. */
const OUT = 80;
/** Rayons utilisés pour écarter les objets des parois. */
const LOOT_LIFT = 20;
const MORAY_RADIUS = 20;

/* ------------------------------------------------------------------ Relief */

/** Longueur maximale d'une arête et nombre maximal de points d'un rocher. */
const GRAIN = { rock: 62, ground: 84 };
const ROCK_POINTS = 25;

/**
 * Ajoute des points sur les plus longues arêtes, en suivant une courbe de Catmull-Rom puis un léger bruit :
 * les contours s'arrondissent sans bouger les points d'auteur.
 */
function soften(points, seed, { step, amp, closed, limit = Infinity }) {
  const rng = createRng(seed);
  const out = points.map((p) => [...p]);
  const at = (i) => (closed ? out[(i + out.length) % out.length] : out[Math.min(out.length - 1, Math.max(0, i))]);
  while (out.length < limit) {
    let longest = step;
    let index = -1;
    for (let i = 0; i < out.length - (closed ? 0 : 1); i++) {
      const length = Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]);
      if (length > longest) { longest = length; index = i; }
    }
    if (index < 0) break;
    const [p, a, b, q] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    // Voisins ramenés à la longueur de l'arête : pas de boucle dans les angles serrés.
    const near = (from, to) => {
      const k = Math.min(1, longest / (Math.hypot(to[0] - from[0], to[1] - from[1]) || 1));
      return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
    };
    const [p1, q1] = [near(a, p), near(b, q)];
    const shift = rng.range(-amp, amp) * Math.min(1, longest / 140);
    out.splice(index + 1, 0, [0, 1].map((k) => {
      const normal = k === 0 ? -(b[1] - a[1]) / longest : (b[0] - a[0]) / longest;
      return Math.round((9 * (a[k] + b[k]) - p1[k] - q1[k]) / 16 + normal * shift);
    }));
  }
  return out;
}

/** Fond et murs d'un seul tenant : `line` va du haut du mur gauche au haut du mur droit. */
export function ground(world, line, seed) {
  const top = line[0][1];
  return {
    kind: 'ground',
    points: [
      ...soften(line, seed, { step: GRAIN.ground, amp: 12, closed: false }),
      [world.width + OUT, top], [world.width + OUT, world.depth + OUT],
      [-OUT, world.depth + OUT], [-OUT, top]
    ]
  };
}

/** Rocher fermé, 25 points au plus. */
export function rock(kind, points, seed) {
  return { kind, points: soften(points, seed, { step: GRAIN.rock, amp: 9, closed: true, limit: ROCK_POINTS }) };
}

/**
 * Bloc d'orgues basaltiques : colonnes accolées [largeur, sommet, base], arêtes vives et décalées.
 * Dessus et dessous sont en marches irrégulières, jamais lisses.
 */
export function columns(x, pipes, seed) {
  const rng = createRng(seed);
  const top = [];
  const bottom = [];
  let left = x;
  for (const [width, high, low] of pipes) {
    const lean = rng.range(4, 13) * (rng.chance(0.5) ? 1 : -1);
    top.push([left, high + lean], [left + width, high - lean]);
    bottom.push([left + rng.range(0, 6), low - lean], [left + width - rng.range(0, 6), low + lean]);
    left += width;
  }
  return { kind: 'basalt', points: [...top, ...bottom.reverse()].map(([px, py]) => [Math.round(px), Math.round(py)]) };
}

/**
 * Tôles d'épave. Chaque plaque est une ligne brisée locale (origine au centre du navire),
 * épaissie, puis tournée et posée dans le monde.
 */
export function hull(plates, { x, y, angle = 0, flip = false, thick = 24, seed = 1 }) {
  const rng = createRng(seed);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return plates.map((plate) => {
    const line = soften(plate, seed, { step: 125, amp: 0, closed: false });
    const up = [];
    const down = [];
    line.forEach(([px, py], i) => {
      const [ax, ay] = line[Math.max(0, i - 1)];
      const [bx, by] = line[Math.min(line.length - 1, i + 1)];
      const length = Math.hypot(bx - ax, by - ay);
      const nx = -(by - ay) / length;
      const ny = (bx - ax) / length;
      const half = thick / 2 + rng.range(-1.5, 2.5);
      up.push([px - nx * half, py - ny * half]);
      down.push([px + nx * half, py + ny * half]);
    });
    // Extrémités déchirées : une pointe décentrée de chaque côté.
    const tear = (from, to) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      return [to[0] + ((to[0] - from[0]) / length) * 9, to[1] + ((to[1] - from[1]) / length) * 9 + 3];
    };
    const n = line.length;
    const local = [...up, tear(line[n - 2], line[n - 1]), ...down.reverse(), tear(line[1], line[0])];
    return {
      kind: 'hull',
      points: local.map(([px, py]) => {
        const lx = flip ? -px : px;
        return [Math.round(x + lx * cos - py * sin), Math.round(y + lx * sin + py * cos)];
      })
    };
  });
}

/* ------------------------------------------------------------------ Requêtes géométriques */

function inPolygon(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export function insideSolid(solids, x, y) {
  return solids.some((solid) => inPolygon(solid.points, x, y));
}

/** Première paroi rencontrée depuis (x, y) dans la direction (dx, dy), un axe à la fois ; null si aucune. */
export function cast(solids, x, y, dx, dy) {
  let best = Infinity;
  for (const { points } of solids) {
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const ex = points[i][0] - points[j][0];
      const ey = points[i][1] - points[j][1];
      const det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-9) continue;
      const wx = points[j][0] - x;
      const wy = points[j][1] - y;
      const t = (wx * ey - wy * ex) / det;
      const u = (wx * dy - wy * dx) / det;
      if (t >= 0 && u >= 0 && u <= 1 && t < best) best = t;
    }
  }
  return best === Infinity ? null : [x + dx * best, y + dy * best];
}

/* ------------------------------------------------------------------ Pose des objets */

/** Cycle des palourdes : plus la perle est rare, plus la fenêtre est courte. */
const CLAM = {
  white: { period: 5.2, open: 2.8, warn: 0.75 },
  blue: { period: 5, open: 2.4, warn: 0.7 },
  gold: { period: 5.2, open: 2.1, warn: 0.65 },
  black: { period: 5.4, open: 1.9, warn: 0.6 },
  mythic: { period: 6.4, open: 2.2, warn: 0.7 }
};

/** Outils liés à un relief. Les `y` donnés sont des points d'eau libre : la pose se fait sur la surface en dessous. */
export function createKit(solids, seed) {
  const rng = createRng(seed);
  const floor = (x, y) => Math.round((cast(solids, x, y, 0, 1) ?? [x, y])[1]);
  const ceiling = (x, y) => Math.round((cast(solids, x, y, 0, -1) ?? [x, 0])[1]);
  const round2 = (v) => Math.round(v * 100) / 100;

  return {
    floor, ceiling,
    /** [x, y, rareté] posées au sol. */
    clams: (list) => list.map(([x, y, rarity]) => ({
      x, y: floor(x, y), rarity, itemId: `pearl_${rarity}`, ...CLAM[rarity],
      phase: round2(rng.range(0, CLAM[rarity].period))
    })),
    /** [x, y, rareté] libres, à la position exacte. */
    pearls: (list) => list.map(([x, y, rarity]) => ({ x, y, itemId: `pearl_${rarity}` })),
    chests: (list) => list.map(([x, y, loot]) => ({ x, y: floor(x, y), hold: CHEST_HOLD, loot })),
    relic: (x, y, itemId) => ({ x, y: floor(x, y) - LOOT_LIFT, itemId }),
    /** Poche d'air plaquée sous un plafond. */
    airPockets: (list) => list.map(([x, y, r, air]) => ({ x, y: Math.max(ceiling(x, y) + r + 6, r), r, air })),
    /** Mine flottante ; la chaîne descend jusqu'à la surface en dessous. */
    mines: (list) => list.map(([x, y]) => ({ x, y, chain: floor(x, y) - y })),
    vents: (list) => list.map(([x, y, w, h, period, active, phase = 0, push = 900]) => ({
      x, y: floor(x, y), w, h, period, warn: 1.1, active, phase, push
    })),
    /** Murène : (x, y) est un point libre devant le mur situé du côté `side` ; `reach` = extension. */
    moray(x, y, side, reach = 170, sight = 210) {
      const wall = cast(solids, x, y, side, 0) ?? [x, y];
      const den = Math.round(wall[0] - side * (MORAY_RADIUS + 6));
      return {
        kind: 'moray', x: den, y,
        path: [[den, y], [den - side * reach, y]], speed: 330, sight
      };
    },
    /** Patrouille : le premier point est la position de départ. */
    patrol: (kind, path, speed, sight) => ({ kind, x: path[0][0], y: path[0][1], path, speed, sight }),
    /** Rideau de kelp entre x0 et x1, plus haut au centre, coupé sous les plafonds. */
    forest(x0, x1, y, gap, min, max) {
      const stems = [];
      for (let x = x0; x <= x1; x += gap * rng.range(0.7, 1.35)) {
        const px = Math.round(x);
        if (insideSolid(solids, px, y)) continue;
        const foot = floor(px, y);
        const room = foot - Math.max(ceiling(px, foot - 8), 0) - 24;
        const bell = Math.sin((Math.PI * (x - x0 + gap)) / (x1 - x0 + 2 * gap));
        const h = Math.round(Math.min(room, (min + (max - min) * bell) * rng.range(0.82, 1.08)));
        if (h > 60) stems.push({ x: px, y: foot + 4, h, sway: round2(rng.range(8, 20)) });
      }
      return stems;
    },
    /**
     * Habille toutes les surfaces à peu près horizontales. `rules` : [{ kinds, on?, from?, to?, x0?, x1?, gap }],
     * la première règle applicable gagne. `keep` : points [x, y, r] à laisser dégagés.
     */
    scatter(rules, keep) {
      const decor = [];
      for (const { kind, points } of solids) {
        let area = 0;
        for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
          area += points[j][0] * points[i][1] - points[i][0] * points[j][1];
        }
        const turn = Math.sign(area);
        let wait = rng.range(10, 60);
        for (let i = 0; i < points.length; i++) {
          const [ax, ay] = points[i];
          const [bx, by] = points[(i + 1) % points.length];
          const length = Math.hypot(bx - ax, by - ay);
          // Normale extérieure vers le haut : la surface porte.
          if ((-(bx - ax) * turn) / length > -0.62) continue;
          for (let at = wait; ; at += wait) {
            if (at > length) { wait = at - length; break; }
            const x = Math.round(ax + ((bx - ax) * at) / length);
            const y = Math.round(ay + ((by - ay) * at) / length);
            const rule = rules.find((r) => (!r.on || r.on.includes(kind)) && y >= (r.from ?? 0) && y < (r.to ?? Infinity)
              && x >= (r.x0 ?? -Infinity) && x < (r.x1 ?? Infinity));
            wait = (rule?.gap ?? 90) * rng.range(0.6, 1.4);
            if (!rule || y < 20 || insideSolid(solids, x, y - 12)) continue;
            if (keep.some(([kx, ky, r]) => Math.hypot(kx - x, ky - y) < r)) continue;
            const small = rng.chance(0.3);
            decor.push({
              kind: rng.pick(rule.kinds), x, y: y + 3,
              scale: round2(small ? rng.range(0.55, 0.8) : rng.range(0.85, 1.35)),
              flip: rng.chance(0.5), layer: small ? 'front' : 'back'
            });
          }
        }
      }
      return decor;
    },
    /** Décor placé à la main : [kind, x, y, scale, layer?, flip?], posé au sol. */
    props: (list) => list.map(([kind, x, y, scale = 1, layer = 'back', flip = false]) => ({
      kind, x, y: floor(x, y) + 3, scale, flip, layer
    }))
  };
}

/** Maintien de la touche avant que le cadenas ne pose ses exercices (s). */
const CHEST_HOLD = 0.5;

/** Points à garder dégagés de décor : tout ce qui doit rester lisible. */
export function keepClear({ clams = [], chests = [], vents = [], relic }) {
  return [
    ...clams.map(({ x, y }) => [x, y, 46]),
    ...chests.map(({ x, y }) => [x, y, 50]),
    ...vents.map(({ x, y, w }) => [x, y, w * 0.7 + 14]),
    ...(relic ? [[relic.x, relic.y, 48]] : [])
  ];
}

/** Gèle un niveau en profondeur : les données sont partagées par tous les modules. */
export function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
