/** Objets : bateau, palourde, coffre, mine, cheminée, poche d'air, courant, outils. Tout est en px logiques. */
import { PROPS, LINE, INK, DIVER, BIOMES, CONTRAST, OPACITY, UI, alpha, mix } from '../theme.js';
import { TAU, P, cel, flat, disc, line, strokeP, hatch, sparkle, setLine, clamp, lerp, smooth, hash } from './shapes.js';

/* ------------------------------------------------------------------ Bateau (ancre : flottaison) */

const HULL = 'M-106,-20 C-104,2 -96,18 -78,24 L58,24 C84,20 104,-8 114,-44 C96,-38 78,-32 52,-28 L-70,-26 C-84,-26 -96,-25 -106,-20 Z';
const CABIN = 'M-64,-27 L-60,-72 L-4,-72 L2,-27 Z';
const ROOF = 'M-70,-72 C-68,-80 -62,-83 -54,-83 L-8,-83 C0,-83 4,-79 6,-72 Z';

export function drawBoat(g, flagT = 0) {
  const c = PROPS.boat;
  // Mât, fanion, cordages : derrière la cabine.
  line(g, -28, -82, -28, -124, c.ink, 7);
  line(g, -28, -82, -28, -123, c.deck, 3);
  line(g, -28, -120, 104, -42, c.ink, LINE.thin);
  line(g, -28, -118, -98, -24, c.ink, LINE.thin);
  const w = Math.sin(flagT * 3) * 2.5;
  g.beginPath();
  g.moveTo(-27, -124);
  g.quadraticCurveTo(-14, -129 + w, 0, -121 - w);
  g.quadraticCurveTo(-12, -117 + w, -27, -108);
  g.closePath();
  g.fillStyle = c.flag; g.fill();
  setLine(g, c.ink, LINE.thin); g.stroke();

  cel(g, P(CABIN), { base: c.cabin, shade: c.cabinShade, light: null, ink: c.ink }, {
    dark: 9, details: (k) => { hatch(k, -10, -70, 14, 46, alpha(c.ink, OPACITY.hatch + 0.12), 5); }
  });
  flat(g, P('M-52,-64 h17 v18 h-17 Z M-28,-64 h20 v18 h-19 Z'), c.glass, c.ink, 2.4);
  strokeP(g, 'M-49,-50 l9,-11 M-24,-50 l9,-11', DIVER.glassLight, 2.2);
  cel(g, P(ROOF), { base: c.roof, shade: mix(c.roof, c.ink, 0.35), light: DIVER.tankLight, ink: c.ink }, { dark: 4, lit: 2 });
  // Casiers et treuil sur le pont.
  flat(g, P('M20,-29 L22,-49 L48,-47 L47,-29 Z'), c.rope, c.ink, 2.4);
  strokeP(g, 'M27,-48 l-1,19 M34,-48 l0,19 M41,-47 l0,18 M21,-39 l26,1', c.ink, 1.3);
  disc(g, 64, -38, 8, c.brass, c.ink, 2.4);
  disc(g, 64, -38, 2.5, c.ink);

  cel(g, P(HULL), { base: c.base, shade: c.shade, light: null, ink: c.ink }, {
    lw: 0, dark: 11, details: (k) => {
      hatch(k, -110, -4, 220, 14, alpha(c.ink, 0.22), 7);
      k.fillStyle = c.light;
      k.fill(P('M-100,-13 C-60,-19 20,-20 60,-22 C82,-25 98,-31 110,-37 L108,-33 C96,-26 80,-20 60,-17 C20,-15 -60,-14 -99,-8 Z'));
      k.fillStyle = c.keel;
      k.fill(P('M-112,3 C-60,7 40,7 100,1 L120,40 L-112,40 Z'));
      k.fillStyle = c.bandShade;
      k.fill(P('M-112,1 C-60,5 40,5 104,-2 L104,3 C40,9 -60,9 -112,5 Z'));
      setLine(k, alpha(c.ink, 0.4), LINE.hair);
      k.stroke(P('M-100,-4 C-50,-8 30,-8 92,-16'));
    }
  });
  // Liston ivoire, épais.
  flat(g, P('M-108,-23 C-96,-29 -84,-31 -70,-31 L52,-33 C78,-37 96,-43 113,-50 L116,-43 C98,-36 80,-29 54,-25 L-70,-23 C-84,-23 -96,-21 -105,-16 Z'), c.band, c.ink, 2.6);
  setLine(g, c.ink, LINE.bold);
  g.stroke(P(HULL));
  // Pneu en défense.
  strokeP(g, 'M2,-25 L4,-14', c.ink, 2);
  disc(g, 5, -7, 10, c.ink);
  disc(g, 5, -7, 7.5, mix(c.ink, c.cabin, 0.22));
  disc(g, 5, -7, 4, c.shade, c.ink, 2);
  // Échelle de plongée.
  strokeP(g, 'M-40,-24 L-40,20 M-28,-24 L-28,20 M-40,-10 h12 M-40,2 h12 M-40,13 h12', c.ink, 4.6);
  strokeP(g, 'M-40,-24 L-40,20 M-28,-24 L-28,20 M-40,-10 h12 M-40,2 h12 M-40,13 h12', c.brass, 2);
}

