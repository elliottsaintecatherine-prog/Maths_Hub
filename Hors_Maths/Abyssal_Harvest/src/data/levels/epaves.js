/** Cimetière d'épaves : chalutier sur le plateau, cargo en travers du gouffre, galion au fond. */
import { chartLevel } from './chart.js';
import { hull } from './kit.js';

const world = { width: 3900, depth: 2650 };

const relief = [
  [100, -140], [72, 60], [120, 260], [84, 460], [130, 640], [96, 820], [140, 1000], [112, 1180], [190, 1340], [360, 1420],
  [600, 1442], [850, 1426], [1080, 1450], [1290, 1470], [1400, 1540], [1432, 1680], [1390, 1820], [1450, 1980], [1402, 2140],
  [1480, 2300], [1640, 2420], [1880, 2500], [2150, 2540], [2450, 2526], [2750, 2546], [3050, 2520], [3300, 2460], [3480, 2350],
  [3560, 2200], [3528, 2020], [3600, 1840], [3560, 1660], [3560, 1480], [3520, 1400], [3330, 1370], [3120, 1330], [3004, 1240],
  [3030, 1140], [3180, 1092], [3400, 1080], [3600, 1070], [3730, 1010], [3770, 800], [3730, 550], [3790, 300], [3760, 60], [3790, -140]
];

const trawler = hull([
  [[-290, -80], [-262, 30], [-180, 74], [0, 80], [190, 70], [290, 10], [340, -90]],
  [[-250, -100], [-110, -106], [20, -100]],
  [[130, -100], [240, -104], [330, -112]]
], { x: 760, y: 672, angle: 0.03, seed: 3 });

const freighter = hull([
  [[-560, -190], [-572, -120], [-566, -56]],
  [[-548, 60], [-520, 150], [-470, 196], [-300, 206], [-70, 204]],
  [[60, 206], [240, 202], [420, 176], [540, 60], [604, -90]],
  [[-560, -190], [-400, -194], [-250, -190]],
  [[-130, -190], [20, -194], [180, -190]],
  [[300, -190], [440, -196], [610, -204]],
  [[-430, 6], [-260, 2], [-90, 6]],
  [[40, 6], [190, 2], [330, 6]],
  // Dunette ouverte des deux côtés.
  [[-516, -304], [-508, -356], [-380, -364], [-250, -356], [-240, -310]]
], { x: 2060, y: 1640, angle: 0.21, seed: 5, thick: 26 });

const galleon = hull([
  [[-420, -250], [-440, -120], [-430, -30]],
  [[-400, 90], [-330, 160], [-120, 176], [130, 170], [330, 110], [430, -20]],
  [[-420, -250], [-300, -256], [-190, -250]],
  [[-300, -40], [-160, -44], [-40, -40]],
  [[80, -40], [220, -44], [340, -50]]
], { x: 3030, y: 2316, angle: -0.08, seed: 9 });

/** Proue retournée sur la corniche de droite : une cloche fendue. */
const capsized = hull([
  [[-210, 70], [-196, -40], [-120, -130]],
  [[-24, -170], [90, -150], [190, -80], [220, -16]]
], { x: 3380, y: 1006, angle: 0.02, seed: 13 });

/**
 * O2_requis = (prof_max / v_descente + t_recolte + prof_max / v_remontee_chargee) * conso_pression + air des exercices
 *           = (2650 x 1,13 / 248 + 6 + 2650 x 1,13 / 163,7) x 1,30 + 7,2
 *           = (12,1 + 6 + 18,3) x 1,30 + 7,2 = 54,5 s, dont 7,2 s pour les exercices d'un coffre
 * Disponible : 41 s (bouteille 2, palmes 2) + 32 s (moitié des poches d'air) = 73 s. Ratio 0,746 < 0,75.
 */
