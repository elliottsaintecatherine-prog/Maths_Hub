/** Créatures, tournées vers la droite, ancrées au centre du corps. */
import { CREATURES, LINE, CONTRAST, INK, alpha, mix } from '../theme.js';
import { TAU, P, cel, flat, disc, strokeP, setLine, hatch, star, clamp, lerp } from './shapes.js';

/* ------------------------------------------------------------------ Requin 170 × 62 */

const SHARK = 'M85,-3 C68,-14 48,-20 26,-21 C20,-22 14,-23 8,-41 C-6,-38 -14,-30 -20,-20 C-40,-16 -58,-9 -68,-4 C-74,-10 -82,-22 -90,-31 C-88,-18 -84,-8 -80,-1 C-84,6 -88,14 -87,21 C-79,18 -72,10 -66,5 C-48,11 -30,17 -8,20 C20,23 46,20 62,13 C70,9 78,3 85,-3 Z';
const SHARK_OPEN = 'M88,-10 C70,-20 48,-23 26,-22 C20,-22 14,-23 8,-41 C-6,-38 -14,-30 -20,-20 C-40,-16 -58,-9 -68,-4 C-74,-10 -82,-22 -90,-31 C-88,-18 -84,-8 -80,-1 C-84,6 -88,14 -87,21 C-79,18 -72,10 -66,5 C-48,11 -30,17 -8,20 C16,24 36,27 52,26 L70,24 C68,18 56,8 46,2 C60,0 76,-3 88,-10 Z';

export function drawShark(g, open = false) {
  const c = CREATURES.shark;
  // Pectorale du fond
  flat(g, P('M22,14 C20,26 12,34 2,38 C4,28 4,20 6,14 Z'), c.shade, c.ink);
  const body = P(open ? SHARK_OPEN : SHARK);
  cel(g, body, { base: c.body, shade: c.shade, light: mix(c.body, c.light, 0.35), ink: c.ink }, {
    under: true, dark: 0, lit: 3, details: (k) => {
      k.fillStyle = c.light;
      k.fill(P(open
        ? 'M46,2 C58,8 68,18 72,28 L40,34 L-60,24 C-50,6 -30,4 -4,5 C16,6 34,6 46,2 Z'
        : 'M90,-2 C66,2 40,6 6,5 C-20,4 -44,3 -70,6 L-50,30 L60,30 Z'));
      k.fillStyle = mix(c.light, c.body, 0.4);
      k.fill(P('M-70,8 C-30,18 20,22 72,8 L70,34 L-60,34 Z'));
      setLine(k, alpha(c.ink, 0.35), LINE.hair);
      k.stroke(P('M-6,-30 l10,-6 M-10,-25 l14,-8 M-14,-19 l18,-9 M-62,-3 q30,-5 60,-6 M-84,-20 l5,12'));
    }
  });
  strokeP(g, 'M34,-9 q-5,8 -1,16 M27,-9 q-5,8 -1,16 M20,-8 q-5,8 -1,14', c.ink, 2.2);
  flat(g, P('M14,10 C6,18 -2,28 -16,33 C-14,22 -10,14 -4,9 Z'), c.body, c.ink);
  if (open) {
    flat(g, P('M46,2 C60,0 74,-3 86,-9 L69,23 C66,17 57,8 46,2 Z'), c.accent, c.ink, 2.4);
    flat(g, P(`${TEETH_UP} ${TEETH_LOW}`), c.eye, c.ink, 1.75);
  } else {
    strokeP(g, 'M78,4 C68,6 58,8 52,4', c.ink, 2.4);
    flat(g, P('M75,4.6 l-2,5 l-3,-4 Z M67,6.4 l-2,5 l-3,-4.4 Z'), c.eye, c.ink, 1.2);
  }
  disc(g, 57, open ? -11 : -7, 4.6, c.eye, c.ink, 2.4);
  disc(g, 58.4, open ? -10.6 : -6.4, 1.9, c.ink);
  strokeP(g, open ? 'M50,-18 L64,-12' : 'M50,-13 L64,-9', c.ink, 3.4);
}
const TEETH_UP = 'M84,-9 L81,1 L77,-6 L73,5 L69,-4 L64,6 L60,-2 L55,5 L52,0 Z';
const TEETH_LOW = 'M69,23 L69,13 L64,18 L62,9 L58,13 L54,5 L52,6 Z';
/** Dents seules, redessinées au-dessus de l'obscurité. */
export function drawSharkTeeth(g) {
  g.fillStyle = CREATURES.shark.eye;
  g.fill(P(TEETH_UP)); g.fill(P(TEETH_LOW));
}
/** Gueule ouverte à poser sur le sprite fermé. */
export function drawSharkMaw(g) {
  const c = CREATURES.shark;
  flat(g, P('M46,1 C60,0 74,-3 86,-9 L69,23 L56,24 C52,16 50,8 46,1 Z'), c.accent, c.ink);
  flat(g, P('M44,2 C54,10 62,18 69,23 C62,28 50,28 38,24 Z'), c.light, c.ink, 2.4);
  flat(g, P(TEETH_UP), c.eye, c.ink, 1.75);
  flat(g, P(TEETH_LOW), c.eye, c.ink, 1.75);
}

