/**
 * Faille volcanique : goulet, massif de basalte éclaté en blocs (fentes de 110 px), chambre magmatique
 * au plancher percé, puis l'arène du léviathan. Les jets et courants ascendants servent d'ascenseurs.
 */
import { chartLevel } from './chart.js';
import { columns } from './kit.js';

const world = { width: 3200, depth: 4650 };

const relief = [
  [110, -140], [80, 100], [160, 320], [380, 480], [560, 500], [600, 580], [860, 610], [900, 690], [1180, 740], [1330, 900], [1296, 1080],
  [1160, 1200], [960, 1270], [780, 1400], [640, 1540], [700, 1700], [600, 1860], [664, 2020], [560, 2180], [420, 2320], [290, 2460],
  [230, 2640], [290, 2850], [210, 3050], [276, 3250], [200, 3450], [330, 3560], [340, 3640], [190, 3740], [240, 3950], [200, 4200],
  [330, 4400], [600, 4500], [1000, 4540], [1400, 4550], [1800, 4550], [2200, 4540], [2600, 4490], [2870, 4380], [3000, 4180],
  [2960, 3990], [2840, 3920], [2850, 3830], [3010, 3760], [2970, 3450], [3030, 3250], [2950, 3050], [3000, 2850], [2950, 2650],
  [2880, 2480], [2720, 2340], [2600, 2180], [2640, 2000], [2560, 1820], [2620, 1640], [2540, 1460], [2360, 1320], [2120, 1230],
  [1960, 1120], [1840, 960], [1880, 800], [2140, 700], [2200, 600], [2480, 570], [2540, 490], [2800, 460], [3000, 360], [3090, 180],
  [3060, 0], [3090, -140]
];

/**
 * O2_requis = (prof_max / v_descente + t_recolte + prof_max / v_remontee_chargee) * conso_pression + air des exercices
 *           = (4650 x 1,05 / 302 + 8 + 4650 x 1,05 / 199,3) x 1,60 + 9
 *           = (16,2 + 8 + 24,5) x 1,60 + 9 = 86,9 s, dont 9 s pour les exercices d'un coffre
 * Disponible : 66 s (bouteille 4, palmes 4) + 50,5 s (moitié des poches d'air) = 116,5 s. Ratio 0,746 < 0,75.
 */
