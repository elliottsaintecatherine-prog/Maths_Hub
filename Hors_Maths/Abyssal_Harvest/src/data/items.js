/**
 * Butin d'Abyssal Harvest. `value` = perles avant multiplicateurs, `weight` = place prise dans le filet.
 * Repère d'équilibrage : la valeur par unité de poids monte avec la profondeur où l'objet se trouve.
 */
import { LOOT } from '../render/theme.js';
import { FINDS } from './finds.js';

/** @param {Omit<import('../core/types.js').LootItem, 'tint'> & {tint?: string}} item */
const item = (item) => Object.freeze({ tint: LOOT[item.rarity].base, ...item });

const LIST = [
  item({
    id: 'pearl_white', name: 'Perle blanche', rarity: 'white', value: 10, weight: 1,
    description: 'Ronde, laiteuse, presque timide. Les pêcheurs du port la glissent dans leur poche avant chaque sortie.'
  }),
  item({
    id: 'pearl_blue', name: 'Perle bleue', rarity: 'blue', value: 24, weight: 1,
    description: 'Elle prend la couleur de l’heure où on la trouve. Celle-ci a été cueillie juste avant la pluie.'
  }),
  item({
    id: 'pearl_gold', name: 'Perle dorée', rarity: 'gold', value: 52, weight: 2,
    description: 'Tiède au creux de la main. On jurerait qu’elle a gardé un reste de soleil.'
  }),
  item({
    id: 'pearl_black', name: 'Perle noire', rarity: 'black', value: 105, weight: 2,
    description: 'Elle ne brille pas, elle retient. Approche une lampe : la lumière y entre et ne ressort pas.'
  }),
  item({
    id: 'pearl_mythic', name: 'Perle mythique', rarity: 'mythic', value: 520, weight: 5,
    description: 'Cent ans de nacre autour d’une braise. Quelque chose de très grand dormait enroulé autour d’elle.'
  }),
  item({
    id: 'treasure_coins', name: 'Bourse de doublons', rarity: 'treasure', value: 80, weight: 2,
    tint: '#d58a35',
    description: 'Le cuir a disparu, les pièces sont restées soudées en forme de bourse.'
  }),
  item({
    id: 'treasure_amphora', name: 'Amphore scellée', rarity: 'treasure', value: 140, weight: 3,
    tint: '#c0713a',
    description: 'La cire tient encore. Secouée, elle répond par un petit bruit de grains secs.'
  }),
  item({
    id: 'treasure_sextant', name: 'Sextant de laiton', rarity: 'treasure', value: 150, weight: 3,
    tint: '#c9973f',
    description: 'Réglé sur une étoile qui ne figure dans aucun catalogue.'
  }),
  item({
    id: 'treasure_crown', name: 'Couronne engloutie', rarity: 'treasure', value: 190, weight: 4,
    tint: '#eab23a',
    description: 'Trop petite pour un roi. Les balanes ont pris la place des pierres.'
  }),
  item({
    id: 'treasure_idol', name: 'Idole d’obsidienne', rarity: 'treasure', value: 700, weight: 5,
    tint: '#a8592f',
    description: 'Son visage change selon le côté d’où vient le courant. De face, elle sourit.'
  }),
  item({
    id: 'relic_lagon', name: 'Cloche du premier port', rarity: 'relic', value: 80, weight: 3, biome: 'lagon',
    description: 'Elle sonnait l’heure des marées pour un village qui n’est plus sur aucune carte. Le battant bouge encore.'
  }),
  item({
    id: 'relic_kelp', name: 'Masque du passeur', rarity: 'relic', value: 165, weight: 3, biome: 'kelp',
    description: 'Bois flotté, algues tressées, deux trous pour les yeux. Quiconque le porte retrouve toujours la lisière.'
  }),
  item({
    id: 'relic_epaves', name: 'Journal du dernier quart', rarity: 'relic', value: 300, weight: 4, biome: 'epaves',
    description: '« Quatre heures. Mer plate. Une lumière sous la quille nous suit depuis hier. » La page suivante manque.'
  }),
  item({
    id: 'relic_fosse', name: 'Lanterne des veilleurs', rarity: 'relic', value: 490, weight: 4, biome: 'fosse',
    description: 'Pas de mèche, pas d’huile. Elle s’allume quand personne ne la regarde.'
  }),
  item({
    id: 'relic_faille', name: 'Cœur de la forge', rarity: 'relic', value: 780, weight: 5, biome: 'faille',
    description: 'Un métal sans nom, martelé au fond du monde. Pose l’oreille dessus : il bat, lentement.'
  })
];

LIST.push(...FINDS.map(item));

/** @type {Record<string, import('../core/types.js').LootItem>} */
export const ITEMS = Object.freeze(Object.fromEntries(LIST.map((entry) => [entry.id, entry])));

/** Ordre d'affichage du Codex : perles, trésors, reliques, puis trouvailles par biome et par rareté. */
export const ITEM_ORDER = Object.freeze(LIST.map((entry) => entry.id));

export function getItem(id) {
  const found = Object.hasOwn(ITEMS, id) ? ITEMS[id] : null;
  if (!found) throw new Error(`Objet inconnu : ${id}`);
  return found;
}
