/**
 * Trouvailles : 105 curiosités à collectionner, 21 par biome, tirées au sort.
 *
 * Où : à la place de certaines perles libres (FIND_CHANCE) et dans chaque coffre ouvert.
 * Tirage : d'abord la rareté selon ODDS, puis un objet au hasard parmi ceux du biome qui ont cette rareté.
 * Un ultra-rare par biome, donc exactement 1 chance sur 100 000 à chaque trouvaille.
 */

/** Chances de chaque rareté, sur 100 000 trouvailles. */
export const ODDS = Object.freeze({ common: 58000, uncommon: 28000, rare: 10500, epic: 3000, legendary: 499, ultra: 1 });
export const ODDS_TOTAL = 100000;
/** Du plus courant au plus rare. */
export const FIND_RARITIES = Object.freeze(Object.keys(ODDS));
/** Part des perles libres remplacées par une trouvaille, à chaque plongée. */
export const FIND_CHANCE = 0.3;

/** Valeur d'une trouvaille commune, par biome, proche de la perle qu'elle remplace. */
const BASE = { lagon: 9, kelp: 16, epaves: 26, fosse: 42, faille: 58 };
const FACTOR = { common: 1, uncommon: 1.5, rare: 2.5, epic: 5, legendary: 12, ultra: 25 };

const C = 'common', U = 'uncommon', R = 'rare', E = 'epic', L = 'legendary', X = 'ultra';

