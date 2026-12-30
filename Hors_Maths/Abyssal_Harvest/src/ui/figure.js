/**
 * Figures géométriques des exercices, en SVG. Trait d'encre sur le papier du panneau, une seule couleur d'accent.
 * Une figure est un objet simple { type, … } fabriqué par src/data/questions ; les champs sont décrits devant chaque dessin.
 * Repère : 260 unités de large, soit 1 unité = 1 px sur la plus petite carte. Les ordonnées descendent.
 */
import { UI } from '../render/theme.js';
import { svg } from './dom.js';

const W = 260;
const SIZE = 14;
const ACCENT = UI.focusOnPaper;
const RAD = Math.PI / 180;

/* ---------------------------------------------------------------- Points et tracés */

const P = (x, y) => ({ x, y });
const along = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const mid = (...points) => P(points.reduce((s, p) => s + p.x, 0) / points.length, points.reduce((s, p) => s + p.y, 0) / points.length);
/** Point à la distance d de o, dans la direction deg (sens direct, 0 = vers la droite). */
const polar = (o, d, deg) => P(o.x + d * Math.cos(deg * RAD), o.y - d * Math.sin(deg * RAD));
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const xy = (...points) => points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L');

const path = (d, style = {}) => svg('path', { d, fill: 'none', stroke: UI.ink, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...style });
const line = (a, b, style) => path(`M${xy(a, b)}`, style);
const polygon = (points, style) => path(`M${xy(...points)}Z`, { fill: UI.paperDark, 'fill-opacity': 0.55, ...style });
const THIN = { 'stroke-width': 1.2, stroke: UI.inkSoft };
const DASH = { ...THIN, 'stroke-dasharray': '4 4' };
const arc = (o, r, from, to, style) => path(`M${xy(polar(o, r, from))} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${xy(polar(o, r, to))}`, style);

/* ---------------------------------------------------------------- Textes */

const textWidth = (text, size = SIZE) => text.replaceAll('$', '').length * size * 0.5;

/** Texte centré sur p, avec un liseré papier. Une variable entre « $ » passe en italique ; « ? » est mis en valeur. */
function label(p, text, style = {}) {
  const unknown = text === '?';
  const node = svg('text', {
    x: p.x.toFixed(1), y: (p.y + SIZE * 0.35).toFixed(1), 'text-anchor': 'middle', 'font-size': unknown ? SIZE + 4 : SIZE, 'font-weight': unknown ? 700 : 500,
    fill: unknown ? ACCENT : UI.ink, stroke: UI.paper, 'stroke-width': 4, 'stroke-linejoin': 'round', 'paint-order': 'stroke', ...style
  });
  text.split('$').forEach((part, i) => part && node.append(svg('tspan', i % 2 ? { 'font-style': 'italic', text: part } : { text: part })));
  return node;
}
/** Nom d'un sommet, à l'opposé du point `inside`. */
function name(p, text, inside, d = 13) {
  const k = d / Math.hypot(p.x - inside.x, p.y - inside.y);
  return label(along(p, inside, -k), text, { 'font-weight': 700 });
}
/** Longueur écrite à côté du segment [ab], du côté opposé à `inside`. */
function side(a, b, text, inside) {
  if (!text) return null;
  const n = normal(a, b, inside);
  const d = 6 + Math.abs(n.x) * textWidth(text) / 2 + Math.abs(n.y) * SIZE / 2;
  const m = mid(a, b);
  return label(P(m.x + n.x * d, m.y + n.y * d), text);
}
/** Vecteur unitaire perpendiculaire à (ab), qui s'éloigne de `inside`. */
function normal(a, b, inside) {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  const n = P((a.y - b.y) / l, (b.x - a.x) / l);
  const away = (a.x - inside.x) * n.x + (a.y - inside.y) * n.y;
  return away < 0 ? P(-n.x, -n.y) : n;
}
/** Ligne de cote parallèle à [ab], à la distance d, bornée par deux petits traits. */
function dimension(a, b, text, inside, d) {
  if (!text) return null;
  const n = normal(a, b, inside);
  const at = (p, k) => P(p.x + n.x * k, p.y + n.y * k);
  const [p, q] = [at(a, d), at(b, d)];
  return [line(p, q, THIN), ...[a, b].map((s) => line(at(s, d - 5), at(s, d + 5), THIN)), label(mid(p, q), text)];
}
/** Mesure écrite dans un angle : on s'éloigne du sommet jusqu'à ne plus toucher les côtés. */
function inAngle(o, from, to, text, min = 24) {
  if (!text) return null;
  const [w, h] = [textWidth(text) / 2 + 3, SIZE / 2 + 3];
  const clear = (c) => [from, to].every((deg) => {
    const n = P(Math.sin(deg * RAD), Math.cos(deg * RAD));
    return Math.abs((c.x - o.x) * n.x + (c.y - o.y) * n.y) > Math.abs(n.x) * w + Math.abs(n.y) * h;
  });
  let d = min;
  while (d < 110 && !clear(polar(o, d, (from + to) / 2))) d += 2;
  return label(polar(o, d, (from + to) / 2), text);
}
const rightMark = (o, a, b, s = 11) => {
  const [u, v] = [a, b].map((p) => s / Math.hypot(p.x - o.x, p.y - o.y));
  const [p, q] = [along(o, a, u), along(o, b, v)];
  return path(`M${xy(p, P(p.x + q.x - o.x, p.y + q.y - o.y), q)}`, { 'stroke-width': 1.5 });
};
/** « AB : 6 cm, BC : inconnue » pour les lecteurs d'écran. */
const spoken = (entries) => entries.filter(([, text]) => text).map(([what, text]) => `${what} : ${text === '?' ? 'à trouver' : text.replaceAll('$', '')}`).join(', ');

