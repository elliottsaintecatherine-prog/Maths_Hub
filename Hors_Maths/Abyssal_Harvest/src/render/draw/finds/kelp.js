/** Trouvailles de la forêt de kelp. */
import { M, ball, dot, ln, pat, rays, rod, shine, vol } from './kit.js';

export const kelp = {
  tresse(g) {
    for (const [y, s] of [[-13, 1], [-5, -1], [3, 1], [11, -1]]) { g.save(); g.translate(0, y); g.scale(s, 1); vol(g, 'M-8,-6 C-1,-8 8,-3 9,4 C5,8 -4,5 -8,-1 Z', s > 0 ? M.green : M.amber, { lw: 2.4, dark: 3 }); g.restore(); }
    ln(g, 'M-4,-18 C-6,-22 -2,-23 -3,-26 M4,-18 C4,-22 7,-22 6,-25 M-2,17 C-4,21 -1,22 -3,25 M4,16 C4,20 7,20 7,24', M.green.ink, 4.6); ln(g, 'M-4,-18 C-6,-22 -2,-23 -3,-26 M4,-18 C4,-22 7,-22 6,-25 M-2,17 C-4,21 -1,22 -3,25 M4,16 C4,20 7,20 7,24', M.green.base, 1.8);
  },
  vessie(g) {
    vol(g, 'M2,-4 C6,-14 14,-20 20,-18 C20,-9 12,-2 3,0 Z', M.green, { lw: 2.4 }); ln(g, 'M4,-3 C9,-8 13,-12 17,-15', M.green.ink, 1.4);
    rod(g, 'M-14,21 C-12,14 -9,10 -5,6', M.green, 2.8); ball(g, -2, 3, 11, M.amber); shine(g, -6, -2, 3.2, 2);
  },
  moule(g) {
    vol(g, 'M-14,17 C-20,4 -12,-14 8,-20 C16,-14 18,2 8,13 C2,19 -8,21 -14,17 Z', M.night); ln(g, 'M-11,14 C-13,3 -6,-9 7,-15 M-7,14 C-6,4 0,-5 9,-9 M-1,13 C3,7 8,2 11,-3', M.night.light, 1.6);
  },
  galet(g) {
    vol(g, 'M-17,-6 C-12,-18 6,-19 14,-11 C22,-2 18,12 7,16 C-6,20 -20,10 -17,-6 Z', M.stone); dot(g, 3, -2, 6.4, M.night.shade, M.stone.ink, 2.4); ln(g, 'M-2,1 A6.4,6.4 0 0 0 7,3', M.stone.light, 1.8); ln(g, 'M-14,4 C-8,12 0,14 8,12', M.bone.base, 1.8);
  },
  pince(g) {
    vol(g, 'M-6,20 C-14,14 -17,2 -10,-7 C-6,-13 0,-18 8,-21 C7,-14 4,-10 3,-6 C8,-10 14,-11 19,-8 C15,-4 14,4 9,10 C6,14 2,16 -1,20 Z', M.coral);
    ln(g, 'M3,-6 C1,-3 1,0 2,3', M.coral.ink, 2.4); ln(g, 'M5,-13 l-3,-.4 M4,-9 l-3,-.6 M10,-9 l-.6,3 M14,-9 l-.8,3', M.coral.ink, 1.6); for (const [x, y] of [[-8, 4], [-5, 10], [-9, -2]]) dot(g, x, y, 1.4, M.coral.light);
  },
  eponge(g) {
    vol(g, 'M-15,18 C-21,8 -17,-4 -12,-12 C-8,-18 0,-16 1,-10 C6,-18 17,-15 17,-5 C18,4 19,12 13,18 C5,21 -8,21 -15,18 Z', M.yellow); for (const [x, y, r] of [[-9, -5, 2.8], [8, -7, 3], [-3, 2, 2.4], [7, 5, 3.4], [-9, 9, 3], [0, 12, 2.2], [13, 12, 1.8]]) dot(g, x, y, r, M.yellow.shade, M.yellow.ink, 1.5);
  },
  hamecon(g) {
    rod(g, 'M6,-15 V6 C6,17 -11,18 -12,6 L-12,2', M.copper, 3.2); pat(g, 'M-16.4,4 L-12,-6 L-7,3 Z', M.copper.base, M.copper.ink, 2.2); ln(g, 'M6,-14 a4,4 0 1 1 .1,0', M.copper.ink, 5.4); ln(g, 'M6,-14 a4,4 0 1 1 .1,0', M.copper.light, 1.8); for (const [x, y] of [[6, -4], [4, 9], [-6, 13]]) dot(g, x, y, 1.2, M.copper.shade);
  },
  oeuf_raie(g) {
    vol(g, 'M-10,-9 C-13,-15 -18,-17 -19,-22 C-13,-21 -9,-18 -5,-13 H5 C9,-18 13,-21 19,-22 C18,-17 13,-15 10,-9 V9 C13,15 18,17 19,22 C13,21 9,18 5,13 H-5 C-9,18 -13,21 -19,22 C-18,17 -13,15 -10,9 Z', M.dark); ln(g, 'M-5,-8 V8 M0,-9 V9 M5,-8 V8', M.dark.light, 1.4);
  },
  fourchette(g) {
    rod(g, 'M-8,21 C-6,12 2,8 1,-1', M.silver, 3.4); ln(g, 'M1,-1 C-3,-3 -7,-6 -9,-13 M1,-1 C0,-6 -1,-10 -2,-18 M1,-1 C4,-5 5,-9 4,-15 L9,-20 M1,-1 C6,-3 9,-5 15,-6', M.silver.ink, 6); ln(g, 'M1,-1 C-3,-3 -7,-6 -9,-13 M1,-1 C0,-6 -1,-10 -2,-18 M1,-1 C4,-5 5,-9 4,-15 L9,-20 M1,-1 C6,-3 9,-5 15,-6', M.silver.base, 2.4);
  },
  loutre(g) {
    vol(g, 'M-21,2 C-19,-6 -14,-9 -9,-6 C0,-9 12,-7 16,0 L22,5 C19,9 14,9 11,9 C2,14 -12,13 -17,9 C-20,8 -21,5 -21,2 Z', M.wood); pat(g, 'M-18,3 C-18,-3 -10,-3 -9,2 C-9,7 -17,8 -18,3 Z', M.wood.light);
    ln(g, 'M-17,1 q1.5,1.6 3,0 M-12.6,1 q1.4,1.6 2.8,0', M.wood.ink, 1.6); dot(g, -14, 4, 1.4, M.wood.ink); dot(g, 3, -6, 4.6, M.stone.base, M.stone.ink); rod(g, 'M-5,-3 L0,-6 M9,-4 L6,-6', M.wood, 2);
  },
  clochette(g) {
    ln(g, 'M-3,-17 a3,3 0 1 1 6,0', M.brass.ink, 4.4); vol(g, 'M-13,11 C-10,5 -11,-3 -8,-9 C-5,-15 5,-15 8,-9 C11,-3 10,5 13,11 Z', M.brass); pat(g, 'M-16,11 H16 V15 H-16 Z', M.brass.base, M.brass.ink); dot(g, 0, 18, 3.4, M.brass.shade, M.brass.ink); ln(g, 'M3,-16 C10,-22 14,-14 20,-18', M.green.ink, 4.6); ln(g, 'M3,-16 C10,-22 14,-14 20,-18', M.green.base, 2);
  },
  peigne(g) {
    ln(g, 'M-14,0 V17 M-9.4,0 V17 M-4.8,0 V9 M-.2,0 V17 M4.4,0 V17 M9,0 V7 M13.6,0 V17', M.amber.ink, 5.4); ln(g, 'M-14,0 V17 M-9.4,0 V17 M-4.8,0 V9 M-.2,0 V17 M4.4,0 V17 M9,0 V7 M13.6,0 V17', M.amber.base, 2.4);
    vol(g, 'M-18,2 C-19,-10 -10,-18 0,-18 C10,-18 19,-10 18,2 Z', M.amber); for (const [x, y, r] of [[-9, -6, 3], [2, -11, 2.6], [9, -4, 3.2]]) dot(g, x, y, r, M.amber.shade); ln(g, 'M5,16 C9,9 2,4 8,-3', M.green.base, 2.6);
  },
  pipe(g) {
    rod(g, 'M-2,8 C6,8 10,0 21,-6', M.black, 3.2); vol(g, 'M-19,-12 H-2 C-1,-4 3,2 2,10 C0,18 -14,19 -17,9 C-19,2 -19,-6 -19,-12 Z', M.wood); pat(g, 'M-19,-12 C-14,-17 -6,-17 -2,-12 C-6,-8 -14,-8 -19,-12 Z', M.black.shade, M.wood.ink); dot(g, -5, -19, 2.4, null, M.blue.light, 1.8); dot(g, 1, -22, 1.4, null, M.blue.light, 1.5);
  },
  flute(g) {
    g.save(); g.rotate(-0.7); vol(g, 'M-4.4,-23 H4.4 V22 H-4.4 Z', M.sand, { dark: 3 }); for (const y of [-6, 0, 6, 12]) dot(g, 0, y, 1.6, M.sand.ink); ln(g, 'M-4,-14 H4 M-4,17 H4', M.sand.ink, 1.8); pat(g, 'M-2,-20 h4 l-1,4 h-2 Z', M.sand.ink); g.restore();
    ln(g, 'M-15,-8 v-7 l5,-2 v6 M8,16 v-7', M.sea.base, 2); dot(g, -16.4, -8, 1.8, M.sea.base); dot(g, -11.4, -10.6, 1.8, M.sea.base); dot(g, 6.6, 16, 1.8, M.sea.base);
  },
  libellule(g) {
    vol(g, 'M0,-21 C12,-19 19,-9 18,2 C17,14 8,21 -1,20 C-12,19 -19,9 -18,-1 C-17,-13 -9,-21 0,-21 Z', M.amber, { dark: 5 }); g.save(); g.rotate(0.35);
    pat(g, 'M0,-5 C-6,-11 -13,-9 -14,-6 C-11,-3 -5,-3 0,-4 Z M0,-5 C6,-11 13,-9 14,-6 C11,-3 5,-3 0,-4 Z M0,-1 C-5,-2 -11,1 -11,4 C-7,5 -3,3 0,1 Z M0,-1 C5,-2 11,1 11,4 C7,5 3,3 0,1 Z', M.amber.light, M.amber.ink, 1.4); ln(g, 'M0,-6 V14', M.amber.ink, 3); dot(g, 0, -9, 2.6, M.amber.ink); g.restore(); shine(g, -8, -13, 3.6, 2);
  },
  cle(g) {
    g.save(); g.rotate(0.6); rod(g, 'M0,-4 V20 M0,12 H7 M0,18 H9', M.sea, 3.6); ln(g, 'M0,-19 a7.6,7.6 0 1 0 .1,0', M.sea.ink, 8); ln(g, 'M0,-19 a7.6,7.6 0 1 0 .1,0', M.sea.base, 4); ln(g, 'M-6,-15 a7.6,7.6 0 0 1 5,-3.6', M.sea.light, 1.8); dot(g, 0, 4, 1.4, M.copper.base); dot(g, 1, 9, 1, M.copper.base); g.restore();
  },
  marionnette(g) {
    ln(g, 'M-14,-22 H14 M-12,-22 L-13,3 M12,-22 L14,-2 M0,-22 V-14', M.wood.ink, 1.5); rod(g, 'M-6,2 L-13,5 M6,2 L14,-1 M-4,12 L-7,21 M4,12 L6,21', M.wood, 2.6); vol(g, 'M-7,-1 H7 L6,13 H-6 Z', M.red, { lw: 2.4 }); ball(g, 0, -8, 7, M.sand); dot(g, -2.6, -8.6, 1.2, M.sand.ink); dot(g, 2.6, -8.6, 1.2, M.sand.ink); ln(g, 'M-2.4,-5 q2.4,2 4.8,0', M.sand.ink, 1.4);
  },
  violon(g) {
    g.save(); g.rotate(0.55); rod(g, 'M0,-23 V-6', M.dark, 3.4); vol(g, 'M0,-9 C9,-10 10,-3 6,1 C5,4 12,6 11,13 C10,21 -10,21 -11,13 C-12,6 -5,4 -6,1 C-10,-3 -9,-10 0,-9 Z', M.wood); ln(g, 'M-1.4,-21 V13 M1.4,-21 V13', M.paper.light, 1); ln(g, 'M-6,6 q-2,3 0,6 M6,6 q2,3 0,6', M.wood.ink, 1.7); pat(g, 'M-3,13 h6 v3 h-6 Z', M.wood.ink); g.restore(); ln(g, 'M-20,-10 C-10,-2 6,14 16,21', M.green.ink, 4.4); ln(g, 'M-20,-10 C-10,-2 6,14 16,21', M.green.base, 1.9);
  },
  papillon(g) {
    for (const s of [-1, 1]) { g.save(); g.scale(s, 1); vol(g, 'M1,-3 C5,-18 18,-20 21,-12 C22,-5 12,1 2,2 Z', M.lilac, { dark: 4 }); vol(g, 'M2,1 C12,2 17,8 14,15 C10,20 3,13 1,5 Z', M.sea, { dark: 3 }); dot(g, 14, -11, 3, M.rose.light, M.lilac.ink, 1.5); dot(g, 9, 10, 2.2, M.shell.light, M.sea.ink, 1.4); g.restore(); }
    ln(g, 'M0,-9 V13', M.lilac.ink, 4.6); ln(g, 'M0,-9 C-2,-15 -5,-17 -8,-17 M0,-9 C2,-15 5,-17 8,-17', M.lilac.ink, 1.6);
  },
  cerf(g) {
    const d = 'M-4,-5 C-7,-12 -13,-11 -15,-20 M-8,-10 C-13,-9 -17,-11 -20,-15 M-5,-8 C-6,-14 -5,-18 -7,-22 M4,-5 C7,-12 13,-11 15,-20 M8,-10 C13,-9 17,-11 20,-15 M5,-8 C6,-14 5,-18 7,-22'; rod(g, d, M.green, 2.6);
    for (const [x, y] of [[-15, -19], [-20, -14], [15, -19], [20, -14], [-7, -21], [7, -21]]) dot(g, x, y, 2, M.amber.base, M.green.ink, 1.4);
    vol(g, 'M-13,-3 L-6,-6 H6 L13,-3 L7,2 C7,10 4,20 0,20 C-4,20 -7,10 -7,2 Z', M.wood); dot(g, -3.4, 2, 1.5, M.wood.ink); dot(g, 3.4, 2, 1.5, M.wood.ink); pat(g, 'M-3,14 h6 l-3,4 Z', M.wood.ink); ln(g, 'M0,-4 v9', M.wood.light, 1.8);
  },
  graine(g) {
    rays(g); vol(g, 'M-3,-14 C9,-13 14,-3 12,6 C10,15 0,18 -7,14 C-15,9 -14,-6 -3,-14 Z', M.dark, { dark: 5 }); ln(g, 'M-6,11 C-7,3 -4,-6 2,-10 M1,13 C2,6 3,-1 7,-6', M.dark.light, 1.8); rod(g, 'M-3,-14 C-4,-18 -1,-20 2,-20', M.green, 2.6); vol(g, 'M1,-20 C5,-25 12,-24 13,-20 C10,-16 5,-16 1,-20 Z', M.green, { lw: 2, dark: 2, lit: 1 }); dot(g, -2, 3, 2, M.sea.light);
  }
};
