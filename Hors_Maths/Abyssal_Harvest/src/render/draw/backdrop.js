/** Fond : ciel, mer, dégradé d'eau, rayons, plans de parallaxe, bancs de poissons, neige marine, avant-plan. */
import { BIOMES, DIVER, LINE, OPACITY, WATER_MID, alpha, mix } from '../theme.js';
import { TAU, clamp, hash, makeCanvas, put, setLine, smooth } from './shapes.js';
import { bakePlane, bakeNear, bakeSkyline, bakeCloud, SKYLINE_W } from './scenery.js';

const SKY_H = 260;
const RAY_TAN = Math.tan((22 * Math.PI) / 180);
const RAY_GAP = 290;
const RAY_DEPTH = 900;
const FAR = 0.22;
const MID = 0.46;
const MOTES = 46;
const BAND = 4;

/** Hauteur de la houle : même formule pour l'eau, l'écume et le bateau. */
export const swell = (x, t) => 4.2 * Math.sin(x * 0.011 + t * 0.97) + 2.4 * Math.sin(x * 0.027 - t * 1.45);

export function createBackdrop() {
  let id = null, b = null, depth = 1000, width = 3000;
  let far = null, mid = null, near = [], skyline = null, cloud = null;
  let water = [], sky = null, res = 1, planeRes = 1;
  let foam = '', crestTone = '', backWave = '', schoolTone = '';
  const cache = new Map();

  function bakeColumns() {
    // Eau : une couleur par bande de 4 px, calculée une fois ; des rectangles opaques, donc presque gratuits.
    const rgb = b.water.map((c) => [1, 3, 5].map((i) => Number.parseInt(c.slice(i, i + 2), 16)));
    water = [];
    for (let y = 0; y <= depth + 900; y += BAND) {
      const u = Math.min(1, y / depth), low = u < WATER_MID;
      const k = low ? u / WATER_MID : (u - WATER_MID) / (1 - WATER_MID), p = rgb[low ? 0 : 1], q = rgb[low ? 1 : 2];
      water.push(`rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join(',')})`);
    }
    sky = makeCanvas(4, 256);
    const g = sky.getContext('2d');
    const s = g.createLinearGradient(0, 0, 0, 256);
    s.addColorStop(0, b.sky[0]); s.addColorStop(1, b.sky[1]);
    g.fillStyle = s; g.fillRect(0, 0, 4, 256);
  }

  function bakeAll() {
    const key = id;
    let set = cache.get(key);
    if (!set) {
      const r = planeRes;
      set = { far: bakePlane(id, 0, r), mid: bakePlane(id, 1, r), near: bakeNear(id, 1), skyline: bakeSkyline(id, Math.min(res, 1.5)), cloud: bakeCloud(id, Math.min(res, 1.5)) };
      // Deux biomes au plus en mémoire, un seul quand les tuiles sont lourdes.
      while (cache.size >= (planeRes > 1.25 ? 1 : 2)) cache.delete(cache.keys().next().value);
      cache.set(key, set);
    }
    ({ far, mid, near, skyline, cloud } = set);
  }

  /** Tuile répétée dans les deux sens, posée au pixel près : une simple copie quand la densité s'y prête. */
  function tiled(g, img, ox, oy, w, h) {
    const k = res / planeRes, pw = (img.width * k) / res, ph = (img.height * k) / res;
    const snap = (v) => Math.round(v * res) / res;
    const sx = -snap(((ox % pw) + pw) % pw), sy = -snap(((oy % ph) + ph) % ph);
    if (k === 1) {
      // Même densité que l'écran : copie en pixels entiers, la plus rapide.
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      for (let y = Math.round(sy * res); y < h * res; y += img.height) for (let x = Math.round(sx * res); x < w * res; x += img.width) g.drawImage(img, x, y);
      g.restore();
      return;
    }
    for (let y = sy; y < h; y += ph) for (let x = sx; x < w; x += pw) g.drawImage(img, x, y, pw, ph);
  }

  const api = {
    setResolution(scale) { if (Math.abs(scale - res) > 1e-3) { res = scale; planeRes = clamp(scale, 0.5, 1.75); cache.clear(); if (id) bakeAll(); } },
    setLevel(level) {
      id = level.id; b = BIOMES[id]; depth = level.world.depth; width = level.world.width;
      foam = mix(b.sky[1], DIVER.glassLight, 0.6);
      crestTone = mix(b.water[0], b.sky[1], 0.35);
      backWave = mix(b.water[0], b.water[1], 0.55);
      schoolTone = mix(b.mid, b.water[1], 0.25);
      bakeColumns();
      bakeAll();
    },

    /** Du ciel au plan moyen, en repère écran : (cx, cy) = coin de vue dans le monde. */
    draw(g, cx, cy, w, h, t, calm) {
      const drift = calm ? 0.35 : 1;
      const seaY = -cy;
      if (seaY > -20) {
        g.drawImage(sky, 0, seaY - SKY_H, w, SKY_H + 12);
        for (let i = 0; i < 6; i++) {
          const span = w + 700;
          const x = (((hash(i * 5) * 2600 + i * 430 - cx * 0.12 + t * (4 + 3 * hash(i))) % span) + span) % span - 300;
          const s = 0.55 + 0.5 * hash(i * 3);
          g.save(); g.translate(x, seaY - 95 - 105 * hash(i * 9)); g.scale(s, s); put(g, cloud); g.restore();
        }
        const sx = -((((cx * 0.3) % SKYLINE_W) + SKYLINE_W) % SKYLINE_W);
        for (let x = sx; x < w; x += SKYLINE_W) g.drawImage(skyline.img, x, seaY - 180, SKYLINE_W, 190);
        // Houle du fond
        g.fillStyle = backWave;
        g.beginPath(); g.moveTo(0, seaY + 30);
        for (let x = 0; x <= w + 24; x += 24) g.lineTo(x, seaY - 9 + 3 * Math.sin((x + cx * 0.7) * 0.02 + t * 0.7));
        g.lineTo(w, seaY + 30); g.closePath(); g.fill();
      }
      const y0 = Math.max(0, seaY);
      if (y0 < h) {
        // Bandes calées sur la profondeur, recouvertes d'un pixel pour éviter toute couture.
        for (let i = Math.floor((y0 + cy) / BAND); i * BAND - cy < h; i++) {
          const y = Math.max(y0, i * BAND - cy);
          g.fillStyle = water[Math.min(i, water.length - 1)];
          g.fillRect(0, y, w, BAND + 1);
        }
        g.save();
        if (seaY > 0) { g.beginPath(); g.rect(0, seaY + 2, w, h); g.clip(); }
        g.globalAlpha = OPACITY.far;
        tiled(g, far, cx * FAR * drift, cy * FAR * drift + 420, w, h);
        g.globalAlpha = 1;
        api.rays(g, cx, cy, w, h, t, calm);
        g.globalAlpha = OPACITY.mid;
        tiled(g, mid, cx * MID * drift, cy * MID * drift + 240, w, h);
        api.schools(g, cx, cy, w, h, t);
        g.globalAlpha = 1;
        g.restore();
      }
    },

    rays(g, cx, cy, w, h, t, calm) {
      if (b.rayAlpha <= 0 || cy > RAY_DEPTH) return;
      g.fillStyle = b.sky[1];
      const first = Math.floor((cx * 0.8 - RAY_DEPTH * RAY_TAN - 200) / RAY_GAP);
      for (let i = first; i * RAY_GAP < cx * 0.8 + w; i++) {
        const top = 46 + 96 * hash(i * 3), len = RAY_DEPTH * (0.6 + 0.4 * hash(i * 7));
        const x = i * RAY_GAP + 170 * hash(i) - cx * 0.8 + (calm ? 0 : 18 * Math.sin(t * 0.22 + i * 2.1));
        const a = b.rayAlpha * (0.6 + 0.4 * Math.sin(t * 0.5 + i * 1.7));
        // Trois longueurs emboîtées : le rayon s'éteint par paliers nets.
        for (let k = 0; k < 3; k++) {
          const l = len * (1 - k * 0.27);
          g.globalAlpha = Math.max(0, a * 0.5);
          g.beginPath();
          g.moveTo(x, -cy); g.lineTo(x + top, -cy);
          g.lineTo(x + top * (1 + 0.6 * (l / len)) + l * RAY_TAN, l - cy - 30); g.lineTo(x - top * 0.1 + l * RAY_TAN, l - cy);
          g.closePath(); g.fill();
        }
      }
      g.globalAlpha = 1;
    },

    /** Bancs de petits poissons : silhouettes du plan moyen. */
    schools(g, cx, cy, w, h, t) {
      g.fillStyle = schoolTone;
      const count = Math.ceil(depth / 420);
      for (let s = 0; s < count; s++) {
        const dir = s % 2 ? 1 : -1, span = w + 900;
        const y = 180 + s * 420 * 0.8 + 90 * hash(s * 3) - cy * 0.62;
        if (y < -120 || y > h + 120) continue;
        const x = (((dir * t * (26 + 14 * hash(s)) + 1900 * hash(s * 11) - cx * 0.62) % span) + span) % span - 450;
        g.beginPath();
        for (let i = 0; i < 13; i++) {
          const fx = x + (hash(s * 40 + i) - 0.5) * 220 + 9 * Math.sin(t * 1.3 + i), fy = y + (hash(s * 60 + i) - 0.5) * 84 + 5 * Math.sin(t * 1.9 + i * 2);
          const r = 6 + 5 * hash(s * 80 + i), tail = Math.sin(t * 9 + i) * 2;
          g.moveTo(fx + dir * r, fy);
          g.quadraticCurveTo(fx, fy - r * 0.62, fx - dir * r, fy);
          g.lineTo(fx - dir * r * 1.7, fy - r * 0.45 + tail); g.lineTo(fx - dir * r * 1.7, fy + r * 0.45 + tail); g.lineTo(fx - dir * r, fy);
          g.quadraticCurveTo(fx, fy + r * 0.62, fx + dir * r, fy);
        }
        g.fill();
      }
    },

    /** Neige marine, pollen, cendre : semis calculé, sans état. */
    motes(g, cx, cy, w, h, t) {
      g.fillStyle = b.particle;
      g.globalAlpha = OPACITY.particle;
      const fall = id === 'faille' ? -26 : id === 'fosse' ? 13 : id === 'epaves' ? 9 : 4;
      g.beginPath();
      for (let i = 0; i < MOTES; i++) {
        const k = 0.6 + 0.7 * hash(i * 3);
        const x = (((hash(i) * w * 1.3 + 14 * Math.sin(t * 0.5 + i) - cx * k) % (w + 20)) + w + 20) % (w + 20) - 10;
        const y = (((hash(i * 7) * h * 1.3 + t * fall * k - cy * k) % (h + 20)) + h + 20) % (h + 20) - 10;
        if (y + cy < 8) continue;
        const r = 0.9 + 1.5 * hash(i * 13);
        g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
      }
      g.fill();
      g.globalAlpha = 1;
    },

    /** Masses sombres d'avant-plan : elles montent dans les coins et s'effacent au centre de l'écran. */
    foreground(g, cx, cy, w, h) {
      const rise = smooth((cy - 120) / 320);
      if (rise <= 0) return;
      g.globalAlpha = OPACITY.near;
      const gap = 620, k = 1.35;
      for (let i = Math.floor((cx * k - 300) / gap); i * gap < cx * k + w + 300; i++) {
        const x = i * gap + 260 * hash(i * 3) - cx * k;
        const edge = Math.abs(x - w / 2) / (w / 2);
        const up = smooth((edge - 0.62) / 0.5) * rise;
        if (up <= 0.02) continue;
        g.save();
        g.translate(x, h + 230 - 205 * up + 30 * hash(i * 7));
        g.scale(hash(i) > 0.5 ? 1 : -1, 1);
        put(g, near[((i % 3) + 3) % 3]);
        g.restore();
      }
      g.globalAlpha = 1;
    },

    /** Crête de la houle et écume. Repère écran. */
    surface(g, cx, cy, w, t) {
      const seaY = -cy;
      if (seaY < -30) return;
      const trace = (lift, amp) => {
        g.beginPath();
        for (let x = -20; x <= w + 20; x += 20) { const y = seaY + lift + amp * swell(x + cx, t); if (x < 0) g.moveTo(x, y); else g.lineTo(x, y); }
      };
      trace(7, 1.1); setLine(g, crestTone, 11); g.globalAlpha = 0.75; g.stroke(); g.globalAlpha = 1;
      trace(0, 1); setLine(g, b.rockInk, 6.4); g.stroke();
      setLine(g, foam, 3.4); g.stroke();
      // Écume : courts traits qui dérivent.
      setLine(g, foam, 2.4);
      g.beginPath();
      for (let i = Math.floor(cx / 74); i * 74 < cx + w; i++) {
        const x = i * 74 + 50 * hash(i) + 10 * Math.sin(t * 0.6 + i) - cx, y = seaY + 13 + 12 * hash(i * 3) + swell(x + cx, t) * 0.8;
        const l = 10 + 22 * hash(i * 5);
        g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 4, x + l, y);
      }
      g.stroke();
      setLine(g, alpha(foam, 0.5), LINE.thin);
      g.beginPath();
      for (let i = Math.floor(cx / 120); i * 120 < cx + w; i++) {
        const x = i * 120 + 70 * hash(i * 9) - cx, y = seaY + 34 + 26 * hash(i * 13), l = 26 + 40 * hash(i * 4);
        g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + 5 * Math.sin(t * 1.4 + i), x + l, y);
      }
      g.stroke();
    },
    get width() { return width; },
    destroy() { cache.clear(); far = mid = skyline = cloud = sky = null; water = []; near = []; }
  };
  return api;
}