/* ------------------------------------------------------------------ Poisson-lanterne 116 × 84 */

export function drawAngler(g) {
  const c = CREATURES.anglerfish;
  // Queue et nageoire dorsale minuscules
  flat(g, P('M-44,2 L-62,-14 L-56,2 L-62,17 Z'), c.shade, c.ink);
  flat(g, P('M-22,-31 L-34,-43 L-30,-26 Z M-8,-36 L-16,-47 L-14,-33 Z'), c.shade, c.ink, 2.6);
  strokeP(g, 'M14,-32 C16,-50 34,-56 46,-42', c.ink, 6.4);
  strokeP(g, 'M14,-32 C16,-50 34,-56 46,-42', c.body, 2.4);
  // Gueule
  flat(g, P('M50,-10 C28,-8 6,-4 -2,4 C8,16 32,24 54,22 C58,10 56,-2 50,-10 Z'), mix(c.shade, c.ink, 0.55), c.ink);
  const maw = P('M52,-10 C38,-31 20,-39 -4,-37 C-32,-34 -48,-16 -48,2 C-48,24 -28,40 0,41 C24,42 46,37 57,21 C36,23 12,16 0,4 C10,-6 32,-9 52,-10 Z');
  cel(g, maw, { base: c.body, shade: c.shade, light: c.light, ink: c.ink }, {
    under: true, dark: 9, lit: 3, details: (k) => {
      hatch(k, -46, 14, 100, 30, alpha(c.ink, 0.32), 6);
      strokeP(k, 'M-34,-14 q5,-5 10,-6 M-38,-4 q4,-3 8,-3', c.light, 1.75);
      k.fillStyle = c.light;
      k.beginPath();
      for (const [x, y, r] of [[-30, 8, 2.4], [-22, 18, 2], [-36, 14, 1.6], [-14, 28, 2.2], [8, 33, 1.8], [-16, -26, 1.8]]) { k.moveTo(x + r, y); k.arc(x, y, r, 0, TAU); }
      k.fill();
    }
  });
  // Dents irrégulières
  flat(g, P('M50,-10 L48,4 L43,-9 L39,8 L33,-7.6 L30,3 L25,-6 L21,9 L15,-3 L12,4 L8,0 Z'), c.eye, c.ink, 1.75);
  flat(g, P('M54,21 L53,5 L47,22 L43,9 L38,21 L34,11 L29,19 L25,8 L19,16 L16,10 L11,12 Z'), c.eye, c.ink, 1.75);
  // Œil et pectorale
  disc(g, 20, -21, 7, c.eye, c.ink, 2.6);
  disc(g, 22.4, -20, 2.6, c.ink);
  strokeP(g, 'M11,-30 L29,-24', c.ink, 3.6);
  flat(g, P('M-22,8 L-36,16 L-32,20 L-34,27 L-20,20 Z'), c.shade, c.ink, 2.6);
}
/** Bout de la canne, dans le repère du poisson. */
export const ANGLER_LURE = [46, -42];

