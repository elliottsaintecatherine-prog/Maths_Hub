#!/usr/bin/env node
/**
 * Simulation d'équilibrage (Node, sans dépendance).
 *
 *   node tools/balance/simulate.mjs [--dives 10000] [--json]
 *
 * Trois élèves (60, 80, 95 % de bonnes réponses), quatre classes, cinq biomes : 60 combinaisons. Tous nagent de la même
 * façon ; seules les réponses diffèrent, pour mesurer l'effet des maths et rien d'autre.
 *
 * C'est un MODÈLE, pas du jeu réel. Hypothèses, toutes dans ASSUMPTIONS : rythme de nage et de récolte, nombre de
 * bouffées par plongée, temps de réponse, risque de tout perdre. Les valeurs du jeu (butin, prix, multiplicateurs, air,
 * trajets réels) viennent du code du jeu.
 */
import { pathToFileURL } from 'node:url';
import { CHALLENGE, PHYSICS, challengeRules } from '../../src/core/config.js';
import { M_GRADE, MAX_MULTIPLIER, reward } from '../../src/core/currency.js';
import { createRng } from '../../src/core/rng.js';
import { FIND_CHANCE, drawFind } from '../../src/data/finds.js';
import { ITEMS } from '../../src/data/items.js';
import { LEVELS, checkO2Budget, exerciseAir } from '../../src/data/levels.js';
import { survey } from '../../src/data/levels/survey.js';
import { COSTS, UPGRADES, computeStats } from '../../src/data/upgrades.js';

export const MASTERY = Object.freeze([0.6, 0.8, 0.95]);
export const GRADE_IDS = Object.freeze(Object.keys(M_GRADE));

export const ASSUMPTIONS = Object.freeze({
  /** Remontées pour respirer dans une même plongée. */
  breaths: 4,
  /** Part de la bouteille qu'un joueur ose dépenser avant de remonter. */
  airUsed: 0.8,
  /** Secondes pour repérer et prendre un objet, hors trajet. */
  pick: 2.4,
  /** Trajet entre deux prises voisines, en px. */
  hop: 220,
  /** Part des choix où l'élève vise un coffre plutôt qu'une perle, s'il en reste. */
  seekChest: 0.4,
  /** Temps de réponse : part du temps imparti, tirée entre ces bornes. */
  answer: [0.25, 0.75],
  /** Lecture d'une correction, en secondes (l'air ne baisse pas). */
  readCorrection: 12,
  /** Menus, bilan et boutique entre deux plongées. */
  between: 20,
  /** Risque de perdre la plongée : fixe, puis par difficulté. Ne dépend pas des maths. */
  ruin: { base: 0.04, perDelta: 0.025 }
});

/** Butin de chaque biome avec la longueur réelle du trajet depuis le bateau. */
const FIELD = LEVELS.map((level) => {
  const map = survey(level, { cell: 12, radius: 17 });
  const at = (x, y, items, chest = false, free = false) => ({ path: map.reach(x, y, 40), items: items.map((id) => ITEMS[id]), chest, free });
  return [
    ...level.clams.map((c) => at(c.x, c.y - 16, [c.itemId])), ...level.pearls.map((p) => at(p.x, p.y, [p.itemId], false, true)),
    ...level.chests.map((c) => at(c.x, c.y - 20, c.loot, true)), at(level.relic.x, level.relic.y, [level.relic.itemId])
  ];
});

/** Contenu réel d'un emplacement : mêmes règles de trouvailles que le moteur. */
function contentsOf(spot, level, rng) {
  if (spot.chest) return [...spot.items.filter((item) => !item.id.startsWith('pearl_')), ITEMS[drawFind(level.id, rng)]];
  return spot.free && rng.chance(FIND_CHANCE) ? [ITEMS[drawFind(level.id, rng)]] : spot.items;
}

/** Équipement plausible à l'arrivée dans un biome : bouteille et palmes conseillées, filet et combinaison au même niveau. */
export function kitFor(level) {
  const n = level.index;
  return computeStats({ ...level.recommended, net: n, suit: n });
}

