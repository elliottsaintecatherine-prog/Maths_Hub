/** Retours sensibles : secousse amortie, flash bref, étiquettes flottantes, vignettes. Réserves fixes. */
import { FONTS, LOOT, UI, alpha, MOTION } from '../theme.js';
import { TAU, clamp, makeCanvas, setLine } from './shapes.js';

const TAGS = 9;
const TAG_LIFE = 1.15;
const FONT = `700 19px ${FONTS.body}`;
const FONT_BIG = `400 24px ${FONTS.title}`;

/** Tons d'étiquette : [fond, texte, contour]. */
const TONES = {
  gain: [UI.paper, UI.ink, UI.ink],
  gold: [LOOT.gold.base, UI.textOnBrass, LOOT.gold.ink],
  dodge: [UI.o2, UI.ink, UI.ink],
  combo: [UI.hp, UI.textOnWood, UI.ink],
  warn: [UI.danger, UI.paper, UI.ink]
};

export function createTags() {
  const pool = Array.from({ length: TAGS }, () => ({ text: '', tone: TONES.gain, big: false, x: 0, y: 0, lift: 0, t: 0, w: 0, tilt: 0, life: 0 }));
  let probe = null;
  const width = (text, big) => {
    probe ??= makeCanvas(1, 1).getContext('2d');
    probe.font = big ? FONT_BIG : FONT;
    return Math.ceil(probe.measureText(text).width);
  };
  return {
    add(text, x, y, tone = 'gain', big = false) {
      // Même message encore à l'écran : on le relance au lieu de l'empiler.
      let slot = null;
      if (tone === 'warn' || tone === 'dodge') for (const p of pool) if (p.life > 0 && p.text === text && p.t < 0.5) { p.t = 0.12; return; }
      for (const p of pool) if (!slot || p.life < slot.life) slot = p;
      slot.text = text; slot.tone = TONES[tone]; slot.big = big; slot.w = width(text, big) + (big ? 26 : 18);
      slot.x = x; slot.y = y; slot.t = 0; slot.life = big ? TAG_LIFE * 1.35 : TAG_LIFE;
      slot.tilt = ((x * 7 + y * 3) % 5 - 2) * 0.018;
      // Remonte jusqu'à une place libre.
      for (let tries = 0; tries < TAGS; tries++) {
        let hit = null;
        for (const p of pool) {
          if (p === slot || p.life <= 0) continue;
          if (Math.abs(p.x - slot.x) < (p.w + slot.w) / 2 + 4 && Math.abs(p.y - 26 * rise(p) - slot.y) < 32) hit = p;
        }
        if (!hit) break;
        slot.y = hit.y - 26 * rise(hit) - 34;
      }
    },
    update(dt) { for (const p of pool) if (p.life > 0) { p.t += dt; p.life -= dt; } },
    draw(g, x0, x1, y0) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const p of pool) {
        if (p.life <= 0) continue;
        const grow = p.t < 0.16 ? MOTION.ease.back(p.t / 0.16) : p.life < 0.16 ? p.life / 0.16 : 1;
        const h = p.big ? 36 : 27, half = p.w / 2;
        g.save();
        g.translate(clamp(p.x, x0 + half + 10, x1 - half - 10), Math.max(p.y - 26 * rise(p), y0 + 30));
        g.rotate(p.tilt);
        g.scale(Math.max(0.01, grow), Math.max(0.01, grow));
        // Étiquette de papier, coins coupés.
        g.beginPath();
        g.moveTo(-half + 5, -h / 2); g.lineTo(half, -h / 2 + 1.5); g.lineTo(half - 4, h / 2); g.lineTo(-half, h / 2 - 1.5); g.closePath();
        setLine(g, p.tone[2], 5); g.stroke();
        g.fillStyle = p.tone[0]; g.fill();
        g.font = p.big ? FONT_BIG : FONT;
        g.fillStyle = p.tone[1];
        g.fillText(p.text, 0, 1.5);
        g.restore();
      }
    },
    clear() { for (const p of pool) p.life = 0; }
  };
}
const rise = (p) => MOTION.ease.out(clamp(p.t / TAG_LIFE, 0, 1));

/** Vignette permanente et grain de papier, réunis en une seule image fixe. */
export function bakeFinish(w, h, grainOpacity, grainScale) {
  const canvas = makeCanvas(w, h);
  const g = canvas.getContext('2d');
  const noise = makeCanvas(256, 256);
  const n = noise.getContext('2d');
  const data = n.createImageData(256, 256);
  let seed = 7;
  for (let i = 0; i < data.data.length; i += 4) {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    // Encre semi-transparente : même effet qu'un bruit en `multiply`, sans mode de fusion.
    data.data[i] = 11; data.data[i + 1] = 22; data.data[i + 2] = 29;
    data.data[i + 3] = ((seed >>> 16) & 255) * grainOpacity * 2;
  }
  n.putImageData(data, 0, 0);
  g.save(); g.scale(grainScale, grainScale);
  g.fillStyle = g.createPattern(noise, 'repeat'); g.fillRect(0, 0, w, h);
  g.restore();
  const r = Math.hypot(w, h) / 2;
  const v = g.createRadialGradient(w / 2, h / 2, r * 0.62, w / 2, h / 2, r);
  v.addColorStop(0, alpha(UI.veil, 0)); v.addColorStop(1, alpha(UI.veil, 0.3));
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  return canvas;
}

/** Manque d'air : cadre découpé en trois paliers nets. */
export function bakeGasp(w, h, color) {
  const canvas = makeCanvas(w / 2, h / 2);
  const g = canvas.getContext('2d');
  g.scale(0.5, 0.5);
  g.fillStyle = color;
  for (let k = 0; k < 3; k++) {
    const rx = w * (0.62 - k * -0.055), ry = h * (0.6 - k * -0.07);
    g.globalAlpha = 0.42;
    g.beginPath();
    g.rect(-10, -10, w + 20, h + 20);
    for (let i = 0; i <= 180; i++) {
      const a = -(i / 180) * TAU;
      const q = 1 + 0.022 * Math.sin(a * 7 + k * 2) + 0.014 * Math.sin(a * 17 + k * 5);
      const c = Math.cos(a), s = Math.sin(a);
      // Superellipse : suit mieux le rectangle de l'écran.
      const x = w / 2 + Math.sign(c) * Math.sqrt(Math.abs(c)) * rx * q * 0.8, y = h / 2 + Math.sign(s) * Math.sqrt(Math.abs(s)) * ry * q * 0.8;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
    g.fill('evenodd');
  }
  return canvas;
}