export function drawLure(g, t, contour) {
  const c = CREATURES.anglerfish.accent;
  setLine(g, contour, 4.6);
  for (let pass = 0; pass < 2; pass++) {
    if (pass) setLine(g, c, 1.75);
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = t * 0.8 + (i * TAU) / 4;
      g.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
      g.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
    }
    g.stroke();
  }
  disc(g, 0, 0, 4.8, c, contour, 2.2);
}

/* ------------------------------------------------------------------ Méduse : cloche 46 × 34, filaments 40 */

export function drawJelly(g) {
  const c = CREATURES.jellyfish;
  const ribbons = ['M-15,-6 C-19,6 -11,14 -16,34', 'M-7,-5 C-11,8 -3,18 -8,40', 'M1,-5 C-3,10 6,16 0,42', 'M9,-5 C5,8 13,18 8,39', 'M16,-6 C12,6 20,14 16,32'];
  for (const d of ribbons) strokeP(g, d, c.ink, 6.4);
  for (const d of ribbons) strokeP(g, d, c.accent, 3);
  const bell = P('M-24,-10 C-26,-30 -14,-40 0,-40 C14,-40 26,-30 24,-10 L19,-2 L15,-9 L10,-1 L5,-8 L0,0 L-5,-8 L-10,-1 L-15,-9 L-19,-2 Z');
  cel(g, bell, { base: c.body, shade: c.shade, light: c.light, ink: c.ink }, {
    under: true, dark: 8, lit: 2.4, details: (k) => {
      k.fillStyle = c.light;
      k.fill(P('M-14,-28 a5,4 -30 1 0 9,-4 a5,4 -30 1 0 -9,4 Z M7,-31 a3,2.4 0 1 0 6,1 a3,2.4 0 1 0 -6,-1 Z'));
      strokeP(k, 'M-24,-12 Q0,-19 24,-12', c.ink, 1.4);
    }
  });
  disc(g, -5, -20, 2.7, c.eye, c.ink, 1.4);
  disc(g, 6, -20, 2.7, c.eye, c.ink, 1.4);
}

/* ------------------------------------------------------------------ Poisson doré 34 × 20 */

export function drawGoldfish(g) {
  const c = CREATURES.goldfish;
  flat(g, P('M-7,0 C-12,-12 -22,-11 -19,-3 C-18,-1 -18,1 -19,3 C-22,11 -12,12 -7,0 Z'), c.light, c.ink, 2.4);
  cel(g, P('M17,0 C13,-10 -2,-12 -10,0 C-2,12 13,10 17,0 Z'), { base: c.body, shade: c.shade, light: c.light, ink: c.ink }, {
    under: true, dark: 4, lit: 2, lw: 2.6, details: (k) => strokeP(k, 'M4,-7 Q0,0 4,7 M-1,-5 Q-4,0 -1,5', c.shade, 1.6)
  });
  disc(g, 10, -2, 2.3, c.accent, c.ink, 1.3);
  disc(g, 10.6, -1.8, 1, c.ink);
}

/* ------------------------------------------------------------------ Murène : corps vivant, tête 34 */

