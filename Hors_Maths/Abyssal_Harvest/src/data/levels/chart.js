/** Assemble une fiche de niveau (relief d'auteur + pose) en LevelConfig gelé. */
import { createKit, freeze, ground, keepClear, rock } from './kit.js';

const EMPTY = { clams: [], pearls: [], chests: [], airPockets: [], currents: [], kelp: [], mines: [], vents: [], creatures: [], signs: [] };

/**
 * `relief` : ligne du sol et des murs ; `rocks` : [genre, points] ; `solids` : formes déjà prêtes (tôles, orgues) ;
 * `place(kit)` : tout ce qui se pose ; `scatter` : règles de décor automatique.
 * @returns {import('../../core/types.js').LevelConfig}
 */
export function chartLevel({ relief, rocks = [], solids: extra = [], seed, place, scatter = [], ...head }) {
  const solids = [
    ground(head.world, relief, seed),
    ...rocks.map(([kind, points], i) => rock(kind, points, seed * 31 + i)),
    ...extra
  ];
  const kit = createKit(solids, seed + 7);
  const { props = [], ...content } = place(kit);
  const level = { ...head, solids, ...EMPTY, ...content };
  level.decor = [...props, ...kit.scatter(scatter, [...keepClear(level), ...props.map(({ x, y }) => [x, y, 60])])];
  return freeze(level);
}
