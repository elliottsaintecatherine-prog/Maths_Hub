/** Contrôle des données : schéma, géométrie, accessibilité, budget d'O2 et économie. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BASE_STATS, BOAT_ZONE, PHYSICS, PX_PER_M, SCORE_PER_METRE, challengeRules } from '../src/core/config.js';
import { MAX_MULTIPLIER, M_BIOME, M_GRADE, createWallet, moneyCombo, reward } from '../src/core/currency.js';
import { MASTERY, career, firstUpgrade, simulate, spread } from '../tools/balance/simulate.mjs';
import { LOOT } from '../src/render/theme.js';
import { FINDS, FIND_RARITIES, ODDS, ODDS_TOTAL, drawFind, oddsOf } from '../src/data/finds.js';
import { ITEMS, ITEM_ORDER, getItem } from '../src/data/items.js';
import { GEARS, UPGRADES, computeStats } from '../src/data/upgrades.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { LEVELS, ROUTES, checkO2Budget, getLevel } from '../src/data/levels.js';
import { clearPath, clearance, survey } from '../src/data/levels/survey.js';

const IDS = ['lagon', 'kelp', 'epaves', 'fosse', 'faille'];
const SOLIDS = ['rock', 'coral', 'hull', 'basalt', 'ground'];
const DECOR = ['coral_fan', 'coral_tube', 'coral_brain', 'anemone', 'sponge', 'shell', 'starfish', 'boulder', 'wreck_mast', 'wreck_rib',
  'wreck_wheel', 'wreck_barrel', 'cannon', 'anchor', 'glow_plant', 'glow_shroom', 'bone', 'chimney', 'crystal', 'lava_crack'];
const LISTS = ['solids', 'airPockets', 'currents', 'clams', 'pearls', 'chests', 'kelp', 'mines', 'vents', 'creatures', 'signs', 'decor'];
/** Encombrement réel des créatures en patrouille (rayons du moteur, marge comprise). */
const BODY = { jellyfish: 26, moray: 16, shark: 60, anglerfish: 46, leviathan: 110 };
const MINE_RADIUS = 30;
/** Portées de ramassage du moteur, plongeur de base : palourde, perle libre, coffre. */
const GRAB = { clam: 30, pearl: 30, chest: 40 };

const isNumber = (...values) => values.every((v) => typeof v === 'number' && Number.isFinite(v));

/** Tout le butin d'un niveau, avec le point que le plongeur doit approcher. */
function lootOf(level) {
  return [
    ...level.clams.map((c) => ({ tag: 'palourde', x: c.x, y: c.y - 16, within: GRAB.clam, items: [c.itemId] })),
    ...level.pearls.map((p) => ({ tag: 'perle', x: p.x, y: p.y, within: GRAB.pearl, items: [p.itemId] })),
    ...level.chests.map((c) => ({ tag: 'coffre', x: c.x, y: c.y - 20, within: GRAB.chest, items: c.loot })),
    { tag: 'relique', x: level.relic.x, y: level.relic.y, within: GRAB.pearl, items: [level.relic.itemId] }
  ];
}

const surveys = new Map(LEVELS.map((level) => [level.id, survey(level, { cell: 12, radius: 17 })]));
const routes = new Map(LEVELS.map((level) => [level.id,
  lootOf(level).map((loot) => ({ ...loot, path: surveys.get(level.id).reach(loot.x, loot.y, loot.within) }))]));

/** Secondes d'O2 pour un aller-retour filet plein vers un point, à la pression du fond du niveau. */
function roundTrip(level, stats, path, harvest = 0) {
  const extra = (level.pressure - 1) * (1 - stats.pressureResist);
  return (path / stats.speed + harvest + path / (stats.speed * (1 - PHYSICS.weightPenaltyMax))) * (1 + extra);
}

/* ------------------------------------------------------------------ Objets et améliorations */

