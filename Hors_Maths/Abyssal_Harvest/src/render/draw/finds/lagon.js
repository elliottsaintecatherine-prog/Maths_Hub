/** Trouvailles du lagon. */
import { M, ball, dot, ln, pat, rays, ring, rod, shine, vol } from './kit.js';

export const lagon = {
  cauri(g) {
    vol(g, 'M0,-19 C12,-19 17,-6 15,5 C13,15 7,20 0,20 C-8,20 -14,14 -15,4 C-17,-7 -11,-19 0,-19 Z', M.shell);
    pat(g, 'M0,-14 C4,-6 4,6 0,15 C-4,6 -4,-6 0,-14 Z', M.shell.ink);
    ln(g, 'M-8,-8 l5,1 M-9,-2 l6,.6 M-9,4 l6,-.4 M-7,10 l5,-1.4 M8,-8 l-5,1 M9,-2 l-6,.6 M9,4 l-6,-.4 M7,10 l-5,-1.4', M.shell.ink, 1.7);
    for (const [x, y] of [[-11, -5], [11, 1], [10, -11], [-10, 9]]) dot(g, x, y, 1.6, '#b98a54');
  },
  etoile(g) {
    vol(g, 'M0,-21 C3,-13 4,-8 7,-6 C12,-5 17,-7 21,-6 C16,-1 11,2 10,5 C10,10 13,15 13,19 C7,16 3,12 0,12 C-3,12 -7,16 -13,19 C-13,15 -10,10 -10,5 C-11,2 -16,-1 -21,-6 C-17,-7 -12,-5 -7,-6 C-4,-8 -3,-13 0,-21 Z', M.coral);
    for (const [x, y] of [[0, -13], [0, -7], [0, 0], [-6, -2], [-12, -4], [6, -2], [12, -4], [-4, 6], [-8, 12], [4, 6], [8, 12]]) dot(g, x, y, 1.4, M.coral.light);
  },
  dollar(g) {
    ball(g, 0, 0, 19, M.sand);
    for (let i = 0; i < 5; i++) { g.save(); g.rotate((i * Math.PI * 2) / 5); pat(g, 'M0,-2 C5,-6 4,-12 0,-14 C-4,-12 -5,-6 0,-2 Z', M.sand.light, M.sand.ink, 1.6); ln(g, 'M0,-5 V-11', M.sand.shade, 1.3); g.restore(); }
    dot(g, 0, 0, 2.4, M.sand.shade, M.sand.ink, 1.4);
  },
  corail(g) {
    const d = 'M-1,20 C-1,10 -3,4 -9,-2 C-13,-6 -14,-11 -13,-16 M-6,1 C-12,3 -17,1 -19,-3 M-1,12 C3,4 7,0 9,-7 C10,-12 9,-16 7,-20 M6,-1 C11,0 16,-3 18,-9';
    rod(g, d, M.coral, 6.4); ln(g, 'M-2.6,16 C-3,9 -6,3 -10,-2 C-13,-6 -15,-11 -14,-15 M1,8 C4,3 7,-2 8,-8', M.coral.light, 1.8);
    pat(g, 'M-9,21 C-7,15 6,15 9,21 Z', M.sand.base, M.sand.ink);
  },
  verre(g) {
    vol(g, 'M-15,-7 C-8,-17 6,-18 13,-11 C21,-3 17,9 8,14 C-3,20 -16,14 -18,4 C-18,0 -17,-4 -15,-7 Z', M.sea);
    ln(g, 'M-10,8 C-4,13 4,11 9,6', M.sea.light, 2); shine(g, -7, -8, 4.6, 2.4);
  },
  bigorneau(g) {
    vol(g, 'M-3,-19 C4,-16 11,-9 15,0 C19,9 14,18 4,18 C-8,18 -17,11 -15,1 C-13,-8 -8,-14 -3,-19 Z', M.stone);
    ln(g, 'M-9,-10 C-2,-7 5,-9 7,-11 M-14,-2 C-5,3 8,0 13,-4 M-14,7 C-6,12 4,9 9,5', M.stone.ink, 2);
    pat(g, 'M4,17 C-1,12 3,4 12,4 C17,7 14,17 4,17 Z', M.stone.ink); pat(g, 'M6,14 C4,11 6,7 11,7 C13,9 11,14 6,14 Z', M.rose.shade);
  },
  flotteur(g) {
    rod(g, 'M-4,-14 C-10,-24 8,-24 4,-14', M.sand, 2.4);
    vol(g, 'M-12,-13 H12 C16,-6 16,8 12,16 H-12 C-16,8 -16,-6 -12,-13 Z', M.wood);
    pat(g, 'M-14.6,-3 H14.6 V6 H-14.6 Z', M.red.base, M.wood.ink, 2);
    for (const [x, y] of [[-7, -8], [3, -9], [8, 11], [-4, 12]]) dot(g, x, y, 1.3, M.wood.shade);
  },
  conque(g) {
    vol(g, 'M-20,-4 C-14,-9 -11,-15 -3,-17 C8,-19 19,-12 20,-1 C21,10 9,19 -4,17 C-11,16 -12,8 -20,-4 Z', M.shell);
    pat(g, 'M-10,2 C-4,-6 8,-8 17,-3 C17,8 8,14 -2,13 C-7,12 -8,6 -10,2 Z', M.rose.base, M.shell.ink, 2);
    ln(g, 'M-4,4 C2,-1 8,-2 13,0', M.rose.light, 2.2);
    for (const d of ['M-8,-13 l-3,-6 l7,3 Z', 'M2,-17 l1,-5 l5,5 Z', 'M13,-13 l5,-4 l0,7 Z']) pat(g, d, M.shell.base, M.shell.ink, 2);
  },
  oursin(g) {
    for (let i = 0; i < 11; i++) { g.save(); g.rotate(-2.9 + i * 0.58); pat(g, 'M-2,-8 L-2.6,-21 L2.6,-21 L2,-8 Z', i % 2 ? M.lilac.base : M.rose.base, M.lilac.ink, 1.8); ln(g, 'M-2.4,-16 H2.4', M.shell.light, 1.8); g.restore(); }
    ball(g, 0, 0, 10.5, M.lilac); for (const [x, y] of [[-3, -3], [3, -2], [0, 4], [-5, 3], [5, 4]]) dot(g, x, y, 1.3, M.lilac.light);
  },
  canard(g) {
    vol(g, 'M-20,4 C-19,-3 -15,-1 -10,0 C-7,-2 -7,-5 -7,-8 C-7,-16 0,-20 6,-18 C13,-16 14,-8 11,-3 C17,0 19,6 16,11 C12,18 -8,19 -15,14 C-19,11 -20,8 -20,4 Z', M.yellow);
    pat(g, 'M12,-12 C17,-12 21,-10 21,-8 C19,-5 14,-5 11.6,-6 Z', M.ember.base, M.yellow.ink, 2);
    ln(g, 'M-8,6 C-3,11 5,10 8,4', M.yellow.shade, 2.4); dot(g, 5, -11, 2.2, M.yellow.ink); dot(g, 4.4, -11.8, 0.8, '#fffdf4');
  },
  lunettes(g) {
    ln(g, 'M-20,-6 C-22,-12 -18,-14 -14,-13 M20,-6 C22,-12 18,-14 14,-13', M.red.ink, 5); ln(g, 'M-20,-6 C-22,-12 -18,-14 -14,-13 M20,-6 C22,-12 18,-14 14,-13', M.red.base, 2);
    for (const s of [-1, 1]) { g.save(); g.scale(s, 1); vol(g, 'M2,-5 H20 C22,6 17,12 11,12 C5,12 2,5 2,-5 Z', M.red); pat(g, 'M5,-2 H17 C18,5 15,9 11,9 C7,9 5,4 5,-2 Z', M.night.base, M.red.ink, 1.6); g.restore(); }
    ln(g, 'M-15,1 l4,4 M7,1 l4,4', M.night.light, 2);
  },
  seau(g) {
    rod(g, 'M-14,-8 C-14,-24 14,-24 14,-8', M.yellow, 2.4);
    vol(g, 'M-17,-9 H17 L12,18 H-12 Z', M.blue); pat(g, 'M-17,-9 C-9,-15 9,-15 17,-9 C9,-4 -9,-4 -17,-9 Z', M.sand.base, M.blue.ink);
    vol(g, 'M0,0 L2.4,4.6 L7.4,5 L3.6,8.4 L4.8,13 L0,10.4 L-4.8,13 L-3.6,8.4 L-7.4,5 L-2.4,4.6 Z', M.yellow, { lw: 1.8, dark: 2, lit: 1 });
  },
  tong(g) {
    g.save(); g.rotate(0.24);
    vol(g, 'M-2,-20 C7,-21 11,-12 9,-2 C8,5 9,10 7,16 C5,22 -6,22 -8,16 C-10,9 -8,4 -10,-3 C-12,-12 -9,-20 -2,-20 Z', M.sea);
    rod(g, 'M-1,-11 C-6,-6 -8,-1 -8.4,4 M-1,-11 C4,-7 7,-2 7.4,4', M.ember, 3); dot(g, -1, -12, 2.4, M.ember.base, M.sea.ink);
    g.restore();
  },
  message(g) {
    g.save(); g.rotate(0.5);
    vol(g, 'M-4,-14 V-9 C-10,-6 -10,-2 -10,2 V16 C-10,20 10,20 10,16 V2 C10,-2 10,-6 4,-9 V-14 Z', M.glass);
    pat(g, 'M-6,-1 H6 V13 H-6 Z', M.paper.base, M.paper.ink, 1.8); ln(g, 'M-3,3 H3 M-3,6 H3 M-3,9 H1', M.paper.ink, 1.3); pat(g, 'M-7,-3 h14 v4 h-14 Z', M.red.base, M.glass.ink, 1.6);
    vol(g, 'M-4.6,-21 H4.6 L4,-13 H-4 Z', M.wood, { lw: 2.2 }); g.restore();
  },
  boussole(g) {
    dot(g, 0, -19, 4, M.brass.base, M.brass.ink, 2.4); ball(g, 0, 2, 18, M.brass); dot(g, 0, 2, 13, M.paper.base, M.brass.ink, 2);
    ln(g, 'M0,-8 v3 M0,12 v-3 M-10,2 h3 M10,2 h-3', M.paper.ink, 1.8);
    pat(g, 'M5,-6 L2.4,3.4 L-2.4,.6 Z', M.red.base, M.brass.ink, 1.5); pat(g, 'M-5,10 L2.4,3.4 L-2.4,.6 Z', M.blue.base, M.brass.ink, 1.5); dot(g, 0, 2, 1.6, M.brass.ink);
  },
  hippocampe(g) {
    vol(g, 'M-3,-20 C5,-23 12,-17 9,-10 C7,-6 11,-2 11,4 C11,11 5,14 1,17 C-1,20 3,21 5,18 C8,21 3,25 -2,23 C-8,20 -4,14 -1,10 C2,6 -4,4 -4,-3 C-4,-7 -3,-9 -5,-10 L-14,-9 L-14,-13 L-6,-15 C-6,-17 -5,-19 -3,-20 Z', M.sea);
    ln(g, 'M-1,-4 h9 M0,1 h9 M2,6 h7 M1,11 h4', M.sea.ink, 1.5); ln(g, 'M10,-4 l5,2 l-3,3 l3,3 l-4,2', M.sea.ink, 1.8); dot(g, 0, -14, 1.7, M.sea.ink);
  },
  montre(g) {
    rod(g, 'M0,-16 C-2,-22 10,-24 14,-18 C17,-13 20,-16 21,-20', M.gold, 1.6);
    dot(g, 0, -17, 3, M.gold.base, M.gold.ink); ball(g, 0, 3, 17, M.gold); dot(g, 0, 3, 12.4, M.paper.base, M.gold.ink, 2);
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; dot(g, Math.sin(a) * 9.8, 3 - Math.cos(a) * 9.8, i % 3 ? 0.7 : 1.3, M.gold.ink); }
    ln(g, 'M0,3 L-4.6,.4 M0,3 L7,-1', M.gold.ink, 2.2); dot(g, 0, 3, 1.5, M.red.base);
  },
  harmonica(g) {
    g.save(); g.rotate(-0.24);
    vol(g, 'M-21,-9 C-10,-13 10,-13 21,-9 V9 C10,13 -10,13 -21,9 Z', M.rose); pat(g, 'M-20,-3 H20 V4 H-20 Z', M.brass.base, M.rose.ink, 2);
    for (let i = -4; i <= 4; i++) pat(g, `M${i * 4.2 - 1.3},-1.6 h2.6 v4 h-2.6 Z`, M.rose.ink); ln(g, 'M-14,-7.4 C-6,-9 4,-9 10,-8', M.rose.light, 2.2); g.restore();
  },
  poisson_lune(g) {
    pat(g, 'M-6,-13 L-2,-22 L5,-14 Z M-6,13 L-2,22 L5,14 Z M13,-7 L22,-10 V10 L13,7 Z', M.glass.shade, M.glass.ink, 2.2);
    ball(g, -1, 0, 15.6, M.glass); ring(g, 2, 3, 4.4, M.glass.light, 1.8); dot(g, 2, 3, 1.5, M.rose.base);
    dot(g, -9, -4, 2.6, '#fffdf4', M.glass.ink, 1.8); dot(g, -9.4, -3.8, 1.1, M.glass.ink); ln(g, 'M-15,3 C-13,5 -12,5 -10.6,4', M.glass.ink, 1.8); shine(g, 0, -10, 4, 2);
  },
  diademe(g) {
    vol(g, 'M-21,11 C-20,1 -16,-3 -14,-12 C-12,-6 -9,-4 -7,-4 C-6,-9 -3,-14 0,-21 C3,-14 6,-9 7,-4 C9,-4 12,-6 14,-12 C16,-3 20,1 21,11 C8,6 -8,6 -21,11 Z', M.coral);
    ln(g, 'M-20,12 C-8,7 8,7 20,12', M.gold.ink, 6.4); ln(g, 'M-20,12 C-8,7 8,7 20,12', M.gold.base, 3);
    for (const [x, y, r] of [[0, -3, 4.2], [-11, 1, 2.8], [11, 1, 2.8], [0, -20, 2.4], [-14, -12, 2], [14, -12, 2]]) dot(g, x, y, r, M.shell.light, M.coral.ink, 1.7);
  },
  larme(g) {
    rays(g); vol(g, 'M0,-19 C7,-9 13,-3 13,5 C13,13 7,17 0,17 C-7,17 -13,13 -13,5 C-13,-3 -7,-9 0,-19 Z', M.sea, { dark: 5 });
    ln(g, 'M-10,6 q3.3,-4 6.6,0 t6.6,0 t6.6,0', M.sea.light, 2.2); pat(g, 'M0,-3 l1.6,3.4 l3.4,1.6 l-3.4,1.6 l-1.6,3.4 l-1.6,-3.4 l-3.4,-1.6 l3.4,-1.6 Z', '#fffdf4'); shine(g, -5, -3, 3.4, 1.8);
  }
};
