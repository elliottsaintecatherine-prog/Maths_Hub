/** Forêt de kelp : plateau creux à gauche, ravin traversé de courants, massif à galeries de murènes à droite. */
import { chartLevel } from './chart.js';

const world = { width: 3400, depth: 1950 };

const relief = [
  [100, -140], [84, -10], [128, 140], [98, 300], [140, 440], [118, 600], [142, 780], [120, 920], [200, 1030],
  [340, 1074], [560, 1090], [780, 1080], [960, 1096], [1090, 1104], [1190, 1150], [1236, 1260], [1206, 1372], [1318, 1404], [1346, 1466], [1262, 1530],
  [1236, 1690], [1306, 1800], [1470, 1862], [1700, 1884], [1900, 1866], [2060, 1842], [2250, 1856], [2480, 1872],
  [2700, 1846], [2880, 1784], [3000, 1680], [3066, 1540], [3044, 1400], [3100, 1260], [3084, 1120], [3144, 980],
  [3112, 820], [3150, 680], [3074, 628], [3090, 566], [3230, 520], [3290, 360], [3268, 200], [3310, 60], [3300, -140]
];

/**
 * O2_requis = (prof_max / v_descente + t_recolte + prof_max / v_remontee_chargee) * conso_pression + air des exercices
 *           = (1950 x 1,31 / 224 + 3 + 1950 x 1,31 / 147,8) x 1,10 + 5,4
 *           = (11,4 + 3 + 17,3) x 1,10 + 5,4 = 40,3 s, dont 5,4 s pour les exercices d'un coffre
 * Disponible : 30 s (bouteille 1, palmes 1) + 24 s (moitié des poches d'air) = 54 s. Ratio 0,745 < 0,75.
 */
