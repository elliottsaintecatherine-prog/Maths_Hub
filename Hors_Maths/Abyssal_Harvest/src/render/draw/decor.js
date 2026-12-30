/** Décor et flore : dessins cuits une fois, ancrés au centre du dessous. Aucun ne blesse : formes rondes ou molles. */
import { BIOMES, PROPS, OPACITY, alpha, mix, shade } from '../theme.js';
import { createRng } from '../../core/rng.js';
import { TAU, P, cel, flat, disc, strokeP, setLine, hatch, speckle, bakeImage, clamp, put, trimImage } from './shapes.js';

const tones = (base, ink) => ({ base, shade: shade(base, -0.32), light: shade(base, 0.38), ink });

/** Trait double : encre puis couleur. */
function limb(g, d, color, ink, w) {
  strokeP(g, d, ink, w + 5.2);
  strokeP(g, d, color, w);
}


/** boîte [demi-largeur, hauteur, dessous], souplesse (radians), lumière [y, rayon]. */
const KINDS = {
  coral_fan: {
    box: [52, 92, 6], sway: 0.035,
    draw(g, b) {
      const c = tones(b.flora[0], b.rockInk);
      const lace = P('M0,0 C-10,-14 -40,-20 -44,-48 C-46,-66 -34,-80 -20,-78 C-12,-90 10,-90 18,-79 C34,-82 46,-66 43,-48 C40,-22 12,-14 0,0 Z');
      cel(g, lace, c, {
        dark: 9, lit: 3, details: (k) => {
          strokeP(k, 'M0,2 C-2,-20 -20,-40 -30,-66 M0,2 C-1,-30 -8,-50 -10,-80 M0,2 C2,-30 10,-50 14,-80 M0,2 C4,-22 24,-40 34,-64 M-14,-30 C-26,-34 -34,-40 -42,-50 M14,-28 C26,-32 34,-38 42,-48 M-6,-50 L-20,-60 M8,-50 L22,-60', c.shade, 2.6);
          k.fillStyle = alpha(b.rockInk, 0.55);
          k.beginPath();
          for (const [x, y, r] of [[-26, -50, 3], [-18, -68, 2.6], [1, -66, 3], [24, -52, 3], [22, -70, 2.4], [-2, -36, 2.4], [-34, -62, 2.2], [35, -40, 2.4], [-13, -38, 2.2], [12, -40, 2.4]]) { k.moveTo(x + r, y); k.arc(x, y, r, 0, TAU); }
          k.fill();
        }
      });
      flat(g, P('M-9,2 C-7,-8 7,-8 9,2 Z'), c.shade, b.rockInk, 2.6);
    }
  },
  coral_tube: {
    box: [46, 84, 6], sway: 0,
    draw(g, b) {
      const a = tones(b.flora[1], b.rockInk);
      const tubes = [[-26, 52, 9], [22, 60, 10], [-6, 74, 12], [34, 34, 8], [-37, 30, 7], [10, 40, 9]];
      for (const [x, h, r] of tubes) {
        cel(g, new Path2D(`M${x * 0.45 - r * 0.7},4 C${x * 0.6 - r},${-h * 0.4} ${x - r},${-h * 0.6} ${x - r},${-h} L${x + r},${-h} C${x + r},${-h * 0.55} ${x * 0.6 + r},${-h * 0.35} ${x * 0.45 + r * 0.7},4 Z`), a, { dark: 4, lit: 2.4 });
        g.beginPath(); g.ellipse(x, -h, r + 1.5, r * 0.42, 0, 0, TAU);
        g.fillStyle = mix(b.flora[1], b.rockInk, 0.62); g.fill();
        setLine(g, b.rockInk, 2.6); g.stroke();
        setLine(g, a.light, 1.75); g.beginPath(); g.ellipse(x, -h + 0.6, r - 1, r * 0.3, 0, 2.6, 4.6); g.stroke();
      }
    }
  },
  coral_brain: {
    box: [44, 52, 6], sway: 0,
    draw(g, b) {
      const c = tones(mix(b.flora[0], b.flora[1], 0.5), b.rockInk);
      cel(g, P('M-38,4 C-46,-22 -30,-44 -4,-45 C26,-46 44,-24 37,4 Z'), c, {
        dark: 8, lit: 3.4, details: (k) => {
          strokeP(k, 'M-34,-10 c6,-8 10,4 16,-4 s-2,-14 6,-16 s8,10 16,6 s2,-14 -8,-16 M-28,-26 c6,-2 6,-8 12,-10 M-22,2 c4,-10 12,-2 16,-8 s10,-4 12,2 M12,-2 c8,-2 4,-12 12,-12 s6,8 12,6 M16,-34 c6,2 10,8 8,14', c.shade, 2.8);
          hatch(k, 8, -20, 34, 26, alpha(b.rockInk, OPACITY.hatch + 0.06));
        }
      });
    }
  },
  anemone: {
    box: [42, 54, 6], sway: 0.06,
    draw(g, b) {
      const c = b.flora[0], tip = mix(b.flora[1], '#fff8e6', 0.35);
      const arms = ['M-10,-14 C-20,-22 -34,-20 -36,-32', 'M-6,-16 C-14,-30 -24,-32 -22,-44', 'M0,-16 C-4,-30 -8,-36 -4,-48', 'M4,-16 C8,-30 16,-32 14,-46', 'M8,-15 C18,-26 28,-26 28,-39', 'M11,-13 C22,-18 32,-14 36,-25'];
      for (const d of arms) strokeP(g, d, b.rockInk, 10.4);
      for (const d of arms) strokeP(g, d, c, 5.4);
      for (const [x, y] of [[-36, -33], [-22, -45], [-4, -49], [14, -47], [28, -40], [36, -26]]) disc(g, x, y, 4.2, tip, b.rockInk, 2);
      cel(g, P('M-15,4 C-18,-8 -14,-20 0,-20 C14,-20 18,-8 15,4 Z'), tones(mix(c, b.rock, 0.35), b.rockInk), { dark: 5, lit: 2.4, details: (k) => strokeP(k, 'M-7,-18 V4 M0,-20 V4 M7,-18 V4', alpha(b.rockInk, 0.35), 1.6) });
    }
  },
  sponge: {
    box: [36, 60, 6], sway: 0,
    draw(g, b) {
      const c = tones(b.flora[2], b.rockInk);
      cel(g, P('M-24,4 C-32,-16 -30,-34 -24,-48 C-14,-56 12,-56 23,-47 C31,-32 30,-14 24,4 Z'), c, {
        dark: 7, lit: 3, details: (k) => {
          k.fillStyle = c.shade;
          k.beginPath();
          for (const [x, y, r] of [[-15, -30, 3.4], [-4, -20, 2.6], [9, -31, 3.2], [16, -15, 2.8], [-14, -10, 2.8], [2, -5, 2.4], [-2, -36, 2.2]]) { k.moveTo(x + r, y); k.arc(x, y, r, 0, TAU); }
          k.fill();
        }
      });
      g.beginPath(); g.ellipse(0, -48, 17, 5.4, 0, 0, TAU);
      g.fillStyle = mix(b.flora[2], b.rockInk, 0.65); g.fill(); setLine(g, b.rockInk, 2.4); g.stroke();
    }
  },
  shell: {
    box: [22, 26, 5], sway: 0,
    draw(g, b) {
      const c = { base: '#efe0cf', shade: '#b9a08a', light: '#fff8e6', ink: b.rockInk };
      cel(g, P('M-17,3 C-20,-10 -10,-21 3,-20 C15,-18 20,-6 16,3 Z'), c, {
        dark: 4, lit: 2, lw: 2.6, details: (k) => strokeP(k, 'M-15,2 C-10,-8 -2,-8 0,2 M0,2 C2,-12 -4,-16 -8,-16 M3,-20 C10,-12 10,-4 8,3', '#b9646a', 1.8)
      });
    }
  },
  starfish: {
    box: [24, 24, 8], sway: 0,
    draw(g, b) {
      const c = tones(b.flora[1], b.rockInk);
      cel(g, P('M0,-21 C4,-13 6,-11 17,-10 C12,-3 9,0 13,9 C5,5 -2,5 -10,9 C-8,1 -9,-3 -17,-9 C-7,-10 -4,-13 0,-21 Z'), c, { dark: 3.4, lit: 2, lw: 2.6 });
      g.fillStyle = c.light;
      g.beginPath();
      for (const [x, y] of [[0, -13], [0, -5], [8, -7], [-8, -6], [6, 2], [-5, 2]]) { g.moveTo(x + 1.5, y); g.arc(x, y, 1.5, 0, TAU); }
      g.fill();
    }
  },
  boulder: {
    box: [54, 56, 8], sway: 0,
    draw(g, b) {
      const c = { base: b.rock, shade: b.rockShade, light: null, ink: b.rockInk };
      cel(g, P('M-46,6 C-52,-12 -40,-30 -26,-36 C-16,-46 8,-50 20,-40 C38,-36 50,-16 46,6 Z'), c, {
        dark: 13, details: (k) => {
          hatch(k, -10, -30, 64, 40, alpha(b.rockInk, OPACITY.hatch + 0.06));
          k.fillStyle = b.rockLight;
          k.fill(P('M-50,-18 C-44,-32 -32,-38 -24,-42 C-12,-54 14,-54 26,-42 C34,-38 38,-34 40,-28 C32,-28 28,-34 20,-33 C10,-30 6,-40 -6,-36 C-14,-34 -18,-28 -26,-28 C-34,-28 -38,-16 -50,-18 Z'));
          strokeP(k, 'M-20,-12 q8,5 6,16 M14,-18 q-4,8 4,14', b.rockShade, 2);
        }
      });
    }
  },
  wreck_mast: {
    box: [70, 196, 8], sway: 0,
    draw(g, b) {
      const w = PROPS.wreck, ink = b.rockInk;
      limb(g, 'M-2,4 L12,-182', w.base, ink, 9);
      strokeP(g, 'M-4,2 L9,-178', w.light, 2);
      limb(g, 'M-50,-118 L62,-140', w.base, ink, 6);
      strokeP(g, 'M-48,-117 C-30,-80 -28,-50 -30,-6 M60,-138 C40,-90 38,-50 40,0 M12,-178 L58,-140 M12,-178 L-48,-118', ink, 1.75);
      // Lambeaux de voile
      cel(g, P('M-42,-116 L4,-126 C2,-104 8,-96 0,-82 C-8,-88 -10,-70 -18,-74 C-22,-88 -32,-84 -36,-92 C-34,-104 -44,-106 -42,-116 Z'), { base: '#b9b29c', shade: '#857f70', light: null, ink }, { dark: 8, lw: 2.6, details: (k) => strokeP(k, 'M-30,-118 q2,16 0,28 M-14,-122 q4,20 -2,42', '#857f70', 1.6) });
      cel(g, P('M0,-178 L26,-181 L28,-160 L4,-157 Z'), { base: w.base, shade: w.shade, light: w.light, ink }, { dark: 5, lit: 2, lw: 2.6 });
    }
  },
  wreck_rib: {
    box: [62, 116, 8], sway: 0,
    draw(g, b) {
      const w = PROPS.wreck, ink = b.rockInk;
      for (const [x, k, c] of [[24, 0.8, w.shade], [0, 0.94, w.base], [-26, 1, w.base]]) {
        const d = `M${x},6 C${x - 26 * k},${-30 * k} ${x - 20 * k},${-80 * k} ${x + 18 * k},${-104 * k}`;
        limb(g, d, c, ink, 9 * k);
        strokeP(g, `M${x - 3},0 C${x - 28 * k},${-32 * k} ${x - 22 * k},${-78 * k} ${x + 12 * k},${-101 * k}`, w.light, 1.75);
      }
      limb(g, 'M-44,-34 L36,-26', w.shade, ink, 5);
      for (const [x, y] of [[-40, -34], [-14, -31], [12, -28]]) disc(g, x, y, 2.6, w.rivet, ink, 1.6);
    }
  },
  wreck_wheel: {
    box: [44, 78, 8], sway: 0,
    draw(g, b) {
      const w = PROPS.wreck, ink = b.rockInk;
      g.save(); g.translate(0, -36); g.rotate(0.24);
      for (let pass = 0; pass < 2; pass++) {
        setLine(g, pass ? w.base : ink, pass ? 4.4 : 9.4);
        g.beginPath();
        for (let i = 0; i < 4; i++) { const a = (i * TAU) / 8; g.moveTo(Math.cos(a) * 37, Math.sin(a) * 37); g.lineTo(-Math.cos(a) * 37, -Math.sin(a) * 37); }
        g.stroke();
      }
      setLine(g, ink, 13); g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.stroke();
      setLine(g, w.base, 7.4); g.stroke();
      setLine(g, w.light, 2); g.beginPath(); g.arc(0, 0, 27, 3, 5.2); g.stroke();
      disc(g, 0, 0, 7.6, PROPS.boat.brass, ink, 2.6);
      g.restore();
    }
  },
  wreck_barrel: {
    box: [34, 56, 6], sway: 0,
    draw(g, b) {
      const w = PROPS.wreck, ink = b.rockInk;
      cel(g, P('M-21,3 C-29,-14 -29,-32 -21,-48 L21,-48 C29,-32 29,-14 21,3 Z'), { base: w.base, shade: w.shade, light: w.light, ink }, {
        dark: 8, lit: 3, details: (k) => {
          strokeP(k, 'M-9,-50 C-13,-32 -13,-14 -9,4 M7,-50 C11,-32 11,-14 7,4', w.shade, 2);
          strokeP(k, 'M-30,-38 Q0,-33 30,-38 M-30,-9 Q0,-4 30,-9', ink, 8);
          strokeP(k, 'M-30,-38 Q0,-33 30,-38 M-30,-9 Q0,-4 30,-9', w.plate, 4.4);
        }
      });
      strokeP(g, 'M-19,-48 Q0,-43 19,-48', ink, 2);
    }
  },
  cannon: {
    box: [62, 48, 6], sway: 0,
    draw(g, b) {
      const w = PROPS.wreck, ink = b.rockInk;
      cel(g, P('M-52,-20 C-58,-34 -46,-42 -36,-38 L50,-34 L52,-39 L59,-38 L59,-14 L52,-13 L50,-18 L-36,-10 C-46,-8 -56,-10 -52,-20 Z'), { base: w.plate, shade: w.plateShade, light: shade(w.plate, 0.3), ink }, {
        dark: 8, lit: 3, details: (k) => strokeP(k, 'M-30,-42 V-6 M-2,-42 V-8 M26,-40 V-10', ink, 2.4)
      });
      disc(g, -57, -26, 5, w.plate, ink, 2.6);
      cel(g, P('M-38,4 L-32,-14 L14,-14 L22,4 Z'), { base: w.base, shade: w.shade, light: w.light, ink }, { dark: 5, lit: 2 });
      disc(g, -20, -1, 7.5, w.shade, ink, 2.6); disc(g, 8, -1, 7.5, w.shade, ink, 2.6);
    }
  },
  anchor: {
    box: [44, 88, 8], sway: 0,
    draw(g, b) {
      const ink = b.rockInk, w = PROPS.wreck;
      g.save(); g.rotate(0.16);
      limb(g, 'M0,-60 L0,-2 M-18,-54 L18,-54', w.plate, ink, 7.4);
      limb(g, 'M-32,-20 C-28,2 -10,2 0,0 C10,2 28,2 32,-20', w.plate, ink, 7.4);
      flat(g, P('M-40,-14 L-32,-32 L-22,-16 Z M40,-14 L32,-32 L22,-16 Z'), w.plate, ink);
      setLine(g, ink, 9); g.beginPath(); g.arc(0, -69, 7, 0, TAU); g.stroke(); setLine(g, w.rivet, 3.4); g.stroke();
      strokeP(g, 'M-2,-58 L-2,-6', shade(w.plate, 0.35), 1.75);
      strokeP(g, 'M3,-40 v14 M-10,-2 l6,1', w.base, 3);
      g.restore();
    }
  },
  glow_plant: {
    box: [36, 84, 6], sway: 0.05, light: [-50, 46],
    draw(g, b) {
      const stem = b.flora[2], glow = b.flora[0];
      const arms = ['M0,4 C-4,-24 4,-46 -2,-74', 'M-2,2 C-10,-18 -22,-28 -24,-52', 'M2,2 C10,-16 20,-24 24,-44'];
      for (const d of arms) strokeP(g, d, b.rockInk, 8); for (const d of arms) strokeP(g, d, stem, 3.4);
      for (const [x, y, r] of [[-2, -76, 5.4], [-24, -54, 4.6], [24, -46, 4.6], [-7, -46, 3], [7, -58, 3], [-15, -30, 2.8], [15, -26, 2.8], [1, -22, 2.6]]) disc(g, x, y, r, glow, b.rockInk, 2.2);
      g.fillStyle = '#f2fbe0'; g.beginPath();
      for (const [x, y] of [[-3.4, -77.6], [-25, -55.4], [22.8, -47.4]]) { g.moveTo(x + 1.7, y); g.arc(x, y, 1.7, 0, TAU); } g.fill();
    }
  },
  glow_shroom: {
    box: [42, 62, 6], sway: 0.02, light: [-34, 48],
    draw(g, b) {
      const glow = b.flora[0], under = b.flora[1];
      for (const [x, h, r] of [[18, 26, 14], [-20, 32, 15], [2, 50, 20]]) {
        limb(g, `M${x * 0.5},4 Q${x * 0.7},${-h * 0.5} ${x},${-h + 4}`, mix(b.rockLight, b.rock, 0.3), b.rockInk, 5);
        cel(g, new Path2D(`M${x - r},${-h} C${x - r},${-h - r * 0.8} ${x + r},${-h - r * 0.8} ${x + r},${-h} C${x + r * 0.5},${-h + 6} ${x - r * 0.5},${-h + 6} ${x - r},${-h} Z`), { base: under, shade: b.flora[2], light: null, ink: b.rockInk }, { under: true, dark: 4 });
        g.fillStyle = glow; g.beginPath();
        for (const [k, l, q] of [[-0.5, 0.18, 2.6], [0, 0.34, 3.2], [0.5, 0.16, 2.4], [0.15, 0.02, 1.8]]) { g.moveTo(x + k * r + q, -h - l * r); g.arc(x + k * r, -h - l * r, q, 0, TAU); }
        g.fill();
      }
    }
  },
  bone: {
    box: [48, 82, 8], sway: 0,
    draw(g, b) {
      const c = { base: '#c9c3ae', shade: '#8b8a80', ink: b.rockInk };
      for (const [x, h] of [[-28, 48], [-10, 66], [9, 70], [28, 52]]) {
        limb(g, `M${x},4 C${x - 13},${-h * 0.4} ${x - 7},${-h * 0.9} ${x + 12},${-h}`, c.base, c.ink, 6.4);
        strokeP(g, `M${x + 1.6},4 C${x - 10},${-h * 0.4} ${x - 4},${-h * 0.86} ${x + 11},${-h + 1.6}`, c.shade, 2);
      }
      limb(g, 'M-39,2 C-20,-4 20,-4 40,2', c.base, c.ink, 9);
      strokeP(g, 'M-30,1 v-5 M-18,0 v-5 M-6,-1 v-5 M6,-1 v-5 M18,0 v-5 M30,1 v-5', c.shade, 1.75);
    }
  },
  chimney: {
    box: [46, 128, 8], sway: 0,
    draw(g, b) {
      const c = { base: b.rock, shade: b.rockShade, light: null, ink: b.rockInk };
      cel(g, P('M-34,6 L-28,-20 L-31,-28 L-20,-62 L-24,-70 L-15,-112 L-18,-118 L12,-120 L10,-110 L17,-72 L22,-66 L25,-26 L31,-18 L34,6 Z'), c, {
        dark: 15, details: (k) => {
          hatch(k, -6, -120, 50, 130, alpha(b.rockInk, OPACITY.hatch + 0.08));
          strokeP(k, 'M-31,-28 L-8,-24 L25,-30 M-24,-70 L-4,-66 L21,-70 M-16,-108 L11,-108', b.rockInk, 2);
          k.fillStyle = b.rockLight;
          k.fill(P('M-22,-122 L14,-122 L12,-113 L-4,-110 L-17,-113 Z M-26,-72 L-14,-74 L-10,-66 L-22,-60 Z M-34,-30 L-20,-31 L-16,-22 L-29,-18 Z'));
        }
      });
      strokeP(g, 'M-10,-52 L-3,-40 L-8,-26 L2,-10', b.rockInk, 5); strokeP(g, 'M-10,-52 L-3,-40 L-8,-26 L2,-10', b.accent, 2.4);
    }
  },
  crystal: {
    box: [42, 72, 6], sway: 0, light: [-28, 40],
    draw(g, b) {
      const base = mix(b.flora[0], b.rockLight, 0.45);
      for (const [x, h, w, tilt] of [[-18, 38, 9, -0.35], [18, 44, 10, 0.32], [0, 62, 12, -0.04]]) {
        g.save(); g.translate(x * 0.5, 4); g.rotate(tilt);
        const p = new Path2D(`M${-w},0 L${-w},${-h + 10} Q${-w * 0.6},${-h - 3} 0,${-h - 3} Q${w * 0.6},${-h - 3} ${w},${-h + 12} L${w},0 Z`);
        cel(g, p, tones(base, b.rockInk), { dark: 6, lit: 2.6, details: (k) => { strokeP(k, `M${w * 0.25},${-h} V0`, alpha(b.rockInk, 0.5), 1.6); strokeP(k, `M${-w * 0.5},${-h + 14} v14`, '#fff8e6', 2); } });
        g.restore();
      }
    }
  },
  lava_crack: {
    box: [64, 24, 12], sway: 0, light: [-2, 58],
    draw(g, b) {
      strokeP(g, 'M-54,0 L-34,-7 L-20,2 L0,-6 L16,3 L34,-5 L52,1 M-20,2 L-26,9 M16,3 L12,10 M0,-6 L4,-14', b.rockInk, 11);
      strokeP(g, 'M-54,0 L-34,-7 L-20,2 L0,-6 L16,3 L34,-5 L52,1 M-20,2 L-26,9 M16,3 L12,10 M0,-6 L4,-14', b.flora[0], 5.6);
      strokeP(g, 'M-34,-6.4 L-20,2 L0,-5.6 L16,3 L34,-4.6', '#ff962e', 2);
    }
  }
};

