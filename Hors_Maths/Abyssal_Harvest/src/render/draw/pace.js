/**
 * Densité adaptative : si l'image dure plus de 22 ms en moyenne pendant 2 s, on dessine moins de pixels.
 * On ne remonte jamais en cours de route : la netteté ne va pas et vient.
 */
const LIMIT = 22;
const WINDOW = 2000;
const STEP = 0.75;
export const DPR_FLOOR = 0.75;
/** Trou plus long que cela : pause, onglet masqué ou point d'arrêt, pas une image lente. */
const GAP = 250;
/** Temps laissé après un départ ou un changement, pendant que les images se préparent. */
const SETTLE = 1200;
/** Gain minimal attendu d'une baisse ; deux baisses inutiles de suite et l'on n'insiste plus (écran bridé à 30 Hz). */
const GAIN = 0.94;

export function createPace() {
  let ratio = 1, last = 0, ready = 0, elapsed = 0, frames = 0, before = Infinity, useless = 0, spent = false;

  function rest(now, delay = SETTLE) { elapsed = 0; frames = 0; ready = now + delay; }

  return {
    get ratio() { return ratio; },
    /** Densité réelle pour un écran donné. */
    dpr: (base) => Math.max(DPR_FLOOR, base * ratio),
    /** Nouvelle taille d'écran : tout est à remesurer. */
    restart(now) { ratio = 1; before = Infinity; useless = 0; spent = false; last = 0; rest(now); },
    rest,
    /** À chaque image. Vrai si la densité vient de baisser. */
    tick(now, frozen, base) {
      const gap = now - last;
      const first = last === 0;
      last = now;
      if (first || gap > GAP || frozen) { rest(now, frozen ? 300 : SETTLE); return false; }
      if (spent || now < ready) return false;
      elapsed += gap; frames++;
      if (elapsed < WINDOW) return false;
      const mean = elapsed / frames;
      rest(now, 0);
      if (mean <= LIMIT) return false;
      if (before < Infinity) useless = mean > before * GAIN ? useless + 1 : 0;
      before = mean;
      if (useless >= 2 || base * ratio <= DPR_FLOOR) { spent = true; return false; }
      ratio *= STEP;
      rest(now);
      return true;
    }
  };
}
