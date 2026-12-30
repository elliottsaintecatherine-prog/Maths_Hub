/**
 * Fosse bioluminescente : quatre corniches en quinconce. Route sûre en lacets par les galeries,
 * routes risquées par les fentes étroites que gardent les murènes le long des parois.
 */
import { chartLevel } from './chart.js';

const world = { width: 2600, depth: 3550 };

const relief = [
  [120, -140], [90, 80], [150, 280], [280, 420], [500, 476], [760, 500], [1020, 524], [1250, 560], [1390, 640], [1404, 740],
  [1300, 812], [1130, 846], [1060, 780], [950, 790], [890, 880], [700, 900], [500, 960], [360, 1060], [300, 1200], [340, 1360],
  [280, 1520], [330, 1680], [276, 1840], [320, 1980], [270, 2140], [334, 2320], [350, 2420], [500, 2436], [546, 2490], [450, 2560], [300, 2600], [360, 2700], [310, 2900], [380, 3080],
  [500, 3240], [700, 3360], [960, 3420], [1250, 3440], [1500, 3452], [1750, 3430], [1980, 3380], [2160, 3280], [2270, 3120],
  [2230, 2940], [2300, 2760], [2250, 2600], [2310, 2440], [2264, 2280], [2310, 2100], [2260, 1990], [2130, 1964], [2100, 1910], [2180, 1870], [2310, 1850], [2290, 1740], [2240, 1580],
  [2290, 1420], [2254, 1260], [2300, 1100], [2240, 940], [2290, 760], [2230, 560], [2310, 360], [2370, 160], [2420, 0], [2400, -140]
];

/**
 * O2_requis = (prof_max / v_descente + t_recolte + prof_max / v_remontee_chargee) * conso_pression + air des exercices
 *           = (3550 x 1,17 / 274 + 6 + 3550 x 1,17 / 180,8) x 1,38 + 8,4
 *           = (15,2 + 6 + 23) x 1,38 + 8,4 = 69,3 s, dont 8,4 s pour les exercices d'un coffre
 * Disponible : 52 s (bouteille 3, palmes 3) + 41 s (moitié des poches d'air) = 93 s. Ratio 0,745 < 0,75.
 */