/* ------------------------------------------------------------------ Palourde (ancre : centre du dessous) */

/** open 0..1 ; la perle est posée par l'appelant en CLAM_PEARL(open). */
export const clamPearlY = (open) => lerp(-16, -25, open);

export function drawClam(g, open) {
  const c = PROPS.clam;
  const lip = -17 - open * 27;                  // lèvre haute, à l'avant
  const top = -43 - open * 17;                  // sommet du dôme
  const spread = 31 - open * 2;
  // Intérieur
  if (open > 0.02) {
    const inner = new Path2D(`M-29,-16 C-31,${lip + 4} -26,${lip - 3} 0,${lip - 5} C26,${lip - 3} 31,${lip + 4} 29,-16 C16,-10 -16,-10 -29,-16 Z`);
    flat(g, inner, c.fleshShade, c.ink);
    g.save();
    g.clip(inner);
    g.fillStyle = c.flesh;
    g.beginPath();
    g.ellipse(-2, lerp(-15, -23, open), 24, lerp(4, 17, open), 0, 0, TAU);
    g.fill();
    setLine(g, c.fleshShade, 1.4);
    g.beginPath();
    for (let i = -2; i <= 2; i++) { g.moveTo(i * 5, -13); g.lineTo(i * 10, lip + 3); }
    g.stroke();
    g.fillStyle = mix(c.flesh, c.lip, 0.55);
    g.beginPath();
    g.ellipse(0, -12, 17, lerp(3, 7, open), 0, 0, TAU);
    g.fill();
    g.restore();
  }
  // Valve haute
  const s = spread;
  const up = new Path2D(`M${-s},${lip} C${-s},${lerp(-36, top + 4, open)} -19,${top} 0,${top} C19,${top} ${s},${lerp(-36, top + 4, open)} ${s},${lip}`
    + ` Q${s * 0.8},${lip + 6} ${s * 0.6},${lip + 1} Q${s * 0.4},${lip + 7} ${s * 0.2},${lip + 2} Q0,${lip + 7} ${-s * 0.2},${lip + 2} Q${-s * 0.4},${lip + 7} ${-s * 0.6},${lip + 1} Q${-s * 0.8},${lip + 6} ${-s},${lip} Z`);
  cel(g, up, c, {
    dark: 6, lit: 3, details: (k) => {
      setLine(k, c.shade, 2);
      k.beginPath();
      for (let i = -2; i <= 2; i++) { k.moveTo(i * 3.4, top + 3); k.quadraticCurveTo(i * 9, lerp(top, lip, 0.4), i * 11.5, lip + 2); }
      k.stroke();
      setLine(k, c.lip, 2.6);
      k.beginPath();
      k.moveTo(-s, lip + 1.5);
      k.quadraticCurveTo(-s * 0.8, lip + 5, -s * 0.6, lip);
      k.quadraticCurveTo(-s * 0.4, lip + 5.5, -s * 0.2, lip + 0.6);
      k.quadraticCurveTo(0, lip + 5.5, s * 0.2, lip + 0.6);
      k.quadraticCurveTo(s * 0.4, lip + 5.5, s * 0.6, lip);
      k.quadraticCurveTo(s * 0.8, lip + 5, s, lip + 1.5);
      k.stroke();
    }
  });
  // Valve basse, devant
  const low = P('M-31,-17 Q-25,-10 -18.6,-15 Q-12.4,-9 -6.2,-14 Q0,-9 6.2,-14 Q12.4,-9 18.6,-15 Q25,-10 31,-17 C32,-7 18,0 0,0 C-18,0 -32,-7 -31,-17 Z');
  cel(g, low, c, {
    dark: 6, lit: 2, details: (k) => {
      strokeP(k, 'M-18.6,-13 Q-15,-6 -8,-1 M-6.2,-12 Q-5,-6 -2,-1 M6.2,-12 Q5,-6 2,-1 M18.6,-13 Q15,-6 8,-1', c.shade, 2);
      strokeP(k, 'M-31,-15 Q-25,-8 -18.6,-13 Q-12.4,-7 -6.2,-12 Q0,-7 6.2,-12 Q12.4,-7 18.6,-13 Q25,-8 31,-15', c.lip, 2.4);
    }
  });
  // Brin d'algue, à gauche.
  strokeP(g, 'M-27,-2 C-34,-8 -29,-15 -35,-22 M-24,-1 C-31,-5 -38,-6 -40,-13', c.ink, 5.4);
  strokeP(g, 'M-27,-2 C-34,-8 -29,-15 -35,-22 M-24,-1 C-31,-5 -38,-6 -40,-13', c.algae, 2.6);
}

