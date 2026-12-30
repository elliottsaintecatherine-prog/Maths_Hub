/**
 * Succès. `test(save, result)` est pur ; `result` est la plongée qui vient de finir, ou null.
 * Les champs absents (vieille sauvegarde, plongée en cours) valent 0 : aucun test ne lève d'erreur.
 */
import { PX_PER_M } from '../core/config.js';
import { ITEMS, ITEM_ORDER } from './items.js';
import { UPGRADES } from './upgrades.js';

const stat = (save, key) => Number(save?.stats?.[key]) || 0;
const owned = (save, id) => Number(save?.collection?.[id]) || 0;
const tier = (save, id) => Number(save?.upgrades?.[id]) || 0;
const tally = (result, key) => Number(result?.tally?.[key]) || 0;
const banked = (result) => result?.outcome === 'banked';
const items = (result) => (Array.isArray(result?.items) ? result.items : []);
const starCount = (save) => Object.values(save?.levels ?? {}).reduce((sum, level) => sum + (level?.stars?.length ?? 0), 0);

const FIND_IDS = ITEM_ORDER.filter((id) => id.startsWith('find_'));
const RELICS = ITEM_ORDER.filter((id) => ITEMS[id].rarity === 'relic');

/** @type {readonly import('../core/types.js').AchievementDef[]} */
export const ACHIEVEMENTS = Object.freeze([
  {
    id: 'first_haul', name: 'Les mains pleines', description: 'Rapporter un premier butin au bateau.',
    test: (_save, result) => banked(result) && items(result).length > 0
  },
  {
    id: 'sea_takes', name: 'La mer reprend', description: 'Perdre toute une récolte. Ça arrive aux meilleurs.',
    test: (_save, result) => (result?.outcome === 'drowned' || result?.outcome === 'killed') && items(result).length > 0
  },
  {
    id: 'clams_50', name: 'Doigts de fée', description: 'Vider 50 palourdes.',
    test: (save) => stat(save, 'clams') >= 50
  },
  {
    id: 'chests_20', name: 'Serrurier des fonds', description: 'Ouvrir 20 coffres.',
    test: (save) => stat(save, 'chests') >= 20
  },
  {
    id: 'perfect_mind', name: 'La tête froide', description: 'Réussir au moins 5 exercices en une plongée, sans une erreur.',
    test: (_save, result) => banked(result) && Array.isArray(result?.answers) && result.answers.length >= 5
      && result.answers.every((answer) => answer?.correct === true)
  },
  {
    id: 'right_200', name: 'Cale sèche', description: 'Réussir 200 exercices.',
    test: (save) => stat(save, 'right') >= 200
  },
  {
    id: 'combo_5', name: 'D’un seul souffle', description: 'Atteindre un combo ×5.',
    test: (save, result) => stat(save, 'bestCombo') >= 5 || (Number(result?.bestCombo) || 0) >= 5
  },
  {
    id: 'near_miss_30', name: 'À un cheveu', description: 'Réussir 30 esquives rasantes.',
    test: (save) => stat(save, 'nearMisses') >= 30
  },
  {
    id: 'stuns_25', name: 'Pas touche', description: 'Étourdir 25 prédateurs.',
    test: (save) => stat(save, 'stuns') >= 25
  },
  {
    id: 'clean_haul', name: 'Ni vu ni connu', description: 'Déposer 8 objets sans prendre un seul coup.',
    test: (_save, result) => banked(result) && items(result).length >= 8 && tally(result, 'hits') === 0
  },
  {
    id: 'ballast', name: 'Lâcher prise', description: 'Larguer du lest et rentrer quand même avec un trésor.',
    test: (_save, result) => banked(result) && tally(result, 'ballast') >= 1
      && items(result).some((entry) => ITEMS[entry?.itemId]?.rarity === 'treasure')
  },
  {
    id: 'heavy_net', name: 'Bête de somme', description: 'Déposer un filet de 24 unités de poids.',
    test: (_save, result) => banked(result)
      && items(result).reduce((sum, entry) => sum + (Number(entry?.weight) || 0), 0) >= 24
  },
  {
    id: 'depth_100', name: 'Cent mètres', description: 'Descendre à 100 mètres.',
    test: (save, result) => Math.max(stat(save, 'maxDepth'), Number(result?.maxDepth) || 0) >= 100 * PX_PER_M
  },
  {
    id: 'depth_180', name: 'Là où l’eau brûle', description: 'Descendre à 180 mètres.',
    test: (save, result) => Math.max(stat(save, 'maxDepth'), Number(result?.maxDepth) || 0) >= 180 * PX_PER_M
  },
  {
    id: 'mythic', name: 'Sous l’œil du gardien', description: 'Rapporter une perle mythique.',
    test: (save) => owned(save, 'pearl_mythic') >= 1
  },
  {
    id: 'relics', name: 'Conservateur', description: 'Réunir les cinq reliques au musée.',
    test: (save) => RELICS.every((id) => owned(save, id) >= 1)
  },
  {
    id: 'codex', name: 'Rien ne manque', description: 'Compléter le musée, sans compter les ultra-rares.',
    test: (save) => ITEM_ORDER.every((id) => ITEMS[id].rarity === 'ultra' || owned(save, id) >= 1)
  },
  {
    id: 'finds_30', name: 'Cabinet de curiosités', description: 'Réunir 30 trouvailles différentes.',
    test: (save) => FIND_IDS.filter((id) => owned(save, id) >= 1).length >= 30
  },
  {
    id: 'legendary', name: 'On ne me croira pas', description: 'Rapporter une trouvaille légendaire.',
    test: (save) => FIND_IDS.some((id) => ITEMS[id].rarity === 'legendary' && owned(save, id) >= 1)
  },
  {
    id: 'ultra', name: 'Un sur cent mille', description: 'Mettre la main sur un objet ultra-rare.',
    test: (save) => FIND_IDS.some((id) => ITEMS[id].rarity === 'ultra' && owned(save, id) >= 1)
  },
  {
    id: 'gold_10k', name: 'Bas de laine', description: 'Gagner 10 000 perles au total.',
    test: (save) => stat(save, 'goldEarned') >= 10000
  },
  {
    id: 'full_kit', name: 'Paré pour l’abysse', description: 'Pousser les six améliorations au maximum.',
    test: (save) => UPGRADES.every(({ id, levels }) => tier(save, id) >= levels.length)
  },
  {
    id: 'all_stars', name: 'Carte du ciel', description: 'Obtenir les quinze étoiles.',
    test: (save) => starCount(save) >= 15
  }
].map((entry) => Object.freeze(entry)));
