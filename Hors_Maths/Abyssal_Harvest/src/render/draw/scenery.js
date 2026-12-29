/** Silhouettes propres à chaque biome : plans lointains, avant-plan, horizon. Aplats sans contour. */
import { BIOMES, mix } from '../theme.js';
import { createRng } from '../../core/rng.js';
import { TAU, P, makeCanvas, setLine, bakeImage } from './shapes.js';

/* ------------------------------------------------------------------ Motifs : (g, x, y, s, rng), pied en (x, y) */

const place = (g, x, y, s, fn) => { g.save(); g.translate(x, y); g.scale(s, s); fn(); g.restore(); };

function reefArch(g, x, y, s) {
  place(g, x, y, s, () => {
    g.fill(P('M-170,40 C-160,-40 -150,-120 -90,-160 C-40,-196 50,-190 96,-156 C150,-120 160,-30 172,40 L96,40 C100,-20 84,-70 50,-92 C10,-114 -40,-108 -64,-80 C-88,-50 -92,-10 -88,40 Z'));
    g.fill(P('M-70,-160 C-80,-190 -110,-196 -112,-222 C-96,-226 -90,-206 -78,-204 C-84,-226 -76,-244 -66,-246 C-60,-230 -66,-212 -58,-200 C-50,-220 -36,-224 -30,-216 C-34,-200 -50,-190 -48,-164 Z'));
    g.fill(P('M44,-170 C30,-200 40,-236 76,-236 C112,-236 120,-198 98,-150 Z'));
  });
}
function reefMound(g, x, y, s) {
  place(g, x, y, s, () => {
    g.fill(P('M-150,40 C-150,-10 -120,-40 -84,-46 C-70,-90 -10,-96 6,-60 C40,-80 90,-60 96,-26 C130,-20 150,10 152,40 Z'));
    for (const [a, h, w] of [[-104, 70, 15], [-78, 104, 18], [-56, 78, 14], [58, 96, 16], [84, 70, 14]]) {
      g.beginPath(); g.roundRect(a - w / 2, -h - 30, w, h + 30, w / 2); g.fill();
    }
    g.fill(P('M6,-50 C-20,-90 -20,-130 14,-136 C24,-150 44,-140 40,-126 C56,-110 40,-80 20,-50 Z'));
  });
}
function hullWreck(g, x, y, s, rng) {
  place(g, x, y, s, () => {
    g.rotate(rng.range(-0.2, 0.14));
    g.fill(P('M-250,20 L-262,-70 L-236,-74 L-226,-50 L-60,-40 L-56,-62 L10,-60 L14,-38 L130,-44 L250,-96 L244,-70 C226,-20 200,30 176,60 L-230,60 Z'));
    g.fill(P('M-190,-46 L-186,-120 L-110,-116 L-106,-42 Z M-176,-116 L-172,-160 L-142,-158 L-140,-116 Z'));
    setLine(g, g.fillStyle, 9);
    g.beginPath(); g.moveTo(66, -40); g.lineTo(84, -210); g.moveTo(24, -146); g.lineTo(130, -160); g.stroke();
    setLine(g, g.fillStyle, 3);
    g.beginPath(); g.moveTo(82, -204); g.lineTo(236, -88); g.moveTo(82, -204); g.lineTo(-100, -112); g.stroke();
    g.globalCompositeOperation = 'destination-out';
    g.fill(P('M-174,-104 h20 v20 h-20 Z M-142,-103 h20 v20 h-20 Z M-30,-22 C-20,-30 20,-28 30,-18 L22,14 L-10,20 L-34,4 Z'));
    g.globalCompositeOperation = 'source-over';
  });
}
function ribs(g, x, y, s) {
  place(g, x, y, s, () => {
    setLine(g, g.fillStyle, 15);
    g.beginPath();
    for (let i = 0; i < 6; i++) { const k = 1 - Math.abs(i - 2.5) * 0.16; g.moveTo(i * 56 - 150, 30); g.bezierCurveTo(i * 56 - 190, -60 * k, i * 56 - 170, -150 * k, i * 56 - 108, -190 * k); }
    g.moveTo(-190, 10); g.lineTo(180, 0);
    g.stroke();
  });
}
/** Aiguilles d'os : fuseaux tendus, percés d'un chas, en groupe de trois. */
function needle(g, x, y, s, rng) {
  place(g, x, y, s, () => {
    for (const [dx, k] of [[0, 1], [rng.range(-74, -44), rng.range(0.42, 0.66)], [rng.range(46, 80), rng.range(0.5, 0.78)]]) {
      const h = rng.range(330, 520) * k, w = rng.range(24, 38) * (0.55 + 0.45 * k), lean = rng.range(-26, 26) + dx * 0.35;
      g.beginPath();
      g.moveTo(dx - w * 1.5, 60);
      g.quadraticCurveTo(dx - w * 0.7, -h * 0.3, dx + lean, -h);
      g.quadraticCurveTo(dx + w * 0.9, -h * 0.3, dx + w * 1.5, 60);
      g.closePath(); g.fill();
      if (k > 0.55) {
        g.globalCompositeOperation = 'destination-out';
        g.beginPath(); g.ellipse(dx + lean * 0.5, -h * 0.56, w * 0.13, h * 0.09, lean / h, 0, TAU); g.fill();
        g.globalCompositeOperation = 'source-over';
      }
    }
  });
}
/** Côtes d'une carcasse immense. */
function carcass(g, x, y, s) {
  place(g, x, y, s, () => {
    for (let i = 0; i < 5; i++) {
      const k = 1 - Math.abs(i - 1.8) * 0.17, a = i * 74 - 150;
      g.beginPath(); g.moveTo(a - 14, 50);
      g.bezierCurveTo(a - 74, -110 * k, a - 30, -260 * k, a + 74, -300 * k);
      g.bezierCurveTo(a - 2, -236 * k, a - 34, -110 * k, a + 16, 50);
      g.closePath(); g.fill();
    }
  });
}
function curve2(g, pts) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); g.fill();
}
function organ(g, x, y, s, rng) {
  place(g, x, y, s, () => {
    let left = -120;
    const n = rng.int(5, 7);
    for (let i = 0; i < n; i++) {
      const w = rng.range(28, 48), h = 70 + 190 * Math.sin(((i + 0.8) / (n + 0.6)) * Math.PI) * rng.range(0.6, 1.1);
      curve2(g, [left, 40, left, -h + 10, left + w * 0.5, -h, left + w, -h + 13, left + w, 40]);
      left += w - 1;
    }
  });
}
function smoker(g, x, y, s) {
  place(g, x, y, s, () => {
    g.fill(P('M-60,40 L-44,-40 L-50,-52 L-30,-130 L-36,-142 L22,-146 L18,-132 L36,-50 L46,-40 L62,40 Z'));
    // Panache en bouffées
    const puffs = [[-6, -176, 30], [16, -216, 38], [-14, -262, 46], [24, -316, 54], [-10, -378, 60], [40, -432, 50]];
    g.beginPath();
    for (const [a, b, r] of puffs) { g.moveTo(a + r, b); g.arc(a, b, r, 0, TAU); }
    g.fill();
  });
}