test('objets : schéma, ordre et reliques', () => {
  assert.deepEqual([...ITEM_ORDER].sort(), Object.keys(ITEMS).sort());
  for (const [id, item] of Object.entries(ITEMS)) {
    assert.equal(item.id, id);
    assert.ok(item.name && item.description.length > 20, id);
    assert.ok(LOOT[item.rarity], `${id} : rareté`);
    assert.ok(Number.isInteger(item.value) && item.value > 0 && Number.isInteger(item.weight) && (item.weight > 0 || item.rarity === 'ultra'), id);
    assert.match(item.tint, /^#[0-9a-f]{6}$/);
  }
  for (const id of ['pearl_white', 'pearl_blue', 'pearl_gold', 'pearl_black', 'pearl_mythic']) assert.ok(ITEMS[id]);
  const treasures = ITEM_ORDER.filter((id) => id.startsWith('treasure_'));
  assert.ok(treasures.length >= 3 && treasures.length <= 5);
  assert.ok(ITEM_ORDER.length >= 101, 'plus d’une centaine d’objets');
  for (const biome of IDS) assert.equal(getItem(`relic_${biome}`).biome, biome);
  assert.equal(new Set(Object.values(ITEMS).map((i) => i.name)).size, ITEM_ORDER.length);
  assert.throws(() => getItem('inconnu'));
  assert.throws(() => getItem('toString'));
});

test('trouvailles : 21 par biome, une seule ultra-rare, à 1 chance sur 100 000 exactement', () => {
  assert.equal(FINDS.length, 105);
  assert.equal(Object.values(ODDS).reduce((a, b) => a + b, 0), ODDS_TOTAL);
  for (const biome of IDS) {
    const mine = FINDS.filter((f) => f.biome === biome);
    assert.equal(mine.length, 21);
    for (const rarity of FIND_RARITIES) assert.ok(mine.some((f) => f.rarity === rarity), `${biome} ${rarity}`);
    const ultra = mine.filter((f) => f.rarity === 'ultra');
    assert.deepEqual([ultra.length, oddsOf(ultra[0]), ultra[0].weight], [1, 100000, 0]);
    assert.ok(mine.reduce((sum, f) => sum + ODDS_TOTAL / oddsOf(f), 0) > 0.999 * ODDS_TOTAL);
  }
  // Chaque billet, une fois : la répartition est exacte, pas seulement en moyenne.
  const seen = {};
  for (let ticket = 0; ticket < ODDS_TOTAL; ticket++) {
    const id = drawFind('fosse', { next: () => (ticket + 0.5) / ODDS_TOTAL, pick: (list) => list[0] });
    assert.ok(id.startsWith('find_fosse_'));
    seen[getItem(id).rarity] = (seen[getItem(id).rarity] ?? 0) + 1;
  }
  assert.deepEqual(seen, { ...ODDS });
  assert.equal(new Set(FINDS.map((f) => f.description)).size, 105);
});

test('trouvailles : un dessin par objet', () => {
  for (const biome of IDS) {
    const source = readFileSync(new URL(`../src/render/draw/finds/${biome}.js`, import.meta.url), 'utf8');
    const drawn = [...source.matchAll(/^  (\w+)\(g\) \{/gm)].map((m) => `find_${biome}_${m[1]}`).sort();
    assert.deepEqual(drawn, FINDS.filter((f) => f.biome === biome).map((f) => f.id).sort());
  }
});

test('améliorations : six lignes de cinq niveaux, coûts et effets progressifs', () => {
  assert.deepEqual(UPGRADES.map((u) => u.id), ['oxygen', 'fins', 'lamp', 'suit', 'gear', 'net']);
  for (const { id, name, description, levels } of UPGRADES) {
    assert.ok(name && description);
    assert.equal(levels.length, 5);
    let before = { ...BASE_STATS };
    levels.forEach((level, i) => {
      assert.ok(Number.isInteger(level.cost) && level.cost > (levels[i - 1]?.cost ?? 0), `${id} ${i + 1} : coût`);
      assert.ok(level.label.length <= 30, `${id} ${i + 1} : libellé court`);
      const after = computeStats({ [id]: i + 1 });
      assert.ok(Object.keys(level.effects).length > 0);
      for (const key of Object.keys(level.effects)) assert.ok(key in BASE_STATS, key);
      const better = Object.keys(level.effects).filter((key) => (key === 'gearCooldown' ? after[key] < before[key] : after[key] > before[key]));
      assert.ok(better.length > 0, `${id} ${i + 1} : effet perceptible`);
      before = after;
    });
  }
  assert.deepEqual(computeStats(undefined), { ...BASE_STATS });
  assert.deepEqual(computeStats({ oxygen: 99, fins: -3, lamp: 'x' }).o2Max, UPGRADES[0].levels[4].effects.o2Max);
  for (const [id, gear] of Object.entries(GEARS)) assert.ok(gear.id === id && gear.name && gear.description);
  assert.deepEqual(Object.keys(GEARS), ['harpoon', 'decoy']);
});

/* ------------------------------------------------------------------ Niveaux : schéma et géométrie */

test('niveaux : ordre, identifiants, déblocage', () => {
  assert.deepEqual(LEVELS.map((l) => l.id), IDS);
  assert.throws(() => getLevel('inconnu'));
  LEVELS.forEach((level, i) => {
    assert.equal(level.index, i);
    assert.equal(getLevel(level.id), level);
    assert.equal(level.unlock.level, i === 0 ? null : IDS[i - 1]);
    if (i > 0) {
      assert.ok(level.unlock.banked > LEVELS[i - 1].unlock.banked);
      assert.ok(level.world.depth > LEVELS[i - 1].world.depth && level.pressure > LEVELS[i - 1].pressure);
    }
  });
  const stars = LEVELS.flatMap((l) => l.stars.map((s) => s.id));
  assert.equal(new Set(stars).size, 15);
});

for (const level of LEVELS) {
  const { solids, world } = level;
  const gap = (x, y) => clearance(solids, x, y);

  test(`${level.id} : schéma complet`, () => {
    assert.ok(level.name && level.tagline);
    assert.ok(isNumber(world.width, world.depth, level.boat.x, ...level.spawn, level.pressure));
    assert.ok(isNumber(level.darkness.start, level.darkness.full, level.darkness.max) && level.darkness.max <= 1 && level.darkness.start < level.darkness.full);
    assert.ok(level.recommended.oxygen <= 5 && level.recommended.fins <= 5);
    for (const key of LISTS) assert.ok(Array.isArray(level[key]), key);
    assert.ok(Object.isFrozen(level) && Object.isFrozen(level.clams));
    assert.equal(level.stars.length, 3);
    assert.equal(new Set(level.stars.map((s) => s.type)).size, 3, 'trois types d’étoiles');
    for (const star of level.stars) {
      assert.ok(['score', 'relic', 'items', 'noHit', 'combo'].includes(star.type) && star.label && star.value > 0);
      if (star.type === 'noHit') assert.ok(star.value >= 6 && star.label.includes(`${star.value} objets`), 'sans coup : minimum d’objets annoncé');
    }
    const inWorld = (x, y) => isNumber(x, y) && x >= 0 && x <= world.width && y >= 0 && y <= world.depth;
    for (const key of LISTS.filter((k) => k !== 'solids')) {
      for (const entry of level[key]) assert.ok(inWorld(entry.x, entry.y), `${key} hors du monde : ${entry.x}, ${entry.y}`);
    }
    for (const c of level.clams) {
      assert.ok(isNumber(c.period, c.open, c.warn, c.phase) && c.warn < c.open && c.open < c.period);
      assert.equal(getItem(c.itemId).rarity, c.rarity);
    }
    for (const p of level.pearls) getItem(p.itemId);
    for (const c of level.chests) { assert.ok(c.hold > 0 && c.loot.length > 0); c.loot.forEach(getItem); }
    assert.equal(level.relic.itemId, `relic_${level.id}`);
    for (const c of level.currents) assert.ok(isNumber(c.w, c.h, c.fx, c.fy, c.period, c.active, c.phase) && c.active <= c.period);
    for (const v of level.vents) assert.ok(isNumber(v.w, v.h, v.period, v.warn, v.active, v.phase, v.push) && v.warn + v.active < v.period);
    for (const a of level.airPockets) assert.ok(a.r > 20 && a.air > 0);
    for (const c of level.creatures) assert.ok(c.kind in BODY && c.path.length >= 2 && c.speed > 0 && isNumber(c.sight));
    for (const d of level.decor) assert.ok(DECOR.includes(d.kind) && d.scale > 0 && typeof d.flip === 'boolean' && ['back', 'front'].includes(d.layer), d.kind);
    for (const s of level.signs) for (const [, key] of s.text.matchAll(/\{(\w+)\}/g)) assert.ok(['move', 'dash', 'act', 'drop'].includes(key));
    assert.ok(level.decor.length >= 55, 'décor abondant');
  });

  test(`${level.id} : polygones simples, monde fermé`, () => {
    const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (const { kind, points } of solids) {
      assert.ok(SOLIDS.includes(kind));
      assert.ok(points.length >= 6 && (kind === 'ground' || points.length <= 25), `${kind} : ${points.length} points`);
      const n = points.length;
      for (let i = 0; i < n; i++) {
        assert.ok(isNumber(...points[i]));
        assert.notDeepEqual(points[i], points[(i + 1) % n], 'point doublé');
        for (let j = i + 2; j < n; j++) {
          if (i === 0 && j === n - 1) continue;
          const [a, b, c, d] = [points[i], points[i + 1], points[j], points[(j + 1) % n]];
          const apart = [0, 1].some((k) => Math.max(a[k], b[k]) < Math.min(c[k], d[k]) || Math.max(c[k], d[k]) < Math.min(a[k], b[k]));
          const crossing = !apart && cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0;
          assert.ok(!crossing, `${kind} se recoupe près de ${a}`);
        }
      }
    }
    assert.ok(solids.some((s) => s.kind === 'ground'));
    for (let x = 0; x <= world.width; x += 20) assert.equal(gap(x, world.depth), 0, `fond ouvert en x = ${x}`);
    for (let y = -10; y <= world.depth; y += 20) assert.ok(gap(1, y) === 0 && gap(world.width - 1, y) === 0, `mur ouvert en y = ${y}`);
  });

  test(`${level.id} : rien dans un solide, tout posé sur une surface`, () => {
    const [sx, sy] = level.spawn;
    assert.ok(gap(sx, sy) >= 60);
    assert.ok(Math.abs(sx - level.boat.x) < BOAT_ZONE.halfWidth && sy < BOAT_ZONE.depth);
    for (const p of level.pearls) assert.ok(gap(p.x, p.y) >= 11, `perle ${p.x}, ${p.y}`);
    assert.ok(gap(level.relic.x, level.relic.y) >= 11, 'relique');
    for (const a of level.airPockets) {
      assert.ok(gap(a.x, a.y) >= a.r, `poche d’air ${a.x}, ${a.y}`);
      assert.ok(a.y > 200, `poche d’air ${a.x}, ${a.y} trop près de la surface`);
    }
    for (const m of level.mines) {
      assert.ok(gap(m.x, m.y) >= MINE_RADIUS, `mine ${m.x}, ${m.y}`);
      assert.ok(gap(m.x, m.y + m.chain) <= 2, 'chaîne ancrée');
    }
    for (const s of level.signs) assert.ok(gap(s.x, s.y) >= 20, `ardoise ${s.x}, ${s.y}`);
    for (const c of level.clams) {
      assert.ok(gap(c.x, c.y) <= 2, `palourde ${c.x}, ${c.y} en l’air`);
      assert.ok(gap(c.x, c.y - 34) >= 16, `palourde ${c.x}, ${c.y} coincée`);
    }
    for (const c of level.chests) {
      assert.ok(gap(c.x, c.y) <= 2, `coffre ${c.x}, ${c.y} en l’air`);
      assert.ok(gap(c.x, c.y - 34) >= 16, `coffre ${c.x}, ${c.y} coincé`);
    }
    for (const v of level.vents) {
      assert.ok(gap(v.x, v.y) <= 2, `cheminée ${v.x}`);
      assert.ok(clearPath(solids, [v.x, v.y - 40], [v.x, v.y - v.h], v.w * 0.4), `jet ${v.x}, ${v.y} traverse la roche`);
    }
    for (const d of level.decor) assert.ok(gap(d.x, d.y) <= 5, `décor ${d.kind} ${d.x}, ${d.y}`);
    for (const v of level.vents) for (const d of level.decor) assert.ok(Math.hypot(d.x - v.x, d.y - v.y) > v.w * 0.6, `décor sur la cheminée ${v.x}, ${v.y}`);
    for (const k of level.kelp) assert.ok(gap(k.x, k.y) <= 6 && gap(k.x, k.y - k.h) > 0 && k.y - k.h >= 0, `kelp ${k.x}`);
    const treasures = [...level.clams, ...level.chests, level.relic, ...level.eventSpots.goldenChest.map(([x, y]) => ({ x, y }))];
    treasures.forEach((a, i) => treasures.slice(i + 1).forEach((b) =>
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 60, `butin superposé en ${a.x}, ${a.y}`)));
  });

  test(`${level.id} : ardoises et relique lisibles`, () => {
    const near = (a, b, w, h) => Math.abs(a.x - b.x) < w && Math.abs(a.y - b.y) < h;
    const loot = lootOf(level);
    level.signs.forEach((sign, i) => {
      const name = `ardoise ${sign.x}, ${sign.y}`;
      for (const other of level.signs.slice(i + 1)) assert.ok(!near(sign, other, 240, 135), `${name} touche ${other.x}, ${other.y}`);
      for (const l of loot) assert.ok(!near(sign, l, 240, 135), `${name} : ${l.tag} ${l.x}, ${l.y}`);
      // Panneau, flotteur et lest compris : demi-largeur 125, de -90 à +75.
      for (let dx = -125; dx <= 125; dx += 25) for (let dy = -90; dy <= 75; dy += 15) assert.ok(gap(sign.x + dx, sign.y + dy) > 0, `${name} dans la roche`);
      for (const { kind, path } of level.creatures) {
        for (let k = 0; k < (path.length > 2 ? path.length : 1); k++) {
          const [a, b] = [path[k], path[(k + 1) % path.length]];
          for (let t = 0; t <= 1; t += 0.05) {
            const spot = { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t };
            assert.ok(!near(sign, spot, 125 + Math.min(40, BODY[kind]), 75 + Math.min(40, BODY[kind])), `${name} masquée par ${kind}`);
          }
        }
      }
    });
    for (const k of level.kelp) {
      const covers = Math.abs(k.x - level.relic.x) < 70 && k.y - k.h < level.relic.y + 30 && k.y > level.relic.y - 30;
      assert.ok(!covers, `kelp ${k.x} devant la relique`);
      for (const sign of level.signs) assert.ok(Math.abs(k.x - sign.x) > 125 || k.y - k.h > sign.y + 40, `kelp ${k.x} devant l’ardoise ${sign.x}`);
    }
  });

  test(`${level.id} : patrouilles et lieux d’événements dégagés`, () => {
    for (const { kind, x, y, path } of level.creatures) {
      assert.deepEqual([x, y], path[0]);
      const legs = path.length > 2 ? path.length : 1;
      for (let i = 0; i < legs; i++) {
        const [a, b] = [path[i], path[(i + 1) % path.length]];
        assert.ok(clearPath(solids, a, b, BODY[kind]), `${kind} : ${a} vers ${b}`);
      }
      assert.ok(Math.hypot(x - level.spawn[0], y - level.spawn[1]) > 260, `${kind} trop près du départ`);
    }
    const sv = surveys.get(level.id);
    for (const type of ['goldfish', 'updraft', 'goldenChest']) {
      const spots = level.eventSpots[type];
      assert.ok(spots.length >= 2, type);
      for (const [x, y] of spots) {
        const lift = type === 'goldenChest' ? 34 : 0;
        assert.ok(gap(x, y - lift) >= (lift ? 16 : 40), `${type} ${x}, ${y}`);
        assert.ok(sv.reach(x, y - lift, 40) < Infinity, `${type} ${x}, ${y} hors d’atteinte`);
      }
    }
  });

  test(`${level.id} : tout est atteignable, passages d’au moins 80 px`, () => {
    for (const loot of routes.get(level.id)) assert.ok(loot.path < Infinity, `${loot.tag} ${loot.x}, ${loot.y}`);
    const sv = surveys.get(level.id);
    for (const a of level.airPockets) assert.ok(sv.reach(a.x, a.y, a.r) < Infinity, `poche d’air ${a.x}, ${a.y}`);
    // Un chemin est réversible : atteindre un point depuis le bateau garantit le retour. Reste à exclure les poches isolées.
    const islands = sv.free.reduce((sum, free, i) => sum + (free && sv.dist[i] === Infinity ? 1 : 0), 0);
    assert.ok(islands < 20, `${islands} cases libres isolées`);
    // Même exploration avec un cercle de 80 px de diamètre.
    const wide = survey(level, { cell: 14, radius: 40 });
    for (const loot of lootOf(level)) assert.ok(wide.reach(loot.x, loot.y, 80) < Infinity, `accès étroit : ${loot.tag} ${loot.x}, ${loot.y}`);
  });

  test(`${level.id} : budget d’O2`, () => {
    const measured = Math.max(...routes.get(level.id).map((loot) => loot.path)) / world.depth;
    const { detour, harvest } = ROUTES[level.id];
    assert.ok(detour >= measured - 0.005, `détour mesuré ${measured.toFixed(3)}, déclaré ${detour}`);
    assert.ok(harvest >= 3 && harvest <= 10);
    const { required, available, ratio } = checkO2Budget(level);
    assert.ok(ratio > 0.5 && ratio < 0.75, `ratio ${ratio.toFixed(3)}`);
    assert.equal(ratio, required / available);
    const source = readFileSync(new URL(`../src/data/levels/${level.id}.js`, import.meta.url), 'utf8');
    assert.ok(source.includes(`Ratio ${ratio.toFixed(3).replace('.', ',')} < 0,75`), 'commentaire chiffré à jour');
  });

  // Le lagon reste ouvert à tout moment : il suffit qu'il soit rentable sans rien pour ne jamais bloquer.
  test(`${level.id} : assez de prises d'une seule bouffée, poches d'air non comptées`, () => {
    const stats = computeStats(level.recommended);
    const easy = routes.get(level.id).filter((loot) => roundTrip(level, stats, loot.path, 3) < stats.o2Max * 0.85);
    assert.ok(easy.length >= 8, `${easy.length} prises accessibles`);
  });
}

/* ------------------------------------------------------------------ Économie */

test('monnaie : multiplicateurs de l’addendum, plafond jamais dépassé', () => {
  assert.deepEqual(Object.values(M_GRADE), [1, 1.1, 1.2, 1.3]);
  assert.deepEqual([...M_BIOME], [1, 1.15, 1.3, 1.5, 1.7]);
  assert.deepEqual([0, 3, 4, 8, 19, 20, 99].map(moneyCombo).map((v) => +v.toFixed(1)), [1, 1, 1.1, 1.2, 1.4, 1.5, 1.5]);
  assert.ok(MAX_MULTIPLIER > 3.3 && MAX_MULTIPLIER < 3.32);
  for (const grade of Object.keys(M_GRADE)) {
    for (let delta = 1; delta <= 5; delta++) for (let combo = 0; combo < 60; combo++) assert.ok(reward(1000, { grade, delta, combo }) <= 1000 * MAX_MULTIPLIER + 0.5);
  }
  assert.equal(reward(100, { grade: '4e', delta: 3, combo: 4 }), Math.round(100 * 1.2 * 1.3 * 1.1));
});

test('monnaie : portefeuille propre ou partagé avec le hub', () => {
  const save = { gold: 100 };
  const own = createWallet({ getSave: () => save });
  assert.equal(own.debit(120), false);
  assert.equal(own.debit(40), true);
  own.credit(15);
  assert.equal(own.balance, 75);
  assert.equal(save.gold, 75);
  const store = new Map([['scolaris_balance', '500']]);
  const backend = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const shared = createWallet({ getSave: () => save, shared: true, backend });
  assert.equal(shared.balance, 500);
  shared.credit(20);
  assert.equal(shared.debit(120), true);
  assert.equal(store.get('scolaris_balance'), '400');
  assert.equal(save.gold, 75, 'le portefeuille propre ne bouge pas');
});

test('coffres : δ exercices, 60 − 6 × (δ − 1) secondes chacun', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((d) => challengeRules(d)), [[1, 60], [2, 54], [3, 48], [4, 42], [5, 36]].map(([total, limit]) => ({ total, limit })));
  for (const level of LEVELS) assert.ok(level.chests.length >= 4, level.id);
});

