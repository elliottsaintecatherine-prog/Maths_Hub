/**
 * Contrôle des exercices : matrice, justesse, forme.
 * L'oracle recalcule chaque réponse sans utiliser le code des gabarits : il relit l'énoncé et `params`, puis évalue les
 * expressions, remplace dans les équations, cherche par essais ou mesure une figure en coordonnées.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { GRADES, THEMES, answerText, checkAnswer, createDeck, exerciseBank, generateExercise, templateNames } from '../src/data/questions/index.js';

const BIOMES = ['lagon', 'kelp', 'epaves', 'fosse', 'faille'];
const DRAWS = 300;
const COUPLES = GRADES.flatMap((grade) => THEMES[grade].map(({ id }) => ({ grade, theme: id })));
const EXPECTED = {
  '6e': ['entiers_decimaux', 'fractions_simples', 'proportionnalite', 'perimetres_aires', 'angles'],
  '5e': ['fractions_decimaux', 'symetrie_axiale', 'angles', 'distributivite', 'proportionnalite'],
  '4e': ['puissances', 'developpement_factorisation', 'equations_premier_degre', 'pythagore', 'thales', 'moyennes'],
  '3e': ['identites_remarquables', 'racines_carrees', 'equations_produit', 'trigonometrie', 'fonctions_lineaires', 'thales_reciproque']
};

/* ---------------------------------------------------------------- Évaluateur du balisage, indépendant du jeu */

/** Égalité à un milliardième près, en valeur relative : 10⁻¹⁰ et 10⁻¹² restent différents. */
const close = (a, b) => (Number.isFinite(a) && Number.isFinite(b) ? Math.abs(a - b) <= Math.max(1e-13, 1e-9 * Math.max(Math.abs(a), Math.abs(b))) : a === b);

/** Valeur d'une expression. `env` : valeurs des lettres et des longueurs (« AB »). Lève une erreur si ce n'est pas une expression. */
function value(source, env = {}) {
  const s = source.replaceAll('$', '');
  let i = 0;
  const skip = () => { while (s[i] === ' ' || s[i] === '\u00a0') i += 1; };
  const expect = (c) => { if (s[i] !== c) throw new SyntaxError(`« ${c} » attendu : ${source} (${i})`); i += 1; };
  const group = () => { expect('{'); const v = sum(); expect('}'); return v; };
  function atom() {
    skip();
    const digits = /^\d+(\u00a0\d{3}(?!\d))*(,\d+)?/.exec(s.slice(i));
    if (digits) { i += digits[0].length; return Number(digits[0].replaceAll('\u00a0', '').replace(',', '.')); }
    if (s.startsWith('\\frac', i)) { i += 5; const n = group(); return n / group(); }
    if (s.startsWith('\\sqrt', i)) { i += 5; return Math.sqrt(group()); }
    if (s[i] === '(') { i += 1; const v = sum(); expect(')'); return v; }
    const word = /^[A-Z]′?[A-Z]′?|^[a-z]/.exec(s.slice(i))?.[0];
    if (!(word in env)) throw new SyntaxError(`Expression inconnue : ${source} (${i})`);
    i += word.length;
    return env[word];
  }
  function power() { const base = atom(); if (s[i] !== '^') return base; i += 1; return base ** group(); }
  const starts = () => { skip(); return i < s.length && /[\d(\\a-zA-Z]/.test(s[i]); };
  function product() {
    let v = power();
    for (;;) {
      skip();
      if (s[i] === '×') { i += 1; v *= power(); } else if (s[i] === '÷') { i += 1; v /= power(); } else if (starts()) v *= power(); else return v;
    }
  }
  function sum() {
    skip();
    let v = 0;
    let sign = 1;
    if (s[i] === '−') { sign = -1; i += 1; }
    for (;;) {
      skip();
      if (s[i] === '−') { sign = -sign; i += 1; }
      v += sign * product();
      skip();
      if (s[i] !== '+' && s[i] !== '−') return v;
      sign = s[i] === '+' ? 1 : -1;
      i += 1;
    }
  }
  const v = sum();
  skip();
  if (i < s.length) throw new SyntaxError(`Reste non lu : ${source} (${i})`);
  return v;
}
/** Valeur d'un choix, unité retirée. */
const measure = (text, env) => value(text.replace(/(?:\u00a0(?:m²|cm²|dm²|m\/min|bars|perles|min|cm|kg|m|g|h|%|°C)|°)$/, ''), env);
/** Même fonction de la variable ? Comparaison en plusieurs points. */
const POINTS = [-3, -1.5, 0.5, 2, 5];
const same = (a, b, letter = 'x') => POINTS.every((x) => close(value(a, { [letter]: x }), typeof b === 'function' ? b(x) : value(b, { [letter]: x })));
const sides = (equation) => equation.split(' = ');
const gapOf = (equation, letter = 'x') => { const [l, r] = sides(equation); return (x) => value(l, { [letter]: x }) - value(r, { [letter]: x }); };
/** Racine d'une fonction affine, lue sur deux de ses valeurs. */
const affineRoot = (f) => -f(0) / (f(1) - f(0));
/** Racines d'un trinôme retrouvé à partir de trois de ses valeurs. */
function roots(f) {
  const c = f(0);
  const [a, b] = [(f(1) + f(-1)) / 2 - c, (f(1) - f(-1)) / 2];
  const delta = b * b - 4 * a * c;
  if (delta < -1e-9) return [];
  const r = Math.sqrt(Math.max(0, delta));
  return [...new Set([(-b - r) / (2 * a), (-b + r) / (2 * a)].map((x) => Number(x.toFixed(9)) || 0))].sort((x, y) => x - y);
}
const parseSet = (text) => (text === 'aucune solution' ? [] : text.replace(' seulement', '').split(' et ').map((x) => value(x)));
const sameSet = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-6);
/** Seul entier (ou multiple de `step`) qui vérifie une condition. */
function search(ok, { from = 0, to = 6000, step = 1 } = {}) {
  const found = [];
  for (let k = Math.round(from / step); k * step <= to; k++) if (ok(k * step)) found.push(Number((k * step).toFixed(6)));
  assert.equal(found.length, 1, `recherche : ${found.length} solutions`);
  return found[0];
}
const near = (a, b) => Math.abs(a - b) < 1e-7;
const add = (times, x) => { let s = 0; for (let i = 0; i < times; i++) s += x; return s; };

