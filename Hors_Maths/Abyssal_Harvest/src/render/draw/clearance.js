/**
 * Place occupée par l'interface HTML au-dessus du canvas (cadrans, plaques, boutons tactiles), en px logiques.
 * On mesure les éléments réels : tailles d'écran, encoches, nombre de cœurs et loupe des grands écrans sont pris
 * en compte sans recopier la feuille de style.
 */
import { clamp } from './shapes.js';

const SELECTOR = '.air, .hearts, .combo, .air__warning, .board, .dial, .touch__btn';
const MAX_ZONES = 24;
/** Une mesure toutes les 5 images : le tableau de bord bouge peu. */
const EVERY = 4;
/** Place gardée, en px CSS, pour ce qui peut surgir entre deux mesures : cœurs, combo, alerte d'air, plaque qui s'élargit. */
const ROOM = { vitals: 310, vitalsNarrow: 205, under: 44, underNarrow: 92, boardLeft: 44, boardUnder: 26 };

export function createClearance(canvas) {
  const zones = Array.from({ length: MAX_ZONES }, () => ({ x0: 0, y0: 0, x1: 0, y1: 0, reserved: false }));
  let count = 0, wait = 0;
  const spot = { x: 0, y: 0, found: false };

  function push(x0, y0, x1, y1, reserved) {
    if (count >= MAX_ZONES) return;
    const z = zones[count++];
    z.x0 = x0; z.y0 = y0; z.x1 = x1; z.y1 = y1; z.reserved = reserved;
  }

  function measure(view) {
    count = 0;
    const root = canvas.parentElement;
    const box = canvas.getBoundingClientRect();
    if (!root || box.width < 1) return;
    const k = view.w / box.width;
    for (const node of root.querySelectorAll(SELECTOR)) {
      const r = node.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const x0 = (r.left - box.left) * k, y0 = (r.top - box.top) * k, x1 = (r.right - box.left) * k, y1 = (r.bottom - box.top) * k;
      push(x0, y0, x1, y1, false);
      if (node.classList.contains('air')) {
        // Le combo se range à droite du manomètre, ou dessous sur un écran étroit.
        const zoom = r.width / (node.offsetWidth || r.width), narrow = box.width <= 700;
        push(x0, y0, x0 + (narrow ? ROOM.vitalsNarrow : ROOM.vitals) * zoom * k, y1 + (narrow ? ROOM.underNarrow : ROOM.under) * zoom * k, true);
      } else if (node.classList.contains('board')) {
        const zoom = r.width / (node.offsetWidth || r.width);
        push(x0 - ROOM.boardLeft * zoom * k, y0, x1, y1 + ROOM.boardUnder * zoom * k, true);
      }
    }
  }

  return {
    refresh(view) { if (wait-- <= 0) { wait = EVERY; measure(view); } },
    invalidate() { wait = 0; },
    /** Un rectangle (px logiques, repère écran) touche-t-il un instrument affiché ? */
    covers(x0, y0, x1, y1, margin = 4) {
      for (let i = 0; i < count; i++) {
        const z = zones[i];
        if (!z.reserved && x0 < z.x1 + margin && x1 > z.x0 - margin && y0 < z.y1 + margin && y1 > z.y0 - margin) return true;
      }
      return false;
    },
    /**
     * Place libre la plus proche de (wantX, haut de l'écran) pour un objet de demi-largeur rx, haut `up`, bas `down`.
     * (avoidX, avoidY, avoidR) : le plongeur, à ne pas couvrir. L'objet rendu est réutilisé.
     */
    place(view, wantX, rx, up, down, avoidX, avoidY, avoidR) {
      const y0 = up + 8, step = 14;
      let best = Infinity;
      spot.found = false;
      for (let y = y0; y < view.h * 0.62 && (y - y0) * 1.4 < best; y += step) {
        for (let c = -1; c < count * 2 + 2; c++) {
          let x;
          if (c < 0) x = wantX;
          else if (c < count * 2) { const z = zones[c >> 1]; x = c & 1 ? z.x1 + rx + 6 : z.x0 - rx - 6; }
          else x = c & 1 ? avoidX + avoidR + rx : avoidX - avoidR - rx;
          x = clamp(x, rx + 8, view.w - rx - 8);
          const cost = Math.abs(x - wantX) + (y - y0) * 1.4;
          if (cost >= best || !free(x, y, rx, up, down)) continue;
          if (Math.abs(x - avoidX) < rx + avoidR - 1 && y + down > avoidY - avoidR && y - up < avoidY + avoidR) continue;
          best = cost; spot.x = x; spot.y = y; spot.found = true;
        }
      }
      return spot;
    },
    free
  };

  function free(x, y, rx, up, down) {
    for (let i = 0; i < count; i++) {
      const z = zones[i];
      if (x - rx < z.x1 + 4 && x + rx > z.x0 - 4 && y - up < z.y1 + 4 && y + down > z.y0 - 4) return false;
    }
    return true;
  }
}