test('économie : premier achat en deux plongées, écart de gain borné entre élèves', () => {
  for (const { grade, mastery, dives, within2 } of firstUpgrade({ runs: 400 })) assert.ok(dives <= 2 && within2 > 0.9, `${grade} ${mastery} : ${dives}`);
  const gaps = spread(simulate({ dives: 1000 }));
  for (const { biome, grade, ratio } of gaps) assert.ok(ratio <= 1.5, `${biome} ${grade} : ${ratio.toFixed(2)}`);
  // Bien répondre doit aussi se sentir : sinon personne n'ouvrirait les coffres.
  assert.ok(gaps.reduce((sum, g) => sum + g.ratio, 0) / gaps.length > 1.12);
});

test('économie : tout le jeu en 20 à 60 plongées', () => {
  for (const mastery of MASTERY) for (const grade of ['6e', '3e']) {
    const dives = career({ mastery, grade });
    assert.ok(dives >= 20 && dives <= 60, `${grade} à ${mastery} : ${dives}`);
  }
});

test('économie : l’équipement conseillé est toujours payable avec les perles exigées par les déblocages', () => {
  let earned = 0;
  LEVELS.forEach((level) => {
    earned += level.unlock.banked;
    const price = ['oxygen', 'fins'].reduce((sum, id) =>
      sum + UPGRADES.find((u) => u.id === id).levels.slice(0, level.recommended[id]).reduce((s, l) => s + l.cost, 0), 0);
    assert.ok(price <= earned, `${level.id} : ${price} > ${earned}`);
  });
});

