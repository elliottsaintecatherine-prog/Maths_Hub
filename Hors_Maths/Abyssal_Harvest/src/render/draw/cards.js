/** Vignettes des biomes : cinq cases de BD, composées à la demande pour n'importe quel format. */
import { BIOMES, DIVER, OPACITY, alpha } from '../theme.js';
import { createRng } from '../../core/rng.js';
import { disc, clamp } from './shapes.js';
import { paintSolid } from './terrain.js';
import { bakePlane } from './scenery.js';
import { decorInfo, bakeKelp, KELP_STEP } from './decor.js';
import { drawDiver, createPose } from './diver.js';
import * as beasts from './creatures.js';
import { drawPearl } from './loot.js';
import { drawMine, drawChain, drawVentBody, drawVentJet, drawClam } from './props.js';

const planes = new Map();
const plane = (id, k) => { const key = id + k; if (!planes.has(key)) planes.set(key, bakePlane(id, k, 0.75)); return planes.get(key); };

/** Masse rocheuse au premier plan : même texture que le relief du jeu. pts = ligne du sol, de gauche à droite. */
function ledge(g, id, pts, W, H) {
  const line = [];
  for (let i = 0; i < pts.length; i += 2) line.push([pts[i], pts[i + 1]]);
  line[0][0] = -300; line[line.length - 1][0] = W + 300;
  paintSolid(g, [...line, [W + 300, H + 300], [-300, H + 300]], id, 5);
}

function decor(g, id, kind, x, y, s, flip = false) {
  g.save(); g.translate(x, y); g.scale(flip ? -s : s, s);
  decorInfo(kind).draw(g, BIOMES[id]);
  g.restore();
}

function strand(g, x, y, h, images, lean) {
  const n = Math.floor(h / KELP_STEP);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const s = images[i === n - 1 ? 4 : i % 4];
    g.save();
    g.translate(x + lean * Math.sin(u * 5 + x), y - i * KELP_STEP);
    g.rotate((lean / 60) * Math.cos(u * 5 + x));
    g.drawImage(s.img, -s.pivot[0] * s.worldWidth, -s.pivot[1] * 110, s.worldWidth, 110);
    g.restore();
  }
}

function diver(g, x, y, s, facing, angle, extra) {
  const pose = Object.assign(createPose(), { facing, angle, kick: 1.1, speed: 0.8, load: 0.5, lamp: true, ...extra });
  g.save(); g.translate(x, y); g.scale(s, s); drawDiver(g, pose); g.restore();
}

function cone(g, x, y, angle, range, half) {
  g.fillStyle = DIVER.lamp;
  for (const [r, o, a] of [[1, 1, 0.2], [0.8, 0.7, 0.22]]) {
    g.globalAlpha = a;
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i <= 14; i++) { const q = angle - half * o + (half * o * i) / 7, k = range * r; g.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k); }
    g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
}

