/** Matières et raccourcis des trouvailles. Boîte de 48 centrée sur l'origine, même trait que le reste du butin. */
import { LOOT } from '../../theme.js';
import { P, TAU, cel, disc, flat, setLine, strokeP } from '../shapes.js';

const mat = (base, shade, light, ink) => ({ base, shade, light, ink });
export const M = Object.freeze({
  shell: mat('#efe0c4', '#bfa580', '#fffaf0', '#4a3422'), rose: mat('#ee9d92', '#b95d5c', '#ffd9cb', '#4d1f22'),
  coral: mat('#e0604c', '#9c3430', '#ffab92', '#43141a'), sand: mat('#dcbf86', '#a5814c', '#f7e6b8', '#46301a'),
  sea: mat('#5fb8a4', '#2f7a70', '#c4eedd', '#123a38'), blue: mat('#4f83ba', '#2d5184', '#bcdcf2', '#142743'),
  night: mat('#34476b', '#1d2a47', '#7f9cc4', '#0a1122'), red: mat('#d3473a', '#8d2526', '#ff9a7c', '#3d0f12'),
  yellow: mat('#f0be3c', '#b57c1e', '#fff0ac', '#4a2c0c'), green: mat('#7c9a46', '#4b6429', '#c7dc8c', '#1e2c10'),
  wood: mat('#a56a3b', '#6b3f20', '#dba671', '#331b0d'), dark: mat('#5a4030', '#35241b', '#94725a', '#180e09'),
  brass: mat('#c9973f', '#7d5520', '#f5dc98', '#3a240c'), gold: mat('#eab23a', '#a8691c', '#fff3bd', '#46260d'),
  copper: mat('#c9714a', '#824027', '#f4b48d', '#3a1910'), iron: mat('#6f7b83', '#434d55', '#b9c5ca', '#1a2126'),
  silver: mat('#c3ccce', '#818d93', '#f7fbf8', '#2a3338'), bone: mat('#e6dfca', '#aea48c', '#fffdf2', '#3a3429'),
  stone: mat('#8d8f8c', '#5b5f60', '#c5c8c0', '#24282a'), black: mat('#3a3d49', '#1f2129', '#8d93a8', '#0b0c12'),
  glass: mat('#a9d6cf', '#6fa7a6', '#effcf5', '#1e4748'), amber: mat('#e39a34', '#9b5a17', '#ffdf92', '#43230a'),
  lilac: mat('#a98bb8', '#6e5482', '#e6d3ee', '#2c1d38'), ember: mat('#f0702a', '#a8321a', '#ffd27a', '#3f110b'),
  ruby: mat('#c62f4b', '#7b1830', '#ff93a0', '#33081a'), paper: mat('#f1e6cb', '#c2af85', '#fffaf0', '#4a3a20')
});

/** Volume à trois tons. */
export const vol = (g, d, m, o = {}) => cel(g, P(d), m, { dark: 4.5, lit: 2.2, lw: 2.6, ...o });
/** Aplat simple. */
export const pat = (g, d, fill, ink = null, lw = 2.2) => flat(g, P(d), fill, ink, lw);
/** Trait. */
export const ln = (g, d, color, w = 1.8) => strokeP(g, d, color, w);
/** Tige : trait coloré cerné d'encre. */
export const rod = (g, d, m, w = 3) => { strokeP(g, d, m.ink, w + 4); strokeP(g, d, m.base, w); };
/** Pastille, cernée ou non. */
export const dot = (g, x, y, r, fill, ink = null, lw = 2) => disc(g, x, y, r, fill, ink, lw);
/** Disque à trois tons. */
export const ball = (g, x, y, r, m, o) => vol(g, `M${x + r},${y} A${r},${r} 0 1 1 ${x - r},${y} A${r},${r} 0 1 1 ${x + r},${y} Z`, m, o);
/** Éclat ivoire en haut à gauche. */
export const shine = (g, x, y, w = 3, h = 1.8) => { g.fillStyle = '#fffdf4'; g.beginPath(); g.ellipse(x, y, w, h, -0.6, 0, TAU); g.fill(); };
export const ring = (g, x, y, r, color, w = 2) => { setLine(g, color, w); g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
/** Rayons d'un ultra-rare : douze traits francs, sans halo. */
export function rays(g, from = 19, to = 24) {
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 + 0.13, k = i % 2 ? to : to - 2.4;
    g.moveTo(Math.cos(a) * from, Math.sin(a) * from); g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  setLine(g, LOOT.ultra.ink, 4.4); g.stroke();
  setLine(g, LOOT.ultra.light, 2); g.stroke();
}