/** Score d'un filet rempli au mieux, sans événement : S = Σ (valeur × combo) + 10 × profondeur. */
function bestScore(level, stats) {
  let weight = 0;
  const net = [];
  const all = lootOf(level).flatMap((l) => l.items).map((id) => ITEMS[id]).sort((a, b) => b.value / b.weight - a.value / a.weight);
  for (const item of all) if (weight + item.weight <= stats.capacity) { weight += item.weight; net.push(item.value); }
  return net.sort((a, b) => a - b).reduce((sum, v, i) => sum + v * Math.min(5, 1 + Math.floor(i / 3)), 0) + SCORE_PER_METRE * level.world.depth / PX_PER_M;
}

test('score : jamais au-dessus du plafond commun du hub', () => {
  for (const level of LEVELS) assert.ok(bestScore(level, computeStats({ net: 5 })) <= 15600, `${level.id} : ${bestScore(level, computeStats({ net: 5 }))}`);
});

test('étoiles : faisables avec l’équipement du moment', () => {
  for (const level of LEVELS) {
    const kit = Math.min(5, level.index + 1);
    const stats = computeStats({ oxygen: kit, fins: kit, net: kit, suit: kit });
    for (const { type, value } of level.stars) {
      if (type === 'score') assert.ok(bestScore(level, stats) * 0.7 >= value, `${level.id} : score ${value} pour ${bestScore(level, stats)}`);
      if (type === 'items') {
        const weights = lootOf(level).flatMap((l) => l.items).map((id) => ITEMS[id].weight).sort((a, b) => a - b).slice(0, value);
        assert.ok(weights.length === value && weights.reduce((a, b) => a + b, 0) <= stats.capacity, `${level.id} : ${value} objets`);
      }
    }
  }
});