export const fosse = chartLevel({
  id: 'fosse', index: 3,
  name: 'Fosse bioluminescente',
  tagline: 'Plus bas, toutes les perles brillent. Certaines ont des dents.',
  world, relief, seed: 53,
  boat: { x: 1560 }, spawn: [1560, 56],
  pressure: 1.38,
  darkness: { start: 350, full: 2100, max: 0.9 },
  recommended: { oxygen: 3, fins: 3 },
  unlock: { level: 'epaves', banked: 6500, right: 9 },
  stars: [
    { id: 'fosse-relic', label: 'Rapporter la lanterne des veilleurs', type: 'relic', value: 1 },
    { id: 'fosse-nohit', label: 'Rapporter 8 objets sans une égratignure', type: 'noHit', value: 8 },
    { id: 'fosse-score', label: 'Marquer 3 200 points en une plongée', type: 'score', value: 3200 }
  ],
  rocks: [
    ['rock', [[1000, 1180], [1060, 1100], [1220, 1060], [1420, 1092], [1600, 1070], [1800, 1100], [1980, 1060], [2110, 1112], [2140, 1240],
      [2120, 1360], [2000, 1400], [1840, 1372], [1700, 1392], [1640, 1306], [1480, 1310], [1430, 1400], [1250, 1392], [1090, 1330]]],
    ['rock', [[440, 1700], [520, 1640], [700, 1660], [880, 1630], [1050, 1660], [1120, 1744], [1240, 1750], [1320, 1670], [1500, 1650],
      [1630, 1720], [1670, 1830], [1600, 1930], [1420, 1960], [1200, 1930], [1000, 1984], [800, 1950], [600, 1992], [460, 1930], [430, 1810]]],
    ['rock', [[950, 2380], [1010, 2280], [1180, 2240], [1360, 2272], [1560, 2230], [1760, 2262], [1960, 2220], [2110, 2270], [2150, 2390],
      [2120, 2500], [1960, 2560], [1830, 2610], [1770, 2710], [1700, 2600], [1500, 2540], [1310, 2560], [1240, 2670], [1180, 2560], [1040, 2490]]],
    // La cathédrale : trois flèches, la plus haute porte un crochet au-dessus de la relique.
    ['rock', [[600, 3400], [676, 3200], [650, 3060], [722, 2890], [800, 2950], [830, 3120], [900, 3260], [960, 3460]]],
    ['rock', [[1240, 3490], [1300, 3320], [1268, 3180], [1342, 3040], [1318, 2920], [1400, 2800], [1480, 2850], [1500, 2960], [1620, 3030],
      [1664, 3140], [1572, 3200], [1476, 3160], [1430, 3250], [1450, 3360], [1500, 3490]]],
    ['rock', [[1870, 3450], [1934, 3260], [1900, 3140], [1980, 3010], [2050, 3110], [2064, 3240], [2140, 3350]]]
  ],
  place: (k) => ({
    clams: k.clams([
      [460, 380, 'blue'], [860, 440, 'blue'], [1240, 1000, 'gold'], [2020, 1000, 'gold'],
      [700, 1580, 'gold'], [1180, 1660, 'black'], [1480, 1580, 'gold'], [1200, 2180, 'gold'], [1640, 2180, 'black'], [2040, 2160, 'gold'],
      [2180, 1800, 'gold'], [470, 3130, 'black'], [1080, 3360, 'gold'], [1720, 3360, 'black'], [2210, 3140, 'black']
    ]),
    pearls: k.pearls([
      [1560, 300, 'blue'], [1620, 560, 'blue'], [1800, 760, 'gold'], [1000, 850, 'gold'], [700, 1040, 'blue'], [560, 1360, 'gold'],
      [1560, 1360, 'gold'], [2190, 1250, 'black'], [376, 1800, 'black'], [1900, 1700, 'gold'], [1960, 1960, 'gold'], [900, 2080, 'gold'],
      [2210, 2380, 'black'], [620, 2440, 'gold'], [1100, 2700, 'gold'], [1500, 2680, 'black'], [1980, 2760, 'gold'], [2000, 2960, 'gold'], [720, 2820, 'gold']
    ]),
    chests: k.chests([
      [1220, 480, ['treasure_amphora', 'pearl_gold']], [1720, 1000, ['treasure_sextant']], [600, 1560, ['treasure_sextant', 'pearl_gold']], [460, 2380, ['treasure_sextant']], [1860, 2160, ['treasure_crown']],
      [1000, 3340, ['treasure_crown', 'pearl_black']], [2100, 3160, ['treasure_crown']]
    ]),
    relic: k.relic(1570, 3330, 'relic_fosse'),
    airPockets: k.airPockets([[1000, 860, 38, 19], [1560, 1380, 40, 21], [1000, 2040, 40, 21], [1540, 2610, 42, 21]]),
    currents: [
      { x: 2130, y: 1420, w: 130, h: 420, fx: 0, fy: 160, period: 12, active: 5, phase: 3 },
      { x: 420, y: 2040, w: 480, h: 760, fx: 0, fy: -190, period: 12, active: 5.5, phase: 0 }
    ],
    kelp: [], mines: [], vents: [],
    creatures: [
      k.patrol('anglerfish', [[560, 1180], [820, 1280]], 60, 260), k.patrol('anglerfish', [[2040, 1560], [1780, 1520]], 60, 260),
      k.patrol('anglerfish', [[1500, 2110], [1180, 2080]], 60, 280), k.patrol('anglerfish', [[560, 2680], [840, 2560]], 60, 280),
      k.patrol('anglerfish', [[2080, 2860], [1720, 2860]], 60, 280), k.patrol('anglerfish', [[1000, 3100], [1140, 2900]], 60, 280),
      k.moray(2200, 1330, 1, 26), k.moray(380, 1740, -1, 40), k.moray(2210, 2450, 1, 40),
      k.patrol('jellyfish', [[1700, 640], [1700, 900]], 40, 0), k.patrol('jellyfish', [[1980, 400], [1980, 700]], 40, 0),
      k.patrol('jellyfish', [[900, 1080], [900, 1440]], 40, 0), k.patrol('jellyfish', [[1860, 1780], [1860, 2060]], 40, 0),
      k.patrol('jellyfish', [[840, 2300], [840, 2160]], 34, 0), k.patrol('jellyfish', [[1180, 3240], [1180, 2980]], 40, 0)
    ],
    eventSpots: {
      goldfish: [[1900, 560], [1400, 1500], [1500, 2100], [1100, 2800]],
      updraft: [[1960, 1800], [720, 1420], [620, 2340]],
      goldenChest: [[1560, k.floor(1560, 1000)], [1000, k.floor(1000, 1560)], [1480, k.floor(1480, 2180)]]
    },
    signs: [
      { x: 1300, y: 200, text: 'Une perle qui danse toute seule dans le noir n’est pas une perle.' },
      { x: 1960, y: 925, text: 'Fente étroite : plus court, et habité.' }
    ],
    props: k.props([
      ['bone', 1120, 3360, 1.6], ['bone', 1660, 3360, 1.5], ['bone', 1800, 3340, 1.3], ['glow_shroom', 640, 380, 1.5],
      ['glow_shroom', 1200, 1660, 1.3], ['glow_plant', 860, 1580, 1.5], ['glow_shroom', 1440, 2180, 1.4]
    ])
  }),
  scatter: [
    { to: 800, kinds: ['sponge', 'glow_plant', 'boulder', 'anemone', 'shell'], gap: 35 },
    { to: 2700, kinds: ['glow_plant', 'glow_shroom', 'glow_plant', 'boulder', 'sponge'], gap: 32 },
    { kinds: ['bone', 'glow_shroom', 'glow_plant', 'boulder', 'bone'], gap: 35 }
  ]
});
