/**
 * Obscurité : calque hors écran à demi-résolution, percé par la lampe, un petit disque autour du plongeur
 * et les sources du décor. Les bords sont découpés en paliers, jamais floutés.
 */
import { BIOMES, DIVER, OPACITY, mix } from './theme.js';
import { TAU, clamp, makeCanvas, smooth } from './draw/shapes.js';

const HALF = 0.5;
const ROWS = 256;
const MAX_LIGHTS = 64;
/** Paliers du cône : [portée, ouverture, part d'obscurité retirée]. */
const TIERS = [[1.08, 1.16, 0.4], [1, 1, 0.45], [0.8, 0.74, 0.62]];
/** Bout du cône : arc légèrement irrégulier, comme découpé à la main. */
const CUT = Array.from({ length: 25 }, (_, i) => 1 + 0.008 * Math.sin(i * 1.1) - 0.1 * Math.abs(i / 12 - 1) ** 6);

export function createLighting() {
  const layer = makeCanvas(2, 2);
  const g = layer.getContext('2d');
  const column = makeCanvas(1, ROWS);
  const lights = Array.from({ length: MAX_LIGHTS }, () => ({ x: 0, y: 0, r: 0, k: 0 }));
  let count = 0;
  let h = 0, top = 0, span = 1, max = 0, start = 0, full = 1, scale = 1;

  function coneShape(c, x, y, angle, range, half) {
    c.beginPath();
    c.moveTo(x, y);
    const n = CUT.length - 1;
    for (let i = 0; i <= n; i++) {
      const a = angle - half + (2 * half * i) / n;
      c.lineTo(x + Math.cos(a) * range * CUT[i], y + Math.sin(a) * range * CUT[i]);
    }
    c.closePath();
  }

  function ragged(c, x, y, r) {
    c.moveTo(x + r, y);
    for (let i = 1; i <= 32; i++) {
      const a = (i / 32) * TAU, k = 1 + 0.022 * Math.sin(a * 5 + 1) * Math.sin(a * 0.5);
      c.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
    }
  }

  return {
    resize(viewW, viewH, pixelScale) {
      scale = pixelScale * HALF;
      h = viewH;
      layer.width = Math.ceil(viewW * scale);
      layer.height = Math.ceil(viewH * scale);
    },
    setLevel(level) {
      ({ start, full, max } = level.darkness);
      top = Math.min(0, start - 10);
      span = Math.max(level.world.depth, full) + 800 - top;
      const c = column.getContext('2d');
      // Faille : la braise du fond teinte l'obscurité elle-même.
      const b = BIOMES[level.id];
      const tone = (i) => (level.id === 'faille' ? mix(b.dark, b.water[2], 0.34 * smooth((top + (i / ROWS) * span) / level.world.depth)) : b.dark);
      c.clearRect(0, 0, 1, ROWS);
      for (let i = 0; i < ROWS; i++) {
        const a = this.at(top + (i / (ROWS - 1)) * span);
        // Opacité fine : alpha() arrondit au centième, ce qui dessinerait des bandes.
        c.globalAlpha = a;
        c.fillStyle = tone(i);
        c.fillRect(0, i, 1, 1);
      }
      c.globalAlpha = 1;
    },
    /** Opacité de l'obscurité à la profondeur y. */
    at: (y) => max * smooth((y - start) / (full - start)),
    reset() { count = 0; },
    /** r en px logiques, k = part d'obscurité retirée au cœur. */
    add(x, y, r, k = 0.7) {
      if (count >= MAX_LIGHTS) return;
      const l = lights[count++];
      l.x = x; l.y = y; l.r = r; l.k = k;
    },
    /** Teinte chaude de la lampe, à poser sous l'obscurité. */
    tint(ctx, x, y, angle, range, half, dark) {
      if (dark < 0.05) return;
      ctx.fillStyle = DIVER.lamp;
      ctx.globalAlpha = OPACITY.lampCone * clamp(dark * 1.3, 0, 1) * 0.7;
      coneShape(ctx, x, y, angle, range, half);
      ctx.fill();
      coneShape(ctx, x, y, angle, range * 0.8, half * 0.74);
      ctx.fill();
      ctx.globalAlpha = 1;
    },
    /** Compose et pose le calque. ctx est en repère monde, coin de vue (camX, camY). */
    draw(ctx, camX, camY, lampX, lampY, px, py, angle, range, half) {
      if (this.at(camY + h) < 0.01) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'copy';
      const s0 = ((camY - top) / span) * (ROWS - 1), s1 = (h / span) * (ROWS - 1);
      g.drawImage(column, 0, clamp(s0, 0, ROWS - 1), 1, Math.max(0.01, Math.min(s1, ROWS - Math.max(0, s0))), 0, 0, layer.width, layer.height);
      g.globalCompositeOperation = 'destination-out';
      g.setTransform(scale, 0, 0, scale, -camX * scale, -camY * scale);
      g.fillStyle = '#000000';
      for (const [r, o, k] of TIERS) {
        g.globalAlpha = k;
        coneShape(g, lampX, lampY, angle, range * r, half * o);
        g.fill();
      }
      g.globalAlpha = 0.5;
      g.beginPath(); ragged(g, px, py, 74); g.fill();
      g.globalAlpha = 0.75;
      g.beginPath(); ragged(g, px, py, 48); g.fill();
      for (let i = 0; i < count; i++) {
        const l = lights[i];
        g.globalAlpha = l.k * 0.5;
        g.beginPath(); ragged(g, l.x, l.y, l.r); g.fill();
        g.globalAlpha = l.k * 0.8;
        g.beginPath(); ragged(g, l.x, l.y, l.r * 0.58); g.fill();
      }
      g.globalAlpha = 1;
      ctx.drawImage(layer, camX, camY, layer.width / scale, layer.height / scale);
    },
    destroy() { layer.width = layer.height = 1; }
  };
}