/* ---------------------------------------------------------------- Géométrie en coordonnées */

const D = Math.PI / 180;
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const dir = (deg, r = 1) => [r * Math.cos(deg * D), r * Math.sin(deg * D)];
const plus = (p, q, k = 1) => [p[0] + k * q[0], p[1] + k * q[1]];
const cross = (u, v) => u[0] * v[1] - u[1] * v[0];
const minus = (p, q) => [p[0] - q[0], p[1] - q[1]];
const angleAt = (o, p, q) => { const [u, v] = [minus(p, o), minus(q, o)]; return Math.atan2(Math.abs(cross(u, v)), u[0] * v[0] + u[1] * v[1]) / D; };
const area = (points) => Math.abs(points.reduce((s, p, i) => s + cross(p, points[(i + 1) % points.length]), 0)) / 2;
const perimeter = (points) => points.reduce((s, p, i) => s + dist(p, points[(i + 1) % points.length]), 0);
const mirror = ([x, y], m) => [2 * m - x, y];
/** Intersection de la droite (p, u) avec la droite (q, v). */
const meet = (p, u, q, v) => plus(p, u, cross(minus(q, p), v) / cross(u, v));
/** Triangle de côtés donnés : a = BC, b = AC, c = AB. */
const triangleFromSides = (a, b, c) => { const x = (b * b + c * c - a * a) / (2 * c); return [[0, 0], [c, 0], [x, Math.sqrt(b * b - x * x)]]; };
/** Toutes les longueurs entre points nommés : { AB: 3, BA: 3, … }. */
function lengths(points) {
  const out = {};
  for (const [a, p] of Object.entries(points)) for (const [b, q] of Object.entries(points)) if (a !== b) out[a + b] = dist(p, q);
  return out;
}
/** Triangle rectangle quelconque aux sommets nommés. */
const rightTriangle = (r, p, q, a = 3.7, b = 2.3) => ({ [r]: [0, 0], [p]: [a, 0], [q]: [0, b] });
/** Thalès : A = (0, 0), AM sur l'axe, MN de longueur mn ; C au croisement de (AN) et de la parallèle à (MN) passant par B. */
function thales(am, ab, mn = am * 0.8) {
  const [A, M, B, u] = [[0, 0], [am, 0], [ab, 0], dir(70)];
  const N = plus(M, u, mn);
  return { A, M, B, N, C: meet(A, N, B, u) };
}
const LETTERS = (names, { A, B, C, M, N }) => Object.fromEntries([A, B, C, M, N].map((p, i) => [names[i], p]));
/** Position de N sur une demi-droite pour que (MN) soit parallèle à (BC) : le produit en croix est affine en AN. */
function parallelAt(M, B, uN, C) {
  const f = (x) => cross(minus([uN[0] * x, uN[1] * x], M), minus(C(x), B));
  return affineRoot(f);
}
/** Nombre d'axes de symétrie d'un polygone : on essaie chaque droite passant par le centre et un sommet ou un milieu. */
function axes(points) {
  const c = points.reduce((s, p) => plus(s, p, 1 / points.length), [0, 0]);
  const stops = points.flatMap((p, i) => [p, plus(p, minus(points[(i + 1) % points.length], p), 0.5)]);
  const good = new Set();
  for (const s of stops) {
    const t = Math.atan2(s[1] - c[1], s[0] - c[0]);
    const flip = (p) => { const [x, y] = minus(p, c); return plus(c, [x * Math.cos(2 * t) + y * Math.sin(2 * t), x * Math.sin(2 * t) - y * Math.cos(2 * t)]); };
    if (points.every((p) => points.some((q) => dist(flip(p), q) < 1e-6))) good.add((((t / D) % 180 + 180) % 180).toFixed(3).replace('180.000', '0.000'));
  }
  return good.size;
}
const regular = (k) => Array.from({ length: k }, (_, i) => dir(90 + 360 * i / k));
const SHAPES = {
  carre: [[0, 0], [2, 0], [2, 2], [0, 2]], rectangle: [[0, 0], [5, 0], [5, 2], [0, 2]], losange: [[-3, 0], [0, 1], [3, 0], [0, -1]], equilateral: regular(3),
  isocele: [[-1, 0], [1, 0], [0, 4]], parallelogramme: [[0, 0], [5, 0], [7, 2], [2, 2]], hexagone: regular(6), pentagone: regular(5), trapeze: [[-3, 0], [3, 0], [1, 2], [-1, 2]]
};

/* ---------------------------------------------------------------- Oracles : (params, exercice) → nombre attendu, ou test d'un choix */