function simulateDive(level, stats, grade, mastery, rng, found = null) {
  const A = ASSUMPTIONS;
  const delta = level.index + 1;
  const { total, limit } = challengeRules(delta);
  const rise = stats.speed * (1 - PHYSICS.weightPenaltyMax);
  const pressure = 1 + ((level.pressure - 1) / 2) * (1 - stats.pressureResist);
  // mastery null : un joueur qui ignore les coffres, pour vérifier que les exercices valent la peine.
  const pool = FIELD[level.index].filter((spot) => mastery !== null || !spot.chest).map((spot) => ({ ...spot, now: null }));
  let pockets = level.airPockets.reduce((sum, p) => sum + p.air, 0) / 2;
  let time = A.between;
  let weight = 0;
  let combo = 0;
  let pearls = 0;
  let chests = 0;
  let answered = 0;
  for (let breath = 0; breath < A.breaths; breath++) {
    let air = stats.o2Max * A.airUsed;
    let far = 0;
    // On vise un coffre ou une perle, en gardant toujours l'air du retour.
    for (let tries = 0; tries < 14 && pool.length; tries++) {
      let i = Math.floor(rng.next() * pool.length);
      if (mastery !== null && rng.chance(A.seekChest)) i = Math.max(0, pool.findIndex((s, k) => s.chest && k >= i % 3));
      const spot = pool[i];
      spot.now ??= contentsOf(spot, level, rng);
      const load = spot.now.reduce((sum, item) => sum + item.weight, 0);
      const reach = Math.max(far, spot.path);
      const extra = (reach - far) * (1 / stats.speed + 1 / rise) + A.hop / stats.speed + A.pick;
      const think = spot.chest ? total * limit * 0.5 * CHALLENGE.airPerSecond : 0;
      const need = extra * pressure + think;
      if (weight + load > stats.capacity || need > air + pockets) continue;
      pool.splice(i, 1);
      far = reach;
      time += extra;
      air -= extra * pressure;
      if (spot.chest) {
        let right = true;
        for (let q = 0; q < total && right; q++) {
          const spent = limit * rng.range(...A.answer);
          time += spent;
          air -= spent * CHALLENGE.airPerSecond;
          right = rng.chance(mastery);
          answered += right;
        }
        if (!right) time += A.readCorrection;
        else chests++;
        if (!right) { [air, pockets] = refill(air, pockets); continue; }
      }
      for (const item of spot.now) {
        found?.add(item.id);
        pearls += reward(item.value, { grade: spot.chest ? grade : null, delta, combo });
        weight += item.weight;
        combo++;
      }
      [air, pockets] = refill(air, pockets);
    }
  }
  const ruined = pearls === 0 || rng.chance(A.ruin.base + A.ruin.perDelta * delta);
  return { pearls: ruined ? 0 : pearls, time, ruined, chests, right: answered };
}

/** Une poche d'air paie ce que la bouteille n'avait plus. */
const refill = (air, pockets) => (air >= 0 ? [air, pockets] : [0, Math.max(0, pockets + air)]);

export function simulate({ dives = 10000, seed = 2026 } = {}) {
  const rows = [];
  for (const level of LEVELS) {
    const stats = kitFor(level);
    for (const grade of GRADE_IDS) {
      for (const mastery of MASTERY) {
        const rng = createRng(seed + level.index * 1000 + GRADE_IDS.indexOf(grade) * 100 + Math.round(mastery * 100));
        let pearls = 0;
        let time = 0;
        let ruined = 0;
        let chests = 0;
        for (let i = 0; i < dives; i++) {
          const dive = simulateDive(level, stats, grade, mastery, rng);
          pearls += dive.pearls;
          time += dive.time;
          ruined += dive.ruined;
          chests += dive.chests;
        }
        rows.push({ biome: level.id, grade, mastery, pearlsPerDive: pearls / dives, perHour: pearls / (time / 3600), ruin: ruined / dives, chests: chests / dives });
      }
    }
  }
  return rows;
}

