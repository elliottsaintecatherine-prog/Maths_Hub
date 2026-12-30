/** Butin : perles (diamètre 20), trésors et reliques (boîte de 48 centrée sur l'origine). */
import { LOOT, LINE, PROPS, DIVER, alpha, mix } from '../theme.js';
import { FIND_ART } from './finds/index.js';
import { TAU, P, cel, flat, disc, line, strokeP, setLine, hatch } from './shapes.js';

const T = LOOT.treasure;
const BRONZE = LOOT.relic;
const GOLD = LOOT.gold;

const radiusOf = (rarity) => (rarity === 'mythic' ? 13 : 10);

/** Rayons des perles rares : 4 fixes (dorée) ou 5 tournants (mythique). */
export function drawPearlRays(g, rarity, turn) {
  const c = LOOT[rarity], gold = rarity === 'gold', r = radiusOf(rarity), n = gold ? 4 : 5;
  const from = r + 3.4, to = r + (gold ? 7 : 8.5);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = turn + (i * TAU) / n + (gold ? Math.PI / 4 : -Math.PI / 2);
    g.moveTo(Math.cos(a) * from, Math.sin(a) * from);
    g.lineTo(Math.cos(a) * to, Math.sin(a) * to);
  }
  setLine(g, c.ink, 4.4); g.stroke();
  setLine(g, c.light, 1.9); g.stroke();
}

/** Perle : la rareté se lit au motif. */
export function drawPearl(g, rarity, turn = 0, rays = true) {
  const c = LOOT[rarity] ?? LOOT.white;
  const r = radiusOf(rarity);
  if (rays && (rarity === 'gold' || rarity === 'mythic')) drawPearlRays(g, rarity, turn);
  if (rarity === 'black') disc(g, 0, 0, r + 2.2, c.light);
  const ball = r === 13 ? P('M13,0 A13,13 0 1 1 -13,0 A13,13 0 1 1 13,0 Z') : P('M10,0 A10,10 0 1 1 -10,0 A10,10 0 1 1 10,0 Z');
  cel(g, ball, { ...c, light: null }, {
    lw: 2, dark: r * 0.34, details: (k) => {
      if (rarity === 'blue') strokeP(k, 'M-6.5,3.5 A7.2,7.2 0 0 0 6.5,3.5', c.light, 1.8);
      if (rarity === 'gold') strokeP(k, 'M-6.8,2 A7,7 0 0 0 6.8,2 M-4.6,6 A7,7 0 0 0 4.6,6', c.light, 1.6);
      if (rarity === 'black') {
        k.fillStyle = c.light;
        k.fill(P('M-8,-1 A8,8 0 0 1 2,-8 A9.5,9.5 0 0 0 -4.4,3 Q-7,2 -8,-1 Z'));
      }
      if (rarity === 'mythic') {
        k.fillStyle = c.light;
        k.fill(P('M5,-11 C-6,-9 -8,-3 -1,0 C5,3 2,8 -5,11 C6,10 10,4 4,-1 C-1,-5 0,-8 5,-11 Z'));
      }
    }
  });
  if (rarity === 'black') return;
  g.fillStyle = c.light;
  g.beginPath();
  g.ellipse(-r * 0.4, -r * 0.46, r * 0.27, r * 0.19, -0.7, 0, TAU);
  g.fill();
}