const MOTIFS = {
  lagon: [reefArch, reefMound, reefMound],
  epaves: [hullWreck, ribs, hullWreck],
  fosse: [needle, carcass, needle],
  faille: [organ, smoker, organ, organ]
};
const RIDGE = { lagon: 46, epaves: 26, fosse: 60, faille: 40 };

/* ------------------------------------------------------------------ Tuiles de parallaxe */

export const PLANE_W = 1500;
export const PLANE_H = 1040;

/** Tuile raccordée dans les deux sens. plane 0 = lointain, 1 = moyen. */
export function bakePlane(biome, plane, res) {
  const rng = createRng(biome.length * 977 + biome.charCodeAt(1) * 31 + plane * 7);
  const canvas = makeCanvas(Math.round(PLANE_W * res), Math.round(PLANE_H * res));
  const out = canvas.getContext('2d');
  const color = plane ? BIOMES[biome].mid : BIOMES[biome].far;
  if (biome === 'kelp') {
    out.scale(res, res);
    stems(out, rng, plane, color);
    return canvas;
  }
  const rows = plane ? 1 : 2;
  const size = plane ? 1.3 : 0.8;
  const reach = plane ? 560 : 420;          // hauteur au-dessus de la crête
  const fade = plane ? 420 : 460;
  for (let r = 0; r < rows; r++) {
    const base = (PLANE_H / rows) * (r + 0.72);
    const row = makeCanvas(PLANE_W * res, (reach + fade) * res);
    const g = row.getContext('2d');
    g.scale(res, res);
    g.translate(0, reach);
    g.fillStyle = color;
    // Ligne de crête périodique
    const a = RIDGE[biome], p1 = rng.range(0, TAU), p2 = rng.range(0, TAU);
    const ridge = (x) => a * Math.sin((x / PLANE_W) * TAU + p1) + a * 0.5 * Math.sin((x / PLANE_W) * TAU * 3 + p2);
    g.beginPath();
    g.moveTo(0, fade);
    for (let x = 0; x <= PLANE_W; x += biome === 'faille' ? 50 : 20) {
      const y = ridge(x);
      if (biome === 'faille') { g.lineTo(x, y); g.lineTo(x + 50, y); } else g.lineTo(x, y);
    }
    g.lineTo(PLANE_W, fade); g.closePath(); g.fill();
    const motifs = MOTIFS[biome];
    const count = biome === 'fosse' ? (plane ? 4 : 7) : plane ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const x = ((i + rng.range(0.25, 0.75)) / count) * PLANE_W, s = size * rng.range(0.75, 1.15);
      const seed = rng.int(1, 1e6);
      const motif = motifs[(i + r) % motifs.length];
      for (const dx of [-PLANE_W, 0, PLANE_W]) motif(g, x + dx, ridge(x) + 10, s, createRng(seed));
    }
    // Le pied se perd dans l'eau.
    g.globalCompositeOperation = 'destination-in';
    const veil = g.createLinearGradient(0, 40, 0, fade);
    veil.addColorStop(0, '#000000'); veil.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = veil; g.fillRect(0, -reach, PLANE_W, reach + fade);
    for (const dy of [-PLANE_H, 0, PLANE_H]) out.drawImage(row, 0, (base - reach + dy) * res);
  }
  return canvas;
}