/* ---------------------------------------------------------------- Dessins : chacun rend { h, nodes, alt } */

const DRAW = {
  /** { w, h, labels: { w, h } } */
  rect({ w, h, labels }) {
    const ratio = clamp(h / w, 0.3, 0.9);
    const L = Math.min(180, 120 / ratio);
    const [x, y, H] = [(W - L) / 2 - 14, 10, L * ratio];
    const corners = [P(x, y), P(x + L, y), P(x + L, y + H), P(x, y + H)];
    const c = mid(...corners);
    return {
      h: y + H + 26, alt: `Rectangle. ${spoken([['Longueur', labels.w], ['Largeur', labels.h]])}.`,
      nodes: [polygon(corners), rightMark(corners[3], corners[2], corners[0]), side(corners[3], corners[2], labels.w, c), side(corners[1], corners[2], labels.h, c)]
    };
  },

  /** Rectangle W × H privé d'un coin w × h, en haut à droite. { W, H, w, h, u } */
  ell({ W: L, H, w, h, u }) {
    const k = Math.min(170 / L, 130 / H);
    const [x, y] = [(W - L * k) / 2, 26];
    const at = (a, b) => P(x + a * k, y + b * k);
    const inner = at(L / 2, H / 2);
    const text = (v) => `${v}\u00a0${u}`;
    return {
      h: y + H * k + 26, alt: `Rectangle de ${text(L)} sur ${text(H)}, dont le coin en haut à droite, de ${text(w)} sur ${text(h)}, est découpé.`,
      nodes: [line(at(L - w, 0), at(L, 0), DASH), line(at(L, 0), at(L, h), DASH),
        polygon([at(0, 0), at(L - w, 0), at(L - w, h), at(L, h), at(L, H), at(0, H)]),
        side(at(0, H), at(L, H), text(L), inner), side(at(0, 0), at(0, H), text(H), inner), side(at(L - w, 0), at(L, 0), text(w), inner), side(at(L, 0), at(L, h), text(h), inner)]
    };
  },

  /**
   * Triangle rectangle. a : côté horizontal, b : côté vertical, names : [angle droit, bout de a, bout de b],
   * labels : { a, b, c }, mark 'P' : angle repéré au bout de a, markLabel : sa mesure.
   */
  right({ a, b, names, labels, mark, markLabel }) {
    const ratio = clamp(b / a, 0.4, 2);
    const L = Math.min(165, 145 / ratio);
    const [x, y] = [(W - L) / 2, 24];
    const [R, A, B] = [P(x, y + L * ratio), P(x + L, y + L * ratio), P(x, y)];
    const c = mid(R, A, B);
    const theta = 180 - Math.atan(ratio) / RAD;
    const [r, p, q] = names;
    const seg = (s, t, word) => (s && t ? s + t : word);
    const data = spoken([[seg(r, p, 'Côté horizontal'), labels.a], [seg(r, q, 'Côté vertical'), labels.b], [seg(p, q, 'Hypoténuse'), labels.c]]);
    const vertex = p ? r + p + q : 'entre l’hypoténuse et l’horizontale';
    return {
      h: R.y + 28,
      alt: [r ? `Triangle ${r}${p}${q} rectangle en ${r}` : 'Triangle rectangle', data, mark && `Angle repéré : ${vertex}${markLabel ? `, ${markLabel}` : ''}`].filter(Boolean).join('. ') + '.',
      nodes: [polygon([R, A, B]), rightMark(R, A, B), mark && arc(A, 22, theta, 180, { stroke: ACCENT }), mark && inAngle(A, theta, 180, markLabel, 34),
        side(R, A, labels.a, c), side(R, B, labels.b, c), side(A, B, labels.c, c), ...[R, A, B].map((s, i) => names[i] && name(s, names[i], c))]
    };
  },

  /** Triangle quelconque. angles, names et labels dans le même ordre ; equal : les deux côtés du premier sommet sont égaux. */
  triangle({ angles: [, b, c], names, labels, equal }) {
    const [tb, tc] = [Math.tan(b * RAD), Math.tan(c * RAD)];
    // B = (0, 0), C = (1, 0) ; le sommet A est à l'intersection des deux côtés.
    const ax = tc / (tb + tc);
    const top = P(ax, -ax * tb);
    const [x0, x1] = [Math.min(0, ax), Math.max(1, ax)];
    const k = Math.min(196 / (x1 - x0), 140 / -top.y);
    const at = (p) => P((W - (x1 - x0) * k) / 2 + (p.x - x0) * k, 26 - top.y * k + p.y * k);
    const [A, B, C] = [top, P(0, 0), P(1, 0)].map(at);
    const g = mid(A, B, C);
    const tick = (s, t) => { const n = normal(s, t, g); const m = along(s, t, 0.66); return line(P(m.x - n.x * 5, m.y - n.y * 5), P(m.x + n.x * 5, m.y + n.y * 5), { stroke: ACCENT }); };
    const spans = [[180 + b, 360 - c, A], [0, b, B], [180 - c, 180, C]];
    return {
      h: B.y + 26,
      alt: `Triangle ${names.join('')}${equal ? `, avec ${names[0]}${names[1]} = ${names[0]}${names[2]}` : ''}. ${spoken(names.map((s, i) => [`Angle de sommet ${s}`, labels[i]]))}.`,
      nodes: [polygon([A, B, C]), equal && [tick(A, B), tick(A, C)],
        ...spans.flatMap(([from, to, s], i) => (labels[i] ? [arc(s, 15, from, to, { 'stroke-width': 1.5, stroke: ACCENT }), inAngle(s, from, to, labels[i], 28)] : [])),
        ...[A, B, C].map((s, i) => name(s, names[i], g))]
    };
  },

  /** Angle AOB partagé par une demi-droite. { deg, names: [A, O, B], inner: { deg, name }, labels: { inner } } */
  angle({ deg, names: [a, o, b], inner, labels }) {
    const R = 104;
    // Le sommet glisse vers la gauche quand l'angle est petit.
    const O = P(clamp(130 - Math.cos(deg * RAD) * R / 2 - R / 2, 34, 134), 0);
    O.y = 26 + R * (deg > 90 ? 1 : Math.sin(deg * RAD));
    const ray = (d, style) => line(O, polar(O, R, d), style);
    const tag = (d, text) => label(polar(O, R + 12, d), text, { 'font-weight': 700 });
    return {
      h: O.y + 26, alt: `Angle ${a}${o}${b} partagé par la demi-droite [${o}${inner.name}). ${spoken([[`Angle ${a}${o}${inner.name}`, labels.inner], [`Angle ${inner.name}${o}${b}`, '?']])}.`,
      nodes: [ray(0), ray(deg), ray(inner.deg, { stroke: ACCENT }), arc(O, 24, 0, inner.deg, { 'stroke-width': 1.5 }), arc(O, 30, inner.deg, deg, { stroke: ACCENT }),
        inAngle(O, 0, inner.deg, labels.inner, 42), inAngle(O, inner.deg, deg, '?', 46), tag(0, a), tag(deg, b), tag(inner.deg, inner.name), label(P(O.x, O.y + 14), o, { 'font-weight': 700 })]
    };
  },

  /** Rapporteur à double graduation. { deg, names: [A, O, B], side : côté où [OA) passe par 0 } */
  protractor({ deg, names: [a, o, b], side: from }) {
    const O = P(130, 136);
    const R = 100;
    const right = from === 'right';
    const at = right ? deg : 180 - deg;
    const ticks = Array.from({ length: 19 }, (_, i) => i * 10);
    const small = { 'font-size': 11, 'stroke-width': 3, fill: UI.inkSoft };
    const digits = (r, value) => ticks.filter((t) => t % 30 === 0).map((t) => label(P(polar(O, r, t).x, polar(O, r, t).y - (t % 180 ? 0 : 7)), String(value(t)), { ...small, ...(value(t) === 0 && { 'font-weight': 700, fill: UI.ink }) }));
    const tag = (d, r, text) => label(polar(O, r, d), text, { 'font-weight': 700 });
    return {
      h: O.y + 26,
      alt: `Rapporteur à double graduation posé sur l'angle ${a}${o}${b}. Le côté [${o}${a}) passe par le 0 de la graduation ${right ? 'intérieure' : 'extérieure'}. Le côté [${o}${b}) passe par ${at} sur la graduation intérieure et par ${180 - at} sur la graduation extérieure.`,
      nodes: [path(`M${xy(polar(O, R, 180))} A${R} ${R} 0 0 1 ${xy(polar(O, R, 0))}Z`, { fill: UI.paperDark, 'fill-opacity': 0.4, 'stroke-width': 1.5 }),
        ...ticks.map((t) => line(polar(O, t % 30 ? R - 7 : R - 11, t), polar(O, R, t), { 'stroke-width': 1.2 })),
        line(O, polar(O, R + 14, right ? 0 : 180), { stroke: ACCENT, 'stroke-width': 2.5 }), line(O, polar(O, R + 12, at), { stroke: ACCENT, 'stroke-width': 2.5 }),
        ...digits(R - 20, (t) => 180 - t), ...digits(R - 42, (t) => t),
        label(P(right ? 238 : 22, O.y + 14), a, { 'font-weight': 700 }), tag(at, R + 23, b), label(P(O.x, O.y + 14), o, { 'font-weight': 700 })]
    };
  },

  /** Deux parallèles et une sécante. { deg : angle connu, pos : 'alternes' | 'correspondants' | 'interieurs', label } */
  parallels({ deg, pos, label: known }) {
    const gap = 84;
    const lean = gap / Math.tan(deg * RAD);
    const [top, low] = [P(130 + lean / 2, 44), P(130 - lean / 2, 44 + gap)];
    const [t, l] = [polar(top, 38, deg), polar(low, 38, 180 + deg)];
    // Secteur de l'angle cherché : même mesure (alterne-interne ou correspondant), ou supplément.
    const [from, to] = { alternes: [180, 180 + deg], correspondants: [0, deg], interieurs: [180 + deg, 360] }[pos];
    const places = { alternes: 'entre les deux parallèles, de l’autre côté de la sécante', correspondants: 'à la même place, sur l’autre parallèle', interieurs: 'entre les deux parallèles, du même côté de la sécante' };
    return {
      h: 44 + gap + 44, alt: `Deux droites parallèles coupées par une sécante. Un angle mesure ${known}, au-dessus de la parallèle du bas et à droite de la sécante. L’angle à trouver est ${places[pos]}.`,
      nodes: [line(P(14, top.y), P(W - 14, top.y)), line(P(14, low.y), P(W - 14, low.y)), line(t, l),
        arc(low, 20, 0, deg, { 'stroke-width': 1.5 }), arc(top, 20, from, to, { stroke: ACCENT }), inAngle(low, 0, deg, known, 34), inAngle(top, from, to, '?', 32)]
    };
  },

  /**
   * M sur [AB], N sur [AC]. r1 = AM/AB, r2 = AN/AC, names : [A, B, C, M, N], labels : { AM, MB, AB, AN, NC, AC, MN, BC }.
   * ground : (BC) verticale et [AB] au sol, ratio = BC/AB.
   */
  thales({ r1, r2, names, labels, ground, ratio }) {
    const L = labels.AC ? 164 : 176;
    const H = ground ? clamp(L * ratio, 62, 130) : 96;
    const above = labels.AC ? 58 : labels.AN ? 38 : 24;
    const A = P(labels.AC ? 42 : 26, above + H);
    const B = P(A.x + L, A.y);
    const C = P(B.x - (ground ? 0 : 14), above);
    // Bornes : les cotes restent lisibles ; l'écart entre les deux rapports est gardé.
    const shift = clamp(r1, 0.22, 0.82) - r1;
    const [M, N] = [along(A, B, r1 + shift), along(A, C, clamp(r2 + shift, 0.15, 0.9))];
    const g = mid(A, B, C);
    const up = normal(A, C, g);
    const near = (p, q) => side(p, q, labels.MN, B.x - M.x > 52 ? A : B);
    const [a, b, c, m, n] = names;
    const NAMES = { AM: a + m, MB: m + b, AB: a + b, AN: a + n, NC: n + c, AC: a + c, MN: m + n, BC: b + c };
    const data = spoken(Object.keys(NAMES).map((k) => [NAMES[k], labels[k]]));
    const below = labels.AB || labels.AM || labels.MB;
    return {
      h: A.y + (labels.AB ? 64 : below ? 44 : 26),
      alt: `Triangle ${a}${b}${c}, avec ${m} sur [${a}${b}] et ${n} sur [${a}${c}].${data && ` ${data}.`}`,
      nodes: [polygon([A, B, C]), line(M, N, { stroke: ACCENT, 'stroke-width': 2.5 }), ground && [rightMark(B, A, C, 9), rightMark(M, B, N, 7)],
        dimension(A, M, labels.AM, g, 32), dimension(M, B, labels.MB, g, 32), dimension(A, B, labels.AB, g, 52),
        dimension(A, N, labels.AN, g, 28), dimension(N, C, labels.NC, g, 28), dimension(A, C, labels.AC, g, 48),
        near(M, N), side(B, C, labels.BC, g),
        label(P(A.x - 13, A.y), a, { 'font-weight': 700 }), label(P(B.x + 6, B.y + 13), b, { 'font-weight': 700 }), label(P(M.x, M.y + 13), m, { 'font-weight': 700 }),
        label(P(C.x + 11, C.y - 6), c, { 'font-weight': 700 }), label(P(N.x + up.x * 13, N.y + up.y * 13), n, { 'font-weight': 700 })]
    };
  },

  /** Deux droites sécantes en O. { oa, ob, oc, od, names : [A, B, O, C, D], labels : { OA, OB, OC, OD } } */
  butterfly({ oa, ob, oc, names, labels }) {
    const [k, q] = [clamp(oc / oa, 1.3, 2.4), clamp(ob / oa, 0.65, 1.5)];
    const s = 200 / Math.cos(27 * RAD) / ((1 + k) * Math.max(1, q));
    const O = P(30 + s * Math.max(1, q) * Math.cos(27 * RAD), 0);
    const up = k * s * Math.sin(27 * RAD);
    O.y = 24 + Math.max(up, q * s * Math.sin(27 * RAD));
    const [A, B, C, D] = [polar(O, s, 207), polar(O, q * s, 153), polar(O, k * s, 27), polar(O, k * q * s, -27)];
    const [a, b, o, c, d] = names;
    const bottom = Math.max(A.y, D.y);
    const [high, deep] = [P(O.x, -999), P(O.x, 999)];
    return {
      h: bottom + 24, alt: `Les droites (${a}${c}) et (${b}${d}) se coupent en ${o}. ${spoken([[o + a, labels.OA], [o + c, labels.OC], [o + b, labels.OB], [o + d, labels.OD]])}.`,
      nodes: [polygon([O, A, B]), polygon([O, C, D]), side(O, A, labels.OA, high), side(O, B, labels.OB, deep), side(O, C, labels.OC, deep), side(O, D, labels.OD, high),
        ...[[A, a], [B, b], [C, c], [D, d]].map(([p, text]) => name(p, text, O, 12)), label(P(O.x, O.y - 15), o, { 'font-weight': 700 })]
    };
  },

  /** Bande partagée. { parts, filled } */
  bar({ parts, filled }) {
    const [w, H, x] = [220 / parts, 40, 20];
    return {
      h: H + 20, alt: `Bande de ${parts} cases égales : ${filled} coloriée${filled > 1 ? 's' : ''}, ${parts - filled} blanche${parts - filled > 1 ? 's' : ''}.`,
      nodes: Array.from({ length: parts }, (_, i) => polygon([P(x + i * w, 10), P(x + i * w + w, 10), P(x + i * w + w, 10 + H), P(x + i * w, 10 + H)],
        i < filled ? { fill: ACCENT, 'fill-opacity': 0.85 } : { fill: UI.paperHover, 'fill-opacity': 1 }))
    };
  },

  /** Quadrillage et axe (d). { axis : 'v' | 'h', at, cols, rows, points : [{ x, y, name, main }] } */
  grid({ axis, at, cols, rows, points }) {
    const [u, x0, y0] = [22, 20, 20];
    const p = (x, y) => P(x0 + x * u, y0 + (rows - y) * u);
    const v = axis === 'v';
    const [s, t] = v ? [p(at, -0.4), p(at, rows + 0.4)] : [p(-0.4, at), p(cols + 0.4, at)];
    const light = { stroke: UI.paperLine, 'stroke-width': 1 };
    const cross = ({ x, y }) => { const c = p(x, y); return path(`M${c.x - 4} ${c.y - 4}l8 8m0 -8l-8 8`, { 'stroke-width': 2.2 }); };
    const place = (q) => {
      const d = (v ? q.x : q.y) - at;
      const where = v ? (d > 0 ? 'à droite de' : 'à gauche de') : (d > 0 ? 'au-dessus de' : 'en dessous de');
      return `${q.name} : ${Math.abs(d)} carreau${Math.abs(d) > 1 ? 'x' : ''} ${where} l'axe, ${v ? `ligne ${q.y}` : `colonne ${q.x}`}`;
    };
    return {
      h: y0 + rows * u + 14, alt: `Quadrillage avec un axe ${v ? 'vertical' : 'horizontal'} (d). ${points.map(place).join(' ; ')}.`,
      nodes: [...Array.from({ length: cols + 1 }, (_, i) => line(p(i, 0), p(i, rows), light)), ...Array.from({ length: rows + 1 }, (_, i) => line(p(0, i), p(cols, i), light)),
        line(s, t, { stroke: ACCENT, 'stroke-width': 2.5 }), label(v ? P(t.x + 14, t.y + 3) : P(t.x - 6, t.y - 12), '(d)', { fill: ACCENT }),
        ...points.map(cross), ...points.map((q) => label(P(p(q.x, q.y).x + 10, p(q.x, q.y).y - 9), q.name, { 'font-weight': 700 }))]
    };
  },

  /** Forme dont on cherche les axes de symétrie. { shape } */
  shape({ shape }) {
    const O = P(130, 78);
    const regular = (count, r = 64) => Array.from({ length: count }, (_, i) => polar(O, r, 90 + i * 360 / count));
    const box = (list) => list.map(([x, y]) => P(O.x + x, O.y + y));
    const SHAPES = {
      carre: ['carré', box([[-54, -54], [54, -54], [54, 54], [-54, 54]])], rectangle: ['rectangle', box([[-88, -46], [88, -46], [88, 46], [-88, 46]])],
      losange: ['losange', box([[-88, 0], [0, -52], [88, 0], [0, 52]])], equilateral: ['triangle équilatéral', regular(3, 74).map((p) => P(p.x, p.y + 14))],
      isocele: ['triangle isocèle', box([[0, -64], [40, 62], [-40, 62]])], parallelogramme: ['parallélogramme', box([[-60, -44], [96, -44], [60, 44], [-96, 44]])],
      hexagone: ['hexagone régulier', regular(6)], pentagone: ['pentagone régulier', regular(5, 68)], trapeze: ['trapèze isocèle', box([[-46, -44], [46, -44], [92, 44], [-92, 44]])]
    };
    const [text, points] = SHAPES[shape];
    return { h: 156, alt: `Figure en forme de ${text}.`, nodes: [polygon(points)] };
  },

  /** Droite passant par l'origine et par le point (x ; y). */
  graph({ x, y }) {
    const [u, O] = [20, P(130, 118)];
    const at = (a, b) => P(O.x + a * u, O.y - b * u);
    const light = { stroke: UI.paperLine, 'stroke-width': 1 };
    const steps = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
    const k = Math.min(5.4 / Math.abs(x), 5.4 / Math.abs(y));
    const small = { 'font-size': 11, fill: UI.inkSoft, 'stroke-width': 3 };
    const text = (v) => String(v).replace('-', '\u2212');
    // Seuls les demi-axes utiles sont gradués, du côté que la droite ne traverse pas.
    const under = y > 0 ? 10 : -10;
    const ticks = [1, 2, 3, 4, 5];
    return {
      h: 236, alt: `Repère. La droite passe par l’origine et par le point de coordonnées (${x} ; ${text(y)}).`,
      nodes: [...steps.flatMap((i) => [line(at(i, -5), at(i, 5), light), line(at(-5, i), at(5, i), light)]),
        line(at(-5.4, 0), at(5.4, 0), { 'stroke-width': 1.6 }), line(at(0, -5.4), at(0, 5.4), { 'stroke-width': 1.6 }),
        line(at(x, 0), at(x, y), DASH), line(at(0, y), at(x, y), DASH), line(at(-x * k, -y * k), at(x * k, y * k), { stroke: ACCENT, 'stroke-width': 2.5 }),
        ...ticks.map((i) => label(P(at(i, 0).x, O.y + under), text(i), small)), ...ticks.map((i) => i * Math.sign(y)).map((i) => label(P(O.x - 9, at(0, i).y), text(i), small)),
        svg('circle', { cx: at(x, y).x, cy: at(x, y).y, r: 4.5, fill: ACCENT, stroke: UI.paper, 'stroke-width': 1.5 })]
    };
  }
};

/**
 * @param {{type:string}} figure
 * @returns {SVGElement} largeur fluide ; l'aria-label décrit la figure sans donner la réponse
 */
export function drawFigure(figure) {
  const draw = DRAW[figure?.type];
  if (!draw) throw new Error(`Figure inconnue : ${figure?.type}`);
  const { h, nodes, alt } = draw(figure);
  return svg('svg', { class: 'figure', viewBox: `0 0 ${W} ${Math.round(h)}`, width: '100%', role: 'img', 'aria-label': alt.replaceAll("'", '’') },
    ...nodes.flat(Infinity).filter(Boolean));
}