export const DECOR_KINDS = Object.keys(KINDS);
export const decorInfo = (kind) => KINDS[kind] ?? KINDS.boulder;

/** Image cuite d'un décor pour un biome, à une échelle donnée (contour constant à l'écran). */
export function bakeDecor(kind, biome, scale, res) {
  const k = decorInfo(kind);
  const [hw, h, below] = k.box;
  const pad = 5;
  return bakeImage((hw * 2 + pad * 2) * scale, (h + below + pad) * scale, (hw + pad) * scale, (h + pad) * scale, res, (g) => {
    g.scale(scale, scale);
    k.draw(g, BIOMES[biome]);
  });
}

/* ------------------------------------------------------------------ Kelp : segments cuits, posés le long d'une courbe */

export const KELP_STEP = 52;
/** 4 segments de tige à frondes, plus la pointe. */
/** back = tiges du second rang, assourdies vers la couleur de l'eau. */
export function bakeKelp(biome, res, back = false) {
  const tone = biome === 'kelp' ? PROPS.kelp : {
    ...PROPS.kelp, base: mix(BIOMES[biome].flora[2], PROPS.kelp.base, 0.35),
    shade: shade(BIOMES[biome].flora[2], -0.35), light: shade(BIOMES[biome].flora[2], 0.35), ink: BIOMES[biome].rockInk
  };
  const w = BIOMES[biome].mid;
  const c = back ? { base: mix(tone.base, w, 0.62), shade: mix(tone.shade, w, 0.6), light: mix(tone.light, w, 0.7), ink: mix(tone.ink, w, 0.3), bulb: mix(tone.bulb, w, 0.6) } : tone;
  const frond = (g, x, y, dir, len, lift, dim) => {
    const tip = [x + dir * len, y - lift];
    const p = new Path2D(`M${x},${y} C${x + dir * len * 0.25},${y - 14 - lift * 0.4} ${x + dir * len * 0.7},${y - 12 - lift} ${tip[0]},${tip[1]} C${x + dir * len * 0.75},${y + 6 - lift * 0.6} ${x + dir * len * 0.4},${y + 8} ${x},${y} Z`);
    cel(g, p, { base: dim ? c.shade : c.base, shade: c.shade, light: dim ? null : c.light, ink: c.ink }, {
      dark: 5, lit: 2, lw: 2.4,
      details: (k) => { setLine(k, dim ? c.base : c.shade, 1.4); k.beginPath(); k.moveTo(x, y); k.quadraticCurveTo(x + dir * len * 0.5, y - 5 - lift * 0.5, tip[0], tip[1]); k.stroke(); }
    });
  };
  const list = [];
  for (let v = 0; v < 5; v++) {
    const rng = createRng(77 + v);
    list.push(bakeImage(116, 110, 58, 84, res, (g) => {
      const S = KELP_STEP;
      const tip = v === 4;
      const side = v % 2 ? 1 : -1;
      frond(g, 0, -14, -side, 34 + rng.next() * 10, 14 + rng.next() * 8, true);
      if (!tip) {
        setLine(g, c.ink, 8.4); g.beginPath(); g.moveTo(0, 2); g.lineTo(0, -S); g.stroke();
        setLine(g, c.base, 3.6); g.stroke();
      } else {
        setLine(g, c.ink, 8.4); g.beginPath(); g.moveTo(0, 2); g.quadraticCurveTo(0, -22, 6, -40); g.stroke();
        setLine(g, c.base, 3.6); g.stroke();
        frond(g, 6, -38, 1, 26, 30, false);
        frond(g, 4, -36, -1, 24, 24, false);
      }
      frond(g, 0, -30 + rng.next() * 8, side, 38 + rng.next() * 12, 10 + rng.next() * 14, false);
      if (biome === 'kelp') { disc(g, side * 5, -25, 5, c.bulb, c.ink, 2.2); if (!back) disc(g, side * 4 - 1, -26.6, 1.6, BIOMES.kelp.loot); }
    }));
  }
  return list;
}