/** Petits traits de choc de BD. */
export function shockMarks(g, x, y, r, color, ink) {
  for (let pass = 0; pass < 2; pass++) {
    setLine(g, pass ? color : ink, pass ? 2.6 : 5.4);
    g.beginPath();
    for (let i = -1; i <= 1; i++) {
      const a = -Math.PI / 2 + i * 0.62;
      g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      g.lineTo(x + Math.cos(a) * (r + 9), y + Math.sin(a) * (r + 9));
    }
    g.stroke();
  }
}

/* ------------------------------------------------------------------ Coffre (ancre : centre du dessous) */

export function drawChest(g, open, golden) {
  const c = PROPS.chest;
  const wood = golden
    ? { base: c.goldenBase, shade: c.goldenShade, light: c.goldenLight, ink: c.ink }
    : { base: c.base, shade: c.shade, light: c.light, ink: c.ink };
  const metal = golden ? { base: '#c8452f', shade: '#8a2a24', light: '#e8775a' } : { base: c.metal, shade: c.metalShade, light: c.metalLight };
  if (open) {
    // Couvercle renversé en arrière : on voit l'intérieur.
    cel(g, P('M-31,-27 L-34,-49 C-22,-60 22,-60 34,-49 L31,-27 Z'), wood, { dark: 4, lit: 2 });
    flat(g, P('M-27,-28 L-29,-45 C-18,-53 18,-53 29,-45 L27,-28 Z'), c.inside, c.ink, 1.75);
    strokeP(g, 'M-20,-49 L-19,-30 M20,-49 L19,-30', metal.shade, 4);
    // Butin en dôme
    cel(g, P('M-28,-24 C-26,-36 -13,-42 0,-42 C14,-42 26,-36 28,-24 Z'), { base: c.gold, shade: '#ab6c1c', light: c.goldLight, ink: c.ink }, { dark: 4, lit: 2, lw: 2.4 });
    disc(g, -13, -36, 6, c.gold, c.ink, 2); disc(g, -13.6, -36.8, 3, c.goldLight);
    disc(g, 13, -35, 6, c.gold, c.ink, 2); disc(g, 12.4, -35.8, 3, c.goldLight);
    disc(g, 1, -42, 6.5, c.gold, c.ink, 2); disc(g, 0.4, -42.8, 3.2, c.goldLight);
    flat(g, P('M-6,-32 l5,-5 h6 l5,5 l-8,8 Z'), '#e9a49a', c.ink, 2);
    strokeP(g, 'M-1,-34 l3,0', DIVER.glassLight, 1.8);
  } else {
    cel(g, P('M-32,-26 C-33,-42 -26,-50 -14,-50 L14,-50 C26,-50 33,-42 32,-26 Z'), wood, {
      dark: 5, lit: 3, details: (k) => {
        strokeP(k, 'M-34,-41 C-10,-44 10,-44 34,-41 M-34,-33 H34', wood.shade, 1.75);
        strokeP(k, 'M-8,-46 h9 M6,-37 h8 M-12,-30 h6', wood.shade, 1);
      }
    });
  }
  cel(g, P('M-32,-27 L32,-27 L30,-3 Q30,0 27,0 L-27,0 Q-30,0 -30,-3 Z'), wood, {
    dark: 6, lit: 2, details: (k) => {
      strokeP(k, 'M-34,-18 H34 M-34,-9 H34', wood.shade, 1.75);
      hatch(k, 12, -28, 22, 30, alpha(c.ink, 0.25), 5);
    }
  });
  // Ferrures
  const straps = open ? 'M-22,-27 h7 v27 h-7 Z M15,-27 h7 v27 h-7 Z' : 'M-22,-48 h7 v48 h-7 Z M15,-48 h7 v48 h-7 Z';
  flat(g, P(straps), metal.base, c.ink, 2);
  strokeP(g, 'M-20.5,-24 v18 M16.5,-24 v18', metal.light, 1.6);
  strokeP(g, 'M-32,-27 H32', c.ink, 3);
  flat(g, P('M-32,0 v-8 l8,8 Z M32,0 v-8 l-8,8 Z'), metal.shade, c.ink, 1.75);
  if (!open) {
    disc(g, 0, -25, 8, metal.base, c.ink, 2.6);
    disc(g, -1.5, -27, 3.4, metal.light);
    strokeP(g, 'M0,-26 v5', c.ink, 3);
  }
  if (golden) {
    strokeP(g, 'M-40,-40 l-9,-5 M40,-40 l9,-5 M-20,-59 l-4,-9 M20,-59 l4,-9', c.ink, 5.4);
    strokeP(g, 'M-40,-40 l-9,-5 M40,-40 l9,-5 M-20,-59 l-4,-9 M20,-59 l4,-9', c.goldenLight, 2.6);
  }
}