test('butin : plus riche en profondeur', () => {
  for (const level of LEVELS) {
    const mean = (list) => list.reduce((sum, l) => sum + l.value, 0) / list.length;
    const all = lootOf(level).map((l) => ({ y: l.y, value: l.items.reduce((s, id) => s + ITEMS[id].value, 0) }));
    assert.ok(mean(all.filter((l) => l.y > level.world.depth / 2)) > 1.4 * mean(all.filter((l) => l.y <= level.world.depth / 2)), level.id);
  }
});

/* ------------------------------------------------------------------ Succès et textes */

test('succès : ids uniques, tests purs qui tolèrent les champs absents', () => {
  assert.ok(ACHIEVEMENTS.length >= 14 && ACHIEVEMENTS.length <= 24);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  const thin = [[{}, null], [undefined, undefined], [{ stats: null, levels: { lagon: null }, collection: null, upgrades: null }, {}],
    [{ stats: {}, levels: {}, collection: {}, upgrades: {} }, { outcome: 'banked', items: [null], tally: null }]];
  for (const { id, name, description, test: check } of ACHIEVEMENTS) {
    assert.ok(name && description);
    for (const [save, result] of thin.slice(0, 3)) assert.equal(check(save, result), false, id);
    assert.equal(typeof check(...thin[3]), 'boolean', id);
  }
  const everything = {
    stats: { banked: 99, lost: 9, clams: 999, chests: 99, right: 999, bestCombo: 5, nearMisses: 99, stuns: 99, maxDepth: 4600, goldEarned: 1e6 },
    collection: Object.fromEntries(ITEM_ORDER.map((id) => [id, 1])),
    upgrades: Object.fromEntries(UPGRADES.map((u) => [u.id, 5])),
    levels: Object.fromEntries(LEVELS.map((l) => [l.id, { stars: l.stars.map((s) => s.id) }]))
  };
  const items = Array.from({ length: 9 }, () => ({ itemId: 'treasure_coins', weight: 3 }));
  const result = { outcome: 'banked', answers: Array.from({ length: 5 }, () => ({ theme: 'angles', correct: true })), items, tally: { hits: 0, ballast: 1 }, bestCombo: 5, maxDepth: 4600 };
  const lost = { ...result, outcome: 'drowned' };
  const frozen = JSON.stringify([everything, result]);
  for (const { id, test: check } of ACHIEVEMENTS) assert.equal(check(everything, id === 'sea_takes' ? lost : result), true, id);
  assert.equal(JSON.stringify([everything, result]), frozen, 'aucune mutation');
});

