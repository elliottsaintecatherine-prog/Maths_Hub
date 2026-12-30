/**
 * Les cinq biomes, dans l'ordre de progression. Chaque niveau est décrit dans src/data/levels/<biome>.js.
 *
 * Budget O2 : O2_requis = (prof_max / v_descente + t_recolte + prof_max / v_remontee_chargee) * conso_pression
 * prof_max est multipliée par `detour` : le plus long des plus courts chemins réels, butin par butin, rapporté à la
 * profondeur (mesuré par tests/data.test.js). Remontée filet plein, pression du fond tout du long, sans combinaison.
 * L'air est rare (20 s au départ) : aller au plus loin suppose de respirer en route. On compte donc la bouteille
 * conseillée plus la moitié des poches d'air du lieu. Le calcul chiffré de chaque niveau est en tête de son fichier, vérifié par les tests.
 */
import { PHYSICS } from '../core/config.js';
import { computeStats } from './upgrades.js';
import { lagon } from './levels/lagon.js';
import { kelp } from './levels/kelp.js';
import { epaves } from './levels/epaves.js';
import { fosse } from './levels/fosse.js';
import { faille } from './levels/faille.js';

/** @type {readonly import('../core/types.js').LevelConfig[]} */
export const LEVELS = Object.freeze([lagon, kelp, epaves, fosse, faille]);

/** Trajet réel rapporté à la profondeur, et durée de récolte sur place (s). */
export const ROUTES = Object.freeze({
  lagon: { detour: 1.66, harvest: 5 }, kelp: { detour: 1.31, harvest: 6 }, epaves: { detour: 1.13, harvest: 8 },
  fosse: { detour: 1.17, harvest: 8 }, faille: { detour: 1.05, harvest: 8 }
});

export function getLevel(id) {
  const level = LEVELS.find((entry) => entry.id === id);
  if (!level) throw new Error(`Niveau inconnu : ${id}`);
  return level;
}

/** @returns {{required:number, available:number, ratio:number}} secondes d'O2 ; ratio < 0,75 exigé, poches d'air comprises (voir plus haut) */
export function checkO2Budget(level) {
  const { detour, harvest } = ROUTES[level.id];
  const stats = computeStats(level.recommended);
  const route = level.world.depth * detour;
  const down = route / stats.speed;
  const up = route / (stats.speed * (1 - PHYSICS.weightPenaltyMax));
  const required = (down + harvest + up) * level.pressure;
  const available = stats.o2Max + level.airPockets.reduce((sum, pocket) => sum + pocket.air, 0) / 2;
  return { required, available, ratio: required / available };
}