/* ------------------------------------------------------------------ Mine (ancre : centre) */

export function drawMine(g) {
  const c = PROPS.mine;
  setLine(g, c.ink, 6.5);
  g.beginPath(); g.arc(0, 27, 4.5, 0, TAU); g.stroke();
  setLine(g, c.chain, 2.6); g.stroke();
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i * TAU) / 8 + TAU / 16);
    flat(g, P('M18,-6.5 L31,-1.6 L31,1.6 L18,6.5 Z'), i < 4 ? c.hornShade : c.horn, c.ink, 2.6);
    g.restore();
  }
  const body = P('M22,0 A22,22 0 1 1 -22,0 A22,22 0 1 1 22,0 Z');
  cel(g, body, c, {
    dark: 8, lit: 4, details: (k) => {
      hatch(k, -4, 6, 30, 20, alpha(c.ink, 0.5), 4.5);
      k.fillStyle = c.band;
      k.fill(P('M-24,-3 Q0,4 24,-3 L24,4 Q0,11 -24,4 Z'));
      k.fillStyle = c.hornShade;
      k.fill(P('M6,0.4 Q16,0 24,-3 L24,4 Q16,7 6,7.4 Z'));
      strokeP(k, 'M-24,-3 Q0,4 24,-3 M-24,4 Q0,11 24,4', c.ink, 1.4);
      strokeP(k, 'M-11,8 v7 M-7,9 v4 M10,8 v6', c.rust, 2.6);
    }
  });
  disc(g, 0, -9, 6, c.lampOff, c.ink, 2.4);
}