/** Colonnes d'algues continues de haut en bas. */
function stems(g, rng, plane, color) {
  const n = plane ? 7 : 15;
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const cx = ((i + rng.range(0.1, 0.9)) / n) * PLANE_W;
    const w = plane ? rng.range(9, 15) : rng.range(4, 8);
    const amp = rng.range(10, 26), p = rng.range(0, TAU), turns = rng.int(1, 2);
    const at = (y) => cx + amp * Math.sin((y / PLANE_H) * TAU * turns + p);
    for (const dx of [-PLANE_W, 0, PLANE_W]) {
      setLine(g, color, w);
      g.beginPath();
      for (let y = -20; y <= PLANE_H + 20; y += 20) g[y === -20 ? 'moveTo' : 'lineTo'](at(y) + dx, y);
      g.stroke();
      g.beginPath();
      const count = Math.round(PLANE_H / (plane ? 65 : 52));
      const gap = PLANE_H / count;
      for (let k = -1; k <= count; k++) {
        const y = k * gap, m = (k + count) % count, side = m % 2 ? 1 : -1;
        const len = (plane ? 74 : 42) * (0.7 + 0.5 * (((m * 37 + i * 13) % 10) / 10));
        const x = at(y) + dx;
        g.moveTo(x, y);
        g.quadraticCurveTo(x + side * len * 0.4, y - len * 0.62, x + side * len, y - len * 0.5);
        g.quadraticCurveTo(x + side * len * 0.55, y + len * 0.06, x, y + w);
      }
      g.fill();
    }
  }
}

/* ------------------------------------------------------------------ Avant-plan : 3 masses sombres par biome */

