/** Dessins des trouvailles, par identifiant (`find_<biome>_<clé>`). */
import { lagon } from './lagon.js';
import { kelp } from './kelp.js';
import { epaves } from './epaves.js';
import { fosse } from './fosse.js';
import { faille } from './faille.js';

export const FIND_ART = Object.freeze(Object.fromEntries(Object.entries({ lagon, kelp, epaves, fosse, faille })
  .flatMap(([biome, set]) => Object.entries(set).map(([key, draw]) => [`find_${biome}_${key}`, draw]))));
