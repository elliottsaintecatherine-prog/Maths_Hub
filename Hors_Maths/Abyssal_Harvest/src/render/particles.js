/** Particules à réserve fixe : tableaux typés, aucune allocation en vol. Dessin de BD, disparition par la taille. */
import { BIOMES, DIVER, INK, LOOT, PROPS } from './theme.js';
import { TAU } from './draw/shapes.js';

export const KIND = Object.freeze({ bubble: 0, shard: 1, sand: 2, ink: 3, ember: 4, spark: 5, plankton: 6, dash: 7 });

/** Par type : gravité, freinage, couleur par défaut. */
const TRAITS = [
  [-120, 1.6, PROPS.bubble.base], [150, 1.2, PROPS.wreck.plate], [46, 2.4, BIOMES.lagon.rockLight], [-6, 2.2, INK.sea],
  [-60, 1.1, BIOMES.faille.danger], [0, 2.6, LOOT.white.light], [-4, 0.4, BIOMES.kelp.particle], [0, 3.2, DIVER.glassLight]
];

export function createParticles(capacity = 420) {
  const x = new Float32Array(capacity), y = new Float32Array(capacity);
  const vx = new Float32Array(capacity), vy = new Float32Array(capacity);
  const life = new Float32Array(capacity), span = new Float32Array(capacity);
  const size = new Float32Array(capacity), turn = new Float32Array(capacity);
  const kind = new Uint8Array(capacity);
  const color = new Array(capacity).fill('');
  let next = 0;

  function spawn(type, px, py, pvx, pvy, radius, seconds, tint) {
    const i = next;
    next = (next + 1) % capacity;
    x[i] = px; y[i] = py; vx[i] = pvx; vy[i] = pvy;
    size[i] = radius; life[i] = span[i] = seconds; kind[i] = type;
    turn[i] = Math.random() * TAU;
    color[i] = tint ?? TRAITS[type][2];
  }

  return {
    spawn,
    /** Gerbe dans toutes les directions, ou autour d'un angle. */
    burst(type, px, py, n, speed, radius, seconds, tint, angle = 0, spread = TAU) {
      for (let i = 0; i < n; i++) {
        const a = angle + (Math.random() - 0.5) * spread, s = speed * (0.4 + 0.6 * Math.random());
        spawn(type, px, py, Math.cos(a) * s, Math.sin(a) * s, radius * (0.6 + 0.7 * Math.random()), seconds * (0.6 + 0.5 * Math.random()), tint);
      }
    },
    update(dt) {
      for (let i = 0; i < capacity; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        const t = TRAITS[kind[i]], drag = Math.exp(-t[1] * dt);
        vx[i] *= drag;
        vy[i] = vy[i] * drag + t[0] * dt;
        if (kind[i] === KIND.bubble) {
          x[i] += Math.sin(life[i] * 9 + turn[i]) * 16 * dt;
          if (y[i] < 3) life[i] = 0;
        }
        x[i] += vx[i] * dt; y[i] += vy[i] * dt;
      }
    },
    draw(g, x0, y0, x1, y1) {
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (let i = 0; i < capacity; i++) {
        if (life[i] <= 0 || x[i] < x0 || x[i] > x1 || y[i] < y0 || y[i] > y1) continue;
        const u = life[i] / span[i];
        // Pleine taille d'emblée, puis rétrécit : pas de fondu.
        const r = size[i] * (u > 0.85 ? 0.6 + (1 - u) * 2.7 : Math.sqrt(u) * 1.08);
        const px = x[i], py = y[i];
        g.beginPath();
        switch (kind[i]) {
          case KIND.bubble:
            g.arc(px, py, r, 0, TAU);
            g.strokeStyle = PROPS.bubble.ink; g.lineWidth = 3; g.stroke();
            g.strokeStyle = color[i]; g.lineWidth = 1.75; g.stroke();
            if (r > 3) { g.beginPath(); g.arc(px, py, r * 0.55, 3.5, 4.7); g.stroke(); }
            break;
          case KIND.shard: {
            const a = turn[i] + (1 - u) * 5, c = Math.cos(a) * r, s = Math.sin(a) * r;
            g.moveTo(px + c * 1.5, py + s * 1.5); g.lineTo(px - s * 0.7, py + c * 0.7); g.lineTo(px - c, py - s); g.closePath();
            g.strokeStyle = INK.sea; g.lineWidth = 3; g.stroke();
            g.fillStyle = color[i]; g.fill();
            break;
          }
          case KIND.ink:
            g.arc(px, py, r, 0, TAU); g.moveTo(px + r * 1.2, py + r * 0.6); g.arc(px + r * 0.7, py + r * 0.6, r * 0.6, 0, TAU);
            g.fillStyle = color[i]; g.fill();
            break;
          case KIND.spark: {
            const k = r * 0.2;
            g.moveTo(px, py - r); g.lineTo(px + k, py - k); g.lineTo(px + r, py); g.lineTo(px + k, py + k);
            g.lineTo(px, py + r); g.lineTo(px - k, py + k); g.lineTo(px - r, py); g.lineTo(px - k, py - k); g.closePath();
            g.strokeStyle = INK.sea; g.lineWidth = 2.6; g.stroke();
            g.fillStyle = color[i]; g.fill();
            break;
          }
          case KIND.dash: {
            const d = Math.hypot(vx[i], vy[i]) || 1, l = r * 5;
            g.moveTo(px, py); g.lineTo(px - (vx[i] / d) * l, py - (vy[i] / d) * l);
            g.strokeStyle = color[i]; g.lineWidth = 2.4; g.stroke();
            break;
          }
          default:
            g.arc(px, py, r, 0, TAU);
            g.fillStyle = color[i]; g.fill();
        }
      }
    },
    clear() { life.fill(0); },
    get alive() { let n = 0; for (let i = 0; i < capacity; i++) if (life[i] > 0) n++; return n; },
    capacity
  };
}