export function bakeNear(biome, res) {
  const c = BIOMES[biome].near;
  const frame = (draw) => bakeImage(420, 380, 210, 340, res, (g) => { g.fillStyle = c; draw(g); });
  const leaf = (g, x, h, lean, w) => {
    setLine(g, c, w * 0.5);
    g.beginPath(); g.moveTo(x, 40); g.quadraticCurveTo(x + lean * 0.2, -h * 0.5, x + lean, -h); g.stroke();
    for (let i = 1; i < 8; i++) {
      const u = i / 8, px = x + lean * u * u, py = 40 - (h + 40) * u, side = i % 2 ? 1 : -1;
      g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + side * w * 1.6, py - w * 2.6, px + side * w * 3.6, py - w * 1.6); g.quadraticCurveTo(px + side * w * 1.8, py + w * 0.4, px, py + w); g.fill();
    }
  };
  switch (biome) {
    case 'lagon': return [
      frame((g) => reefMound(g, 0, 20, 1.3)),
      frame((g) => { setLine(g, c, 26); g.stroke(P('M0,60 C-6,-40 -70,-90 -100,-230 M-20,-70 C-60,-90 -130,-110 -150,-170 M0,0 C20,-90 50,-140 40,-290 M24,-90 C60,-120 110,-150 120,-250 M96,-160 C120,-160 150,-180 160,-210 M-84,-160 C-70,-200 -50,-220 -44,-260')); }),
      frame((g) => { for (const [x, h, w] of [[-90, 120, 44], [-40, 200, 54], [20, 150, 48], [74, 230, 56], [124, 110, 40]]) { g.beginPath(); g.roundRect(x - w / 2, -h, w, h + 60, w / 2.2); g.fill(); } })
    ];
    case 'kelp': return [
      frame((g) => { leaf(g, -60, 300, 60, 20); leaf(g, 40, 220, -30, 18); }),
      frame((g) => { leaf(g, 0, 310, -70, 24); }),
      frame((g) => { leaf(g, -90, 180, 30, 18); leaf(g, 10, 300, 50, 22); leaf(g, 90, 200, -20, 18); })
    ];
    case 'epaves': return [
      frame((g) => ribs(g, 0, 30, 1.25)),
      frame((g) => { g.rotate(0.12); setLine(g, c, 26); g.stroke(P('M-20,60 L10,-290')); setLine(g, c, 15); g.stroke(P('M-130,-180 L150,-206')); setLine(g, c, 5); g.stroke(P('M8,-280 L-120,-184 M8,-280 L140,-206 M-100,-180 L-80,40 M110,-200 L60,40')); }),
      frame((g) => g.fill(P('M-200,40 L-190,-60 L-140,-66 L-134,-130 L-70,-124 L-74,-70 L40,-60 L46,-110 L70,-108 L74,-56 L190,-80 L200,40 Z')))
    ];
    case 'fosse': return [
      frame((g) => { needle(g, -70, 20, 0.7, createRng(4)); needle(g, 60, 20, 0.6, createRng(9)); }),
      frame((g) => { setLine(g, c, 26); g.stroke(P('M-150,60 C-190,-80 -120,-220 20,-270 M-60,60 C-90,-60 -40,-160 70,-200 M30,60 C10,-20 40,-90 120,-120')); }),
      frame((g) => { needle(g, 0, 20, 0.72, createRng(21)); g.fill(P('M-160,60 L-110,-90 L-70,60 Z M80,60 L130,-120 L160,60 Z')); })
    ];
    default: return [
      frame((g) => organ(g, 0, 20, 1.15, createRng(3))),
      frame((g) => g.fill(P('M-120,60 L-90,-90 L-104,-110 L-50,-230 L36,-236 L60,-120 L84,-100 L110,60 Z'))),
      frame((g) => organ(g, 20, 20, 1.2, createRng(12)))
    ];
  }
}

/* ------------------------------------------------------------------ Horizon : bande répétée au-dessus de la mer */