const expression = (e) => /^(?:Calcule astucieusement|Calcule|Développe et réduis|Développe|Factorise|Réduis l’expression) (.+)\.$/.exec(e.statement)[1];
const calculate = (_, e) => value(expression(e));
const equivalent = (_, e) => { const letter = /\$(.)\$/.exec(e.statement)[1]; return (text) => same(text, expression(e), letter); };
const proportional = ({ x, y, x2 }) => search((z) => near(z * x, y * x2), { step: 0.5 });
const solutionSet = (_, e) => { const wanted = roots(gapOf(/équation (.+)\u00a0\?$/.exec(e.statement)[1])); return (text) => sameSet(parseSet(text), wanted); };
const range = (k) => Array.from({ length: k }, (_, i) => i);

const ORACLES = {
  /* 6e */
  dec_profondeur: ({ a, b, sens }) => (Math.round(a * 100) + sens * Math.round(b * 100)) / 100,
  dec_comparer: ({ a, b, c, d, cherche }) => Math[cherche](...[a, b, c, d].map((x) => Math.round(x * 1000))) / 1000,
  dec_puissance10: calculate,
  dec_masse: ({ kg, k }) => add(k, Math.round(kg * 1000)) / 1000,
  dec_rang: ({ x, rang }) => Math.floor(Math.round(x * 1000) / { dizaines: 10000, unités: 1000, dixièmes: 100, centièmes: 10, millièmes: 1 }[rang]) % 10,
  frac_quantite: ({ a, d, total }) => search((q) => q * d === a * total),
  frac_egale: ({ a, d }) => a / d,
  frac_decimal: ({ a, d, sens }, e) => (sens === 'fraction' ? value(/égale à (.+)\u00a0\?/.exec(e.statement)[1]) : a / d),
  frac_somme: ({ a, b, d }) => (a + b) / d,
  frac_barre: (_, { figure }) => figure.filled / figure.parts,
  prop_multiple: proportional, prop_unite: proportional, prop_carte: proportional, prop_quatrieme: proportional,
  prop_meme_prix: ({ x, y }) => (text) => { const [q, total] = text.match(/\d+/g).map(Number); return total * x === y * q; },
  prop_vitesse: ({ t, d, t2 }) => search((z) => z * t === d * t2),
  rect_aire_perimetre: ({ l, w, cherche }) => (cherche === 'aire' ? area : perimeter)([[0, 0], [l, 0], [l, w], [0, w]]),
  rect_cote: ({ cas, valeur, l }) => search((w) => near(cas === 'aire' ? area([[0, 0], [l, 0], [l, w], [0, w]]) : perimeter([[0, 0], [l ?? w, 0], [l ?? w, w], [0, w]]), valeur), { from: 1 }),
  triangle_aire: ({ a, b }) => area([[0, 0], [a, 0], [0, b]]),
  equerre_aire: ({ W, H, w, h }) => area([[0, 0], [W, 0], [W, H - h], [W - w, H - h], [W - w, H], [0, H]]),
  equerre_perimetre: ({ W, H, w, h }) => perimeter([[0, 0], [W, 0], [W, H - h], [W - w, H - h], [W - w, H], [0, H]]),
  angle_nature: ({ deg }) => {
    const [x, y] = dir(deg);
    const nature = Math.abs(y) < 1e-9 ? 'plat' : Math.abs(x) < 1e-9 ? 'droit' : x > 0 ? 'aigu' : 'obtus';
    return (text) => text === `un angle ${nature}`;
  },
  angle_difference: ({ total, part }) => angleAt([0, 0], dir(part), dir(total)),
  angle_rapporteur: (_, { figure }) => (figure.side === 'right' ? angleAt([0, 0], [1, 0], dir(figure.deg)) : angleAt([0, 0], [-1, 0], dir(180 - figure.deg))),
  angle_partage: ({ total, k }) => search((z) => add(k, z) === total, { step: 0.5 }),
  angle_boussole: ({ depart, t1, t2 }) => {
    const names = { 'le nord': 90, 'l\'est': 0, 'le sud': 270, 'l\'ouest': 180 };
    let heading = names[depart];
    for (const turn of [t1, t2]) heading += Number(/\d+/.exec(turn)[0]) * (turn.includes('gauche') ? 1 : -1);
    return (text) => dist(dir(names[text.replace('’', '\'')]), dir(heading)) < 1e-6;
  },

  /* 5e */
  frac_somme_multiple: calculate, dec_produit: calculate, calc_priorites: calculate, dist_astuce: calculate,
  frac_reste: ({ a, d, b, D: big }) => 1 - a / d - b / big,
  frac_comparer: ({ cherche }, e) => Math[cherche](...e.statement.match(/\\frac\{\d+\}\{\d+\}/g).map((f) => value(f))),
  sym_grille: ({ axe, axis, points, M }, { figure }) => {
    const at = Object.fromEntries(points.split(' ').map((p) => p.split(',')).map(([n, x, y]) => [n, [Number(x), Number(y)]]));
    for (const p of figure.points) assert.deepEqual([p.x, p.y], at[p.name]);
    assert.deepEqual([figure.axis, figure.at], [axe, axis]);
    const [x, y] = at[M];
    const image = axe === 'v' ? [2 * axis - x, y] : [x, 2 * axis - y];
    return (text) => dist(at[text], image) === 0;
  },
  sym_conservation: ({ cas, a, b, c }) => {
    if (cas === 'perimetre') return perimeter(triangleFromSides(b, c, a).map((p) => mirror(p, 11)));
    const [A, B] = [[0, 0], [5, 0]];
    const C = meet(A, dir(a), B, dir(180 - b));
    const [A2, B2, C2] = [A, B, C].map((p) => mirror(p, 11));
    return angleAt(B2, A2, C2);
  },
  sym_distance: ({ donnee, cherche }) => (cherche === 'segment' ? dist([-donnee, 3], mirror([-donnee, 3], 0)) : search((z) => near(dist([-z, 0], mirror([-z, 0], 0)), donnee), { step: 0.5 })),
  sym_axes: ({ shape }) => (text) => (text === 'aucun' ? 0 : Number(text)) === axes(SHAPES[shape]),
  sym_coordonnees: ({ x, y, axe }) => (text) => {
    const [a, b] = text.slice(1, -1).split(/\s?;\s/).map((v) => value(v));
    // Le milieu est sur l'axe, et le segment lui est perpendiculaire.
    return axe === 'ordonnees' ? (x + a === 0 && y === b) : (y + b === 0 && x === a);
  },
  angle_complement: ({ a, type }) => search((z) => z + a === { complementaires: 90, supplementaires: 180 }[type], { to: 360 }),
  angle_triangle: ({ a, b }) => { const [A, B] = [[0, 0], [5, 0]]; const C = meet(A, dir(a), B, dir(180 - b)); return angleAt(C, A, B); },
  angle_isocele: ({ donne, cherche }) => {
    if (cherche === 'base') { const [B, C] = [dir(90 - donne / 2), dir(90 + donne / 2)]; return angleAt(B, [0, 0], C); }
    const A = meet([0, 0], dir(donne), [4, 0], dir(180 - donne));
    return angleAt(A, [0, 0], [4, 0]);
  },
  angle_paralleles: ({ a, pos }, { figure }) => {
    assert.deepEqual([figure.deg, figure.pos], [a, pos]);
    const [up, down] = [dir(a), dir(180 + a)];
    const O = [0, 0];
    return { alternes: angleAt(O, [-1, 0], down), correspondants: angleAt(O, [1, 0], up), interieurs: angleAt(O, [1, 0], down) }[pos];
  },
  angle_relation: ({ S, k, ecart }) => search((z) => (k ? add(k, z) : z + ecart) + z === S, { to: 180, from: 1, step: 0.5 }),
  dist_developper: equivalent, dist_reduire: equivalent,
  dist_mental: ({ k, x }) => add(k, x),
  dist_expression: ({ k, b, lettre }) => (text) => same(text, (x) => range(k).reduce((s) => s + x + b, 0), lettre),
  prop_pourcentage: ({ t, total }) => search((q) => q * 100 === t * total),
  prop_echelle: ({ d, E }) => add(d, E) / 100,
  prop_ratio: ({ a, b, total, qui }) => { const first = search((z) => z * b === (total - z) * a, { to: total }); return qui === 1 ? first : total - first; },
  prop_taux: ({ part, total }) => search((t) => t * total === part * 100, { to: 100 }),

  /* 4e */
  puis_regle: ({ expr }) => value(expr), puis_dix: ({ expr }) => value(expr), puis_negatif: ({ expr }) => value(expr),
  puis_scientifique: ({ x }) => (text) => { const [m] = text.split(' × '); return close(value(text), x) && value(m) >= 1 && value(m) < 10; },
  puis_colonie: ({ base, k, depart }) => range(k).reduce((s) => add(base, s), depart),
  dev_signe: equivalent, dev_double: equivalent, fact_commun: equivalent, ident_carre: equivalent, ident_conjugues: equivalent, ident_factoriser: equivalent,
  dev_ligne_fausse: ({ expr, l1, l2, l3 }) => {
    const wrong = [l1, l2, l3].findIndex((l, i) => !same(l, [expr, l1, l2][i]));
    return (text) => text === (wrong < 0 ? 'Aucune erreur' : `Ligne ${wrong + 1}`);
  },
  dev_aire: ({ k, a, b }) => (text) => [1, 2.5, 4].every((x) => close(value(text, { x }), area([[0, 0], [a * x + b, 0], [a * x + b, k], [0, k]]))),
  eq_simple: (_, e) => affineRoot(gapOf(/équation (.+?)\. /.exec(e.statement)[1])),
  eq_deux_membres: (_, e) => affineRoot(gapOf(/équation (.+)\u00a0\?/.exec(e.statement)[1])),
  eq_probleme: ({ k, b, total, cas }) => search((x) => (cas === 'achat' ? add(k, x) + b === total : total - add(k, x) === b), { to: 200 }),
  eq_choisir: ({ x }) => (text) => Math.abs(gapOf(text)(x)) < 1e-9,
  eq_traduire: ({ k, b, total }) => { const x = search((p) => add(k, p) + b === total, { to: 100 }); return (text) => Math.abs(gapOf(text)(x)) < 1e-9; },
  pyth_hypotenuse: ({ p, q }) => dist([p, 0], [0, q]),
  pyth_cable: ({ sol, haut, cable }) => (haut ? dist([sol, 0], [0, haut]) : search((y) => near(dist([sol, 0], [0, y]), cable), { to: 100, step: 0.5 })),
  pyth_egalite: ({ droit, p, q }) => { const env = lengths(rightTriangle(droit, p, q)); return (text) => { const [l, r] = sides(text); return close(value(l, env), value(r, env)); }; },
  pyth_reciproque: (params) => {
    const names = [...new Set(Object.keys(params).join(''))];
    const len = (a, b) => params[a + b] ?? params[b + a];
    const points = triangleFromSides(len(names[1], names[2]), len(names[0], names[2]), len(names[0], names[1]));
    const right = names.find((_, i) => near(angleAt(points[i], points[(i + 1) % 3], points[(i + 2) % 3]), 90));
    return (text) => text === (right ? `Oui, en ${right}` : 'Non, il n’est pas rectangle');
  },
  pyth_carre: ({ a, b, cherche }) => (cherche === 'hypotenuse' ? dist([a, 0], [0, b]) ** 2 : search((s) => near(Math.hypot(a, Math.sqrt(s)), b), { to: 200 })),
  thales_longueur: ({ am, ab, donne, cherche }) => {
    if (cherche === 'BC') { const t = thales(am, ab, donne); return dist(t.B, t.C); }
    return search((mn) => { const t = thales(am, ab, mn); return near(dist(t.B, t.C), donne); }, { from: 1, to: 60 });
  },
  thales_egalite: ({ noms }) => { const env = lengths(LETTERS(noms, thales(2, 5, 3))); return (text) => { const v = sides(text).map((f) => value(f, env)); return v.every((x) => close(x, v[0])); }; },
  thales_ombre: ({ am, ab, mn }) => { const [A, N] = [[0, 0], [am, mn]]; return meet(A, N, [ab, 0], [0, 1])[1]; },
  thales_morceaux: ({ am, mb, mn }) => { const t = thales(am, am + mb, mn); return dist(t.B, t.C); },
  thales_perimetre: ({ am, ab, p }) => {
    // Un triangle AMN de périmètre p : N est cherché sur une ellipse, ici isocèle en N.
    const s = (p - am) / 2;
    const N = [am / 2, Math.sqrt(s * s - am * am / 4)];
    return perimeter([[0, 0], [ab, 0], meet([0, 0], N, [ab, 0], minus(N, [am, 0]))]);
  },
  moy_simple: (_, e) => { const v = e.statement.split(':')[1].split('.')[0].split(';').map((x) => Number(/\d+/.exec(x)[0])); return v[0] + v.reduce((s, x) => s + (x - v[0]), 0) / v.length; },
  moy_ponderee: ({ n1, g1, n2, g2 }) => { const v = [...range(n1).map(() => g1), ...range(n2).map(() => g2)]; return v.reduce((s, x) => s + x, 0) / v.length; },
  moy_manquante: ({ M, count, x1, x2, x3 }) => search((x) => [x1, x2, x3 ?? 0, x].reduce((s, v) => s + v, 0) === M * count, { to: 200 }),
  moy_ajout: ({ count, M, x }) => [...range(count).map(() => M), x].reduce((s, v) => s + v, 0) / (count + 1),
  moy_decalage: ({ count, M, d, sens }) => { const v = range(count).map((i) => M + i - (count - 1) / 2 + sens * d); return v.reduce((s, x) => s + x, 0) / count; },

  /* 3e */
  ident_calcul: ({ p, q }) => add(p, q),
  ident_trou: (_, e) => {
    const [l, r] = sides(/: (.+)\.$/.exec(e.statement)[1]);
    const k = POINTS.map((x) => affineRoot((t) => value(r, { x, k: t }) - value(l, { x })));
    assert.ok(k.every((v) => near(v, k[0])));
    return Math.round(k[0] * 1e6) / 1e6;
  },
  rac_somme: calculate, rac_produit: calculate,
  rac_simplifier: ({ x }) => (text) => {
    const b = Number(/\\sqrt\{(\d+)\}$/.exec(text)?.[1] ?? 1);
    return close(value(text), Math.sqrt(x)) && [2, 3, 5, 7].every((p) => b % (p * p));
  },
  rac_encadrer: ({ x }) => (text) => { const [a, b] = text.match(/\d+/g).map(Number); return b === a + 1 && a * a < x && x < b * b; },
  rac_carre: ({ aire, cherche }) => { const c = search((s) => s * s === aire, { from: 1, to: 100 }); return cherche === 'cote' ? c : perimeter([[0, 0], [c, 0], [c, c], [0, c]]); },
  prod_solutions: solutionSet, prod_coefficient: solutionSet, prod_carre: solutionSet, prod_factoriser: solutionSet,
  prod_inverse: ({ p, q }) => (text) => sameSet(roots(gapOf(text)), [p, q].sort((a, b) => a - b)),
  prod_retour: (_, e) => { const f = /profondeur est (.+) mètres/.exec(e.statement)[1]; return roots((t) => value(f, { t })).find((t) => t > 0); },
  trig_rapport: ({ droit, sommet, autre, f }) => {
    const t = rightTriangle(droit, sommet, autre);
    const wanted = Math[f](angleAt(t[sommet], t[droit], t[autre]) * D);
    return (text) => close(value(text, lengths(t)), wanted);
  },
  trig_choisir: ({ droit, sommet, autre, connu, cherche }) => {
    const t = rightTriangle(droit, sommet, autre);
    const [env, deg] = [lengths(t), angleAt(t[sommet], t[droit], t[autre])];
    return (text) => {
      const f = { 'le cosinus': 'cos', 'le sinus': 'sin', 'la tangente': 'tan' }[text];
      const k = f && Math[f](deg * D);
      return Boolean(f) && (close(env[connu] * k, env[cherche]) || close(env[connu] / k, env[cherche]));
    };
  },
  trig_longueur: ({ f, deg, k, L }) => { assert.ok(Math.abs(Math[f](deg * D) - k) <= 0.05, 'valeur trigonométrique fausse'); return L * k; },
  trig_cable: ({ deg, L, sin, cos, cherche }) => {
    assert.ok(Math.abs(Math.sin(deg * D) - sin) < 0.005 && Math.abs(Math.cos(deg * D) - cos) < 0.005, 'valeur trigonométrique fausse');
    return cherche === 'hauteur' ? L * sin : L * cos;
  },
  trig_valeur: ({ a, b, f }) => Math[f](angleAt([a, 0], [0, 0], [0, b]) * D),
  trig_angle: ({ f, petit, connu }) => { const deg = { cos: Math.acos, sin: Math.asin, tan: Math.atan }[f](petit / connu) / D; return (text) => Math.abs(Number.parseFloat(text) - deg) < 1; },
  lin_image: ({ x }, e) => value(/= (.+?)\. Quelle/.exec(e.statement)[1], { x }),
  lin_antecedent: ({ y }, e) => { const f = /avec f\(\$x\$\) = (.+?)\. /.exec(e.statement)[1]; return affineRoot((x) => value(f, { x }) - y); },
  lin_coefficient: ({ x, y }) => affineRoot((a) => a * x - y),
  lin_graphique: ({ x, y }, { figure }) => { assert.deepEqual([figure.x, figure.y], [x, y]); return affineRoot((a) => a * x - y); },
  lin_pourcentage: ({ t, sens }) => (text) => { const f = sides(text)[1]; return [100, 40, 250].every((x) => close(value(f, { x }), x + sens * t * x / 100)); },
  recip_conclure: ({ am, ab, an, ac }) => {
    const u = dir(50);
    const parallel = Math.abs(cross(minus(plus([0, 0], u, an), [am, 0]), minus(plus([0, 0], u, ac), [ab, 0]))) < 1e-9;
    return (text) => text === (parallel ? 'Oui, les deux quotients sont égaux' : 'Non, les deux quotients sont différents');
  },
  recip_longueur: ({ am, ab, ac }) => parallelAt([am, 0], [ab, 0], dir(50), () => dir(50, ac)),
  recip_papillon: ({ oa, ob, oc }) => {
    const [A, B, C] = [[oa, 0], dir(50, ob), [-oc, 0]];
    return affineRoot((x) => cross(minus(B, A), minus(dir(230, x), C)));
  },
  recip_egalite: ({ noms }) => {
    const good = lengths(LETTERS(noms, thales(2, 5, 3)));
    const t = thales(2, 5, 3);
    const bad = lengths(LETTERS(noms, { ...t, N: plus(t.A, minus(t.C, t.A), 0.7) }));
    const holds = (text, env) => { const [l, r] = sides(text); return close(value(l, env), value(r, env)); };
    return (text) => holds(text, good) && !holds(text, bad);
  },
  recip_morceaux: ({ am, mb, an }) => affineRoot((x) => cross(minus(dir(50, an), [am, 0]), minus(dir(50, an + x), [am + mb, 0])))
};

