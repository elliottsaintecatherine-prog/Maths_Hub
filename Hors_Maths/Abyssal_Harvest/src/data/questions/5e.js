/** Gabarits de 5e. Même format que 6e.js. */
import { MINUS, angle, clean, de, fr, frac, gcd, lin, n, num, plus, qte, rat, shuffle } from './outils.js';
import { demande, situation } from './6e.js';

const cm = (x) => qte(x, 'cm');
const metres = (x) => qte(x, 'm');
const degres = (x) => qte(x, '°');
const lettre = (r) => `$${r.pick(['x', 'a', 'n', 'y'])}$`;
/** Point du plan : « (−2 ; 3) ». */
const point = (x, y) => ({ t: `(${num(x)} ; ${num(y)})`, v: `${x};${y}` });

export const CINQUIEME = {
  fractions_decimaux: {
    name: 'Fractions et décimaux',
    templates: {
      frac_somme_multiple(r) {
        const [d, k] = [r.int(2, 7), r.int(2, 4)];
        const [a, b] = [r.int(1, d - 1), r.int(1, d * k - 1)];
        const somme = r.chance(0.6);
        const D = d * k;
        const good = somme ? a * k + b : a * k - b;
        if (D > 20 || gcd(a, d) > 1 || gcd(b, D) > 1 || good <= 0 || gcd(good, D) > 1) return null;
        const op = somme ? '+' : MINUS;
        return {
          params: { a, d, b, D, op },
          statement: `Calcule ${frac(a, d)} ${op} ${frac(b, D)}.`,
          good: rat(good, D),
          wrong: [
            ...(somme ? [[fr(a + b, d + D), 'Tu as additionné les numérateurs entre eux et les dénominateurs entre eux. Il faut un dénominateur commun.']] : []),
            [somme || a > b ? fr(somme ? a + b : a - b, D) : fr(a * k + b, D), somme || a > b ? `Tu as changé le dénominateur ${d} en ${D} sans multiplier le numérateur ${a} par ${k}.` : 'Tu as additionné au lieu de soustraire.'],
            [fr(good, d + D), `Le dénominateur commun est ${D} : on ne l'additionne pas.`],
            [fr(good, d), `Le dénominateur commun est ${D}, pas ${d}.`],
            [fr(good + 1, D), 'Revois le calcul des numérateurs.']
          ],
          steps: [`${D} est un multiple de ${d} : on met tout sur ${D}.`,
            `${frac(a, d)} = ${frac(a * k, D)} (on multiplie en haut et en bas par ${k}).`,
            `${frac(a * k, D)} ${op} ${frac(b, D)} = ${rat(good, D).t}.`]
        };
      },

      dec_produit(r) {
        const [a, b] = [r.int(2, 12), r.int(2, 9)];
        if (a % 10 === 0) return null;
        const petit = r.chance(0.3);
        const [x, y] = [a / 10, petit ? b / 100 : b / 10];
        const [good, chiffres] = [clean(x * y), petit ? 3 : 2];
        return {
          params: { x, y },
          statement: `Calcule ${num(x)} × ${num(y)}.`,
          good,
          wrong: [
            [good * 10, `Tu n'as pas décalé assez la virgule : ${a} × ${b} = ${a * b}, à diviser par ${num(10 ** chiffres)}.`],
            [x + y, 'Tu as additionné au lieu de multiplier.'],
            [good / 10, 'Tu as mis un zéro de trop après la virgule.'],
            [good * 100, 'Il faut placer la virgule dans le résultat.']
          ],
          steps: [`Sans les virgules : ${a} × ${b} = ${a * b}.`,
            `${num(x)} = ${a} ÷ 10 et ${num(y)} = ${b} ÷ ${petit ? 100 : 10}, donc on divise par ${num(10 ** chiffres)}.`,
            `${num(x)} × ${num(y)} = ${num(good)}.`]
        };
      },

      calc_priorites(r) {
        const [a, b, c] = [r.int(2, 30), r.int(2, 9), r.pick([2, 3, 4, 5, 6, 0.5, 1.5, 2.5])];
        const forme = r.pick(['a + b × c', 'a − b × c', '(a + b) × c']);
        const bc = clean(b * c);
        if (forme === 'a + b × c') {
          return {
            params: { a, b, c, forme }, statement: `Calcule ${num(a)} + ${num(b)} × ${num(c)}.`,
            good: a + bc,
            wrong: [
              [(a + b) * c, 'Tu as calculé de gauche à droite. La multiplication est prioritaire.'],
              [a + b + c, 'Tu as remplacé la multiplication par une addition.'],
              [a * b + c, `Tu as échangé les signes : on multiplie ${num(b)} et ${num(c)}.`],
              [bc, `Il manque ${num(a)} : pense à l'ajouter à la fin.`]
            ],
            steps: ['Sans parenthèses, la multiplication passe avant l\'addition.', `${num(b)} × ${num(c)} = ${num(bc)}.`, `${num(a)} + ${num(bc)} = ${num(a + bc)}.`]
          };
        }
        if (forme === 'a − b × c') {
          if (a <= bc || a <= b) return null;
          return {
            params: { a, b, c, forme }, statement: `Calcule ${num(a)} ${MINUS} ${num(b)} × ${num(c)}.`,
            good: a - bc,
            wrong: [
              [(a - b) * c, 'Tu as calculé de gauche à droite. La multiplication est prioritaire.'],
              [a + bc, 'Tu as additionné à la fin au lieu de soustraire.'],
              [bc, `C'est seulement ${num(b)} × ${num(c)}. Il reste à le soustraire de ${num(a)}.`],
              [a - b + c, 'Tu as remplacé la multiplication par une addition.']
            ],
            steps: ['Sans parenthèses, la multiplication passe avant la soustraction.', `${num(b)} × ${num(c)} = ${num(bc)}.`, `${num(a)} ${MINUS} ${num(bc)} = ${num(a - bc)}.`]
          };
        }
        if (a > 12) return null;
        return {
          params: { a, b, c, forme }, statement: `Calcule (${num(a)} + ${num(b)}) × ${num(c)}.`,
          good: (a + b) * c,
          wrong: [
            [a + bc, 'Tu as oublié les parenthèses : elles se calculent en premier.'],
            [a * c + b, `${num(c)} multiplie toute la parenthèse, pas seulement ${num(a)}.`],
            [a + b + c, 'Tu as remplacé la multiplication par une addition.'],
            [a * b * c, `Dans la parenthèse, c'est une addition : ${num(a)} + ${num(b)}.`]
          ],
          steps: ['On commence par les parenthèses.', `${num(a)} + ${num(b)} = ${num(a + b)}.`, `${num(a + b)} × ${num(c)} = ${num((a + b) * c)}.`]
        };
      },

      frac_reste(r, c) {
        const [d, k] = [r.int(2, 6), r.int(2, 4)];
        const D = d * k;
        const [a, b] = [r.int(1, d - 1), r.int(1, D - 1)];
        const reste = D - a * k - b;
        if (D > 20 || gcd(a, d) > 1 || gcd(b, D) > 1 || reste <= 0 || gcd(reste, D) > 1) return null;
        return {
          params: { a, d, b, D },
          statement: `Parmi les perles trouvées ${c.lieu}, ${frac(a, d)} sont blanches et ${frac(b, D)} sont bleues. Les autres sont dorées. Quelle fraction des perles est dorée ?`,
          good: fr(reste, D),
          wrong: [
            [fr(a * k + b, D), 'C\'est la fraction des perles blanches et bleues réunies. Il reste à l\'enlever de 1.'],
            [fr(d + D - a - b, d + D), 'Tu as additionné les dénominateurs. Il faut un dénominateur commun.'],
            [fr(D - a - b, D), `Avant d'ajouter, il faut écrire ${frac(a, d)} avec le dénominateur ${D}.`],
            [fr(D - b, D), 'Tu as oublié d\'enlever les perles blanches.']
          ],
          steps: [`${frac(a, d)} = ${frac(a * k, D)}, donc blanches et bleues : ${frac(a * k, D)} + ${frac(b, D)} = ${frac(a * k + b, D)}.`,
            `Toutes les perles, c'est 1 = ${frac(D, D)}.`,
            `Dorées : ${frac(D, D)} ${MINUS} ${frac(a * k + b, D)} = ${frac(reste, D)}.`]
        };
      },

      frac_comparer(r) {
        const D = r.pick([12, 12, 20]);
        const dens = shuffle(r, [2, 3, 4, 5, 6, 10, 12, 20].filter((d) => D % d === 0)).slice(0, 4);
        const list = dens.map((d) => { const a = r.int(1, d - 1); return { a, d, top: a * D / d }; });
        if (list.some(({ a, d }) => gcd(a, d) > 1) || new Set(list.map((f) => f.top)).size < 4) return null;
        const max = r.chance(0.6);
        const [first, ...others] = [...list].sort((f, g) => (max ? g.top - f.top : f.top - g.top));
        const text = ({ a, d }) => frac(a, d);
        const on = (f) => (f.d === D ? text(f) : `${text(f)} = ${frac(f.top, D)}`);
        return {
          params: { fractions: list.map(({ a, d }) => `${a}/${d}`).join(' '), cherche: max ? 'max' : 'min' },
          statement: `Quelle est la plus ${max ? 'grande' : 'petite'} de ces fractions : ${list.map(text).join(' ; ')} ?`,
          good: fr(first.a, first.d),
          wrong: others.map((f) => [fr(f.a, f.d), `Avec le dénominateur ${D} : ${frac(f.top, D)} est plus ${max ? 'petit' : 'grand'} que ${frac(first.top, D)}.`]),
          steps: [`Mets les quatre fractions sur le même dénominateur : ${D}.`, `${list.map(on).join(' ; ')}.`,
            `Le plus ${max ? 'grand' : 'petit'} numérateur est ${first.top} : la réponse est ${text(first)}.`]
        };
      }
    }
  },

  symetrie_axiale: {
    name: 'Symétrie axiale',
    templates: {
      sym_grille(r, c) {
        const vertical = r.chance(0.6);
        const [cols, rows] = [10, 8];
        const axis = r.int(4, vertical ? 6 : 5);
        const d = r.int(1, 3);
        const s = r.chance(0.5) ? 1 : -1;
        const along = r.int(2, (vertical ? rows : cols) - 3);
        const glisse = r.pick([-1, 1]) * r.int(1, 2);
        // u : position face à l'axe ; w : position le long de l'axe.
        const spots = [
          [axis + s * d, along, null],
          [axis + s * (d === 3 ? 2 : d + 1), along, 'Ce point n\'est pas à la même distance de l\'axe que'],
          [axis + s * d, along + glisse, 'Ce point est à la bonne distance, mais le segment n\'est pas perpendiculaire à l\'axe. Pars bien de'],
          [axis - s * d, along + (glisse > 0 ? -2 : 2), 'Ce point a glissé le long de l\'axe : il est resté du même côté que']
        ];
        const [M, names] = r.pick([['M', 'ABCD'], ['P', 'EFGH'], ['N', 'RSTU'], ['K', 'ABCD'], ['A', 'EFGH'], ['B', 'RSTU']]);
        const letters = shuffle(r, [...names]);
        const place = (u, w, name) => (vertical ? { x: u, y: w, name } : { x: w, y: u, name });
        const points = [{ ...place(axis - s * d, along, M), main: true }, ...spots.map(([u, w], i) => place(u, w, letters[i]))];
        if (points.some(({ x, y }) => x < 1 || y < 1 || x > cols - 1 || y > rows - 1)) return null;
        return {
          params: { axe: vertical ? 'v' : 'h', axis, points: points.map((p) => `${p.name},${p.x},${p.y}`).join(' '), M },
          statement: `Sur la carte ${c.carte}, quel point est le symétrique de ${M} par rapport à la droite (d) ?`,
          figure: { type: 'grid', axis: vertical ? 'v' : 'h', at: axis, cols, rows, points: points.sort((p, q) => p.name.localeCompare(q.name)) },
          good: letters[0], wrong: spots.slice(1).map(([, , why], i) => [letters[i + 1], `${why} ${M}.`]),
          steps: [`Depuis ${M}, avance perpendiculairement à l'axe (d), en suivant le quadrillage.`,
            `${M} est à ${d} carreau${d > 1 ? 'x' : ''} de l'axe : compte ${d} carreau${d > 1 ? 'x' : ''} de l'autre côté.`,
            `Tu arrives au point ${letters[0]}.`]
        };
      },

      sym_conservation(r) {
        const [A, B, C] = r.pick(['ABC', 'EFG', 'RST', 'KLM']);
        const p = (s) => `${s}′`;
        const intro = `Le triangle ${p(A)}${p(B)}${p(C)} est le symétrique du triangle ${A + B + C} par rapport à une droite.`;
        if (r.chance(0.5)) {
          const [a, b, c] = [r.int(3, 9), r.int(4, 10), r.int(5, 12)];
          if (2 * Math.max(a, b, c) >= a + b + c || a === b || b === c || a === c) return null;
          const P = a + b + c;
          return {
            params: { cas: 'perimetre', a, b, c },
            statement: `${intro} ${A}${B} = ${cm(a)}, ${B}${C} = ${cm(b)} et ${A}${C} = ${cm(c)}. Quel est le périmètre de ${p(A)}${p(B)}${p(C)} ?`,
            good: P, show: cm,
            wrong: [
              [2 * P, 'Tu as compté les deux triangles. On demande un seul périmètre.'],
              [a + b, `Il manque un côté : ${p(A)}${p(C)}.`],
              [P + 2, 'Revois ton addition des trois côtés.']
            ],
            steps: ['La symétrie axiale conserve les longueurs.', `Le triangle symétrique a donc les mêmes côtés : ${cm(a)}, ${cm(b)} et ${cm(c)}.`, `${a} + ${b} + ${c} = ${P}, donc ${cm(P)}.`]
          };
        }
        const [a, b] = [r.int(6, 20) * 5, r.int(5, 16) * 5];
        const c = 180 - a - b;
        if (c < 20 || a === b || b === c || a === c) return null;
        return {
          params: { cas: 'angle', a, b },
          statement: `${intro} ${angle(B + A + C)} = ${degres(a)} et ${angle(A + B + C)} = ${degres(b)}. Combien mesure ${angle(p(A) + p(B) + p(C))} ?`,
          good: b, show: degres,
          wrong: [
            [a, `C'est l'angle de sommet ${p(A)}. On demande celui de sommet ${p(B)}.`],
            [180 - b, 'La symétrie ne change pas la mesure d\'un angle : pas besoin de soustraire à 180°.'],
            [c, `C'est l'angle de sommet ${p(C)}. On demande celui de sommet ${p(B)}.`]
          ],
          steps: ['La symétrie axiale conserve les mesures d\'angles.', `Le symétrique de ${angle(A + B + C)} est ${angle(p(A) + p(B) + p(C))}.`, `Les deux angles sont égaux : ${degres(b)}.`]
        };
      },

      sym_distance(r) {
        const d = r.int(4, 30) / 2;
        const [M, N] = r.pick([['M', 'N'], ['A', 'B'], ['E', 'F'], ['P', 'R']]);
        const versDouble = r.chance(0.5);
        return {
          params: { donnee: versDouble ? d : 2 * d, cherche: versDouble ? 'segment' : 'distance' },
          statement: `Le point ${N} est le symétrique de ${M} par rapport à la droite (d). ${versDouble
            ? `Le point ${M} est à ${cm(d)} de (d). Combien mesure le segment [${M}${N}] ?`
            : `Le segment [${M}${N}] mesure ${cm(2 * d)}. À quelle distance de (d) se trouve le point ${M} ?`}`,
          answer: versDouble ? 2 * d : d, unit: 'cm',
          steps: [`La droite (d) est la médiatrice de [${M}${N}] : elle le coupe en son milieu.`,
            versDouble ? `[${M}${N}] mesure donc 2 × ${num(d)} = ${num(2 * d)}, soit ${cm(2 * d)}.` : `La distance est donc ${num(2 * d)} ÷ 2 = ${num(d)}, soit ${cm(d)}.`]
        };
      },

      sym_axes(r, c) {
        const [shape, nom, nb, why] = r.pick([
          ['carre', 'un carré', 4, 'Deux axes passent par les milieux des côtés opposés, deux autres sont les diagonales'],
          ['rectangle', 'un rectangle qui n\'est pas un carré', 2, 'Les axes passent par les milieux des côtés opposés. Les diagonales n\'en sont pas'],
          ['losange', 'un losange qui n\'est pas un carré', 2, 'Les axes sont les deux diagonales'],
          ['equilateral', 'un triangle équilatéral', 3, 'Chaque axe passe par un sommet et par le milieu du côté opposé'],
          ['isocele', 'un triangle isocèle qui n\'est pas équilatéral', 1, 'L\'axe passe par le sommet principal et par le milieu de la base'],
          ['parallelogramme', 'un parallélogramme qui n\'est ni un rectangle ni un losange', 0, 'Plié le long d\'une diagonale ou d\'une droite des milieux, il ne se superpose pas à lui-même'],
          ['hexagone', 'un hexagone régulier', 6, 'Trois axes passent par des sommets opposés, trois par les milieux de côtés opposés'],
          ['pentagone', 'un pentagone régulier', 5, 'Chaque axe passe par un sommet et par le milieu du côté opposé'],
          ['trapeze', 'un trapèze isocèle', 1, 'L\'axe passe par les milieux des deux côtés parallèles']
        ]);
        const axes = (k) => ({ t: k === 0 ? 'aucun' : num(k), v: k });
        const trap = { carre: 2, rectangle: 4, losange: 4, equilateral: 1, isocele: 3, parallelogramme: 2, hexagone: 3, pentagone: 10, trapeze: 2 }[shape];
        const message = { carre: 'Tu as oublié deux axes : pense aux diagonales et aux droites des milieux.', rectangle: 'Les diagonales d\'un rectangle ne sont pas des axes : essaie de plier une feuille.', losange: 'Seules les diagonales sont des axes d\'un losange.', equilateral: 'Les trois côtés jouent le même rôle : il y a un axe par sommet.', isocele: 'Ce serait vrai pour un triangle équilatéral.', parallelogramme: 'Essaie de plier : les deux moitiés ne se superposent pas.', hexagone: 'Pense aussi aux droites qui passent par les milieux des côtés.', pentagone: 'Un axe passe à la fois par un sommet et par un milieu : ne le compte pas deux fois.', trapeze: 'Un seul pliage superpose les deux moitiés.' }[shape];
        return {
          params: { shape },
          statement: `${r.pick(c.formes)} a la forme d'${nom}. Combien cette forme a-t-elle d'axes de symétrie ?`,
          figure: { type: 'shape', shape },
          good: axes(nb),
          wrong: [[axes(trap), message], ...shuffle(r, [0, 1, 2, 3, 4, 6].filter((k) => k !== nb && k !== trap)).map((k) => [axes(k), k > nb ? 'Vérifie chaque droite : les deux moitiés doivent se superposer en pliant.' : 'Cherche toutes les façons de plier la figure en deux moitiés superposables.'])],
          steps: ['Un axe de symétrie partage la figure en deux moitiés qui se superposent en pliant.', `${why}.`,
            nb === 0 ? 'Nombre d\'axes de symétrie : aucun.' : `Nombre d'axes de symétrie : ${nb}.`]
        };
      },

      sym_coordonnees(r, c) {
        const [x, y] = [r.int(-7, 7), r.int(-7, 7)];
        if (!x || !y || Math.abs(x) === Math.abs(y)) return null;
        const ordonnees = r.chance(0.5);
        const M = r.pick(['M', 'P', 'A', 'B']);
        const good = ordonnees ? point(-x, y) : point(x, -y);
        return {
          params: { x, y, axe: ordonnees ? 'ordonnees' : 'abscisses' },
          statement: `Sur la carte ${c.carte}, dans un repère aux axes perpendiculaires, ${M} a pour coordonnées ${point(x, y).t}. Quelles sont celles de son symétrique par rapport à l'axe des ${ordonnees ? 'ordonnées (vertical)' : 'abscisses (horizontal)'} ?`,
          good,
          wrong: [
            [ordonnees ? point(x, -y) : point(-x, y), `C'est le symétrique par rapport à l'autre axe, celui des ${ordonnees ? 'abscisses' : 'ordonnées'}.`],
            [point(-x, -y), 'Une symétrie par rapport à un axe du repère change le signe d\'une seule coordonnée.'],
            [point(y, x), 'Tu as échangé l\'abscisse et l\'ordonnée.']
          ],
          steps: [`L'axe est ${ordonnees ? 'vertical : le point garde sa hauteur' : 'horizontal : le point garde sa position gauche-droite'}, donc ${ordonnees ? `son ordonnée ${num(y)}` : `son abscisse ${num(x)}`}.`,
            `${ordonnees ? 'L\'abscisse' : 'L\'ordonnée'} prend le signe opposé : ${ordonnees ? `${num(x)} devient ${num(-x)}` : `${num(y)} devient ${num(-y)}`}.`,
            `Le symétrique a pour coordonnées ${good.t}.`]
        };
      }
    }
  },

  angles: {
    name: 'Angles',
    templates: {
      angle_complement(r) {
        const compl = r.chance(0.5);
        const a = compl ? r.int(12, 78) : r.int(15, 165);
        const S = compl ? 90 : 180;
        if (a === 45 || a === 90) return null;
        const autre = 270 - S;
        return {
          params: { a, type: compl ? 'complementaires' : 'supplementaires' },
          statement: `Deux angles sont ${compl ? 'complémentaires' : 'supplémentaires'}. L'un mesure ${degres(a)}. Combien mesure l'autre ?`,
          good: S - a, show: degres,
          wrong: [
            ...(autre - a > 0 ? [[autre - a, `Tu as confondu : la somme de deux angles ${compl ? 'complémentaires est 90°, pas 180°' : 'supplémentaires est 180°, pas 90°'}.`]] : []),
            [S - a + 10, 'Revois la soustraction : il y a une erreur de retenue.'],
            [a, `Des angles ${compl ? 'complémentaires' : 'supplémentaires'} ne sont pas forcément égaux : leur somme fait ${S}°.`],
            [360 - a, 'La somme n\'est pas un tour complet.']
          ],
          steps: [`Deux angles ${compl ? 'complémentaires' : 'supplémentaires'} ont une somme de ${S}°.`, `${S} ${MINUS} ${a} = ${S - a}, donc ${degres(S - a)}.`]
        };
      },

      angle_triangle(r) {
        const [a, b] = [r.int(5, 24) * 5, r.int(4, 24) * 5];
        const c = 180 - a - b;
        if (c < 20 || a === b) return null;
        const [A, B, C] = r.pick(['ABC', 'EFG', 'RST', 'KLM']);
        return {
          params: { a, b },
          statement: `Dans le triangle ${A + B + C}, ${angle(B + A + C)} = ${degres(a)} et ${angle(A + B + C)} = ${degres(b)}. Combien mesure ${angle(A + C + B)} ?`,
          figure: { type: 'triangle', angles: [a, b, c], names: [A, B, C], labels: [degres(a), degres(b), '?'] },
          answer: c, unit: '°',
          steps: ['La somme des angles d\'un triangle est 180°.', `${a} + ${b} = ${a + b}.`, `180 ${MINUS} ${a + b} = ${c}, donc ${degres(c)}.`]
        };
      },

      angle_isocele(r) {
        const base = r.int(20, 80);
        const top = 180 - 2 * base;
        if (base === 60 || base === top) return null;
        const [A, B, C] = r.pick(['ABC', 'EFG', 'RST', 'KLM']);
        const versBase = r.chance(0.5);
        const [donne, cherche] = versBase ? [angle(B + A + C), angle(A + B + C)] : [angle(A + B + C), angle(B + A + C)];
        return {
          params: { donne: versBase ? top : base, cherche: versBase ? 'base' : 'sommet' },
          statement: `Le triangle ${A + B + C} est isocèle en ${A} et ${donne} = ${degres(versBase ? top : base)}. Combien mesure ${cherche} ?`,
          figure: { type: 'triangle', angles: [top, base, base], names: [A, B, C], labels: versBase ? [degres(top), '?', ''] : ['?', degres(base), ''], equal: true },
          good: versBase ? base : top, show: degres,
          wrong: versBase ? [
            [180 - top, 'C\'est la somme des deux angles à la base. Il reste à la partager en deux.'],
            [top, `L'angle en ${A} est l'angle au sommet. Les angles égaux sont ceux de la base, en ${B} et ${C}.`],
            [top / 2, 'Tu as pris la moitié de l\'angle au sommet. Commence par le soustraire à 180°.'],
            [180 - 2 * top > 0 ? 180 - 2 * top : base + 10, `L'angle donné est au sommet : il n'est compté qu'une fois.`]
          ] : [
            [180 - base, `Il y a deux angles à la base : enlève aussi celui de sommet ${C}.`],
            [base, `Les angles égaux sont en ${B} et ${C}. L'angle en ${A} est différent.`],
            [(180 - base) / 2, `Tu as pris l'angle donné pour l'angle au sommet. Il est à la base.`],
            [2 * base, 'C\'est la somme des deux angles à la base. Il reste à la soustraire à 180°.']
          ],
          steps: [`Isocèle en ${A} : les angles de sommets ${B} et ${C} sont égaux.`,
            ...(versBase ? [`Ils se partagent 180 ${MINUS} ${top} = ${180 - top}.`, `${180 - top} ÷ 2 = ${base}, donc ${degres(base)}.`]
              : [`À eux deux, ils mesurent 2 × ${base} = ${2 * base}.`, `180 ${MINUS} ${2 * base} = ${top}, donc ${degres(top)}.`])]
        };
      },

      angle_paralleles(r, c) {
        const a = r.pick([r.int(35, 80), r.int(100, 145)]);
        const pos = r.pick(['alternes', 'correspondants', 'interieurs']);
        const egaux = pos !== 'interieurs';
        const good = egaux ? a : 180 - a;
        const nom = { alternes: 'alternes-internes', correspondants: 'correspondants' }[pos];
        return {
          params: { a, pos },
          statement: `${c.paralleles}. Un angle mesure ${degres(a)}. Combien mesure l'angle marqué « ? » sur la figure ?`,
          figure: { type: 'parallels', deg: a, pos, label: degres(a) },
          good, show: degres,
          wrong: [
            [180 - good, egaux ? `Ces deux angles sont ${nom} : ils sont égaux, pas supplémentaires.` : 'Ces deux angles sont entre les parallèles et du même côté de la sécante : ils sont supplémentaires, pas égaux.'],
            [Math.abs(90 - a), 'Rien n\'indique un angle droit ici : pas besoin de comparer à 90°.'],
            [a / 2, 'La sécante ne partage pas l\'angle en deux.'],
            [good + 10, 'Revois ton calcul.']
          ],
          steps: egaux
            ? [`Les deux angles sont ${nom}.`, `Les droites sont parallèles, donc ces angles sont égaux : ${degres(a)}.`]
            : ['L\'angle « ? » et l\'angle alterne-interne de l\'angle connu forment un angle plat.', `Les parallèles donnent un angle alterne-interne de ${degres(a)}.`, `180 ${MINUS} ${a} = ${180 - a}, donc ${degres(180 - a)}.`]
        };
      },

      angle_relation(r) {
        const compl = r.chance(0.5);
        const S = compl ? 90 : 180;
        const mot = compl ? 'complémentaires' : 'supplémentaires';
        if (r.chance(0.4)) {
          const k = r.pick(compl ? [2, 4, 5, 8, 9] : [2, 3, 4, 5, 8, 9]);
          const a = S / (k + 1);
          return {
            params: { S, k },
            statement: `Deux angles sont ${mot}. L'un est ${k} fois plus grand que l'autre. Combien mesure le plus petit ?`,
            answer: a, unit: '°',
            steps: [`La somme des deux angles est ${S}°.`, `Le petit compte 1 part, le grand ${k} : cela fait ${k + 1} parts égales.`, `${S} ÷ ${k + 1} = ${a}, donc ${degres(a)}.`]
          };
        }
        const e = r.int(1, compl ? 7 : 14) * 10;
        const a = (S - e) / 2;
        return {
          params: { S, ecart: e },
          statement: `Deux angles sont ${mot}. L'un mesure ${degres(e)} de plus que l'autre. Combien mesure le plus petit ?`,
          answer: a, unit: '°',
          steps: [`La somme des deux angles est ${S}°.`, `Sans l'écart, les deux seraient égaux : ${S} ${MINUS} ${e} = ${S - e}.`, `${S - e} ÷ 2 = ${a}, donc ${degres(a)}.`]
        };
      }
    }
  },

  distributivite: {
    name: 'Distributivité',
    templates: {
      dist_developper(r) {
        const [k, a, b] = [r.int(2, 9), r.pick([1, 1, 1, 2, 3, 5]), r.int(2, 9) * (r.chance(0.5) ? 1 : -1)];
        const L = lettre(r);
        const p = lin(a, b, L);
        const good = lin(k * a, k * b, L);
        return {
          params: { k, a, b, lettre: L[1] },
          statement: `Développe ${k}(${p.t}).`,
          good,
          wrong: [
            [lin(k * a, b, L), `Tu as multiplié ${lin(a, 0, L).t} par ${k}, mais pas ${num(Math.abs(b))}. Le ${k} multiplie les deux termes.`],
            [lin(k * a, -k * b, L), 'Attention au signe entre les deux termes : il ne change pas ici.'],
            [lin(a, k * b, L), `Tu as multiplié seulement ${num(Math.abs(b))} par ${k}. Le ${k} multiplie les deux termes.`],
            [lin(k + a, k + b, L), `Il faut multiplier par ${k}, pas ajouter ${k}.`]
          ],
          steps: [`Le ${k} multiplie chaque terme de la parenthèse.`,
            `${k} × ${lin(a, 0, L).t} = ${lin(k * a, 0, L).t} et ${k} × ${num(Math.abs(b))} = ${num(k * Math.abs(b))}.`, `${k}(${p.t}) = ${good.t}.`]
        };
      },

      dist_mental(r, c) {
        const [k, e] = [r.int(3, 9), r.int(1, 3)];
        const base = r.pick([100, 100, 50, 200]);
        const s = r.chance(0.5) ? 1 : -1;
        const { a: lot, verbe, b: objet } = c.props[1];
        const x = base + s * e;
        const signe = s > 0 ? '+' : MINUS;
        return {
          params: { k, x },
          statement: `${n(k, lot)} ${verbe} ${lot.f ? 'chacune' : 'chacun'} ${n(x, objet)}. Combien ${de(objet.p)} y a-t-il en tout ?`,
          answer: k * x,
          steps: [`${num(x)} = ${num(base)} ${signe} ${e}, un calcul plus simple.`,
            `${k} × ${num(x)} = ${k} × ${num(base)} ${signe} ${k} × ${e}.`, `${num(k * base)} ${signe} ${k * e} = ${num(k * x)}.`]
        };
      },

      dist_astuce(r) {
        const k = r.pick([r.int(11, 29), r.int(3, 9), 2.5, 3.5, 4.2, 1.7]);
        const S = r.pick([10, 100]);
        const moins = r.chance(0.4);
        const b = S === 10 ? r.int(2, 8) : r.int(3, 48);
        const a = moins ? S + b : S - b;
        const op = moins ? MINUS : '+';
        return {
          params: { k, a, b, op },
          statement: `Calcule astucieusement ${num(k)} × ${a} ${op} ${num(k)} × ${b}.`,
          answer: k * S,
          steps: [`${num(k)} est un facteur commun aux deux produits.`, `On factorise : ${num(k)} × (${a} ${op} ${b}) = ${num(k)} × ${S}.`, `${num(k)} × ${S} = ${num(k * S)}.`]
        };
      },

      dist_reduire(r) {
        const [a, c, b] = [r.int(2, 9), r.int(2, 8), r.int(2, 9)];
        const L = lettre(r);
        const moins = r.chance(0.4) && a > c + 1;
        const m = moins ? a - c : a + c;
        const op = moins ? MINUS : '+';
        const t = (k) => lin(k, 0, L).t;
        const good = lin(m, b, L);
        return {
          params: { a, b, c, op, lettre: L[1] },
          statement: `Réduis l'expression ${t(a)} + ${b} ${op} ${t(c)}.`,
          good,
          wrong: [
            [lin(m + b, 0, L), `On ne peut pas ajouter ${t(m)} et ${b} : ${b} n'est pas un terme en ${L}.`],
            [{ t: `${num(m)}${L}^{2} + ${b}`, v: `P${m},0,${b}` }, `${t(a)} ${op} ${t(c)}, c'est ${m} fois ${L}, pas ${L}^{2}.`],
            [moins ? lin(a + c, b, L) : lin(a * c, b, L), moins ? `Le signe devant ${t(c)} est un moins : on soustrait.` : `Tu as multiplié ${a} et ${c}. Il faut les additionner.`]
          ],
          steps: [`On regroupe les termes en ${L} : ${t(a)} ${op} ${t(c)} = (${a} ${op} ${c})${L} = ${t(m)}.`, `Le nombre ${b} reste seul.`, `Résultat : ${good.t}.`]
        };
      },

      dist_expression(r, c) {
        const [k, b] = [r.int(3, 9), r.int(2, 9)];
        const [un, deux] = shuffle(r, c.objets);
        const L = lettre(r);
        if (k === b) return null;
        const good = lin(k, k * b, L);
        return {
          params: { k, b, lettre: L[1] },
          statement: `Chacun des ${n(k, c.lot)} contient ${L} ${un.p} et ${n(b, deux)}. Quelle expression donne le nombre total d'objets ?`,
          good,
          wrong: [
            [lin(k, b, L), `Il y a ${n(b, deux)} dans chaque ${c.lot.s} : multiplie aussi ${b} par ${k}.`],
            [lin(1, k * b, L), `Il y a ${L} ${un.p} dans chaque ${c.lot.s} : multiplie aussi ${L} par ${k}.`],
            [lin(k + b, 0, L), `${k} est le nombre de ${c.lot.p} et ${b} le nombre ${de(deux.p)} : on ne les additionne pas.`]
          ],
          steps: [`Un ${c.lot.s} contient ${L} + ${b} objets.`, `Avec ${n(k, c.lot)} : ${k}(${L} + ${b}).`, `On développe : ${k} × ${L} + ${k} × ${b} = ${good.t}.`]
        };
      }
    }
  },

  proportionnalite: {
    name: 'Proportionnalité',
    templates: {
      prop_pourcentage(r, c) {
        const t = r.pick([10, 20, 25, 30, 40, 50, 60, 75]);
        const total = r.int(2, 24) * 10;
        const good = total * t / 100;
        const objet = r.pick(c.objets);
        if (!Number.isInteger(good) || good < 2) return null;
        const calcul = { 50: `50 %, c'est la moitié : ${total} ÷ 2 = ${good}.`, 25: `25 %, c'est le quart : ${total} ÷ 4 = ${good}.`,
          75: `25 %, c'est le quart : ${total / 4}. 75 %, c'est 3 fois plus : ${good}.` }[t];
        return {
          params: { t, total },
          statement: `Tu croises ${n(total, objet)} ${c.lieu} et tu en photographies ${t} %. Combien ${de(objet.p)} photographies-tu ?`,
          answer: good,
          steps: calcul ? [calcul] : [`10 % de ${total}, c'est ${total} ÷ 10 = ${total / 10}.`, t === 10 ? `Tu photographies donc ${n(good, objet)}.` : `${t} %, c'est ${t / 10} fois plus : ${total / 10} × ${t / 10} = ${good}.`]
        };
      },

      prop_quatrieme(r, c) {
        const p = c.props.find((s) => s.continu);
        const [x, x2] = [r.int(2, 10), r.int(2, 14)];
        const y = x * r.pick([1.5, 2.5, 3.5, 4.5, 3, 4, 6, 7]);
        const y2 = y * x2 / x;
        if (x2 % x === 0 || x % x2 === 0 || !Number.isInteger(y) || !Number.isInteger(y2)) return null;
        const g = gcd(x, x2);
        return {
          params: { x, y, x2 },
          statement: `${situation(p, x, y)} ${demande(p, x2)}`,
          good: y2,
          wrong: [
            [y + x2 - x, `Tu as ${x2 > x ? 'ajouté' : 'enlevé'} ${Math.abs(x2 - x)} des deux côtés. En proportionnalité, on multiplie ou on divise.`],
            ...(Number.isInteger(y * x / x2) ? [[y * x / x2, 'Tu as inversé le calcul : vérifie si le résultat doit augmenter ou diminuer.']] : []),
            [x2 > x ? 2 * y : y / 2, `${x2 > x ? 'Doubler donnerait' : 'Diviser par 2 donnerait'} la valeur pour ${num(x2 > x ? 2 * x : x / 2)}, pas pour ${x2}.`],
            [y2 + x2, `Vérifie avec la valeur pour 1 : ${num(y)} ÷ ${x} = ${num(y / x)}.`]
          ].filter(([v]) => v > 0),
          steps: g > 1
            ? [`Passe par ${g} : ${x} ÷ ${x / g} = ${g}, donc ${num(y)} ÷ ${x / g} = ${num(y / (x / g))}.`, `Puis ${g} × ${x2 / g} = ${x2}, donc ${num(y / (x / g))} × ${x2 / g} = ${num(y2)}.`]
            : [`Pour 1 : ${num(y)} ÷ ${x} = ${num(y / x)}.`, `Pour ${x2} : ${num(y / x)} × ${x2} = ${num(y2)}.`]
        };
      },

      prop_echelle(r, c) {
        const E = r.pick([200, 500, 1000, 2000, 5000]);
        const d = r.int(2, 12);
        const parCm = E / 100;
        return {
          params: { d, E },
          statement: `La carte ${c.carte} est à l'échelle ${frac(1, E)}. Deux points y sont distants de ${cm(d)}. Quelle est la distance réelle ?`,
          good: d * parCm, show: metres,
          wrong: [
            [d * parCm * 10, 'Erreur de conversion : 1 m, c\'est 100 cm.'],
            [d * parCm / 10, 'Erreur de conversion : 1 m, c\'est 100 cm.'],
            [d * E, `Tu as trouvé ${num(d * E)} cm. Il reste à convertir en mètres.`],
            [parCm, 'C\'est la distance réelle pour 1 cm seulement.']
          ],
          steps: [`1 cm sur la carte représente ${num(E)} cm en vrai, soit ${metres(parCm)}.`, `${d} × ${num(parCm)} = ${num(d * parCm)}, donc ${metres(d * parCm)}.`]
        };
      },

      prop_ratio(r, c) {
        const [a, b] = r.pick([[1, 2], [1, 3], [2, 3], [3, 4], [2, 5], [3, 5], [1, 4], [4, 5], [3, 7]]);
        const part = r.int(2, 9);
        const objet = r.pick(c.objets);
        const total = (a + b) * part;
        const second = r.chance(0.5);
        const good = (second ? b : a) * part;
        return {
          params: { a, b, total, qui: second ? 2 : 1 },
          statement: `Alix et Sam se partagent ${n(total, objet)} dans le ratio ${a} : ${b}. Combien en reçoit ${second ? 'Sam' : 'Alix'} ?`,
          good,
          wrong: [
            [total - good, `C'est la part ${second ? 'd\'Alix' : 'de Sam'}. Respecte l'ordre du ratio.`],
            [part, `C'est la valeur d'une seule part. ${second ? 'Sam' : 'Alix'} en reçoit ${second ? b : a}.`],
            ...((second ? b : a) > 1 && Number.isInteger(total / (second ? b : a)) ? [[total / (second ? b : a), `Tu as divisé par ${second ? b : a}. Le nombre total de parts est ${a} + ${b}.`]] : []),
            [Math.round(total / 2), 'Le partage n\'est pas équitable : utilise le ratio.'],
            [good + part, 'Tu as compté une part de trop.']
          ],
          steps: [`Il y a ${a} + ${b} = ${a + b} parts égales.`, `Une part : ${total} ÷ ${a + b} = ${part}.`,
            `${second ? 'Sam' : 'Alix'} reçoit ${second ? b : a} part${(second ? b : a) > 1 ? 's' : ''} : ${second ? b : a} × ${part} = ${good}.`]
        };
      },

      prop_taux(r, c) {
        const total = r.pick([10, 20, 25, 40, 50, 60, 80, 200]);
        const part = r.int(1, total - 1);
        const t = part * 100 / total;
        const objet = r.pick(c.objets);
        if (t % 5 || t === 50 || part < 2) return null;
        const g = gcd(total, 100);
        return {
          params: { part, total },
          statement: `Tu croises ${n(total, objet)} ${c.lieu} et tu en photographies ${part}. Quel pourcentage cela représente-t-il ?`,
          good: t, show: (x) => qte(x, '%'),
          wrong: [
            [part, `${part} est un nombre ${de(objet.p)}, pas un nombre pour 100.`],
            [100 - t, 'C\'est le pourcentage que tu n\'as pas photographié.'],
            [total - part, 'C\'est le nombre restant, pas un pourcentage.'],
            [t + 5, 'Revois le passage à 100.']
          ].filter(([v]) => v <= 100),
          steps: [`On cherche combien cela ferait sur 100 : ${frac(part, total)} = ${frac('?', 100)}.`,
            total > 100 ? `${total} ÷ ${total / 100} = 100, donc ${part} ÷ ${total / 100} = ${num(t)}.` : 100 % total === 0 ? `${total} × ${100 / total} = 100, donc ${part} × ${100 / total} = ${num(t)}.` : `${total} ÷ ${total / g} = ${g}, donc ${part} ÷ ${total / g} = ${num(part * g / total)}. Puis ${num(part * g / total)} × ${100 / g} = ${num(t)}.`,
            `Cela représente ${qte(t, '%')}.`]
        };
      }
    }
  }
};