const SCENE = {
  lagon(g, W, H) {
    ledge(g, 'lagon', [-40, H * 0.62, W * 0.12, H * 0.66, W * 0.3, H * 0.8, W * 0.55, H * 0.86, W * 0.8, H * 0.8, W + 40, H * 0.7], W, H);
    decor(g, 'lagon', 'coral_fan', W * 0.13, H * 0.68, 1.5);
    decor(g, 'lagon', 'coral_tube', W * 0.86, H * 0.79, 1.5, true);
    decor(g, 'lagon', 'anemone', W * 0.34, H * 0.83, 1.15);
    g.save(); g.translate(W * 0.6, H * 0.87); g.scale(1.25, 1.25); drawClam(g, 1); g.translate(0, -25); drawPearl(g, 'white'); g.restore();
    diver(g, W * 0.46, H * 0.46, 1.5, 1, 0.5);
  },
  kelp(g, W, H) {
    const im = bakeKelp('kelp', 1.5);
    ledge(g, 'kelp', [-40, H * 0.84, W * 0.25, H * 0.88, W * 0.5, H * 0.83, W * 0.75, H * 0.9, W + 40, H * 0.82], W, H);
    for (const [u, h, l] of [[0.1, 1.1, 14], [0.3, 0.5, -10], [0.93, 1.1, 12], [0.72, 0.5, 9]]) strand(g, W * u, H * 0.9, H * h, im, l);
    g.save(); g.translate(W * 0.7, H * 0.32); g.scale(1.3, 1.3); beasts.drawJelly(g); g.restore();
    diver(g, W * 0.5, H * 0.64, 1.5, 1, 0.1);
    strand(g, W * 0.2, H * 1.02, H * 0.5, im, 12);
  },
  epaves(g, W, H) {
    ledge(g, 'epaves', [-40, H * 0.8, W * 0.2, H * 0.84, W * 0.5, H * 0.9, W * 0.8, H * 0.86, W + 40, H * 0.78], W, H);
    decor(g, 'epaves', 'wreck_rib', W * 0.2, H * 0.86, 1.7);
    decor(g, 'epaves', 'anchor', W * 0.86, H * 0.86, 1.4);
    decor(g, 'epaves', 'cannon', W * 0.56, H * 0.92, 1.1);
    g.save(); g.translate(W * 0.52, H * 0.3); const s = clamp(W / 200, 0.8, 1.35); g.scale(s, s); beasts.drawShark(g, true); g.restore();
    g.save(); g.translate(W * 0.8, H * 0.55); drawChain(g, 0, 28, 6, H * 0.32, 8); drawMine(g); g.restore();
    diver(g, W * 0.32, H * 0.58, 1.3, -1, Math.PI - 0.45, { scared: true });
  },
  fosse(g, W, H) {
    ledge(g, 'fosse', [-40, H * 0.5, W * 0.1, H * 0.6, W * 0.16, H * 0.8, W * 0.45, H * 0.9, W * 0.82, H * 0.86, W + 40, H * 0.62], W, H);
    g.fillStyle = BIOMES.fosse.dark; g.globalAlpha = 0.35; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    decor(g, 'fosse', 'bone', W * 0.34, H * 0.89, 1.2);
    decor(g, 'fosse', 'glow_plant', W * 0.12, H * 0.68, 1.3);
    decor(g, 'fosse', 'glow_shroom', W * 0.86, H * 0.84, 1.2);
    cone(g, W * 0.5, H * 0.33, 1.12, H * 0.36, 0.5);
    diver(g, W * 0.4, H * 0.24, 1.35, 1, 1.05, { rim: true, scared: true });
    g.save(); g.translate(W * 0.64, H * 0.66); const s = clamp(W / 180, 0.8, 1.3); g.scale(-s, s); beasts.drawAngler(g); g.translate(46, -42); beasts.drawLure(g, 0.4, BIOMES.fosse.dark); g.restore();
  },
  faille(g, W, H) {
    g.save(); g.translate(W * 0.34, H * 0.47); const s = clamp(W / 330, 0.42, 0.95); g.scale(s, s);
    for (let i = 8; i >= 0; i--) { g.save(); g.translate(20 - i * 42, Math.sin(i * 0.7) * 34 * (i / 6)); beasts.drawLeviSegment(g, i); g.restore(); }
    g.translate(70, 0); beasts.drawLeviHead(g, 0.8); g.restore();
    ledge(g, 'faille', [-40, H * 0.74, W * 0.1, H * 0.74, W * 0.1, H * 0.8, W * 0.26, H * 0.8, W * 0.26, H * 0.88, W * 0.7, H * 0.88, W * 0.7, H * 0.8, W * 0.86, H * 0.8, W * 0.86, H * 0.7, W + 40, H * 0.7], W, H);
    decor(g, 'faille', 'chimney', W * 0.9, H * 0.72, 1.1);
    decor(g, 'faille', 'lava_crack', W * 0.18, H * 0.82, 0.9);
    g.save(); g.translate(W * 0.46, H * 0.86); drawVentJet(g, 34, H * 0.22, 'active', 0.5, 0.3, 'faille', true); drawVentBody(g, 34); g.restore();
    diver(g, W * 0.68, H * 0.2, 1.25, 1, -0.7, { rim: true, scared: true });
  }
};

export function drawCard(g, id, w, h) {
  const b = BIOMES[id];
  // Repère de dessin de 300 px de haut (ou plus large que haut) : mêmes épaisseurs quel que soit le format.
  // Format haut : le quart du bas est laissé à la roche, sous le bandeau de titre.
  const live = h > w * 1.3 ? h * 0.76 : h;
  const k = Math.max(live / 420, w / 420);
  const W = w / k, H = h / k;
  g.scale(k, k);
  const water = g.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, b.water[0]); water.addColorStop(0.45, b.water[1]); water.addColorStop(1, b.water[2]);
  g.fillStyle = water; g.fillRect(0, 0, W, H);
  g.globalAlpha = OPACITY.far;
  g.drawImage(plane(id, 0), 200, 120, W * 0.9, H * 0.9, 0, 0, W, H);
  g.globalAlpha = 1;
  if (b.rayAlpha > 0.03) {
    g.fillStyle = b.particle; g.globalAlpha = b.rayAlpha * 1.2;
    const t = Math.tan((22 * Math.PI) / 180);
    for (const [u, a, l] of [[0.02, 0.12, 0.8], [0.3, 0.07, 1], [0.52, 0.16, 0.7], [0.86, 0.08, 0.9]]) {
      g.beginPath(); g.moveTo(W * u, 0); g.lineTo(W * (u + a), 0); g.lineTo(W * (u + a * 1.6) + H * l * t, H * l); g.lineTo(W * u + H * l * t, H * l); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }
  g.globalAlpha = OPACITY.mid;
  g.drawImage(plane(id, 1), 60, 90, W * 0.75, H * 0.75, 0, 0, W, H);
  g.globalAlpha = 1;
  SCENE[id](g, W, live / k);
  // Bulles et poussières
  const rng = createRng(id.length * 7 + 3);
  for (let i = 0; i < 9; i++) disc(g, rng.next() * W, rng.next() * H * 0.8, 1.6 + rng.next() * 3.4, null, alpha(b.particle, 0.7), 1.6);
}