export const faille = chartLevel({
  id: 'faille', index: 4,
  name: 'Faille volcanique',
  tagline: 'L’eau chauffe, le fond respire. Il y a un gardien.',
  world, relief, seed: 71,
  boat: { x: 1600 }, spawn: [1600, 56],
  pressure: 1.6,
  darkness: { start: 400, full: 2600, max: 0.8 },
  recommended: { oxygen: 4, fins: 4 },
  unlock: { level: 'fosse', banked: 14000, right: 12 },
  stars: [
    { id: 'faille-relic', label: 'Rapporter le cœur de la forge', type: 'relic', value: 1 },
    { id: 'faille-combo', label: 'Atteindre un combo ×5', type: 'combo', value: 5 },
    { id: 'faille-score', label: 'Marquer 6 500 points en une plongée', type: 'score', value: 6500 }
  ],
  solids: [
    // Massif éclaté : cinq blocs séparés par des fentes, un jet dans la fente centrale.
    columns(860, [[110, 1560, 1690], [120, 1500, 1740], [130, 1450, 1720], [130, 1410, 1770], [110, 1440, 1700]], 101),
    columns(1580, [[110, 1400, 1660], [120, 1360, 1720], [130, 1390, 1690], [110, 1450, 1750], [90, 1530, 1680]], 102),
    columns(800, [[110, 1870, 2020], [120, 1830, 2130], [110, 1880, 2090], [100, 1910, 2030]], 103),
    columns(1360, [[120, 1900, 2140], [130, 1860, 2230], [110, 1890, 2300], [120, 1850, 2210], [100, 1880, 2110]], 104),
    columns(2060, [[90, 1880, 2070], [110, 1840, 2160], [80, 1900, 2060]], 105),
    // Plancher de la chambre : trois blocs, quatre trous.
    columns(430, [[130, 2990, 3090], [150, 2930, 3180], [150, 2960, 3260], [140, 2910, 3190], [130, 2950, 3130], [110, 3010, 3110]], 106),
    columns(1410, [[110, 3010, 3110], [140, 2940, 3190], [150, 2900, 3290], [130, 2950, 3180], [100, 3020, 3120]], 107),
    columns(2180, [[120, 3000, 3110], [150, 2920, 3220], [150, 2950, 3280], [130, 2900, 3170], [90, 2980, 3080]], 108),
    // Arène : deux orgues, deux abris coudés, et l'autel de la perle mythique.
    columns(530, [[90, 4180, 4640], [80, 3990, 4640], [90, 3900, 4640], [80, 4060, 4640], [70, 4260, 4640]], 109),
    columns(2280, [[70, 4240, 4640], [90, 4020, 4640], [80, 3860, 4640], [90, 3960, 4640], [80, 4150, 4640]], 110),
    columns(1400, [[90, 4440, 4650], [90, 4370, 4650], [110, 4330, 4650], [90, 4380, 4650], [80, 4450, 4650]], 111)
  ],
  rocks: [
    ['basalt', [[1160, 4640], [1176, 4420], [1150, 4330], [1040, 4322], [1046, 4260], [1190, 4240], [1250, 4300], [1262, 4430], [1250, 4640]]],
    ['basalt', [[1960, 4640], [1950, 4430], [1930, 4300], [1990, 4240], [2130, 4262], [2136, 4326], [2030, 4334], [2036, 4430], [2050, 4640]]]
  ],
  place: (k) => ({
    clams: k.clams([
      [440, 380, 'blue'], [2360, 480, 'gold'], [1170, 1340, 'blue'], [1880, 1340, 'gold'],
      [970, 1750, 'gold'], [1660, 1780, 'gold'], [2200, 1770, 'gold'], [650, 2820, 'black'], [1080, 2820, 'black'], [1620, 2840, 'black'],
      [2530, 2840, 'black'], [260, 3480, 'black'], [2920, 3700, 'black'], [1635, 4250, 'mythic'], [420, 4350, 'black'], [2830, 4300, 'black']
    ]),
    pearls: k.pearls([
      [1600, 500, 'blue'], [1600, 760, 'blue'], [1580, 1060, 'blue'], [1520, 1560, 'gold'], [780, 1600, 'gold'], [720, 1960, 'black'], [1300, 2000, 'blue'],
      [1960, 2020, 'gold'], [2360, 1560, 'blue'], [1200, 2360, 'blue'], [2100, 2400, 'gold'], [400, 2620, 'black'], [2860, 2700, 'black'],
      [1330, 3080, 'black'], [2100, 3080, 'black'], [1100, 4380, 'black'], [2080, 4390, 'black'], [1600, 3420, 'black']
    ]),
    chests: k.chests([
      [740, 500, ['treasure_sextant']], [2680, 380, ['treasure_amphora', 'pearl_gold']], [1140, 1760, ['treasure_sextant']], [800, 2830, ['treasure_idol']], [2380, 2830, ['treasure_crown', 'pearl_black']],
      [1080, 4460, ['treasure_idol', 'pearl_black']], [2230, 4460, ['treasure_idol', 'pearl_black']]
    ]),
    relic: k.relic(2100, 4460, 'relic_faille'),
    airPockets: k.airPockets([[1100, 1230, 40, 19], [1240, 1820, 36, 19], [1560, 2380, 44, 21], [640, 3290, 40, 21], [2560, 3320, 40, 21]]),
    currents: [
      { x: 2300, y: 1480, w: 250, h: 860, fx: 0, fy: -330, period: 10, active: 5, phase: 0 },
      { x: 1250, y: 2860, w: 150, h: 420, fx: 0, fy: -300, period: 8, active: 4, phase: 2 },
      { x: 2830, y: 2700, w: 140, h: 700, fx: 0, fy: -300, period: 9, active: 4.5, phase: 5 }
    ],
    kelp: [], mines: [],
    vents: k.vents([
      [1700, 1260, 70, 330, 5.4, 1.8, 0], [1520, 1780, 80, 440, 5.9, 1.8, 1], [860, 1780, 60, 130, 5.4, 1.6, 4], [960, 2820, 70, 420, 5.9, 1.8, 3],
      [1880, 2850, 70, 420, 5.9, 1.8, 0], [2450, 2830, 70, 380, 6.4, 1.8, 5], [1000, 4460, 60, 130, 6.4, 2, 1], [1310, 4480, 70, 380, 6.4, 2, 4], [1896, 4480, 64, 380, 6.4, 2, 2]
    ]),
    creatures: [
      k.patrol('leviathan', [[560, 3560], [1600, 3500], [2620, 3560], [2400, 3660], [1980, 3980], [1220, 3980], [900, 3700], [560, 3680]], 140, 620),
      k.patrol('anglerfish', [[1000, 3420], [2200, 3400]], 75, 300),
      k.moray(760, 1480, -1, 60), k.moray(700, 2060, -1, 70), k.moray(2500, 1760, 1, 160), k.moray(1960, 1960, 1, 40),
      k.patrol('anglerfish', [[1250, 1265], [1790, 1265]], 75, 300), k.patrol('anglerfish', [[2450, 1540], [2450, 2200]], 75, 300),
      k.patrol('shark', [[620, 2520], [1500, 2450], [2560, 2520], [2480, 2760], [1500, 2750], [700, 2720]], 110, 360), k.patrol('anglerfish', [[1900, 2620], [2500, 2560]], 75, 300),
      k.patrol('jellyfish', [[1500, 860], [1700, 1100]], 40, 0), k.patrol('jellyfish', [[2240, 1400], [2240, 1720]], 40, 0),
      k.patrol('jellyfish', [[360, 3000], [360, 2720]], 30, 0)
    ],
    eventSpots: {
      goldfish: [[1600, 420], [2420, 2100], [1600, 2600]],
      updraft: [[340, 3100], [2100, 3120], [1600, 880], [740, 1780]],
      goldenChest: [[2280, k.floor(2280, 500)], [2110, k.floor(2110, 1760)], [2680, k.floor(2680, 2830)]]
    },
    signs: [
      { x: 1450, y: 200, text: 'Les cheminées toussent avant de cracher. Leur souffle peut aussi te porter.' },
      { x: 1700, y: 2612, text: 'Il tourne, il ne dort plus. Traverse quand il s’éloigne.' }
    ],
    props: k.props([
      ['bone', 2165, 4440, 1.4], ['bone', 1115, 4460, 1.2], ['chimney', 700, 2830, 1.2], ['crystal', 2620, 2830, 1.4],
      ['crystal', 1970, 4200, 1.2], ['bone', 480, 4400, 1.4], ['bone', 2680, 4400, 1.4]
    ])
  }),
  scatter: [
    { to: 900, kinds: ['boulder', 'sponge', 'anemone', 'shell'], gap: 38 },
    { to: 2400, kinds: ['crystal', 'lava_crack', 'boulder', 'crystal', 'lava_crack', 'chimney'], gap: 38 },
    { kinds: ['lava_crack', 'crystal', 'bone', 'boulder', 'lava_crack', 'chimney'], gap: 38 }
  ]
});
