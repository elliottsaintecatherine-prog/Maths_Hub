/**
 * Améliorations : 6 lignes de 5 niveaux. `effects` donne des valeurs absolues, jamais des bonus à cumuler.
 * Courbe de prix : environ x3 par niveau. Tout acheter demande de 25 à 40 plongées réussies
 * (simulation dans tests/data.test.js).
 */
import { BASE_STATS } from '../core/config.js';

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
    [70, '78 s d’air', { o2Max: 78 }],
    [260, '98 s d’air', { o2Max: 98 }],
    [850, '122 s d’air', { o2Max: 122 }],
    [2600, '152 s d’air', { o2Max: 152 }],
    [6800, '185 s d’air', { o2Max: 185 }]
  ]),
  line('fins', 'Palmes', 'De longues palmes ivoire : la remontée devient une formalité.', [
    [90, 'Nage +12 %', { speed: 224 }],
    [290, 'Nage +24 %', { speed: 248 }],
    [900, 'Nage +37 %', { speed: 274 }],
    [2700, 'Nage +51 %', { speed: 302 }],
    [6500, 'Nage +65 %', { speed: 330 }]
  ]),
  line('lamp', 'Lampe frontale', 'Un faisceau plus long et plus large pour les eaux sans soleil.', [
    [80, 'Portée 12 m', { lampRange: 290, lampAngle: 0.68 }],
    [240, 'Portée 15 m', { lampRange: 360, lampAngle: 0.75 }],
    [760, 'Portée 18 m', { lampRange: 430, lampAngle: 0.83 }],
    [2300, 'Portée 21 m', { lampRange: 505, lampAngle: 0.92 }],
    [5600, 'Portée 25 m', { lampRange: 600, lampAngle: 1.05 }]
  ]),
  line('suit', 'Combinaison', 'Néoprène doublé de laiton : encaisse les coups et la pression.', [
    [110, '4 cœurs, pression −15 %', { hpMax: 4, pressureResist: 0.15 }],
    [320, '4 cœurs, pression −32 %', { hpMax: 4, pressureResist: 0.32 }],
    [980, '5 cœurs, pression −46 %', { hpMax: 5, pressureResist: 0.46 }],
    [2900, '5 cœurs, pression −62 %', { hpMax: 5, pressureResist: 0.62 }],
    [7000, '6 cœurs, pression −78 %', { hpMax: 6, pressureResist: 0.78 }]
  ]),
  line('gear', 'Outillage', 'Harpon et leurre : se rechargent plus vite, portent plus loin, étourdissent plus longtemps.', [
    [95, 'Recharge 6 s, effet 2,7 s', { gearCooldown: 6, gearRange: 195, gearStun: 2.7 }],
    [260, 'Recharge 5,2 s, effet 3,2 s', { gearCooldown: 5.2, gearRange: 220, gearStun: 3.2 }],
    [800, 'Recharge 4,4 s, effet 3,7 s', { gearCooldown: 4.4, gearRange: 250, gearStun: 3.7 }],
    [2400, 'Recharge 3,7 s, effet 4,3 s', { gearCooldown: 3.7, gearRange: 285, gearStun: 4.3 }],
    [5900, 'Recharge 3 s, effet 5 s', { gearCooldown: 3, gearRange: 325, gearStun: 5 }]
  ]),
  line('net', 'Filet', 'Des mailles plus larges et un aimant à nacre cousu dans l’ourlet.', [
    [75, 'Capacité 13, aimant 1,5 m', { capacity: 13, magnet: 36 }],
    [250, 'Capacité 17, aimant 2 m', { capacity: 17, magnet: 48 }],
    [820, 'Capacité 22, aimant 2,5 m', { capacity: 22, magnet: 60 }],
    [2500, 'Capacité 28, aimant 3 m', { capacity: 28, magnet: 73 }],
    [6300, 'Capacité 35, aimant 4 m', { capacity: 35, magnet: 96 }]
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