const draw = {
  treasure_coins(g) {
    // Bourse soudée, pièces rondes.
    cel(g, P('M-9,-9 C-21,-2 -22,18 -8,19 L11,19 C23,17 20,-2 8,-9 Z'), T, { dark: 5, lit: 3 });
    strokeP(g, 'M-7,-4 q-4,8 -3,15 M7,-4 q4,7 3,13', T.shade, 2);
    flat(g, P('M-12,-17 C-8,-22 -4,-15 0,-19 C4,-23 8,-16 12,-18 L8,-9 L-9,-9 Z'), T.base, T.ink, 2.6);
    strokeP(g, 'M-11,-9 Q0,-5 10,-9', T.ink, 5); strokeP(g, 'M-11,-9 Q0,-5 10,-9', PROPS.boat.rope, 2.2);
    for (const [x, y] of [[13, 15], [-15, 17], [3, 9]]) {
      disc(g, x, y, 6.5, GOLD.base, T.ink, 2.2);
      setLine(g, GOLD.shade, 1.4); g.beginPath(); g.arc(x, y, 3.6, 0, TAU); g.stroke();
      setLine(g, GOLD.light, 1.8); g.beginPath(); g.arc(x, y, 5, 3.4, 4.8); g.stroke();
    }
  },
  treasure_amphora(g) {
    const c = { base: '#c0713a', shade: '#84431f', light: '#e9a56c', ink: T.ink };
    for (const d of ['M-5,-14 C-18,-17 -18,-3 -10,-1', 'M5,-14 C18,-17 18,-3 10,-1']) { strokeP(g, d, c.ink, 7); strokeP(g, d, c.base, 2.8); }
    cel(g, P('M-5,-15 L-4,-9 C-14,-5 -15,6 -4,20 L4,20 C15,6 14,-5 4,-9 L5,-15 Z'), c, {
      dark: 5, lit: 2.5, details: (k) => {
        strokeP(k, 'M-16,-1 H16 M-16,5 H16', c.ink, 1.6);
        strokeP(k, 'M-13,2 l3,-2 l3,3 l3,-3 l3,3 l3,-3 l3,3 l3,-3 l3,3', T.light, 1.6);
      }
    });
    flat(g, P('M-7,-21 h14 v6 h-14 Z'), '#c8452f', c.ink, 2.6);
    strokeP(g, 'M-4,-15 v4 M3,-15 v2.5', '#c8452f', 2.4);
  },
  treasure_sextant(g) {
    const c = { base: '#c9973f', shade: '#7d5520', light: '#f0d08a', ink: T.ink };
    for (const d of ['M0,-18 L-17,11', 'M0,-18 L17,11', 'M-9,-2 H9']) strokeP(g, d, c.ink, 7);
    for (const d of ['M0,-18 L-17,11', 'M0,-18 L17,11', 'M-9,-2 H9']) strokeP(g, d, c.base, 2.8);
    cel(g, P('M-20,8 C-9,19 9,19 20,8 L17,17 C7,25 -7,25 -17,17 Z'), c, { dark: 3, lit: 2, lw: 2.6 });
    strokeP(g, 'M-12,15 l-1.2,3 M-6,17.5 l-.6,3 M0,18 v3.4 M6,17.5 l.6,3 M12,15 l1.2,3', c.ink, 1.3);
    strokeP(g, 'M0,-18 L7,17', c.ink, 6); strokeP(g, 'M0,-18 L7,17', c.light, 2.2);
    flat(g, P('M-18,-10 L-3,-14 L-2,-8 L-17,-4 Z'), c.shade, c.ink, 2.4);
    disc(g, 0, -18, 4.6, c.light, c.ink, 2.4);
  },
  treasure_crown(g) {
    cel(g, P('M-20,14 L-22,-8 L-11,2 L-1,-15 L10,2 L22,-8 L19,14 C8,19 -9,19 -20,14 Z'), { base: GOLD.base, shade: GOLD.shade, light: GOLD.light, ink: T.ink }, {
      dark: 5, lit: 2.5, details: (k) => strokeP(k, 'M-21,8 C-9,13 9,13 20,8', T.ink, 1.6)
    });
    disc(g, -22, -10, 3.6, GOLD.light, T.ink, 2); disc(g, 22, -10, 3.6, GOLD.base, T.ink, 2); disc(g, -1, -17, 4.2, GOLD.light, T.ink, 2);
    // Balanes à la place des pierres
    for (const [x, y, r] of [[-10, 7, 4.2], [1, 9, 4.8], [11, 6, 3.8]]) {
      disc(g, x, y, r, '#efe0cf', T.ink, 1.8); disc(g, x, y, r * 0.38, '#7f6a86');
    }
  },
  treasure_idol(g) {
    const c = { base: '#434955', shade: '#23262f', light: '#a8592f', ink: '#0d1016' };
    cel(g, P('M-15,21 L-16,13 L-12,12 C-15,6 -14,1 -10,-2 C-15,-7 -14,-17 -7,-19 L-9,-23 L9,-23 L7,-19 C14,-17 15,-7 10,-2 C14,1 15,6 12,12 L16,13 L15,21 Z'), c, {
      dark: 5, lit: 2.6, details: (k) => { strokeP(k, 'M-18,14 H18', c.ink, 1.6); hatch(k, 4, 0, 14, 20, alpha('#0d1016', 0.6), 4); }
    });
    // Yeux ronds et sourire de braise
    disc(g, -5, -11, 3.6, '#e9a56c', c.ink, 1.8); disc(g, 5, -11, 3.6, '#e9a56c', c.ink, 1.8);
    disc(g, -4.4, -10.6, 1.4, c.ink); disc(g, 5.6, -10.6, 1.4, c.ink);
    strokeP(g, 'M-6,-5 Q0,0 6,-5', '#e9a56c', 2.2);
    strokeP(g, 'M-12,2 Q-4,9 0,5 Q4,9 12,2', '#a8592f', 2.6);
    disc(g, 0, 9, 2.4, '#e9a56c');
  },
  relic_lagon(g) {
    // Cloche
    strokeP(g, 'M-5,-17 C-5,-24 5,-24 5,-17', BRONZE.ink, 6.6); strokeP(g, 'M-5,-17 C-5,-24 5,-24 5,-17', PROPS.chest.metal, 2.6);
    flat(g, P('M-4,14 h8 v5 a4,4 0 0 1 -8,0 Z'), PROPS.chest.metal, BRONZE.ink, 2.4);
    cel(g, P('M-19,14 C-12,8 -13,-2 -11,-9 C-9,-16 -5,-18 0,-18 C5,-18 9,-16 11,-9 C13,-2 12,8 19,14 C10,18 -10,18 -19,14 Z'), BRONZE, {
      dark: 5, lit: 3, details: (k) => {
        strokeP(k, 'M-18,8 C-8,12 8,12 18,8 M-12,-8 C-5,-5 5,-5 12,-8', BRONZE.ink, 1.5);
        strokeP(k, 'M-9,2 q2.2,-4 4.5,0 t4.5,0 t4.5,0 t4.5,0', BRONZE.light, 2);
      }
    });
  },
  relic_kelp(g) {
    // Masque de bois tressé d'algues
    const wood = { base: '#8a6a3a', shade: '#553c22', light: '#c99a45', ink: '#170f0b' };
    strokeP(g, 'M-12,-15 C-22,-20 -16,-24 -22,-23 M0,-20 C-4,-26 4,-24 1,-23 M12,-15 C22,-20 16,-24 22,-22', BRONZE.ink, 6.4);
    strokeP(g, 'M-12,-15 C-22,-20 -16,-24 -22,-23 M0,-20 C-4,-26 4,-24 1,-23 M12,-15 C22,-20 16,-24 22,-22', '#8f8a2c', 3);
    cel(g, P('M-16,-16 C-6,-21 6,-21 16,-16 C18,0 12,16 0,23 C-12,16 -18,0 -16,-16 Z'), wood, {
      dark: 6, lit: 2.6, details: (k) => strokeP(k, 'M0,-20 V-6 M-9,-17 Q-10,-10 -8,-8 M9,-17 Q10,-10 8,-8 M-8,8 Q-7,14 -3,17 M9,7 Q8,13 4,16', wood.shade, 1.6)
    });
    flat(g, P('M-12,-5 Q-7,-10 -3,-4 Q-7,0 -12,-5 Z M12,-5 Q7,-10 3,-4 Q7,0 12,-5 Z'), BRONZE.ink, BRONZE.ink, 1.6);
    disc(g, -7, -5, 1.6, BRONZE.light); disc(g, 7, -5, 1.6, BRONZE.light);
    strokeP(g, 'M0,-4 L-2.4,5 H2.4', wood.ink, 1.8);
    flat(g, P('M-5,10 Q0,7 5,10 Q0,15 -5,10 Z'), wood.ink, wood.ink, 1.4);
    strokeP(g, 'M-14,2 l5,3 M-13.5,5.5 l5,2 M14,2 l-5,3 M13.5,5.5 l-5,2', BRONZE.base, 2.2);
  },
  relic_epaves(g) {
    // Journal de bord fermé par une sangle
    g.save(); g.rotate(-0.12);
    flat(g, P('M-13,-17 L17,-17 L17,20 L-13,20 Z'), '#d8c59b', BRONZE.ink, 2.8);
    strokeP(g, 'M15,-14 V18 M12.6,-14 V18', '#a08c62', 1.3);
    cel(g, P('M-17,-20 L11,-20 Q13,-20 13,-18 L13,16 Q13,18 11,18 L-17,18 Z'), BRONZE, { dark: 6, lit: 2.6 });
    strokeP(g, 'M-11.5,-20 V18', BRONZE.ink, 1.8);
    flat(g, P('M-7,-13 H8 V-3 H-7 Z'), DIVER.stripe, BRONZE.ink, 1.8);
    strokeP(g, 'M-4,-10 H5 M-4,-6.4 H2', BRONZE.ink, 1.5);
    flat(g, P('M-17,3 H19 V9 H-17 Z'), DIVER.strap, BRONZE.ink, 2);
    flat(g, P('M6,1 h8 v10 h-8 Z'), PROPS.chest.metal, BRONZE.ink, 2);
    strokeP(g, 'M10,4 v4', BRONZE.ink, 1.6);
    g.restore();
  },
  relic_fosse(g) {
    // Lanterne à cage
    strokeP(g, 'M-9,-14 C-9,-26 9,-26 9,-14', BRONZE.ink, 6); strokeP(g, 'M-9,-14 C-9,-26 9,-26 9,-14', BRONZE.base, 2.4);
    flat(g, P('M-11,-9 L11,-9 L13,14 L-13,14 Z'), '#1d3855', BRONZE.ink, 2.6);
    flat(g, P('M0,-6 C7,1 8,5 5,9 C3,12 -3,12 -5,9 C-8,5 -5,3 0,-6 Z'), '#a8d6a4', BRONZE.ink, 1.8);
    flat(g, P('M0,1 C3,5 3,8 0,10 C-3,8 -3,5 0,1 Z'), BRONZE.light, null);
    strokeP(g, 'M-5,-9 L-6,14 M5,-9 L6,14', BRONZE.ink, 4.2); strokeP(g, 'M-5,-9 L-6,14 M5,-9 L6,14', BRONZE.base, 1.7);
    cel(g, P('M-15,-8 L-8,-16 L8,-16 L15,-8 Z'), BRONZE, { dark: 3, lit: 2, lw: 2.6 });
    cel(g, P('M-16,13 L16,13 L13,21 L-13,21 Z'), BRONZE, { dark: 3, lit: 2, lw: 2.6 });
  },
  relic_faille(g) {
    // Cœur de métal martelé, veines de braise
    flat(g, P('M4,-14 L6,-24 L13,-22 L11,-12 Z'), BRONZE.shade, BRONZE.ink, 2.6);
    flat(g, P('M-9,-13 L-13,-22 L-5,-23 L-2,-13 Z'), BRONZE.base, BRONZE.ink, 2.6);
    cel(g, P('M0,-10 C6,-19 21,-15 20,-2 C19,9 8,15 1,23 C-7,16 -20,9 -20,-3 C-20,-15 -7,-18 0,-10 Z'), BRONZE, {
      dark: 6, lit: 3, details: (k) => {
        strokeP(k, 'M0,-10 L-3,0 L5,6 L0,14 L2,23 M-3,0 L-12,4 M5,6 L13,1 M-12,4 L-15,-3', BRONZE.ink, 5.4);
        strokeP(k, 'M0,-10 L-3,0 L5,6 L0,14 L2,23 M-3,0 L-12,4 M5,6 L13,1 M-12,4 L-15,-3', '#ff962e', 2.4);
      }
    });
    disc(g, -13, -6, 1.6, BRONZE.ink); disc(g, 13, -6, 1.6, BRONZE.ink); disc(g, 9, 9, 1.6, BRONZE.ink);
  }
};