/** Valeurs lues sur la figure, ou présentes dans l'énoncé sous une autre forme. */
const UNSEEN = {
  frac_barre: ['a', 'd'], frac_decimal: ['a', 'd'], angle_rapporteur: ['deg'], angle_partage: ['total', 'k'], sym_grille: ['axis'], angle_relation: ['S'],
  puis_regle: ['base', 'm', 'k'], puis_negatif: ['base', 'k'], puis_colonie: ['base', 'depart'], dev_signe: ['k', 'a', 'b'], dev_double: ['a', 'b'], dist_developper: ['a', 'b'],
  dev_aire: ['a'], eq_simple: ['b', 'c'], eq_deux_membres: ['a', 'b', 'c', 'd'], moy_decalage: ['sens'], dec_profondeur: ['sens'], prop_ratio: ['qui'], lin_pourcentage: ['sens'],
  ident_carre: ['a', 'b'], ident_conjugues: ['a', 'b'], ident_trou: ['a', 'b'], prod_retour: ['m'], lin_graphique: ['x', 'y'], trig_valeur: []
};
const french = (x) => { const [whole, part] = String(Math.abs(x)).split('.'); return (x < 0 ? '−' : '') + whole.replace(/\B(?=(\d{3})+$)/g, '\u00a0') + (part ? `,${part}` : ''); };
const shows = (text, x) => new RegExp(`(?<![\\d,])${french(x)}(?![\\d]|,\\d)`).test(text);