/** Plongées avant le premier achat, au lagon, sans aucune amélioration. */
export function firstUpgrade({ runs = 10000, seed = 7 } = {}) {
  return GRADE_IDS.flatMap((grade) => MASTERY.map((mastery) => {
    const rng = createRng(seed + GRADE_IDS.indexOf(grade) * 10 + mastery * 100);
    const stats = computeStats({});
    let total = 0;
    let within2 = 0;
    for (let i = 0; i < runs; i++) {
      let gold = 0;
      let n = 0;
      while (gold < COSTS[0] && n < 50) { gold += simulateDive(LEVELS[0], stats, grade, mastery, rng).pearls; n++; }
      total += n;
      within2 += n <= 2;
    }
    return { grade, mastery, dives: total / runs, within2: within2 / runs };
  }));
}

/** Plongées pour ouvrir les cinq biomes et tout acheter, en achetant toujours le moins cher. */
export function career({ mastery, grade, seed = 11 }) {
  const rng = createRng(seed);
  const ids = UPGRADES.map((u) => u.id);
  const owned = Object.fromEntries(ids.map((id) => [id, 0]));
  const banked = LEVELS.map(() => 0);
  const correct = LEVELS.map(() => 0);
  let gold = 0;
  let dives = 0;
  const next = () => ids.filter((id) => owned[id] < COSTS.length).sort((a, b) => owned[a] - owned[b])[0];
  while (next() && dives < 300) {
    let target = 0;
    LEVELS.forEach((level, i) => {
      const open = i === 0 || (banked[i - 1] >= level.unlock.banked && correct[i - 1] >= level.unlock.right);
      if (open && owned.oxygen >= level.recommended.oxygen && owned.fins >= level.recommended.fins) target = i;
    });
    const { pearls, right } = simulateDive(LEVELS[target], computeStats(owned), grade, mastery, rng);
    dives++;
    gold += pearls;
    banked[target] += pearls;
    correct[target] += right;
    for (let id = next(); id && gold >= COSTS[owned[id]]; id = next()) { gold -= COSTS[owned[id]]; owned[id]++; }
  }
  return dives;
}

/** Objets différents au musée après n plongées réparties sur les cinq biomes (élève à 80 %, 5e). */
export function museum({ steps = [25, 100, 300, 1000], seed = 3 } = {}) {
  const rng = createRng(seed);
  const found = new Set();
  const out = [];
  for (let n = 1; n <= steps.at(-1); n++) {
    const level = LEVELS[n % LEVELS.length];
    simulateDive(level, kitFor(level), '5e', 0.8, rng, found);
    if (steps.includes(n)) out.push({ dives: n, items: found.size });
  }
  return out;
}

/** Perles par plongée sans toucher aux coffres, par biome (la classe n'y change rien). */
export function withoutChests({ dives = 10000, seed = 5 } = {}) {
  return LEVELS.map((level) => {
    const rng = createRng(seed + level.index);
    const stats = kitFor(level);
    let pearls = 0;
    for (let i = 0; i < dives; i++) pearls += simulateDive(level, stats, null, null, rng).pearls;
    return { biome: level.id, pearlsPerDive: pearls / dives };
  });
}

/** Écart de gain horaire entre l'élève à 95 % et celui à 60 %, par combinaison. */
export function spread(rows) {
  const of = (biome, grade, mastery) => rows.find((r) => r.biome === biome && r.grade === grade && r.mastery === mastery).perHour;
  return LEVELS.flatMap(({ id }) => GRADE_IDS.map((grade) => ({ biome: id, grade, ratio: of(id, grade, 0.95) / of(id, grade, 0.6) })));
}

/** Matrice de couverture : au moins 30 exercices distincts par biome × classe × thème. */
export async function coverage() {
  const { THEMES, exerciseBank } = await import('../../src/data/questions/index.js');
  const missing = [];
  let cells = 0;
  for (const { id: biome } of LEVELS) {
    for (const grade of GRADE_IDS) {
      for (const { id: theme } of THEMES[grade]) {
        cells++;
        const distinct = new Set(exerciseBank({ grade, theme, biome, count: 30 }).map((e) => e.statement)).size;
        if (distinct < 30) missing.push({ biome, grade, theme, distinct });
      }
    }
  }
  return { cells, missing };
}

const average = (n, fn) => Math.round(Array.from({ length: n }, (_, i) => fn(i + 1)).reduce((a, b) => a + b, 0) / n);