/**
 * Les mêmes segments, prêts pour le jeu : marges coupées, et assemblés deux par deux.
 * pairs[v] = segments v et v + 1 superposés : deux fois moins de poses et moins de recouvrement.
 */
export function packKelp(parts, res) {
  const pairs = [0, 1, 2, 3].map((v) => trimImage(bakeImage(116, 110 + KELP_STEP, 58, 84 + KELP_STEP, res, (g) => {
    put(g, parts[v]);
    g.translate(0, -KELP_STEP);
    put(g, parts[(v + 1) % 4]);
  })));
  return { single: parts.map(trimImage), pairs };
}

/** Texte d'ardoise, coupé en lignes. */
export function wrapText(g, text, maxWidth) {
  const lines = [];
  let current = '';
  for (const word of text.split(' ')) {
    const next = current ? `${current} ${word}` : word;
    if (current && g.measureText(next).width > maxWidth) { lines.push(current); current = word; } else current = next;
  }
  if (current) lines.push(current);
  return lines;
}

/** Ardoise suspendue à un flotteur : cadre de bois, texte à la craie. Ancre : centre du panneau. */
export function bakeSign(text, res, font) {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const lines = wrapText(probe, text, 190);
  let w = 60;
  for (const l of lines) w = Math.max(w, probe.measureText(l).width);
  w = clamp(Math.ceil(w) + 34, 90, 240);
  const lh = 22;
  const h = lines.length * lh + 24;
  const up = 46, down = 34;
  return bakeImage(w + 16, h + up + down, (w + 16) / 2, up + h / 2, res, (g) => {
    const ink = '#14262e', y0 = -h / 2, c = PROPS.boat;
    strokeP(g, `M${-w * 0.36},${y0} L0,${y0 - 28} L${w * 0.36},${y0}`, ink, 2.2);
    disc(g, 0, y0 - 32, 10, c.base, ink, 3);
    g.save(); g.beginPath(); g.arc(0, y0 - 32, 8.6, 0, TAU); g.clip(); g.fillStyle = c.band; g.fillRect(-12, y0 - 35, 24, 6); g.restore();
    strokeP(g, `M0,${h / 2} V${h / 2 + 18}`, ink, 2.2);
    flat(g, P(`M-8,${h / 2 + 28} L-5,${h / 2 + 16} L5,${h / 2 + 16} L8,${h / 2 + 28} Z`), PROPS.mine.base, ink, 2.6);
    flat(g, P(`M${-w / 2},${y0 + 1} L${w / 2},${y0 - 1} L${w / 2 - 1},${h / 2} L${-w / 2 + 1},${h / 2 - 1} Z`), '#6b4128', ink, 3);
    strokeP(g, `M${-w / 2 + 4},${y0 + 3.4} L${w / 2 - 5},${y0 + 2}`, '#96643a', 1.75);
    g.fillStyle = '#1d3339';
    g.fillRect(-w / 2 + 7, y0 + 7, w - 14, h - 14);
    setLine(g, ink, 1.75); g.strokeRect(-w / 2 + 7, y0 + 7, w - 14, h - 14);
    speckle(g, 5 + text.length, 30, -w / 2 + 9, y0 + 9, w - 18, h - 18, 'rgba(243, 234, 214, 0.12)', 0.9);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f8edd2';
    lines.forEach((l, i) => g.fillText(l, 0, y0 + 13 + lh * (i + 0.5)));
  });
}