/** [suffixe d'identifiant, nom, rareté, texte du musée] */
const CATALOGUE = {
  lagon: [
    ['cauri', 'Cauri', C, 'Lisse comme un galet, dentelé comme un sourire. On s’en servait autrefois pour payer le pain.'],
    ['etoile', 'Étoile de mer séchée', C, 'Cinq bras, aucun regret. Le soleil l’a rendue aussi légère qu’un biscuit.'],
    ['dollar', 'Dollar des sables', C, 'Un oursin plat qui ne vaut pas un sou, malgré son nom.'],
    ['corail', 'Corne de corail', C, 'Une petite branche tombée d’elle-même. Le récif en fera pousser une autre.'],
    ['verre', 'Verre de mer', C, 'Un tesson de bouteille que la mer a poncé pendant trente ans, sans se presser.'],
    ['bigorneau', 'Bigorneau rayé', C, 'Il a déménagé. Il a laissé la maison en bon état.'],
    ['flotteur', 'Flotteur de liège', C, 'Échappé d’un filet, il cherchait depuis longtemps quelqu’un à qui être utile.'],
    ['conque', 'Conque rose', U, 'Colle-la à ton oreille : on y entend la mer, même quand on est dedans.'],
    ['oursin', 'Oursin crayon', U, 'Ses piquants épais servaient à écrire sur l’ardoise des anciens écoliers.'],
    ['canard', 'Canard de bain', U, 'Tombé d’un cargo avec vingt-huit mille autres. Celui-ci a fait trois fois le tour du monde.'],
    ['lunettes', 'Lunettes de soleil', U, 'Il fait plutôt sombre ici, mais elles ont du style.'],
    ['seau', 'Seau de plage', U, 'Il reste du sable au fond, et le souvenir d’un château très ambitieux.'],
    ['tong', 'Tong solitaire', U, 'L’autre est toujours quelque part. Toujours.'],
    ['message', 'Bouteille à la mer', R, 'Le papier dit : « Si tu lis ceci, il fait beau chez moi. Et chez toi ? »'],
    ['boussole', 'Boussole de poche', R, 'Elle indique le nord avec beaucoup d’assurance et un peu d’algues.'],
    ['hippocampe', 'Hippocampe de jade', R, 'Sculpté par quelqu’un qui avait pris le temps d’en regarder un vrai.'],
    ['montre', 'Montre arrêtée', R, 'Dix heures dix. L’heure exacte à laquelle son propriétaire a décidé de nager.'],
    ['harmonica', 'Harmonica de nacre', E, 'Il joue encore, mais uniquement des airs de vacances.'],
    ['poisson_lune', 'Poisson-lune de verre', E, 'Soufflé d’une seule respiration. On voit encore la bulle qui lui sert de cœur.'],
    ['diademe', 'Diadème de la sirène', L, 'Aucune sirène n’a jamais été vue au lagon. Quelqu’un a pourtant perdu ceci.'],
    ['larme', 'Larme du lagon', X, 'Une goutte d’eau qui refuse de se mélanger à la mer. On dit qu’elle est tombée le premier matin du monde.']
  ],
  kelp: [
    ['tresse', 'Algue tressée', C, 'Trois brins, trois nœuds. Un vœu de marin, d’après les anciens.'],
    ['vessie', 'Flotteur de kelp', C, 'La plante gonfle ces petits ballons pour rester debout. Tu peux la remercier pour l’ombre.'],
    ['moule', 'Coquille de moule', C, 'Bleu nuit dehors, bleu matin dedans.'],
    ['galet', 'Galet percé', C, 'Regarde à travers le trou : le monde y est exactement pareil, mais plus rond.'],
    ['pince', 'Pince de crabe', C, 'Le crabe en a fait repousser une neuve. Celle-ci pince encore par habitude.'],
    ['eponge', 'Éponge jaune', C, 'Elle a filtré plus d’eau en un an que tu n’en boiras en toute ta vie.'],
    ['hamecon', 'Hameçon rouillé', C, 'Le poisson a gagné ce jour-là.'],
    ['oeuf_raie', 'Œuf de raie', U, 'Une petite bourse noire à quatre cornes. Le locataire est parti depuis longtemps.'],
    ['fourchette', 'Fourchette tordue', U, 'Quelqu’un a essayé d’ouvrir quelque chose avec. Quelque chose a gagné.'],
    ['loutre', 'Loutre de bois', U, 'Elle dort sur le dos, comme les vraies, un galet posé sur le ventre.'],
    ['clochette', 'Clochette de filet', U, 'Elle sonnait quand ça mordait. Elle sonne maintenant quand elle en a envie.'],
    ['peigne', 'Peigne d’écaille', U, 'Il lui manque trois dents, et il lui reste une algue très bien coiffée.'],
    ['pipe', 'Pipe de bruyère', U, 'Elle ne fume plus depuis qu’elle vit sous l’eau. Excellente décision.'],
    ['flute', 'Flûte de roseau', R, 'Quand le courant la traverse, les poissons ralentissent pour écouter.'],
    ['libellule', 'Libellule d’ambre', R, 'Endormie dans une goutte de résine avant que les kelps n’existent.'],
    ['cle', 'Clé verdie', R, 'Elle n’ouvre aucun des coffres d’ici. Elle ouvre donc autre chose.'],
    ['marionnette', 'Marionnette de liège', R, 'Coupe les fils et elle flotte. C’est sa façon d’être libre.'],
    ['violon', 'Violon englouti', E, 'Les cordes sont en crin de cheval, l’archet en algue. Le son est inoubliable, dans tous les sens du mot.'],
    ['papillon', 'Papillon de nacre', E, 'Ses ailes changent de couleur selon celui qui regarde. Personne n’est d’accord.'],
    ['cerf', 'Cerf des algues', L, 'Ses bois sont de vrais rameaux de kelp, et ils ont encore poussé depuis hier.'],
    ['graine', 'Graine du premier océan', X, 'Plantée dans un verre d’eau, elle ferait une forêt. Range-la bien au sec.']
  ],
  epaves: [
    ['rivet', 'Rivet de coque', C, 'Il a tenu quarante ans. Les autres, un peu moins.'],
    ['tasse', 'Tasse émaillée', C, 'Le café a refroidi, mais l’anse est intacte.'],
    ['poulie', 'Poulie de bois', C, 'Avec elle, un mousse levait deux fois son poids. La physique rend service.'],
    ['ecrou', 'Écrou de laiton', C, 'Six côtés, six angles de 120 degrés, et toujours pas de boulon.'],
    ['encrier', 'Fiole d’encre', C, 'Encore pleine. Une seiche a tenu à la remplir.'],
    ['assiette', 'Assiette ébréchée', C, 'Bord bleu, service du capitaine. Il manque juste la part de tarte.'],
    ['maillon', 'Maillon de chaîne', C, 'Le plus solide de tous. Ce n’est pas lui qui a cassé.'],
    ['longue_vue', 'Longue-vue', U, 'À l’envers, elle éloigne les ennuis. Le capitaine y croyait beaucoup.'],
    ['cavalier', 'Cavalier d’échecs', U, 'La partie n’a jamais été finie. Il était pourtant très bien placé.'],
    ['chope', 'Chope d’étain', U, 'Gravée au nom de « Moi ». Une dispute de matelots a dû en découler.'],
    ['casquette', 'Casquette de capitaine', U, 'Un poisson l’a portée quelque temps. Il donnait de très mauvais ordres.'],
    ['sifflet', 'Sifflet du bosco', U, 'Un coup : tout le monde sur le pont. Deux coups : la soupe est prête.'],
    ['cadenas', 'Cadenas sans clé', U, 'Fermé pour toujours sur absolument rien.'],
    ['navire_bouteille', 'Navire en bouteille', R, 'Le seul bateau du cimetière qui n’ait jamais pris l’eau.'],
    ['gouvernail', 'Gouvernail miniature', R, 'La maquette d’un grand navire. Celui-ci, au moins, tourne encore rond.'],
    ['phonographe', 'Phonographe', R, 'Il grésille une valse. Les crabes dansent de côté, forcément.'],
    ['medaille', 'Médaille de sauvetage', R, 'Remise à un cuisinier qui savait nager. Il a ramené onze personnes, et la marmite.'],
    ['casque', 'Casque de scaphandrier', E, 'Quatre hublots, vingt kilos de cuivre, et la plus belle vue du fond des mers.'],
    ['automate', 'Automate danseur', E, 'Remonte la clé : il salue, tourne deux fois, et s’arrête toujours face au nord.'],
    ['figure', 'Figure de proue dorée', L, 'Elle regardait devant pendant que tout l’équipage regardait derrière.'],
    ['polaire', 'Étoile Polaire en bouteille', X, 'Un capitaine l’avait décrochée pour ne plus jamais se perdre. La nuit suivante, personne n’a remarqué.']
  ],
  fosse: [
    ['vertebre', 'Vertèbre blanche', C, 'Un os parmi trois cents. Le reste du poisson devait être impressionnant.'],
    ['dent', 'Dent de requin', C, 'Il en perd trente mille dans sa vie. Il ne viendra pas la réclamer.'],
    ['eponge_verre', 'Éponge de verre', C, 'Un squelette de silice, plus fin qu’une dentelle et plus vieux que ton arrière-grand-mère.'],
    ['lys', 'Lys de pierre', C, 'On dirait une fleur. C’est un animal qui n’a jamais voulu bouger.'],
    ['nodule', 'Nodule noir', C, 'Il grandit d’un millimètre par million d’années. Sois patient avec lui.'],
    ['ecaille', 'Écaille luisante', C, 'Elle garde un peu de lumière pour plus tard.'],
    ['arete', 'Arête en peigne', C, 'Parfaitement symétrique. La nature a dû plier la feuille en deux.'],
    ['ammonite', 'Ammonite', U, 'Une spirale qui s’agrandit toujours dans le même rapport. Elle faisait des maths avant tout le monde.'],
    ['trilobite', 'Trilobite', U, 'Il a connu un monde sans fleurs, sans oiseaux et sans devoirs.'],
    ['oeil_verre', 'Œil de verre', U, 'Il te suit du regard. C’est normal, c’est toi qui le tiens.'],
    ['lampe', 'Lampe de mineur', U, 'Elle s’est éteinte à court d’huile, jamais à court de courage.'],
    ['nautile', 'Coquille de nautile', U, 'Une chambre par année, et le nautile vit toujours dans la dernière.'],
    ['griffe', 'Griffe d’abysse', U, 'Trop grande pour un crabe, trop courbe pour un crochet. On préfère ne pas savoir.'],
    ['crane', 'Crâne de lanterne', R, 'Tout en dents. Même vide, il a l’air d’avoir une bonne idée.'],
    ['meduse', 'Méduse de cristal', R, 'Accroche-la à une fenêtre : elle nagera sur le mur tous les matins.'],
    ['sonar', 'Cadran de sonar', R, 'Il fait encore « ping » quand quelqu’un pense très fort.'],
    ['plume', 'Plume de mer', R, 'Trempe-la dans le noir : elle écrit en lumière.'],
    ['boussole_folle', 'Boussole folle', E, 'Son aiguille montre le bas. Au fond de la fosse, elle hésite.'],
    ['masque_lune', 'Masque de lune', E, 'Quelqu’un le portait pour dormir, ou pour faire croire à la nuit.'],
    ['kraken', 'Œil du Kraken', L, 'Grand comme une assiette, calme comme une horloge. Il a cligné, une fois.'],
    ['ciel', 'Morceau de ciel', X, 'Un éclat de nuit tombé avec ses étoiles. Si on les compte deux fois, on ne trouve jamais le même nombre.']
  ],
  faille: [
    ['ponce', 'Pierre ponce', C, 'La seule pierre qui flotte. Elle est descendue ici par pure curiosité.'],
    ['obsidienne', 'Éclat d’obsidienne', C, 'Du verre fait par un volcan pressé. Attention aux doigts.'],
    ['soufre', 'Fleur de soufre', C, 'Jolie de loin, surtout pour le nez.'],
    ['ver', 'Tube de ver géant', C, 'Son habitant vit à côté de l’eau bouillante et s’en trouve très bien.'],
    ['basalte', 'Goutte de basalte', C, 'Une éclaboussure de lave, figée au milieu de son élan.'],
    ['fer', 'Fer tordu', C, 'Il a fondu, réfléchi, puis durci dans cette position.'],
    ['sel', 'Cristal de sel', C, 'Des cubes, encore des cubes. Le sel ne sait compter qu’à angle droit.'],
    ['geode', 'Géode fendue', U, 'Une patate dehors, un palais dedans.'],
    ['pepite', 'Pépite d’or', U, 'Petite, mais elle le sait, et elle brille deux fois plus.'],
    ['pyrite', 'Cube de pyrite', U, 'L’or des fous. Les faces sont si droites qu’on la croirait taillée.'],
    ['sablier', 'Sablier de cendre', U, 'Il mesure exactement une minute de volcan.'],
    ['bracelet', 'Bracelet de cuivre', U, 'La chaleur l’a peint en vert, en rose et en bleu.'],
    ['ecaille_braise', 'Écaille brûlante', U, 'Elle est tiède depuis trois cents ans. Son propriétaire aussi, sûrement.'],
    ['salamandre', 'Salamandre de bronze', R, 'La légende dit qu’elle vit dans le feu. Le feu dit qu’elle ronfle.'],
    ['marteau', 'Marteau du forgeron', R, 'Le manche a brûlé six fois. La tête s’en souvient à peine.'],
    ['orgue', 'Orgue de cristal', R, 'Sept colonnes, sept notes. L’évent d’à côté joue de temps en temps.'],
    ['rubis', 'Rubis brut', R, 'Encore dans sa roche, comme une braise qui aurait décidé de rester.'],
    ['phenix', 'Phénix de verre', E, 'Il s’est brisé neuf fois. On ne voit aucune fêlure.'],
    ['engrenage', 'Engrenage d’orichalque', E, 'Dix-sept dents. Il manque la machine, et le peuple qui l’a construite.'],
    ['oeuf', 'Œuf du Léviathan', L, 'Il est chaud. Il est lourd. Il vaudrait mieux ne pas chanter de berceuse.'],
    ['soleil', 'Soleil prisonnier', X, 'Le tout premier feu de la Terre, enfermé dans une goutte de roche. Il a l’air d’attendre quelqu’un.']
  ]
};