/** Toutes les épreuves, tirées une fois : `DRAWS` par gabarit. */
const SAMPLES = COUPLES.flatMap(({ grade, theme }) => templateNames(grade, theme).map((template) => ({
  name: `${grade} ${theme} ${template}`, template,
  list: Array.from({ length: DRAWS }, (_, i) => generateExercise({ grade, theme, template, biome: BIOMES[i % 5], seed: `test${i}` }))
})));
const ALL = SAMPLES.flatMap(({ list }) => list);
const about = (e) => `${e.template} ${e.id}\n${e.statement}\n${e.choices?.join(' | ') ?? e.answer}`;

/* ---------------------------------------------------------------- 1. Matrice */

test('les 22 thèmes du contrat, 3 à 6 gabarits chacun', () => {
  assert.deepEqual(Object.fromEntries(GRADES.map((g) => [g, THEMES[g].map((t) => t.id)])), EXPECTED);
  for (const { grade, theme } of COUPLES) assert.ok(templateNames(grade, theme).length >= 3 && templateNames(grade, theme).length <= 6, theme);
});

test('au moins 100 énoncés distincts par biome et par thème, avec des contextes propres au biome', () => {
  for (const { grade, theme } of COUPLES) {
    const banks = BIOMES.map((biome) => exerciseBank({ grade, theme, biome, count: 100, seed: 7 }).map((e) => e.statement));
    for (const bank of banks) assert.equal(new Set(bank).size, 100);
    banks.forEach((bank, i) => {
      const others = new Set(banks.filter((_, j) => j !== i).flat());
      assert.ok(bank.filter((s) => !others.has(s)).length >= 15, `${grade} ${theme} ${BIOMES[i]} : trop peu d'énoncés propres au biome`);
    });
  }
});