export function drawMorayHead(g, open) {
  const c = CREATURES.moray;
  const j = open * 13;
  flat(g, new Path2D(`M-14,4 C-4,2 8,${2 + j * 0.3} 23,${3 + j} L19,${9 + j} C8,${12 + j} -8,14 -16,11 Z`), c.light, c.ink);
  if (open > 0.05) {
    flat(g, new Path2D(`M-6,2 L25,-2 L21,${4 + j} C10,${4 + j * 0.6} 0,6 -6,2 Z`), c.accent, c.ink, 2);
    flat(g, new Path2D(`M25,-2 L22,6 L18,-1 L15,6 L11,0 L8,5 L4,1 Z M21,${4 + j} L19,${j - 4} L15,${3 + j * 0.8} L12,${j * 0.6 - 3} L8,${4 + j * 0.5} Z`), c.eye, c.ink, 1.4);
  }
  cel(g, P('M-18,-2 C-18,-13 -6,-17 6,-15 C16,-13 25,-9 27,-3 C22,1 8,2 -8,4 C-14,5 -18,3 -18,-2 Z'), { base: c.body, shade: c.shade, light: mix(c.body, c.light, 0.5), ink: c.ink }, {
    under: true, dark: 4, lit: 2, details: (k) => {
      k.fillStyle = c.shade;
      k.fill(P('M-12,-9 a3,2.4 0 1 0 6,0 a3,2.4 0 1 0 -6,0 Z M-4,-13 a2,1.6 0 1 0 4,0 a2,1.6 0 1 0 -4,0 Z'));
    }
  });
  disc(g, 11, -8, 4.2, c.eye, c.ink, 2.2);
  disc(g, 12.6, -7.6, 1.7, c.ink);
  strokeP(g, 'M5,-15 L17,-10.6', c.ink, 3);
}

/** Gueule seule, redessinée au-dessus de l'obscurité : gencive et dents de la pose ouverte. */
export function drawMorayMaw(g, contour) {
  const c = CREATURES.moray;
  flat(g, P('M-6,2 L25,-2 L21,17 C10,11.8 0,6 -6,2 Z'), c.accent, contour, 2.4);
  flat(g, P('M25,-2 L22,6 L18,-1 L15,6 L11,0 L8,5 L4,1 Z M21,17 L19,9 L15,13.4 L12,4.8 L8,10.5 Z'), c.eye, contour, 1.4);
}

/** Corps en ruban, de la tanière (0, 0) à la tête (dx, dy). */
export function drawMorayBody(g, dx, dy, t, biome) {
  const c = CREATURES.moray;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const wave = Math.min(16, len * 0.13) * (1 + 0.15 * Math.sin(t * 2.4));
  const trace = (lift) => {
    g.beginPath();
    g.moveTo(-dx / len * 8 + nx * lift, -dy / len * 8 + ny * lift + (nx ? 0 : lift));
    g.bezierCurveTo(
      dx * 0.33 + nx * wave * 2, dy * 0.33 + ny * wave * 2 + lift,
      dx * 0.66 - nx * wave * 2, dy * 0.66 - ny * wave * 2 + lift,
      dx, dy + lift
    );
  };
  // Trou à bord sombre
  g.beginPath(); g.ellipse(0, 0, 24, 20, 0, 0, TAU);
  g.fillStyle = CONTRAST[biome].contour; g.fill();
  setLine(g, alpha(INK.pale, 0.35), LINE.thin);
  g.beginPath(); g.ellipse(0, 0, 25, 21, 0, 3.4, 5.6); g.stroke();
  trace(0); setLine(g, c.ink, 28); g.stroke();
  setLine(g, c.light, 22); g.stroke();
  trace(-3); setLine(g, c.shade, 17); g.stroke();
  trace(-4.2); setLine(g, c.body, 13.6); g.stroke();
  // Taches le long du dos
  g.fillStyle = c.shade;
  g.beginPath();
  const n = Math.floor(len / 15);
  for (let i = 1; i < n; i++) {
    const u = i / n, v = 1 - u;
    const bx = 3 * v * v * u * (dx * 0.33 + nx * wave * 2) + 3 * v * u * u * (dx * 0.66 - nx * wave * 2) + u * u * u * dx;
    const by = 3 * v * v * u * (dy * 0.33 + ny * wave * 2) + 3 * v * u * u * (dy * 0.66 - ny * wave * 2) + u * u * u * dy;
    const r = i % 2 ? 3 : 2;
    const y = by - 4 + (i % 2 ? 2.4 : -2.4);
    g.moveTo(bx + r, y); g.arc(bx, y, r, 0, TAU);
  }
  g.fill();
}

/* ------------------------------------------------------------------ Léviathan 420 × 150 */

export const LEVI_SEGMENTS = 11;
export const leviRadius = (i) => lerp(56, 11, Math.pow(i / (LEVI_SEGMENTS - 1), 0.85));

