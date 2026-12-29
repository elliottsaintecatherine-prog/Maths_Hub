/** Déplacement du focus aux flèches : on va vers l'élément le plus proche dans la direction demandée. */
const FOCUSABLE = 'button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), a[href]';
const DIRECTIONS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export const focusables = (root) => [...root.querySelectorAll(FOCUSABLE)].filter((node) => node.getClientRects().length > 0);

/** @returns {boolean} vrai si la touche était une flèche et que le focus a bougé */
export function moveFocus(root, key) {
  const direction = DIRECTIONS[key];
  if (!direction) return false;
  const nodes = focusables(root);
  const from = document.activeElement;
  if (!nodes.length) return false;
  if (!nodes.includes(from)) { nodes[0].focus(); return true; }
  const [dx, dy] = direction;
  const a = from.getBoundingClientRect();
  let best = null;
  let bestCost = Infinity;
  for (const node of nodes) {
    if (node === from) continue;
    const b = node.getBoundingClientRect();
    // Distance de bord à bord dans l'axe, écart latéral hors de l'axe.
    const ahead = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : (dy > 0 ? b.top - a.bottom : a.top - b.bottom);
    if (ahead < -4) continue;
    const aside = dx
      ? Math.max(0, b.top - a.bottom, a.top - b.bottom)
      : Math.max(0, b.left - a.right, a.left - b.right);
    const centre = dx ? Math.abs((b.top + b.bottom - a.top - a.bottom) / 2) : Math.abs((b.left + b.right - a.left - a.right) / 2);
    const cost = Math.max(0, ahead) + aside * 3 + centre * 0.25;
    if (cost < bestCost) { best = node; bestCost = cost; }
  }
  best?.focus();
  return best !== null;
}