test('même graine, même exercice', () => {
  for (const { grade, theme } of COUPLES) for (const biome of BIOMES) {
    const draw = (seed) => generateExercise({ grade, theme, biome, seed });
    assert.deepEqual(draw(42), draw(42));
    assert.ok(new Set(Array.from({ length: 12 }, (_, i) => draw(i).statement)).size > 6);
    assert.deepEqual(exerciseBank({ grade, theme, biome }), exerciseBank({ grade, theme, biome }));
  }
});

test('le paquet alterne les thèmes et ne répète aucun énoncé', () => {
  for (const grade of GRADES) for (const biome of BIOMES) {
    const [deck, twin] = [createDeck({ grade, biome, seed: 3 }), createDeck({ grade, biome, seed: 3 })];
    const list = Array.from({ length: 120 }, () => deck.next());
    assert.equal(new Set(list.map((e) => e.statement)).size, 120);
    assert.equal(new Set(list.map((e) => e.id)).size, 120);
    list.forEach((e, i) => assert.ok(!i || e.theme !== list[i - 1].theme));
    assert.equal(new Set(list.slice(0, THEMES[grade].length).map((e) => e.theme)).size, THEMES[grade].length);
    assert.deepEqual(list.slice(0, 10), Array.from({ length: 10 }, () => twin.next()));
  }
});

