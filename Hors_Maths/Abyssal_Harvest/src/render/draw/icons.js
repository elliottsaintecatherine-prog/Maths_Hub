/** Icônes dessinées dans une boîte de 64 centrée sur l'origine : 2 aplats, trait franc, lisibles dès 16 px. */
import { DIVER, LOOT, PROPS, UI } from '../theme.js';
import { TAU, P, cel, flat, disc, strokeP, setLine, star, sparkle } from './shapes.js';
import { drawItem, drawCoin } from './loot.js';
import { drawDecoy } from './props.js';

const K = UI.ink;
const YELLOW = { base: DIVER.suit, shade: DIVER.suitShade, light: DIVER.suitLight, ink: K };
const BLUE = { base: DIVER.tank, shade: DIVER.tankShade, light: DIVER.tankLight, ink: K };
const BRASS = { base: UI.brass, shade: UI.brassDark, light: UI.brassLight, ink: K };
const IVORY = { base: DIVER.fins, shade: DIVER.finsShade, light: DIVER.glassLight, ink: K };

const ART = {
  oxygen(g) {
    cel(g, P('M-16,-12 C-16,-21 -9,-23 0,-23 C9,-23 16,-21 16,-12 L16,22 Q16,28 10,28 L-10,28 Q-16,28 -16,22 Z'), BLUE, {
      dark: 8, lit: 4, lw: 4.4, details: (k) => { k.fillStyle = DIVER.stripe; k.fillRect(-20, 4, 40, 9); strokeP(k, 'M-20,4 H20 M-20,13 H20', K, 2); }
    });
    flat(g, P('M-6,-30 h12 v8 h-12 Z'), UI.brass, K, 4);
    strokeP(g, 'M6,-27 H15', K, 8); strokeP(g, 'M6,-27 H15', UI.brassLight, 3);
  },
  fins(g) {
    g.save(); g.scale(0.88, 0.88); g.rotate(-0.5);
    for (const [x, r, c] of [[11, 0.24, { ...IVORY, base: DIVER.finsShade }], [-8, -0.1, IVORY]]) {
      g.save(); g.translate(x, 0); g.rotate(r);
      cel(g, P('M-6,-28 C-2,-31 5,-31 8,-27 L9,-10 C13,6 14,18 13,28 C5,23 -7,23 -14,28 C-14,16 -11,4 -7,-9 Z'), c, {
        dark: 5, lit: 2.5, lw: 4.2, details: (k) => strokeP(k, 'M-3,-8 L-7,24 M1,-8 L0,22 M5,-8 L7,24', DIVER.finsShade === c.base ? K : DIVER.finsShade, 2.2)
      });
      flat(g, P('M-7,-20 L9,-19 L9,-12 L-7,-13 Z'), DIVER.mask, K, 2.6);
      g.restore();
    }
    g.restore();
  },
  lamp(g) {
    g.save(); g.rotate(-0.5); g.translate(-1, 0); g.scale(0.94, 0.94);
    flat(g, P('M12,-14 L27,-23 L27,23 L12,14 Z'), DIVER.lamp, K, 3);
    
    cel(g, P('M-28,-8 L-4,-8 L8,-17 L14,-17 L14,17 L8,17 L-4,8 L-28,8 Z'), YELLOW, { dark: 6, lit: 3, lw: 4.2, details: (k) => strokeP(k, 'M-22,-10 V10 M-16,-10 V10 M-10,-10 V10', K, 2.4) });
    flat(g, P('M13,-17 Q22,0 13,17 Z'), DIVER.glass, K, 3.4);
    g.restore();
  },
  suit(g) {
    // Casque de scaphandre
    cel(g, P('M-23,14 L23,14 L28,28 L-28,28 Z'), YELLOW, { dark: 4, lit: 2.5, lw: 4.2 });
    cel(g, P('M-17,15 C-28,2 -25,-29 0,-29 C25,-29 28,2 17,15 Z'), BRASS, { dark: 8, lit: 4, lw: 4.2 });
    disc(g, 0, -4, 13.5, UI.brassDark, K, 3); disc(g, 0, -4, 9.6, DIVER.glass, K, 3);
    strokeP(g, 'M-5,-3 L2,-10', DIVER.glassLight, 3.4);
    for (const [x, y] of [[-16, 21], [0, 21], [16, 21]]) disc(g, x, y, 2.6, UI.brassLight, K, 1.8);
  },
  net(g) {
    strokeP(g, 'M12,-14 L28,-30', K, 9); strokeP(g, 'M12,-14 L28,-30', PROPS.boat.deck, 4);
    const bag = P('M-20,-12 C-30,8 -24,28 -4,29 C16,30 22,10 14,-12 Z');
    flat(g, bag, DIVER.mask, null);
    g.save(); g.clip(bag);
    disc(g, -10, 14, 8, LOOT.gold.base, K, 2.6); disc(g, 5, 17, 7.4, LOOT.white.base, K, 2.6); disc(g, -1, 5, 6.4, LOOT.mythic.base, K, 2.6);
    strokeP(g, 'M-34,-8 L10,34 M-24,-14 L20,26 M-10,-14 L26,16 M20,-14 L-24,28 M8,-14 L-32,20 M28,-2 L-8,34', DIVER.stripe, 2);
    g.restore();
    setLine(g, K, 4.2); g.stroke(bag);
    g.beginPath(); g.ellipse(-3, -13, 18, 6.4, 0, 0, TAU);
    setLine(g, K, 8.4); g.stroke(); setLine(g, UI.brass, 3.4); g.stroke();
  },
  harpoon(g) {
    g.save(); g.translate(-3, 2); g.scale(0.92, 0.92); g.rotate(-0.62);
    cel(g, P('M-28,-6 L6,-6 L6,-9 L12,-9 L12,9 L6,9 L6,5 L-10,5 L-13,18 L-22,18 L-20,5 L-28,5 Z'), YELLOW, { dark: 5, lit: 2.5, lw: 4.2 });
    for (let i = 0; i < 2; i++) {
      const q = 20 + i * 9, h = 13 + i * 6;
      strokeP(g, `M${q - 3},${-h} Q${q + 8},0 ${q - 3},${h}`, K, 8);
      strokeP(g, `M${q - 3},${-h} Q${q + 8},0 ${q - 3},${h}`, PROPS.bubble.base, 3.8);
    }
    g.restore();
  },
  decoy(g) { g.save(); g.translate(3, 9); g.scale(1.55, 1.55); drawDecoy(g, 0.5); g.restore(); },
  coin(g) { drawCoin(g, 25); },
  star(g) { rawStar(g, LOOT.gold.base, LOOT.gold.shade, LOOT.gold.light); },
  star_empty(g) {
    star(g, 0, 2, 26, 0.5); setLine(g, K, 4.2); g.stroke();
    g.fillStyle = UI.woodDark; g.globalAlpha *= 0.45; g.fill();
  },
  lock(g) {
    strokeP(g, 'M-12,-2 V-12 C-12,-28 12,-28 12,-12 V-2', K, 13); strokeP(g, 'M-12,-2 V-12 C-12,-28 12,-28 12,-12 V-2', UI.brassLight, 5);
    cel(g, P('M-21,-4 L21,-4 L21,24 Q21,28 17,28 L-17,28 Q-21,28 -21,24 Z'), BRASS, { dark: 7, lit: 3.4, lw: 4.2 });
    disc(g, 0, 9, 4.6, K); strokeP(g, 'M0,10 V18', K, 4.6);
  },
  trophy(g) {
    for (const [d] of [['M-15,-20 C-30,-22 -28,0 -10,2'], ['M15,-20 C30,-22 28,0 10,2']]) { strokeP(g, d, K, 10); strokeP(g, d, LOOT.gold.shade, 3.8); }
    flat(g, P('M-4,8 h8 v10 h-8 Z'), LOOT.gold.shade, K, 3.4);
    cel(g, P('M-17,-27 L17,-27 C18,-6 11,9 0,10 C-11,9 -18,-6 -17,-27 Z'), { base: LOOT.gold.base, shade: LOOT.gold.shade, light: LOOT.gold.light, ink: K }, { dark: 6, lit: 4, lw: 4.2 });
    flat(g, P('M-15,18 L15,18 L18,28 L-18,28 Z'), UI.wood, K, 4);
    star(g, 0, -11, 7, 0.45); g.fillStyle = LOOT.gold.light; g.fill();
  },
  heart(g) {
    // La vie du plongeur : un casque de cuivre aurait suffi, le cœur reste le signe universel.
    cel(g, P('M0,26 C-9,17 -28,6 -27,-10 C-26,-25 -7,-28 0,-13 C7,-28 26,-25 27,-10 C28,6 9,17 0,26 Z'), { base: UI.hp, shade: '#8a2a24', light: PROPS.boat.light, ink: K }, { dark: 7, lit: 4, lw: 4.2 });
    g.fillStyle = DIVER.glassLight; g.fill(P('M-19,-10 C-18,-17 -13,-19 -9,-18 C-14,-15 -15,-11 -16,-6 Z'));
  }
};
function rawStar(g, base, dark, light) {
  g.save();
  star(g, 0, 2, 26, 0.5);
  setLine(g, K, 7); g.stroke();
  g.fillStyle = base; g.fill();
  g.clip();
  g.fillStyle = dark; g.fill(P('M2,2 L30,-8 L22,34 L-20,34 L-16,24 Z'));
  star(g, 0, 2, 13, 0.55); g.fillStyle = base; g.fill();
  g.restore();
  sparkle(g, -7, -5, 5, light);
}
// L'étagère « outil » de la boutique montre le harpon.
ART.gear = ART.harpoon;

export const ICON_IDS = Object.keys(ART);

export function drawIconArt(g, id) {
  if (Object.hasOwn(ART, id)) { ART[id](g); return; }
  const s = id === 'pearl_mythic' ? 1.36 : id === 'pearl_gold' ? 1.65 : id.startsWith('pearl_') ? 2.1 : id.startsWith('relic_') ? 1.02 : 1.16;
  g.scale(s, s);
  drawItem(g, id, { turn: id === 'pearl_mythic' ? 0.2 : 0 });
}