/** Entrées brutes, complétées par items.js. */
export const FINDS = Object.freeze(Object.entries(CATALOGUE).flatMap(([biome, rows]) => rows.map(([key, name, rarity, description]) =>
  Object.freeze({
    id: `find_${biome}_${key}`, name, rarity, biome, description,
    value: Math.round(BASE[biome] * FACTOR[rarity]),
    // Un ultra-rare ne prend pas de place : un filet plein ne doit jamais le faire manquer.
    weight: rarity === 'ultra' ? 0 : rarity === 'legendary' ? 2 : 1
  }))));

const POOLS = new Map();
for (const { id, biome, rarity } of FINDS) {
  const key = `${biome}:${rarity}`;
  if (!POOLS.has(key)) POOLS.set(key, []);
  POOLS.get(key).push(id);
}

/** Tire une trouvaille du biome. `rng` : générateur de core/rng.js. */
export function drawFind(biome, rng) {
  let ticket = Math.floor(rng.next() * ODDS_TOTAL);
  const rarity = FIND_RARITIES.find((name) => (ticket -= ODDS[name]) < 0);
  return rng.pick(POOLS.get(`${biome}:${rarity}`));
}

/** « 1 chance sur 100 000 » : chance de tirer CET objet à chaque trouvaille faite dans son biome. */
export function oddsOf({ biome, rarity }) {
  return Math.round((ODDS_TOTAL / ODDS[rarity]) * POOLS.get(`${biome}:${rarity}`).length);
}