export const epaves = chartLevel({
  id: 'epaves', index: 2,
  name: 'Cimetière d’épaves',
  tagline: 'Trois navires, aucun équipage. Les cales sont restées pleines.',
  world, relief, seed: 37,
  boat: { x: 1900 }, spawn: [1900, 56],
  pressure: 1.3,
  darkness: { start: 700, full: 2500, max: 0.58 },
  recommended: { oxygen: 2, fins: 2 },
  unlock: { level: 'kelp', banked: 2200, right: 6 },
  stars: [
    { id: 'epaves-relic', label: 'Rapporter le journal du dernier quart', type: 'relic', value: 1 },
    { id: 'epaves-items', label: 'Déposer 12 objets en une plongée', type: 'items', value: 12 },
    { id: 'epaves-score', label: 'Marquer 1 500 points en une plongée', type: 'score', value: 1500 }
  ],
  rocks: [
    ['rock', [[262, 860], [330, 784], [480, 760], [660, 776], [840, 768], [1030, 782], [1160, 832], [1212, 940], [1150, 1016], [1064, 1000],
      [1010, 1074], [1056, 1150], [880, 1190], [760, 1112], [640, 1120], [560, 1194], [400, 1180], [300, 1120], [266, 1010]]],
    // Aiguille qui porte le cargo.
    ['rock', [[2170, 2580], [2232, 2400], [2204, 2250], [2290, 2120], [2330, 1980], [2400, 1916], [2490, 1960], [2510, 2110],
      [2570, 2260], [2540, 2400], [2620, 2580]]]
  ],
  solids: [...trawler, ...freighter, ...galleon, ...capsized],
  place: (k) => ({
    clams: k.clams([
      [350, 700, 'white'], [1120, 720, 'blue'], [420, 1330, 'gold'], [800, 1330, 'blue'], [1180, 1380, 'gold'], [3110, 1000, 'blue'],
      [3660, 960, 'gold'], [2430, 1180, 'blue'], [1620, 2340, 'gold'], [2000, 2420, 'black'], [2250, 1600, 'gold'], [3310, 2150, 'black']
    ]),
    pearls: k.pearls([
      [900, 640, 'white'], [600, 420, 'white'], [190, 900, 'blue'], [1110, 1060, 'gold'], [1300, 1200, 'blue'], [1660, 1460, 'gold'],
      [1690, 1240, 'gold'], [2180, 1590, 'blue'], [2440, 1760, 'gold'], [2700, 1300, 'blue'], [3420, 900, 'gold'], [2060, 2200, 'gold'],
      [3250, 1560, 'gold'], [2560, 1860, 'blue'], [3430, 2130, 'black'], [1900, 420, 'white'], [2300, 860, 'blue']
    ]),
    chests: k.chests([
      [640, 640, ['treasure_coins', 'pearl_blue']], [1900, 1540, ['treasure_amphora', 'pearl_gold']],
      [2300, 1760, ['treasure_sextant']], [3140, 2400, ['treasure_sextant', 'pearl_gold']], [600, 1340, ['treasure_amphora']],
      [3300, 960, ['treasure_coins', 'pearl_gold']]
    ]),
    relic: k.relic(2850, 2200, 'relic_epaves'),
    airPockets: k.airPockets([[700, 1300, 40, 17], [2120, 1540, 32, 14], [3300, 1450, 40, 19], [2960, 2400, 32, 14]]),
    currents: [{ x: 2560, y: 1000, w: 420, h: 700, fx: 0, fy: 200, period: 11, active: 4, phase: 2 }],
    kelp: [...k.forest(3060, 3160, 1000, 44, 120, 260), ...k.forest(300, 420, 700, 44, 90, 160), ...k.forest(1700, 1860, 2380, 50, 120, 240)],
    mines: k.mines([[1500, 900], [2030, 960], [2560, 960], [1480, 1330], [1700, 2150], [2700, 2000], [3390, 1880], [3560, 760]]),
    vents: [],
    creatures: [
      k.patrol('shark', [[2820, 1440], [3400, 1560], [3420, 1760], [2860, 1740]], 90, 300),
      k.patrol('shark', [[1500, 560], [2500, 640], [2800, 820], [2000, 760]], 85, 280),
      k.moray(3480, 2020, 1, 150), k.moray(1500, 1800, -1, 130),
      k.patrol('jellyfish', [[1320, 700], [1320, 1000]], 40, 0), k.patrol('jellyfish', [[1850, 2350], [1850, 2100]], 40, 0)
    ],
    eventSpots: {
      goldfish: [[700, 300], [2200, 420], [3400, 500]],
      updraft: [[1330, 1100], [2800, 1700], [1800, 1950]],
      goldenChest: [[950, k.floor(950, 1330)], [3560, k.floor(3560, 1000)], [1740, k.floor(1740, 2350)]]
    },
    signs: [
      { x: 1700, y: 180, text: 'Les mines clignotent avant de sauter. Garde tes distances.' },
      { x: 320, y: 530, text: 'Une coque a toujours plusieurs sorties. Repère-les avant d’entrer.' }
    ],
    props: k.props([
      ['wreck_mast', 560, 540, 1.3], ['wreck_wheel', 860, 540, 1], ['anchor', 1040, 700, 1.2], ['cannon', 2760, 2100, 1], ['wreck_mast', 2000, 1300, 1.4], ['wreck_mast', 2560, 1480, 1.2],
      ['wreck_rib', 1800, 2400, 1.5], ['wreck_rib', 2050, 2440, 1.3], ['anchor', 3300, 2380, 1.3]
    ])
  }),
  scatter: [
    { on: ['hull'], kinds: ['wreck_barrel', 'sponge', 'wreck_rib', 'anemone', 'starfish'], gap: 67 },
    { to: 1300, kinds: ['boulder', 'sponge', 'wreck_barrel', 'shell', 'starfish', 'anemone'], gap: 35 },
    { kinds: ['wreck_rib', 'boulder', 'wreck_barrel', 'cannon', 'bone', 'sponge'], gap: 37 }
  ]
});