/* ---------------------------------------------------------------- 2. Justesse */

test('chaque gabarit a son oracle, et un seul', () => {
  assert.deepEqual(SAMPLES.map((s) => s.template).sort(), Object.keys(ORACLES).sort());
});

for (const { name, template, list } of SAMPLES) {
  test(`oracle : ${name}`, () => {
    for (const e of list) {
      assert.ok(ORACLES[template], 'gabarit sans oracle');
      const wanted = ORACLES[template](e.params, e);
      if (e.kind === 'number') {
        assert.ok(Math.abs(e.answer - wanted) < 1e-6, `${about(e)}\nattendu ${wanted}`);
        continue;
      }
      const right = typeof wanted === 'function' ? wanted : (text) => { const v = measure(text); assert.ok(!Number.isNaN(v), text); return close(Number(v.toPrecision(11)), Number(wanted.toPrecision(11))); };
      assert.deepEqual(e.choices.map((c) => right(c)), e.choices.map((_, i) => i === e.answer), about(e));
    }
  });
}

test('les données de `params` sont bien celles de l\'énoncé', () => {
  for (const e of ALL) for (const [key, x] of Object.entries(e.params)) {
    if (UNSEEN[e.template]?.includes(key)) continue;
    if (typeof x === 'number') assert.ok(shows(e.statement, x), `${key} = ${x} absent : ${about(e)}`);
    else if (/^(expr|l\d)$/.test(key)) assert.ok(e.statement.includes(x), `${key} absent : ${about(e)}`);
  }
});

test('les égalités écrites dans les explications et les conseils sont vraies', () => {
  let checked = 0;
  for (const e of ALL) for (const text of [...e.explanation, ...(e.mistakes ?? [])]) {
    for (const { 0: run, index } of text.matchAll(/(?:\\(?:frac|sqrt)|[\d{}()^+−×÷=\u00a0 ]|,(?=\d))+/g)) {
      // Un calcul qui touche une lettre (« 4x − 10 = 6 ») n'est pas une égalité numérique.
      if (/^ ?[+−×÷=^] /.test(run) || /^[$\p{L}°]/u.test(text.slice(index + run.length)) && !/[\u00a0 ]$/.test(run)) continue;
      const parts = run.trim().split(' = ').map((p) => p.trim());
      if (run[0] === '(' && /\p{L}$/u.test(text.slice(0, index))) parts.shift(); // « f(8) = … »
      if (parts.length < 2) continue;
      let v;
      // Un bout de phrase ou une formule littérale n'est pas une égalité numérique.
      try { v = parts.map((p) => value(p)); } catch { continue; }
      assert.ok(v.every((x) => close(x, v[0])), `« ${run} » dans « ${text} »\n${about(e)}`);
      checked += 1;
    }
  }
  assert.ok(checked > ALL.length / 2, `seulement ${checked} égalités relues`);
});

/* ---------------------------------------------------------------- 3. Forme */

