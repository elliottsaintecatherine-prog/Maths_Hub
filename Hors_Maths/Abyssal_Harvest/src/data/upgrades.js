/**
 * Améliorations : 6 lignes de 5 niveaux. `effects` donne des valeurs absolues, jamais des bonus à cumuler.
 * Prix en perles, les mêmes pour les six lignes : 120, 264, 581, 1 278, 2 812 (×2,2 par niveau).
 */
import { BASE_STATS } from '../core/config.js';

/** Prix de chaque niveau, en perles. */
export const COSTS = Object.freeze([120, 264, 581, 1278, 2812]);

/** @returns {import('../core/types.js').UpgradeDef} */
function line(id, name, description, levels) {
  return Object.freeze({
    id, name, description,
    levels: Object.freeze(levels.map(([cost, label, effects]) =>
      Object.freeze({ cost, label, effects: Object.freeze(effects) })))
  });
}

/** @type {readonly import('../core/types.js').UpgradeDef[]} */
export const UPGRADES = Object.freeze([
  line('oxygen', 'Bouteille', 'Plus d’air, donc plus de temps pour hésiter.', [
    [COSTS[0], '30 s d’air', { o2Max: 30 }],
    [COSTS[1], '41 s d’air', { o2Max: 41 }],
    [COSTS[2], '52 s d’air', { o2Max: 52 }],
    [COSTS[3], '66 s d’air', { o2Max: 66 }],
    [COSTS[4], '80 s d’air', { o2Max: 80 }]
  ]),
  line('fins', 'Palmes', 'De longues palmes ivoire : la remontée devient une formalité.', [
    [COSTS[0], 'Nage +12 %', { speed: 224 }],
    [COSTS[1], 'Nage +24 %', { speed: 248 }],
    [COSTS[2], 'Nage +37 %', { speed: 274 }],
    [COSTS[3], 'Nage +51 %', { speed: 302 }],
    [COSTS[4], 'Nage +65 %', { speed: 330 }]
  ]),
  line('lamp', 'Lampe frontale', 'Un faisceau plus long et plus large pour les eaux sans soleil.', [
    [COSTS[0], 'Portée 12 m', { lampRange: 290, lampAngle: 0.68 }],
    [COSTS[1], 'Portée 15 m', { lampRange: 360, lampAngle: 0.75 }],
    [COSTS[2], 'Portée 18 m', { lampRange: 430, lampAngle: 0.83 }],
    [COSTS[3], 'Portée 21 m', { lampRange: 505, lampAngle: 0.92 }],
    [COSTS[4], 'Portée 25 m', { lampRange: 600, lampAngle: 1.05 }]
  ]),
  line('suit', 'Combinaison', 'Néoprène doublé de laiton : encaisse les coups et la pression.', [
    [COSTS[0], '4 cœurs, pression −15 %', { hpMax: 4, pressureResist: 0.15 }],
    [COSTS[1], '4 cœurs, pression −32 %', { hpMax: 4, pressureResist: 0.32 }],
    [COSTS[2], '5 cœurs, pression −46 %', { hpMax: 5, pressureResist: 0.46 }],
    [COSTS[3], '5 cœurs, pression −62 %', { hpMax: 5, pressureResist: 0.62 }],
    [COSTS[4], '6 cœurs, pression −78 %', { hpMax: 6, pressureResist: 0.78 }]
  ]),
  line('gear', 'Outillage', 'Harpon et leurre : se rechargent plus vite, portent plus loin, étourdissent plus longtemps.', [
    [COSTS[0], 'Recharge 6 s, effet 2,7 s', { gearCooldown: 6, gearRange: 195, gearStun: 2.7 }],
    [COSTS[1], 'Recharge 5,2 s, effet 3,2 s', { gearCooldown: 5.2, gearRange: 220, gearStun: 3.2 }],
    [COSTS[2], 'Recharge 4,4 s, effet 3,7 s', { gearCooldown: 4.4, gearRange: 250, gearStun: 3.7 }],
    [COSTS[3], 'Recharge 3,7 s, effet 4,3 s', { gearCooldown: 3.7, gearRange: 285, gearStun: 4.3 }],
    [COSTS[4], 'Recharge 3 s, effet 5 s', { gearCooldown: 3, gearRange: 325, gearStun: 5 }]
  ]),
  line('net', 'Filet', 'Des mailles plus larges et un aimant à nacre cousu dans l’ourlet.', [
    [COSTS[0], 'Capacité 13, aimant 1,5 m', { capacity: 13, magnet: 36 }],
    [COSTS[1], 'Capacité 17, aimant 2 m', { capacity: 17, magnet: 48 }],
    [COSTS[2], 'Capacité 22, aimant 2,5 m', { capacity: 22, magnet: 60 }],
    [COSTS[3], 'Capacité 28, aimant 3 m', { capacity: 28, magnet: 73 }],
    [COSTS[4], 'Capacité 35, aimant 4 m', { capacity: 35, magnet: 96 }]
  ])
]);

/** Deux équipements disponibles dès le départ, un seul porté à la fois. */
export const GEARS = Object.freeze({
  harpoon: Object.freeze({
    id: 'harpoon', name: 'Harpon-répulseur',
    description: 'Une onde courte, droit devant. Étourdit et repousse ce qui montrait les dents.'
  }),
  decoy: Object.freeze({
    id: 'decoy', name: 'Leurre à grelots',
    description: 'Lâché dans l’eau, il attire les prédateurs pendant que tu regardes ailleurs.'
  })
});

/**
 * Statistiques du plongeur pour un état d'améliorations (champs absents ou hors bornes tolérés).
 * @param {Partial<import('../core/types.js').UpgradeState>=} upgrades
 * @returns {import('../core/types.js').DiverStats}
 */
export function computeStats(upgrades) {
  const stats = { ...BASE_STATS };
  for (const { id, levels } of UPGRADES) {
    const owned = Math.min(levels.length, Math.max(0, Math.floor(Number(upgrades?.[id]) || 0)));
    if (owned > 0) Object.assign(stats, levels[owned - 1].effects);
  }
  return stats;
}
