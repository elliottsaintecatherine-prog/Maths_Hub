/** Lagon & récif : jardin de corail à gauche, arche sous le bateau, bassin et grotte à cheminée à droite. */
import { chartLevel } from './chart.js';

const world = { width: 3200, depth: 1040 };

const relief = [
  [90, -140], [118, -10], [150, 95], [240, 190], [380, 258], [560, 300], [740, 322], [900, 330], [1000, 352],
  [1046, 392], [1020, 440], [930, 470], [862, 520], [868, 590], [960, 628], [1080, 640], [1250, 662], [1400, 690],
  [1500, 742], [1620, 772], [1770, 768], [1860, 720], [1905, 620], [1925, 510], [1985, 428], [2090, 398],
  [2195, 424], [2252, 484], [2215, 560], [2158, 645], [2170, 760], [2230, 878], [2340, 958], [2480, 990],
  [2640, 988], [2780, 966], [2930, 944], [3050, 900], [3108, 810], [3100, 690], [3062, 600], [3084, 510],
  [3060, 400], [3022, 320], [3066, 220], [3100, 100], [3120, -20], [3130, -140]
];

/**
 * O2_requis = (prof_max / v_descente + t_recolte + prof_max / v_remontee_chargee) * conso_pression + air des exercices
 *           = (1040 x 1,66 / 200 + 3 + 1040 x 1,66 / 132) x 1,00 + 3
 *           = (8,6 + 3 + 13,1) x 1,00 + 3 = 27,7 s, dont 3 s pour les exercices d'un coffre
 * Disponible : 20 s (bouteille 0, palmes 0) + 17,5 s (moitié des poches d'air) = 37,5 s. Ratio 0,739 < 0,75.
 */
export const lagon = chartLevel({
  id: 'lagon', index: 0,
  name: 'Lagon & récif',
  tagline: 'Eau claire, courants sages. Tout commence ici.',
  world, relief, seed: 11,
  boat: { x: 1660 }, spawn: [1660, 56],
  pressure: 1,
  darkness: { start: 700, full: 1040, max: 0.12 },
  recommended: { oxygen: 0, fins: 0 },
  unlock: { level: null, banked: 0 },
  stars: [
    { id: 'lagon-relic', label: 'Rapporter la cloche du premier port', type: 'relic', value: 1 },
    { id: 'lagon-items', label: 'Déposer 8 objets en une plongée', type: 'items', value: 8 },
    { id: 'lagon-nohit', label: 'Rapporter 6 objets sans une égratignure', type: 'noHit', value: 6 }
  ],
  rocks: [
    // L'arche, premier repère visible depuis le bateau.
    ['rock', [[1330, 712], [1344, 610], [1388, 524], [1478, 470], [1590, 458], [1694, 488], [1764, 556], [1792, 616],
      [1770, 650], [1712, 642], [1658, 612], [1580, 574], [1494, 582], [1436, 630], [1418, 726]]],
    // Rocher qui ferme la grotte : une bouche en bas, une cheminée à droite.
    ['rock', [[2752, 440], [2850, 396], [2934, 440], [2962, 540], [2934, 640], [2900, 700], [2944, 772], [2900, 834],
      [2800, 826], [2726, 760], [2744, 660], [2700, 560]]],
    // Champignon de corail au milieu du bassin.
    ['coral', [[2412, 1020], [2434, 900], [2404, 806], [2336, 736], [2356, 664], [2450, 634], [2552, 650], [2606, 712],
      [2562, 784], [2508, 836], [2502, 910], [2532, 1020]]],
    ['coral', [[596, 330], [604, 262], [650, 222], [712, 226], [752, 270], [748, 346]]]
  ],
  place: (k) => ({
    clams: k.clams([
      [430, 200, 'white'], [860, 250, 'white'], [1140, 560, 'white'], [1575, 700, 'blue'],
      [2000, 340, 'white'], [2170, 320, 'white'], [2290, 860, 'blue'], [2470, 540, 'gold'],
      [2720, 900, 'blue'], [2920, 880, 'gold']
    ]),
    pearls: [
      ...k.pearls([[1650, 250, 'white'], [1610, 330, 'white'], [1565, 404, 'white'], [520, 240, 'white'], [800, 270, 'white'],
        [960, 540, 'blue'], [1600, 640, 'blue'], [2230, 660, 'blue'], [2850, 330, 'white'], [2300, 760, 'white'], [3010, 470, 'blue'], [1000, 230, 'white'], [2640, 300, 'white'], [2200, 240, 'white'], [340, 150, 'white']])
    ],
    chests: k.chests([[1310, 560, ['treasure_coins']], [2600, 900, ['treasure_coins', 'pearl_white']], [910, 570, ['treasure_coins', 'pearl_white']], [2350, 880, ['treasure_coins', 'pearl_blue']]]),
    relic: k.relic(3040, 780, 'relic_lagon'),
    airPockets: k.airPockets([[1560, 640, 34, 16], [2850, 860, 36, 19]]),
    currents: [],
    kelp: [...k.forest(290, 480, 160, 40, 60, 110), ...k.forest(1070, 1300, 560, 42, 60, 105), ...k.forest(2570, 2760, 900, 40, 120, 230)],
    mines: [], vents: [],
    creatures: [
      k.patrol('jellyfish', [[1120, 120], [1120, 330]], 38, 0),
      k.patrol('jellyfish', [[2060, 150], [2060, 300]], 34, 0),
      k.patrol('jellyfish', [[2320, 520], [2320, 250]], 42, 0),
      k.patrol('jellyfish', [[2660, 620], [2660, 860]], 40, 0),
      k.patrol('jellyfish', [[3000, 260], [2880, 200]], 30, 0)
    ],
    eventSpots: {
      goldfish: [[700, 140], [1800, 300], [2500, 420]],
      updraft: [[1260, 420], [2300, 600]],
      goldenChest: [[1220, k.floor(1220, 500)], [2085, k.floor(2085, 300)], [2660, k.floor(2660, 800)]]
    },
    signs: [
      { x: 1560, y: 100, text: 'Nage avec {move}. À court d’air ? Remonte respirer.' },
      { x: 1310, y: 330, text: 'Une palourde s’ouvre, respire, puis tremble. Sers-toi avant.' },
      { x: 2220, y: 90, text: 'Une piqûre te coûte de l’air. {dash} pour filer.' },
      { x: 1200, y: 480, text: 'Un coffre ? Maintiens {act}, puis réponds.' },
      { x: 1900, y: 210, text: 'Filet trop lourd ? {drop} largue l’objet le moins cher.' },
      { x: 1310, y: 90, text: 'Ton butin ne compte qu’une fois remonté au bateau.' }
    ],
    props: k.props([
      ['anchor', 1660, 700, 1.1], ['coral_fan', 2110, 300, 1.4], ['coral_tube', 660, 150, 1.2], ['coral_brain', 700, 150, 1],
      ['coral_fan', 2510, 560, 1.3], ['anemone', 2830, 300, 1.2]
    ])
  }),
  scatter: [
    { on: ['coral'], kinds: ['coral_fan', 'coral_tube', 'anemone', 'coral_brain'], gap: 32 },
    { to: 460, kinds: ['coral_fan', 'coral_tube', 'coral_brain', 'anemone', 'starfish', 'sponge'], gap: 34 },
    { to: 800, kinds: ['sponge', 'coral_tube', 'shell', 'starfish', 'boulder', 'coral_brain'], gap: 40 },
    { kinds: ['shell', 'boulder', 'sponge', 'starfish', 'coral_fan'], gap: 45 }
  ]
});