const balanced = (text) => {
  let depth = 0;
  for (const c of text) { if (c === '{') depth += 1; if (c === '}') depth -= 1; if (depth < 0) return false; }
  return depth === 0 && text.split('$').length % 2 === 1 && !/\\(?!(?:frac\{[^]*?\}\{|sqrt\{|angle\{))/.test(text) && !/\^(?!\{)/.test(text);
};
/** Texte tel que l'élève le lit. */
const textsOf = (e) => [e.statement, ...(e.choices ?? []), ...e.explanation, ...(e.mistakes ?? [])];

test('structure de chaque exercice', () => {
  for (const e of ALL) {
    const info = about(e);
    assert.ok(e.id && e.grade && e.theme && e.template && BIOMES.includes(e.biome), info);
    assert.ok(e.statement.length <= 220, `${e.statement.length} caractères : ${info}`);
    assert.ok(e.explanation.length >= 1 && e.explanation.length <= 4, info);
    assert.ok(e.explanation.every((s) => s.length > 5 && s.length <= 190), `${info}\n${e.explanation.find((s) => s.length > 190)}`);
    assert.ok(e.explanation.join(' ').includes(answerText(e)), `réponse absente de l'explication : ${info}\n${e.explanation.join('\n')}`);
    assert.ok(Object.values(e.params).every((v) => typeof v === 'string' || Number.isFinite(v)), info);
    if (e.kind === 'choice') {
      assert.equal(new Set(e.choices).size, 4, info);
      assert.ok(Number.isInteger(e.answer) && e.answer >= 0 && e.answer < 4, info);
      assert.equal(e.mistakes.length, 4);
      e.mistakes.forEach((m, i) => assert.equal(m === '', i === e.answer, info));
      assert.ok(e.choices.every((c) => c.length <= 90) && e.mistakes.every((m) => m.length <= 190), info);
    } else {
      assert.equal(e.kind, 'number');
      assert.ok(Number.isFinite(e.answer) && !Object.is(e.answer, -0), info);
      assert.ok(french(e.answer).length <= 7, `long à taper : ${info}`);
    }
  }
});

test('langue et typographie', () => {
  const FORBIDDEN = [
    [/NaN|undefined|null|Infinity|\[object/, 'valeur perdue'], [/−0(?![\d,])/, 'moins zéro'], [/\u202f|\u2009/, 'espace fine'], [/[\u2013\u2014]/, 'tiret'], [/'|"/, 'guillemet droit'],
    [/ {2}| [?:;!»%]|« | $|^ /, 'espace'], [/(?<=[ (])-\d|\d-\d/, 'trait d\'union au lieu du signe moins'], [/\d\.\d/, 'point décimal'],
    [/(?<![\d,\u00a0])[01](?:,\d+)?\u00a0(?!fois|perles par)\p{L}{2,}s\b/u, 'pluriel après 1'], [/(?<![\d,])[2-9]\u00a0(?:perle|litre|carreau|heure|jour|zéro)\b/, 'singulier après 2'],
    [/(?<!\p{L})(?:[DdLlNnSsJjTt]e|[Ll]a|[Qq]ue|jusque) (?:[aeiouéèêîô]|heure|hippo)/u, 'élision'], [/(?<!\p{L})(?:de les?|à les?)(?!\p{L}| \p{L}+[eoi]?re?(?!\p{L}))/u, 'contraction'],
    [/(?<!\p{L})(?:vous|votre|vos|(?!assez|chez)\p{L}{2,}ez)(?!\p{L})/iu, 'vouvoiement'], [/\+ −|− −|\+ \+/, 'signes accolés']
  ];
  for (const e of ALL) for (const text of textsOf(e)) {
    assert.ok(balanced(text), `balisage : ${text}`);
    for (const [pattern, what] of FORBIDDEN) assert.ok(!pattern.test(text), `${what} : « ${text} »\n${about(e)}`);
    if (text.length > 30 && text !== e.choices?.[e.answer] && !e.choices?.includes(text)) assert.match(text, /[.?]$/, text);
  }
});

test('la bonne réponse est aussi souvent en A qu\'en B, C ou D', () => {
  const choices = ALL.filter((e) => e.kind === 'choice');
  assert.ok(choices.length / ALL.length > 0.5, 'les QCM doivent être majoritaires');
  const share = (list, i) => list.filter((e) => e.answer === i).length / list.length;
  for (const i of [0, 1, 2, 3]) assert.ok(Math.abs(share(choices, i) - 0.25) < 0.015, `position ${i} : ${share(choices, i)}`);
  for (const { name, list } of SAMPLES) if (list[0].kind === 'choice') for (const i of [0, 1, 2, 3]) assert.ok(Math.abs(share(list, i) - 0.25) < 0.11, `${name}, position ${i}`);
});

/* ---------------------------------------------------------------- Saisie */

test('checkAnswer', () => {
  const number = (answer) => ({ kind: 'number', answer });
  for (const text of ['3,5', '3.5', ' 3,5 ', '3,50', '+3,5', 3.5]) assert.equal(checkAnswer(number(3.5), text), true, String(text));
  for (const text of ['1200', '1 200', '1\u00a0200', '1\u202f200', '1200,0']) assert.equal(checkAnswer(number(1200), text), true, text);
  for (const text of ['-4', '−4', '− 4']) assert.equal(checkAnswer(number(-4), text), true, text);
  for (const text of ['', ' ', null, undefined, 'douze', '3,5 m', '3,,5', '3,5,0', '-', ',', '7/2', '1e3', NaN]) assert.equal(checkAnswer(number(3.5), text), false, String(text));
  assert.equal(checkAnswer(number(0), ''), false);
  assert.equal(checkAnswer(number(0.1 + 0.2), '0,3'), true);
  assert.equal(checkAnswer(number(3.5), '3,51'), false);
  const choice = { kind: 'choice', answer: 2, choices: ['a', 'b', 'c', 'd'] };
  assert.deepEqual([0, 1, 2, 3, null, undefined, '', 'c'].map((g) => checkAnswer(choice, g)), [false, false, true, false, false, false, false, false]);
  for (const e of ALL) assert.equal(checkAnswer(e, e.kind === 'choice' ? e.answer : french(e.answer)), true, about(e));
  assert.equal(answerText({ kind: 'number', answer: 1234.5, unit: 'm' }), '1\u00a0234,5\u00a0m');
  assert.equal(answerText({ kind: 'number', answer: 35, unit: '°' }), '35°');
});