/** Voyant allumé : aplat et 4 traits secs, sans halo. */
export function mineLamp(g, big, biome) {
  const c = PROPS.mine;
  disc(g, 0, -9, big ? 7.5 : 6, c.lampOn, CONTRAST[biome].contour, 2.4);
  disc(g, -1.8, -10.8, 2, UI.textOnWood);
  if (!big) return;
  strokeP(g, 'M-12,-20 l-7,-7 M12,-20 l7,-7 M0,-24 v-10', CONTRAST[biome].contour, 5.4);
  strokeP(g, 'M-12,-20 l-7,-7 M12,-20 l7,-7 M0,-24 v-10', c.lampOn, 2.8);
}

const LINKS = [9, 7];
const LINKS_EDGE = [3, 13];
const NO_DASH = [];
/** Chaîne : maillons ovales de face, un sur deux de profil. */
export function drawChain(g, x1, y1, x2, y2, sag) {
  const c = PROPS.mine;
  g.beginPath();
  g.moveTo(x1, y1);
  g.quadraticCurveTo((x1 + x2) / 2 + sag, (y1 + y2) / 2, x2, y2);
  setLine(g, c.ink, 9); g.setLineDash(LINKS); g.stroke();
  setLine(g, c.chain, 5); g.stroke();
  setLine(g, c.ink, 1.6); g.stroke();
  g.lineDashOffset = -11;
  setLine(g, c.ink, 5.5); g.setLineDash(LINKS_EDGE); g.stroke();
  setLine(g, c.light, 2); g.stroke();
  g.setLineDash(NO_DASH);
  g.lineDashOffset = 0;
}

export function drawChainWeight(g) {
  const c = PROPS.mine;
  cel(g, P('M-15,6 L-11,-10 L11,-10 L15,6 Z'), { base: c.base, shade: c.shade, light: c.light, ink: c.ink }, { dark: 4, lit: 2 });
}

/* ------------------------------------------------------------------ Cheminée (ancre : bouche) */

/** Corps fixe de la cheminée, à cuire ; w = largeur du jet. */
export function drawVentBody(g, w) {
  const c = PROPS.vent;
  const k = w / 2;
  const body = new Path2D(`M${-k - 5},2 L${-k + 2},-7 L${k - 3},-6 L${k + 6},3 L${k + 7},16 L${k + 14},22 L${k + 11},34 L${k * 0.3},40 L${-k * 0.4},37 L${-k - 13},36 L${-k - 14},24 L${-k - 7},19 Z`);
  cel(g, body, c, {
    dark: 9, lit: 3, details: (q) => {
      hatch(q, 0, 0, k + 24, 60, alpha(c.ink, 0.45), 6);
      setLine(q, c.shade, 2);
      q.beginPath();
      q.moveTo(-k - 8, 19); q.lineTo(0, 22); q.lineTo(k + 8, 16);
      q.moveTo(-k * 0.4, 7); q.lineTo(-k * 0.6, 19); q.moveTo(k * 0.3, 23); q.lineTo(k * 0.4, 38);
      q.stroke();
    }
  });
  g.beginPath();
  g.ellipse(0, -2, k - 1, 5.5, 0, 0, TAU);
  g.fillStyle = c.ink; g.fill();
}