async function main() {
  const arg = process.argv.indexOf('--dives');
  const dives = arg > 0 ? Number(process.argv[arg + 1]) : 10000;
  const rows = simulate({ dives });
  const first = firstUpgrade({ runs: dives });
  const gaps = spread(rows);
  const o2 = LEVELS.map((level) => ({ biome: level.id, exercices: exerciseAir(level), ...checkO2Budget(level) }));
  const matrix = await coverage();
  if (process.argv.includes('--json')) { console.log(JSON.stringify({ rows, first, gaps, o2, matrix }, null, 2)); return; }

  const pct = (v) => `${(v * 100).toFixed(0)} %`;
  const verdict = (ok) => (ok ? 'OK' : 'À REVOIR');
  const table = (head, lines) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...lines.map((l) => `| ${l.join(' | ')} |`)].join('\n');
  const worstFirst = Math.max(...first.map((f) => f.dives));
  const worstGap = Math.max(...gaps.map((g) => g.ratio));
  console.log(`# Rapport d'équilibrage\n\nProduit par \`node tools/balance/simulate.mjs\` : ${dives} plongées par combinaison, multiplicateur maximal ${MAX_MULTIPLIER.toFixed(2)}.\nModèle statistique : voir les hypothèses en tête du script.\n`);
  console.log(`## 1. Plongées avant le premier achat (${COSTS[0]} perles) : ${verdict(worstFirst <= 2)}\n`);
  console.log(table(['Classe', ...MASTERY.map((m) => `Élève à ${pct(m)}`)], GRADE_IDS.map((g) => [g, ...MASTERY.map((m) => {
    const f = first.find((x) => x.grade === g && x.mastery === m);
    return `${f.dives.toFixed(2)} (${pct(f.within2)} en 2 plongées)`;
  })])));
  console.log(`\n## 2. Perles par heure, et écart entre 95 % et 60 % : ${verdict(worstGap <= 1.5)}\n`);
  console.log(table(['Biome', 'Classe', ...MASTERY.map(pct), 'Écart'], gaps.map(({ biome, grade, ratio }) =>
    [biome, grade, ...MASTERY.map((m) => Math.round(rows.find((r) => r.biome === biome && r.grade === grade && r.mastery === m).perHour)), `+${pct(ratio - 1)}`])));
  const skip = withoutChests({ dives });
  console.log('\nPerles par plongée, en 5e, selon qu\'on ouvre ou non les coffres :\n');
  console.log(table(['Biome', 'Sans coffre', ...MASTERY.map(pct)], skip.map(({ biome, pearlsPerDive }) =>
    [biome, Math.round(pearlsPerDive), ...MASTERY.map((m) => Math.round(rows.find((r) => r.biome === biome && r.grade === '5e' && r.mastery === m).pearlsPerDive))])));
  console.log(`\nMusée, sur ${Object.keys(ITEMS).length} objets : ${museum().map((m) => `${m.items} après ${m.dives} plongées`).join(', ')}.`);
  console.log(`\nPour tout débloquer et tout acheter, en 5e : ${MASTERY.map((m) => `${average(20, (i) => career({ mastery: m, grade: '5e', seed: i }))} plongées à ${pct(m)}`).join(', ')}.`);
  console.log('\n## 3. Taux de ruine (plongée sans aucun butin)\n');
  console.log(table(['Biome', ...MASTERY.map(pct)], LEVELS.map(({ id }) => [id, ...MASTERY.map((m) => {
    const list = rows.filter((r) => r.biome === id && r.mastery === m);
    return pct(list.reduce((s, r) => s + r.ruin, 0) / list.length);
  })])));
  console.log(`\n## 4. Budget d'O2, exercices compris : ${verdict(o2.every((b) => b.ratio < 0.75))}\n`);
  console.log(table(['Biome', 'Exercices (s d’air)', 'Requis (s)', 'Disponible (s)', 'Ratio'], o2.map((b) => [b.biome, b.exercices.toFixed(1), b.required.toFixed(1), b.available.toFixed(1), b.ratio.toFixed(3)])));
  console.log(`\n## 5. Matrice de couverture : ${verdict(!matrix.missing.length)}\n\n${matrix.cells} cases biome × classe × thème, ${matrix.missing.length} sous 30 exercices distincts.`);
  for (const m of matrix.missing) console.log(`- ${m.biome}, ${m.grade}, ${m.theme} : ${m.distinct}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