export const SKYLINE_W = 1800;
export function bakeSkyline(biome, res) {
  const b = BIOMES[biome];
  const far = mix(b.sky[1], b.water[0], 0.42), near = mix(b.sky[1], b.water[0], 0.72);
  return bakeImage(SKYLINE_W, 190, 0, 180, res, (g) => {
    g.fillStyle = far;
    if (biome === 'lagon') {
      g.fill(P('M120,12 C200,-30 300,-60 380,-52 C460,-44 520,-10 600,12 Z M1150,12 C1210,-26 1290,-30 1360,12 Z'));
      g.fillStyle = near;
      g.fill(P('M1220,12 C1260,-14 1420,-20 1480,12 Z'));
      setLine(g, near, 5);
      for (const [x, h, l] of [[1310, 74, 16], [1370, 96, -20], [1400, 62, 18]]) {
        g.beginPath(); g.moveTo(x, 4); g.quadraticCurveTo(x + l * 0.2, -h * 0.6, x + l, -h); g.stroke();
        for (const a of [-2.8, -2.2, -1.2, -0.5, 0.1, 3.2]) { g.beginPath(); g.moveTo(x + l, -h); g.quadraticCurveTo(x + l + Math.cos(a) * 20, -h + Math.sin(a) * 20 - 7, x + l + Math.cos(a) * 38, -h + Math.sin(a) * 20 + 9); g.stroke(); }
      }
    } else if (biome === 'kelp') {
      for (let pass = 0; pass < 2; pass++) {
        g.fillStyle = pass ? near : far;
        const rng = createRng(8 + pass);
        g.beginPath(); g.moveTo(0, 12);
        for (let x = 0; x < SKYLINE_W; x += 22) {
          const h = (pass ? 26 : 52) + 44 * Math.abs(Math.sin((x / SKYLINE_W) * TAU * (1.5 - pass * 0.5))) + rng.range(-9, 14);
          g.lineTo(x + 2, -h * 0.5); g.lineTo(x + 11, -h); g.lineTo(x + 20, -h * 0.5);
        }
        g.lineTo(SKYLINE_W, 12); g.closePath(); g.fill();
      }
    } else if (biome === 'epaves') {
      g.fill(P('M60,12 L60,-20 L240,-24 L240,-70 L262,-70 L262,-24 L420,-20 L430,12 Z'));
      setLine(g, far, 6); g.stroke(P('M130,-20 L130,-130 L60,-112 M130,-130 L230,-96 M330,-20 L330,-110 L260,-94 M330,-110 L410,-82'));
      g.fillStyle = near;
      g.fill(P('M960,12 L930,-46 L1010,-34 L1060,-30 L1064,-66 L1108,-62 L1108,-26 L1210,-14 L1236,12 Z'));
      setLine(g, near, 6); g.stroke(P('M1030,-30 L1050,-128 M1010,-94 L1082,-84'));
    } else if (biome === 'fosse') {
      g.fill(P('M0,12 L60,-80 L110,-60 L170,-136 L230,-70 L300,-92 L390,12 Z M900,12 L960,-60 L1020,-50 L1090,-120 L1150,-40 L1240,12 Z'));
      g.fillStyle = near;
      g.fill(P('M240,12 L300,-40 L350,-30 L410,-74 L470,12 Z M1190,12 L1240,-50 L1300,-26 L1350,12 Z'));
    } else {
      g.fill(P('M160,12 L330,-104 L360,-96 L400,-108 L600,12 Z M1080,12 L1180,-50 L1230,-44 L1330,12 Z'));
      g.beginPath();
      for (const [x, y, r] of [[366, -112, 14], [380, -132, 20], [404, -150, 24], [440, -160, 26], [482, -164, 22], [520, -160, 16]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
      g.fill();
      g.fillStyle = b.accent; g.fill(P('M352,-96 L368,-100 L378,-70 L368,-40 L362,-68 Z'));
    }
  });
}

/** Nuages plats de gouache. */
export function bakeCloud(biome, res) {
  const b = BIOMES[biome];
  return bakeImage(260, 80, 130, 60, res, (g) => {
    g.fillStyle = mix(b.sky[1], '#fff8e6', 0.55);
    g.fill(P('M-120,10 C-118,-8 -92,-14 -76,-10 C-70,-38 -30,-46 -12,-28 C4,-50 48,-46 54,-20 C76,-30 100,-18 98,-4 C112,-6 122,2 120,10 Z'));
    g.fillStyle = mix(b.sky[1], b.sky[0], 0.4);
    g.fill(P('M-120,10 C-90,2 -60,8 -30,2 C0,-4 40,6 70,0 C90,-4 110,4 120,10 Z'));
  });
}