test('succès : un filet vide ne compte ni comme un butin ni comme une perte', () => {
  const check = (id, ...args) => ACHIEVEMENTS.find((a) => a.id === id).test(...args);
  const save = { stats: { dives: 3, banked: 2, lost: 1 } };
  const pearl = [{ itemId: 'pearl_white', weight: 1 }];
  for (const outcome of ['banked', 'drowned', 'killed', 'abandoned']) {
    assert.equal(check('first_haul', save, { outcome, items: [] }), false);
    assert.equal(check('sea_takes', save, { outcome, items: [] }), false);
    assert.equal(check('first_haul', save, { outcome, items: pearl }), outcome === 'banked');
    assert.equal(check('sea_takes', save, { outcome, items: pearl }), outcome === 'drowned' || outcome === 'killed');
  }
  assert.equal(check('first_haul', save, null) || check('sea_takes', save, null), false);
});

test('textes : typographie française, sans tiret cadratin', () => {
  const texts = [
    ...Object.values(ITEMS).flatMap((i) => [i.name, i.description]), ...ACHIEVEMENTS.flatMap((a) => [a.name, a.description]),
    ...UPGRADES.flatMap((u) => [u.name, u.description, ...u.levels.map((l) => l.label)]), ...Object.values(GEARS).flatMap((g) => [g.name, g.description]),
    ...LEVELS.flatMap((l) => [l.name, l.tagline, ...l.stars.map((s) => s.label), ...l.signs.map((s) => s.text)])
  ];
  for (const text of texts) {
    assert.doesNotMatch(text, /[—–'"]/, text);
    assert.doesNotMatch(text, /\S[?!;:»]/u, text);
    assert.doesNotMatch(text, / {2}/, text);
    assert.doesNotMatch(text, /\bx\d/, `« × » attendu : ${text}`);
    assert.doesNotMatch(text, /\b(vous|votre|vos)\b|(?<!\p{L})(?!nez|assez|chez)\p{L}+ez\b/iu, `tutoiement attendu : ${text}`);
  }
});