/** Bouche et jet : phase 'idle' | 'warn' | 'active', ratio = avancement 0..1. */
export function drawVentJet(g, w, h, phase, ratio, t, biome, calm) {
  const c = PROPS.vent;
  const k = w / 2;
  const danger = BIOMES[biome].danger;
  if (phase === 'idle') {
    g.beginPath(); g.ellipse(0, -2, k * 0.7, 3.4, 0, 0, TAU);
    g.fillStyle = c.mouth; g.fill();
    return;
  }
  if (phase === 'warn') {
    const beat = calm ? 0.8 : 0.5 + 0.5 * Math.sin(t * 16);
    // Contour annoncé du jet : tirets pointus.
    setLine(g, danger, 2.4);
    g.globalAlpha = 0.35 + 0.5 * ratio;
    g.beginPath();
    for (let y = -18; y > -h; y -= 34) {
      g.moveTo(-k, y); g.lineTo(-k + 5, y - 9); g.lineTo(-k, y - 18);
      g.moveTo(k, y); g.lineTo(k - 5, y - 9); g.lineTo(k, y - 18);
    }
    g.stroke();
    g.globalAlpha = 1;
    // La bouche gonfle et se hérisse.
    const s = 1 + ratio * 0.35;
    g.beginPath();
    g.moveTo(-k * s, 1);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, v = (i + 1) / n;
      g.lineTo(lerp(-k * s, k * s, u), -9 - (10 + 14 * ratio) * (i % 2 ? 0.65 : 1) * (0.75 + 0.25 * beat));
      g.lineTo(lerp(-k * s, k * s, v), i === n - 1 ? 1 : -5);
    }
    g.closePath();
    setLine(g, CONTRAST[biome].contour, 6); g.stroke();
    g.fillStyle = beat > 0.5 ? c.warn : c.mouth; g.fill();
    return;
  }
  // Jet : colonne à bords en flammes, le haut s'effiloche.
  const reach = h * (ratio < 0.12 ? smooth(ratio / 0.12) : 1);
  const fade = ratio > 0.86 ? 1 - (ratio - 0.86) / 0.14 : 1;
  for (let pass = 0; pass < 3; pass++) {
    const width = (pass === 2 ? 0.42 : pass === 1 ? 0.86 : 1.05) * k * (0.35 + 0.65 * fade);
    const len = pass === 2 ? reach * 0.82 : reach;
    const step = 30;
    const shift = (t * 420) % step;
    g.beginPath();
    g.moveTo(-width * 0.7, 0);
    for (let y = -shift; y > -len + 24; y -= step) {
      const u = -y / len;
      const spread = width * (0.72 + 0.28 * u);
      g.lineTo(-spread * 0.8, Math.min(0, y));
      g.lineTo(-spread * 1.12, Math.max(-len, y - step * 0.8));
    }
    g.lineTo(-width * 0.55, -len * 0.93);
    g.lineTo(-width * 0.2, -len);
    g.lineTo(0, -len * 0.92);
    g.lineTo(width * 0.32, -len * 0.985);
    g.lineTo(width * 0.6, -len * 0.9);
    const start = -shift - Math.floor((len - 24 - shift) / step) * step;
    for (let y = start; y <= 0; y += step) {
      const u = -y / len;
      const spread = width * (0.72 + 0.28 * u);
      g.lineTo(spread * 1.12, Math.max(-len, y - step * 0.5));
      g.lineTo(spread * 0.8, Math.min(0, y + step * 0.3));
    }
    g.lineTo(width * 0.7, 0);
    g.closePath();
    if (pass === 0) { setLine(g, CONTRAST[biome].contour, 5); g.stroke(); g.fillStyle = danger; }
    else g.fillStyle = pass === 1 ? c.jet : c.jetCore;
    g.fill();
  }
}

/* ------------------------------------------------------------------ Poche d'air */

export function drawAirPocket(g, r, ratio, t, seed, calm) {
  const c = PROPS.bubble;
  const live = r * (0.45 + 0.55 * ratio);
  const wob = calm ? 0 : t;
  g.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * TAU;
    const k = live * (1 + 0.035 * Math.sin(a * 3 + wob * 1.7 + seed) + 0.02 * Math.sin(a * 5 - wob * 2.3));
    const x = Math.cos(a) * k * 1.06, y = Math.sin(a) * k * 0.94;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.closePath();
  g.fillStyle = alpha(c.base, 0.42); g.fill();
  setLine(g, c.ink, LINE.body); g.stroke();
  setLine(g, c.light, 2.6);
  g.beginPath(); g.arc(0, 0, live * 0.78, 3.5, 4.6); g.stroke();
  g.beginPath(); g.arc(0, 0, live * 0.78, 4.8, 5.02); g.stroke();
  setLine(g, c.shade, 2);
  g.beginPath(); g.arc(0, 0, live * 0.8, 0.5, 1.5); g.stroke();
  // Bulles captives : « ici, on respire ».
  for (let i = 0; i < 5; i++) {
    const u = (wob * 0.22 + i / 5 + hash(seed + i)) % 1;
    const x = (hash(seed + i * 7) - 0.5) * live * 0.9;
    const size = (2.5 + 3.5 * hash(seed + i * 3)) * Math.sin(u * Math.PI);
    disc(g, x, live * (0.6 - 1.15 * u), Math.max(0.5, size), alpha(c.light, 0.85), c.ink, 1.4);
  }
}