/** Un segment du corps, à cuire : anneau de chair, plaque d'os et épine dorsale. */
export function drawLeviSegment(g, i) {
  const c = CREATURES.leviathan;
  const r = leviRadius(i);
  const w = r * 0.62;
  if (i < LEVI_SEGMENTS - 1) {
    flat(g, new Path2D(`M${-w * 0.2},${-r * 0.8} L${-w * 1.5},${-r * 1.55} L${-w * 1.1},${-r * 0.55} Z`), c.light, c.ink, LINE.bold);
  }
  const ring = new Path2D(`M${w},${-r * 0.62} C${w * 1.35},${-r * 0.2} ${w * 1.35},${r * 0.3} ${w * 0.8},${r * 0.75} C0,${r * 1.02} ${-w * 0.8},${r * 0.86} ${-w * 1.2},${r * 0.5} C${-w * 1.5},0 ${-w * 1.4},${-r * 0.5} ${-w * 0.9},${-r * 0.82} C${-w * 0.2},${-r * 1.04} ${w * 0.6},${-r * 0.95} ${w},${-r * 0.62} Z`);
  cel(g, ring, { base: c.body, shade: c.shade, light: null, ink: c.ink }, {
    under: true, dark: r * 0.3, lw: LINE.bold, details: (k) => {
      hatch(k, -w * 2, r * 0.1, w * 4, r, alpha(c.ink, 0.5), 7);
      // Joint de braise
      setLine(k, c.accent, 3);
      k.beginPath(); k.moveTo(-w * 0.95, -r * 0.7); k.quadraticCurveTo(-w * 1.25, 0, -w * 0.9, r * 0.5); k.stroke();
    }
  });
  const plate = new Path2D(`M${w * 0.86},${-r * 0.66} C${w * 0.4},${-r * 1.02} ${-w * 0.4},${-r * 1.06} ${-w * 0.86},${-r * 0.84} C${-w * 1.05},${-r * 0.5} ${-w * 1.05},${-r * 0.34} ${-w * 0.8},${-r * 0.16} C0,${-r * 0.3} ${w * 0.6},${-r * 0.24} ${w * 1.06},${-r * 0.1} C${w * 1.1},${-r * 0.36} ${w * 1.02},${-r * 0.5} ${w * 0.86},${-r * 0.66} Z`);
  cel(g, plate, { base: c.light, shade: mix(c.light, c.body, 0.5), light: null, ink: c.ink }, { under: true, dark: r * 0.17, lw: 2.6 });
}

export function drawLeviTail(g) {
  const c = CREATURES.leviathan;
  flat(g, P('M6,-5 L-34,-34 L-24,-6 L-46,0 L-24,8 L-34,32 L6,6 Z'), c.light, c.ink, LINE.bold);
  strokeP(g, 'M0,0 L-34,0 M-4,-4 L-26,-22 M-4,5 L-26,21', c.ink, 2);
}