const PEARL = /^pearl_(\w+)$/;
/** Dessine un objet par son id. ring = cercle de laiton des reliques. */
export function drawItem(g, id, { turn = 0, ring = true } = {}) {
  const pearl = PEARL.exec(id);
  if (pearl) return drawPearl(g, pearl[1], turn);
  if (id.startsWith('find_')) { FIND_ART[id]?.(g); return undefined; }
  const relic = id.startsWith('relic_');
  if (relic && ring) {
    setLine(g, BRONZE.ink, 6); g.beginPath(); g.arc(0, 0, 27, 0, TAU); g.stroke();
    setLine(g, PROPS.chest.metal, 2.8); g.stroke();
    disc(g, 0, 0, 25.4, mix(BRONZE.ink, '#c9973f', 0.16));
    for (let i = 0; i < 4; i++) {
      const a = turn * 0.3 + (i * TAU) / 4 + TAU / 8;
      disc(g, Math.cos(a) * 27, Math.sin(a) * 27, 3.4, PROPS.chest.metalLight, BRONZE.ink, LINE.thin);
    }
    g.save(); g.scale(0.86, 0.86);
    draw[id]?.(g);
    g.restore();
    return undefined;
  }
  (draw[id] ?? draw.treasure_coins)(g);
  return undefined;
}

/** Une pièce, pour l'interface et les gerbes d'or. */
export function drawCoin(g, r = 10) {
  g.save();
  g.scale(r / 10, r / 10);
  cel(g, P('M10,0 A10,10 0 1 1 -10,0 A10,10 0 1 1 10,0 Z'), { base: GOLD.base, shade: GOLD.shade, light: GOLD.light, ink: GOLD.ink }, { dark: 2, lit: 1.6, lw: 2 });
  setLine(g, GOLD.shade, 1.3); g.beginPath(); g.arc(0, 0, 6.6, 0, TAU); g.stroke();
  strokeP(g, 'M0,-3.6 V3.8 M-2.8,-1.6 H2.8 M-3.6,1.4 Q0,5.6 3.6,1.4', GOLD.ink, 1.5);
  line(g, 0, -3.6, 0, -3.7, GOLD.ink, 3);
  g.restore();
}