/* ------------------------------------------------------------------ Courant : traits d'eau qui filent */

export function drawCurrent(g, cur, t, biome, calm) {
  const power = Math.hypot(cur.fx, cur.fy) || 1;
  const dx = cur.fx / power, dy = cur.fy / power;
  const level = cur.strength ?? 1;
  const n = clamp(Math.round((cur.w * cur.h) / 7000), 6, 40);
  const speed = calm ? 40 : clamp(power * 0.6, 90, 330);
  const across = Math.abs(dx) * cur.h + Math.abs(dy) * cur.w;
  const along = Math.abs(dx) * cur.w + Math.abs(dy) * cur.h;
  const cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2;
  const tone = mix(BIOMES[biome].particle, '#fff8e6', 0.3);
  setLine(g, tone, 2.6);
  g.globalAlpha = 0.14 + level * 0.62;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const seed = cur.id * 97 + i;
    const u = (hash(seed) + (t * speed * (0.7 + 0.6 * hash(seed + 5000))) / along) % 1;
    const v = (hash(seed + 900) - 0.5) * across * 0.92;
    const s = (u - 0.5) * along;
    const len = (24 + 60 * hash(seed + 300)) * Math.sin(u * Math.PI) * (0.35 + 0.65 * level);
    if (len < 5) continue;
    const bend = Math.sin(t * 2 + i) * 4;
    const hx = cx + dx * s - dy * v, hy = cy + dy * s + dx * v;
    g.moveTo(hx - dx * len, hy - dy * len);
    g.quadraticCurveTo(hx - dx * len * 0.5 - dy * bend, hy - dy * len * 0.5 + dx * bend, hx, hy);
    if (i % 3 === 0 && level > 0.3) {
      g.moveTo(hx - dx * 8 - dy * 5.5, hy - dy * 8 + dx * 5.5);
      g.lineTo(hx, hy);
      g.lineTo(hx - dx * 8 + dy * 5.5, hy - dy * 8 - dx * 5.5);
    }
  }
  g.stroke();
  g.globalAlpha = 1;
}

/* ------------------------------------------------------------------ Outils */

/** Onde du harpon : trois croissants pleins portés par le front (rayon r, demi-ouverture half), axe +x. */
export function drawHarpoonWave(g, r, half) {
  for (let i = 2; i >= 0; i--) {
    const q = r - i * 15;
    if (q < 10) continue;
    const a = half * (1 - i * 0.16);
    const thick = 9 - i * 2.4;
    g.beginPath();
    g.arc(0, 0, q, -a, a);
    // Dos du croissant : même corde, ventre plus plat.
    g.quadraticCurveTo(q * (2 - Math.cos(a)) - thick * 2.2, 0, q * Math.cos(a), -q * Math.sin(a));
    g.closePath();
    setLine(g, INK.sea, 5); g.stroke();
    g.fillStyle = i ? PROPS.bubble.base : PROPS.bubble.light;
    g.fill();
  }
}

/** Leurre : petit poisson de laiton à ressort, qui clignote. */
export function drawDecoy(g, t) {
  const c = PROPS.boat;
  flat(g, P('M-9,0 L-19,-7 L-16,0 L-19,7 Z'), c.base, INK.sea, 2.4);
  cel(g, P('M14,0 C10,-9 -4,-10 -11,0 C-4,10 10,9 14,0 Z'), { base: c.brass, shade: UI.brassDark, light: UI.brassLight, ink: INK.sea }, { dark: 4, lit: 2, lw: 2.6 });
  disc(g, 6, -1.5, 2.2, INK.sea);
  strokeP(g, 'M-2,-6 Q-5,0 -2,6', UI.brassDark, 1.6);
  line(g, 0, -9, 0, -16, INK.sea, 2);
  const on = Math.sin(t * 9) > 0;
  disc(g, 0, -18, 4, on ? UI.focus : UI.brassDark, INK.sea, 2);
  if (on) sparkle(g, 0, -18, 13, UI.focus);
}