export const kelp = chartLevel({
  id: 'kelp', index: 1,
  name: 'Forêt de kelp',
  tagline: 'Entre les lames, quelque chose brille. Quelque chose attend.',
  world, relief, seed: 23,
  boat: { x: 1450 }, spawn: [1450, 56],
  pressure: 1.1,
  darkness: { start: 700, full: 1900, max: 0.4 },
  recommended: { oxygen: 1, fins: 1 },
  unlock: { level: 'lagon', banked: 450, right: 3 },
  stars: [
    { id: 'kelp-relic', label: 'Rapporter le masque du passeur', type: 'relic', value: 1 },
    { id: 'kelp-combo', label: 'Atteindre un combo ×4', type: 'combo', value: 4 },
    { id: 'kelp-score', label: 'Marquer 700 points en une plongée', type: 'score', value: 700 }
  ],
  rocks: [
    // Plateau creux : on le contourne par le puits de gauche ou par le ravin.
    ['rock', [[258, 580], [330, 512], [480, 526], [600, 560], [656, 640], [760, 652], [832, 590], [930, 570], [1010, 622], [1040, 720],
      [1000, 830], [900, 866], [834, 800], [704, 806], [640, 882], [480, 850], [344, 880], [262, 780]]],
    // Racine géante au milieu du ravin, jambe gauche brisée.
    ['rock', [[1520, 1440], [1500, 1320], [1580, 1230], [1700, 1200], [1800, 1260], [1832, 1380], [1794, 1500], [1842, 1640],
      [1852, 1780], [1884, 1910], [1756, 1910], [1744, 1780], [1690, 1690], [1620, 1660], [1590, 1726], [1520, 1740], [1476, 1620]]],
    // Massif haut, fendu par une cheminée étroite : le raccourci de la murène.
    ['rock', [[2010, 860], [2080, 782], [2230, 742], [2390, 760], [2466, 830], [2446, 940], [2478, 1050], [2390, 1096], [2260, 1060],
      [2110, 1042], [2028, 960]]],
    ['rock', [[2584, 800], [2690, 734], [2800, 752], [2920, 802], [2984, 900], [2960, 1010], [2850, 1070], [2700, 1092], [2592, 1050],
      [2560, 930]]],
    // Massif bas : galerie au-dessus, grotte de la relique en dessous.
    ['rock', [[2090, 1320], [2180, 1250], [2330, 1262], [2400, 1330], [2520, 1336], [2590, 1256], [2760, 1262], [2890, 1310],
      [2930, 1410], [2900, 1530], [2790, 1620], [2620, 1652], [2540, 1580], [2420, 1590], [2350, 1660], [2230, 1642], [2110, 1560], [2060, 1430]]]
  ],
  place: (k) => ({
    clams: k.clams([
      [420, 440, 'white'], [710, 500, 'blue'], [420, 1000, 'blue'], [660, 1000, 'gold'], [930, 1000, 'blue'],
      [1310, 1340, 'blue'], [1690, 1100, 'gold'], [2200, 660, 'blue'], [3130, 500, 'blue'], [2250, 1180, 'blue'],
      [2720, 1180, 'gold'], [1400, 1780, 'blue'], [1980, 1780, 'gold'], [2400, 1780, 'blue'], [2920, 1700, 'gold']
    ]),
    pearls: k.pearls([
      [560, 380, 'white'], [800, 420, 'blue'], [380, 330, 'white'], [1150, 1075, 'blue'], [1650, 1000, 'blue'], [1740, 780, 'white'],
      [1620, 520, 'white'], [1400, 1120, 'blue'], [2300, 560, 'blue'], [2660, 480, 'white'], [2820, 600, 'blue'], [2512, 930, 'gold'],
      [1640, 1790, 'gold'], [1960, 1420, 'blue'], [3040, 1180, 'blue'], [200, 800, 'blue'], [770, 840, 'blue']
    ]),
    chests: k.chests([
      [930, 500, ['treasure_coins']], [2800, 660, ['treasure_coins', 'pearl_blue']], [250, 980, ['treasure_coins', 'pearl_gold']], [2460, 1240, ['treasure_amphora']], [2140, 1760, ['treasure_coins', 'pearl_blue']]
    ]),
    relic: k.relic(2700, 1760, 'relic_kelp'),
    airPockets: k.airPockets([[770, 860, 38, 17], [2800, 1120, 34, 13], [2480, 1660, 40, 18]]),
    currents: [
      { x: 1070, y: 620, w: 900, h: 260, fx: 260, fy: 0, period: 9, active: 4, phase: 0 },
      { x: 1240, y: 1440, w: 760, h: 220, fx: -240, fy: 0, period: 10, active: 4.5, phase: 4 }
    ],
    kelp: [
      ...k.forest(320, 980, 470, 34, 200, 440), ...k.forest(1560, 1810, 1100, 30, 560, 1080), ...k.forest(2050, 2430, 640, 34, 320, 640),
      ...k.forest(2630, 2920, 640, 34, 300, 600), ...k.forest(1340, 1480, 1760, 36, 500, 1150), ...k.forest(1910, 2020, 1760, 34, 500, 900),
      ...k.forest(420, 1020, 1000, 52, 90, 180), ...k.forest(2490, 2600, 1760, 55, 80, 130), ...k.forest(2800, 2890, 1760, 45, 80, 130), ...k.forest(3100, 3200, 480, 40, 160, 280)
    ],
    mines: [], vents: [],
    creatures: [
      k.moray(250, 930, -1, 150), k.moray(2520, 990, -1, 40), k.moray(3000, 1330, 1, 90), k.moray(1300, 1240, -1, 170),
      k.moray(1950, 1600, -1, 90),
      k.patrol('jellyfish', [[1180, 400], [1180, 650]], 40, 0), k.patrol('jellyfish', [[1900, 700], [1900, 400]], 42, 0),
      k.patrol('jellyfish', [[1420, 1000], [1420, 1220]], 40, 0)
    ],
    eventSpots: {
      goldfish: [[620, 240], [1320, 760], [2500, 420]],
      updraft: [[1380, 1500], [1960, 1200]],
      goldenChest: [[540, k.floor(540, 1000)], [2830, k.floor(2830, 1180)], [2280, k.floor(2280, 1760)]]
    },
    signs: [
      { x: 1300, y: 150, text: 'Le courant pousse, puis se repose. Compte jusqu’à cinq.' },
      { x: 1110, y: 930, text: 'Deux yeux dans la roche : une murène. {act} l’étourdit.' }
    ],
    props: []
  }),
  scatter: [
    { to: 900, kinds: ['sponge', 'anemone', 'shell', 'boulder', 'starfish'], gap: 32 },
    { kinds: ['boulder', 'sponge', 'shell', 'anemone', 'bone'], gap: 34 }
  ]
});