/** Tête cuirassée ; open 0..1 = ouverture de la gueule. */
export function drawLeviHead(g, open) {
  const c = CREATURES.leviathan;
  const j = open * 34;
  const bone = { base: c.light, shade: mix(c.light, c.body, 0.5), light: mix(c.light, '#fff8e6', 0.5), ink: c.ink };
  // Mâchoire basse
  const jaw = new Path2D(`M-34,22 C-10,30 30,${30 + j * 0.8} 84,${20 + j} L78,${40 + j} C40,${58 + j * 0.9} -6,60 -38,48 Z`);
  if (open > 0.03) {
    flat(g, new Path2D(`M-20,16 L92,6 L82,${24 + j} C40,${30 + j * 0.8} 0,34 -20,16 Z`), c.shade, c.ink, LINE.bold);
    g.fillStyle = c.accent;
    g.fill(new Path2D(`M-14,18 L34,16 L28,${22 + j * 0.5} C10,${26 + j * 0.3} -4,28 -14,18 Z`));
  }
  cel(g, jaw, bone, { under: true, dark: 9, lit: 0, lw: LINE.bold });
  flat(g, new Path2D(`M82,${21 + j} L76,${3 + j} L68,${25 + j * 0.95} L58,${9 + j * 0.9} L50,${28 + j * 0.85} L40,${14 + j * 0.75} L32,${29 + j * 0.7} L22,${18 + j * 0.5} L16,${28 + j * 0.45} Z`), CREATURES.anglerfish.eye, c.ink, 2.4);
  // Crâne
  const skull = P('M-52,-44 C-30,-66 10,-62 44,-42 C70,-32 94,-18 104,-2 L98,14 C60,20 20,24 -16,26 C-40,26 -56,14 -60,-8 C-62,-24 -60,-36 -52,-44 Z');
  cel(g, skull, { base: c.body, shade: c.shade, light: null, ink: c.ink }, { under: true, dark: 12, lw: LINE.bold });
  flat(g, P('M96,13 L92,32 L82,16 L74,34 L64,18 L56,30 L46,20 L38,30 L28,22 Z'), CREATURES.anglerfish.eye, c.ink, 2.4);
  // Cinq plaques d'os, joints de braise
  setLine(g, c.accent, 9);
  const plates = [
    'M-50,-42 C-34,-58 -16,-60 -4,-56 L-8,-30 L-48,-22 Z',
    'M4,-55 C22,-52 36,-46 46,-40 L36,-22 L0,-29 Z',
    'M52,-36 C74,-28 92,-16 101,-3 L96,8 L70,6 L44,-20 Z',
    'M-50,-14 L-12,-21 L-6,2 L-22,18 C-40,18 -50,4 -50,-14 Z',
    'M30,4 L64,10 L60,15 C40,18 14,21 -8,20 L4,4 Z'
  ];
  for (const d of plates) g.stroke(P(d));
  for (const d of plates) cel(g, P(d), bone, { under: true, dark: 5, lit: 2.5, lw: 3 });
  // Cornes de la nuque
  flat(g, P('M-34,-52 L-66,-84 L-52,-44 Z M-10,-57 L-30,-86 L-26,-55 Z'), c.light, c.ink, LINE.bold);
  strokeP(g, 'M62,-14 l8,3 M76,-9 l7,4', c.ink, 2.6);
  drawLeviEye(g);
}
/** Œil fendu, aussi redessiné au-dessus de l'obscurité. */
export function drawLeviEye(g) {
  const c = CREATURES.leviathan;
  flat(g, P('M-2,-6 C6,-20 24,-20 34,-8 C24,2 8,2 -2,-6 Z'), c.eye, c.ink, LINE.bold);
  flat(g, P('M17,-16 Q23,-7 17,0 Q12,-7 17,-16 Z'), c.ink, null);
  strokeP(g, 'M-6,-14 L38,-14', c.ink, 5);
}

/* ------------------------------------------------------------------ Signes d'état */

/** Alerte : étiquette pointue avec point d'exclamation. */
export function drawAlert(g, k, biome) {
  const s = clamp(k, 0, 1);
  if (s <= 0) return;
  g.save();
  g.scale(s, s);
  star(g, 0, 0, 19, 0.66, 8, 0.2);
  setLine(g, CONTRAST[biome].contour, 5); g.stroke();
  g.fillStyle = CREATURES.anglerfish.eye; g.fill();
  flat(g, P('M-3.4,-11 L3.4,-11 L1.8,3 L-1.8,3 Z M-2.6,7 h5.2 v4.6 h-5.2 Z'), CONTRAST[biome].contour, null);
  g.restore();
}

/** Étourdi : trois étoiles qui tournent. */
export function drawStun(g, t, r, biome) {
  for (let i = 0; i < 3; i++) {
    const a = t * 3.2 + (i * TAU) / 3;
    star(g, Math.cos(a) * r, Math.sin(a) * r * 0.32, 7.5, 0.45, 5, a);
    setLine(g, CONTRAST[biome].contour, 4.4); g.stroke();
    g.fillStyle = '#fff0b4'; g.fill();
  }
}
