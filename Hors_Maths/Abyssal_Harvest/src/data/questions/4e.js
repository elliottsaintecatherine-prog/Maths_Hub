/** Gabarits de 4e. Même format que 6e.js. */
import { MINUS, X, angle, cap, clean, de, frac, gcd, le, lin, n, nonZero, num, par, plus, poly, polyKey, pow, qte, rat, shuffle, un } from './outils.js';

const cm = (x) => qte(x, 'cm');
const metres = (x) => qte(x, 'm');
/** Puissance, avec sa valeur : 4^5 et 2^10 ne peuvent pas être deux choix. */
const puissance = (base, e) => ({ t: pow(num(base), e), v: `${(e * Math.log(base)).toFixed(6)}` });
const NOMS = ['ABC', 'EFG', 'RST', 'KLM', 'IJK', 'DOR'];
/** Triplets pythagoriciens calculables de tête. */
export const TRIPLETS = [[3, 4, 5], [6, 8, 10], [9, 12, 15], [12, 16, 20], [15, 20, 25], [30, 40, 50], [5, 12, 13], [8, 15, 17], [10, 24, 26], [1.5, 2, 2.5]];
const carre = (x) => `${num(x)}^{2}`;

/** Triangle ABC, M sur [AB], N sur [AC], (MN) // (BC). */
const THALES = [['A', 'B', 'C', 'M', 'N'], ['S', 'E', 'F', 'P', 'R'], ['O', 'A', 'B', 'C', 'D'], ['I', 'K', 'L', 'G', 'H']];
export const configuration = ([A, B, C, M, N]) => `${M} est sur [${A}${B}], ${N} est sur [${A}${C}] et (${M}${N}) // (${B}${C})`;

export const QUATRIEME = {
  puissances: {
    name: 'Puissances',
    templates: {
      puis_regle(r) {
        const base = r.pick([2, 3, 5, 7, 10]);
        const [m, k] = [r.int(3, 9), r.int(2, 6)];
        const forme = r.pick(['produit', 'quotient', 'puissance']);
        if (m === k || (forme === 'quotient' && m < k)) return null;
        const [bm, bk] = [pow(base, m), pow(base, k)];
        const cas = {
          produit: { t: `${bm} × ${bk}`, e: m + k, regle: `On compte les facteurs ${base} : il y en a ${m}, puis encore ${k}.`, calcul: `${m} + ${k} = ${m + k}`,
            wrong: [[puissance(base, m * k), 'Tu as multiplié les exposants. Dans un produit, on les additionne.'], [puissance(base * base, m + k), `Le nombre ${base} ne change pas : seul l'exposant change.`], [puissance(base, m + k - 1), 'Recompte les facteurs.']] },
          quotient: { t: frac(bm, bk), e: m - k, regle: `On simplifie ${k} facteurs ${base} en haut et en bas.`, calcul: `${m} ${MINUS} ${k} = ${m - k}`,
            wrong: [[puissance(base, m + k), 'Tu as additionné les exposants. Dans un quotient, on les soustrait.'], [puissance(base, m * k), 'Tu as multiplié les exposants. Dans un quotient, on les soustrait.'], [{ t: pow(1, m - k), v: 1 }, `Le nombre ${base} ne se simplifie pas : seul l'exposant change.`]] },
          puissance: { t: `(${bm})^{${k}}`, e: m * k, regle: `${bm} est répété ${k} fois : ${k} paquets de ${m} facteurs ${base}.`, calcul: `${m} × ${k} = ${m * k}`,
            wrong: [[puissance(base, m + k), 'Tu as additionné les exposants. Pour une puissance de puissance, on les multiplie.'], [puissance(base, m ** k), `L'exposant ${m} se répète ${k} fois : on multiplie ${m} par ${k}.`], [puissance(base * k, m), `Le ${k} est un exposant : il ne multiplie pas ${base}.`]] }
        }[forme];
        return {
          params: { expr: cas.t, base, m, k, forme },
          statement: `Écris ${cas.t} sous la forme d'une seule puissance.`,
          good: puissance(base, cas.e), wrong: cas.wrong,
          steps: [cas.regle, `Exposant : ${cas.calcul}.`, `${cas.t} = ${pow(base, cas.e)}.`]
        };
      },

      puis_dix(r) {
        const [a, b, c] = [nonZero(r, 8, 2), nonZero(r, 8, 2), r.int(2, 5) * (r.chance(0.7) ? 1 : -1)];
        const quotient = r.chance(0.5);
        const e = quotient ? a + b - c : a + b;
        if ((!quotient && a > 0 && b > 0) || Math.abs(e) < 2 || Math.abs(e) > 12) return null;
        const dix = (k) => puissance(10, k);
        const haut = `${pow(10, a)} × ${pow(10, b)}`;
        const expr = quotient ? frac(haut, pow(10, c)) : haut;
        return {
          params: { expr },
          statement: `Écris ${expr} sous la forme d'une seule puissance de 10.`,
          good: dix(e),
          wrong: [
            ...(quotient ? [[dix(a + b + c), 'Tu as ajouté l\'exposant du dénominateur. Dans un quotient, on le soustrait.']] : [[dix(a * b), 'Tu as multiplié les exposants. Dans un produit, on les additionne.']]),
            [dix(-e), 'Vérifie le signe de l\'exposant.'],
            [dix(Math.abs(a) + Math.abs(b) - (quotient ? c : 0)), 'Tu as oublié un signe moins dans les exposants.'],
            [dix(a - b), 'Dans un produit, on additionne les exposants, avec leur signe.'],
            [dix(e + 1), 'Revois le calcul des exposants.'],
            [dix(e - 1), 'Revois le calcul des exposants.']
          ].filter(([v]) => v.t !== pow(10, 0)),
          steps: [`Produit : on additionne les exposants. ${num(a)} + ${par(b)} = ${num(a + b)}.`,
            ...(quotient ? [`Quotient : on soustrait celui du dénominateur. ${num(a + b)} ${MINUS} ${par(c)} = ${num(e)}.`] : []), `Résultat : ${pow(10, e)}.`]
        };
      },

      puis_scientifique(r) {
        const m = clean(r.int(11, 99) / 10);
        const e = r.pick([3, 4, 5, 6, 7, -2, -3, -4]);
        if (Number.isInteger(m)) return null;
        const x = clean(m * 10 ** e);
        const sci = (k) => ({ t: `${num(m)} × ${pow(10, k)}`, v: `S${k}` });
        const grand = e > 0;
        const rangs = Math.abs(e);
        return {
          params: { x },
          statement: `Quelle est l'écriture scientifique de ${num(x)} ?`,
          good: sci(e),
          wrong: [
            [sci(-e), grand ? 'Un exposant négatif donnerait un nombre plus petit que 1.' : 'Un exposant positif donnerait un grand nombre. Ici le nombre est plus petit que 1.'],
            [sci(grand ? e - 1 : e + 1), grand ? 'Tu as compté les zéros. Compte plutôt de combien de rangs la virgule se déplace.' : 'Tu as compté les zéros après la virgule. Compte les rangs jusqu\'au premier chiffre non nul.'],
            [sci(grand ? e + 1 : e - 1), 'Tu as compté un rang de trop.']
          ],
          steps: [`On place la virgule après le premier chiffre non nul : ${num(m)}.`,
            `La virgule s'est déplacée de ${rangs} rangs, et le nombre est ${grand ? 'plus grand que 10 : exposant positif' : 'plus petit que 1 : exposant négatif'}.`, `${num(x)} = ${sci(e).t}.`]
        };
      },

      puis_negatif(r) {
        const base = r.pick([2, 3, 4, 5, 6, 7, 8, 9, 10]);
        const k = base === 10 ? r.int(2, 5) : base === 2 ? r.int(2, 6) : base === 3 ? r.int(2, 4) : base === 5 || base === 4 ? r.int(2, 3) : 2;
        const p = base ** k;
        const inverse = (d) => (base === 10 && String(d).startsWith('1') ? { t: num(1 / d), v: 1 / d } : { t: frac(1, d), v: 1 / d });
        const expr = pow(base, -k);
        return {
          params: { expr, base, k },
          statement: `Quelle est la valeur de ${expr} ?`,
          good: inverse(p),
          wrong: [
            [-p, 'L\'exposant négatif ne rend pas le résultat négatif : il indique un inverse.'],
            ...(base === 10 ? [[inverse(p / 10), 'Compte les rangs : il en manque un.'], [inverse(p * 10), 'Compte les rangs : il y en a un de trop.']]
              : [[inverse(base * k), `${pow(base, k)}, c'est ${Array(k).fill(base).join(' × ')}, pas ${base} × ${k}.`]]),
            [-base * k, `Tu as multiplié ${base} par ${num(-k)}. Un exposant n'est pas un facteur.`],
            [p, `C'est la valeur de ${pow(base, k)}. Il faut prendre l'inverse.`]
          ],
          steps: [`Un exposant négatif indique un inverse : ${expr} = ${frac(1, pow(base, k))}.`,
            `${pow(base, k)} = ${Array(k).fill(base).join(' × ')} = ${num(p)}.`, `${expr} = ${inverse(p).t}.`]
        };
      },

      puis_colonie(r, c) {
        const base = r.pick([2, 2, 3, 10]);
        const k = base === 2 ? r.int(3, 7) : base === 3 ? r.int(2, 4) : r.int(3, 5);
        const { qui, periode } = c.colonie;
        const depart = base === 10 ? 1 : r.pick([1, 5, 10]);
        const mot = { 2: 'double', 3: 'triple', 10: 'est multipliée par 10' }[base];
        const total = depart * base ** k;
        const question = depart === 1 ? `Par combien est-elle multipliée en ${n(k, periode)} ?` : `Elle compte ${depart} individus au départ. Combien en compte-t-elle après ${n(k, periode)} ?`;
        return {
          params: { base, k, depart },
          statement: `${qui} ${mot} chaque ${periode.s}. ${question}`,
          answer: total,
          steps: [`Chaque ${periode.s}, on multiplie par ${base}. En ${n(k, periode)}, on multiplie par ${pow(base, k)}.`,
            `${pow(base, k)} = ${Array(k).fill(base).join(' × ')} = ${num(base ** k)}.`,
            ...(depart > 1 ? [`${depart} × ${num(base ** k)} = ${num(total)}.`] : [])]
        };
      }
    }
  },

  developpement_factorisation: {
    name: 'Développement et factorisation',
    templates: {
      dev_signe(r) {
        const [k, a, b] = [r.int(2, 9), r.int(1, 5), nonZero(r, 9, 2)];
        const p = lin(a, b);
        const good = lin(-k * a, -k * b);
        return {
          params: { k, a, b, expr: `${num(-k)}(${p.t})` },
          statement: `Développe ${num(-k)}(${p.t}).`,
          good,
          wrong: [
            [lin(-k * a, k * b), `Le signe moins de ${num(-k)} s'applique aussi au second terme.`],
            [lin(-k * a, b), `${num(-k)} multiplie les deux termes de la parenthèse.`],
            [lin(k * a, k * b), `Tu as multiplié par ${k}, pas par ${num(-k)}.`]
          ],
          steps: [`${num(-k)} multiplie chaque terme : ${lin(a, 0).t}, puis ${num(b)}.`,
            `${num(-k)} × ${lin(a, 0).t} = ${lin(-k * a, 0).t} et ${num(-k)} × ${par(b)} = ${num(-k * b)}.`, `${num(-k)}(${p.t}) = ${good.t}.`]
        };
      },

      dev_double(r) {
        const [a, b] = [nonZero(r, 9), nonZero(r, 9)];
        if (a === b || a === -b) return null;
        const good = poly(1, a + b, a * b);
        const expr = `(${lin(1, a).t})(${lin(1, b).t})`;
        return {
          params: { a, b, expr },
          statement: `Développe et réduis ${expr}.`,
          good,
          wrong: [
            [poly(1, 0, a * b), `Tu as oublié les produits croisés : ${X} × ${par(b)} et ${par(a)} × ${X}.`],
            [poly(1, a * b, a + b), 'Tu as échangé la somme et le produit des deux nombres.'],
            [poly(1, a + b, -a * b), `Vérifie le signe de ${par(a)} × ${par(b)}.`],
            [poly(1, a + b, a + b), `Le dernier terme est un produit : ${par(a)} × ${par(b)}.`]
          ],
          steps: ['Chaque terme de la première parenthèse multiplie chaque terme de la seconde.',
            `${X}^{2} ${plus(b)}${X} ${plus(a)}${X} ${plus(a * b)}.`.replace(/([+−]) 1\$/g, '$1 $'), `On réduit : ${good.t}.`]
        };
      },

      fact_commun(r) {
        const k = r.int(2, 9);
        if (r.chance(0.35)) {
          // Facteur commun x : ax² + bx = x(ax + b).
          const [a, b] = [r.int(2, 9), nonZero(r, 9, 2)];
          if (gcd(a, b) > 1) return null;
          const expr = poly(a, b, 0);
          const fac = (p, v) => ({ t: `${X}(${p})`, v });
          return {
            params: { expr: expr.t },
            statement: `Factorise ${expr.t}.`,
            good: fac(lin(a, b).t, expr.v),
            wrong: [
              [fac(`${lin(a, 0).t} ${plus(b)}${X}`, polyKey(a + b, 0, 0)), `Le second terme divisé par ${X} donne ${num(b)}, sans ${X}.`],
              [{ t: `${num(a + b)}${X}^{3}`, v: `P3,${a + b}` }, `On ne peut pas additionner des ${X}^{2} et des ${X}.`],
              [fac(lin(a, -b).t, polyKey(a, -b, 0)), 'Attention au signe entre les deux termes.']
            ],
            steps: [`${X} est un facteur commun aux deux termes.`, `${lin(a, 0).t}^{2} = ${X} × ${lin(a, 0).t} et ${lin(b, 0).t} = ${X} × ${par(b)}.`, `${expr.t} = ${X}(${lin(a, b).t}).`]
          };
        }
        const [a, b] = [r.int(1, 7), nonZero(r, 9)];
        if (gcd(a, b) > 1) return null;
        const expr = lin(k * a, k * b);
        const fac = (q, p) => ({ t: `${q}(${lin(...p).t})`, v: polyKey(0, q * p[0], q * p[1]) });
        return {
          params: { expr: expr.t },
          statement: `Factorise ${expr.t}.`,
          good: fac(k, [a, b]),
          wrong: [
            [fac(k, [a, k * b]), `Divise aussi ${num(Math.abs(k * b))} par ${k}.`],
            [fac(k, [k * a, b]), `Divise aussi ${lin(k * a, 0).t} par ${k}.`],
            [fac(k, [a, -b]), 'Attention au signe entre les deux termes.']
          ],
          steps: [`${k} est un facteur commun : ${lin(k * a, 0).t} = ${k} × ${lin(a, 0).t} et ${num(Math.abs(k * b))} = ${k} × ${num(Math.abs(b))}.`,
            `${expr.t} = ${k}(${lin(a, b).t}).`, `Vérifie en développant : ${k} × ${lin(a, 0).t} = ${lin(k * a, 0).t}.`]
        };
      },

      dev_ligne_fausse(r) {
        const [k, b, m, p] = [r.int(2, 6), r.int(2, 7), r.int(2, 6), r.int(1, 9)];
        const eleve = r.pick(['Alix', 'Sam', 'Charlie', 'Camille']);
        const faute = r.int(0, 3);
        // Chaque ligne découle de la précédente : seule la première erreur compte.
        const kb = faute === 1 ? b : k * b;
        const coef = faute === 2 ? k * m : k + m;
        const fin = faute === 3 ? (kb * p === kb + p ? null : kb * p) : kb + p;
        if (fin === null || (faute === 2 && k * m === k + m)) return null;
        const lignes = [`${lin(k, kb).t} ${plus(m)}${X} ${plus(p)}`, `${lin(coef, kb).t} ${plus(p)}`, lin(coef, fin).t];
        const nom = (i) => (i ? `Ligne ${i}` : 'Aucune erreur');
        const expr = `${k}(${lin(1, b).t}) ${plus(m)}${X} ${plus(p)}`;
        const verdict = {
          0: 'Les trois lignes sont égales à l\'expression de départ',
          1: `${k} × ${b} = ${k * b} : ${eleve} a oublié de multiplier ${b} par ${k}`,
          2: `${lin(k, 0).t} + ${lin(m, 0).t} = ${lin(k + m, 0).t} : il faut additionner ${k} et ${m}, pas les multiplier`,
          3: `${kb} + ${p} = ${kb + p} : il faut additionner, pas multiplier`
        }[faute];
        const why = (i) => (i === 0 ? `Il y a bien une erreur : regarde la ligne ${faute}.`
          : faute === 0 || i < faute ? `La ligne ${i} est juste : elle est égale à ${i === 1 ? 'l\'expression de départ' : 'la précédente'}.` : `La ligne ${i} suit bien la ligne ${i - 1}. L'erreur est arrivée avant.`);
        return {
          params: { expr, l1: lignes[0], l2: lignes[1], l3: lignes[2] },
          statement: `${eleve} réduit ${expr}. Ligne 1 : ${lignes[0]}. Ligne 2 : ${lignes[1]}. Ligne 3 : ${lignes[2]}. Où est la première erreur ?`,
          good: nom(faute), wrong: [0, 1, 2, 3].filter((i) => i !== faute).map((i) => [nom(i), why(i)]),
          steps: ['Ligne 1 : on développe. Ligne 2 : on regroupe les termes en $x$. Ligne 3 : on ajoute les nombres.', `${verdict}.`, `Réponse : ${nom(faute)}.`]
        };
      },

      dev_aire(r, c) {
        const [k, b, a] = [r.int(3, 9), r.int(2, 9), r.pick([1, 1, 2, 3])];
        const p = lin(a, b);
        const good = lin(k * a, k * b);
        return {
          params: { k, a, b },
          statement: `${r.pick(c.surfaces)} rectangulaire mesure ${k} m de large et (${p.t}) m de long. Quelle expression donne son aire en m² ?`,
          figure: { type: 'rect', w: 9, h: 5, labels: { w: `(${p.t}) m`, h: metres(k) } },
          good,
          wrong: [
            [lin(k * a, b), `La largeur ${k} multiplie toute la longueur : multiplie aussi ${b}.`],
            [lin(2 * a, 2 * (k + b)), 'C\'est l\'expression du périmètre. L\'aire est longueur × largeur.'],
            [lin(a, b + k), 'Tu as additionné la longueur et la largeur. L\'aire est leur produit.'],
            [lin(k * a + k * b, 0), `${lin(k * a, 0).t} et ${k * b} ne sont pas des termes semblables : on ne les additionne pas.`]
          ],
          steps: [`Aire = largeur × longueur = ${k}(${p.t}).`, `On développe : ${k} × ${lin(a, 0).t} = ${lin(k * a, 0).t} et ${k} × ${b} = ${k * b}.`, `Aire : ${good.t}.`]
        };
      }
    }
  },

  equations_premier_degre: {
    name: 'Équations du premier degré',
    templates: {
      eq_simple(r) {
        const [a, x, b] = [r.int(2, 9), r.int(2, 12), nonZero(r, 15)];
        const right = a * x + b;
        if (right < 0) return null;
        return {
          params: { a, b, c: right },
          statement: `Résous l'équation ${lin(a, b).t} = ${num(right)}. Combien vaut ${X} ?`,
          answer: x,
          steps: [`On ${b > 0 ? 'soustrait' : 'ajoute'} ${Math.abs(b)} des deux côtés : ${lin(a, 0).t} = ${num(right - b)}.`, `On divise par ${a} : ${X} = ${num(right - b)} ÷ ${a} = ${x}.`,
            `Vérifie : ${a} × ${x} ${plus(b)} = ${num(right)}.`]
        };
      },

      eq_deux_membres(r) {
        const [a, c, x] = [r.int(3, 9), r.int(1, 7), nonZero(r, 8)];
        const [b, k] = [nonZero(r, 12), a - c];
        const d = b + k * x;
        if (k < 2 || !d || Math.abs(d) > 30) return null;
        return {
          params: { a, b, c, d },
          statement: `Quelle est la solution de l'équation ${lin(a, b).t} = ${lin(c, d).t} ?`,
          good: x,
          wrong: [
            [rat(d + b, k), `Pour faire passer ${num(b)} de l'autre côté, on ${b > 0 ? 'soustrait' : 'ajoute'} ${Math.abs(b)}.`],
            [rat(d - b, a + c), `Pour regrouper les ${X}, on soustrait ${lin(c, 0).t} des deux côtés.`],
            [-x, 'Attention aux signes : vérifie en remplaçant dans l\'équation.'],
            [d - b, `Il reste à diviser par ${k}.`]
          ],
          steps: [`On soustrait ${lin(c, 0).t} des deux côtés : ${lin(k, b).t} = ${num(d)}.`,
            `On ${b > 0 ? 'soustrait' : 'ajoute'} ${Math.abs(b)} : ${lin(k, 0).t} = ${num(d - b)}.`, `On divise par ${k} : ${X} = ${num(x)}.`]
        };
      },

      eq_probleme(r, c) {
        const [k, x, b] = [r.int(2, 6), r.int(3, 12), r.int(3, 15)];
        const [objet, autre] = shuffle(r, c.achats);
        const achat = r.chance(0.5);
        const total = k * x + b;
        const unite = `d'${objet.f ? 'une' : 'un'} ${objet.s}`;
        return {
          params: { k, b, total, cas: achat ? 'achat' : 'reste' },
          statement: achat
            ? `Tu achètes ${n(k, objet)} au même prix et ${un(autre)} à ${b} perles. Tu paies ${total} perles en tout. Combien coûte ${un(objet)} ?`
            : `Tu as ${total} perles. Tu achètes ${n(k, objet)} au même prix et il te reste ${b} perles. Combien coûte ${un(objet)} ?`,
          answer: x, unit: 'perles',
          steps: [`Soit ${X} le prix ${unite}. On écrit : ${lin(k, b).t} = ${total}.`, `On soustrait ${b} : ${lin(k, 0).t} = ${total - b}.`, `On divise par ${k} : ${X} = ${x}. Réponse : ${qte(x, 'perles')}.`]
        };
      },

      eq_choisir(r) {
        const [a, b, x] = [r.int(2, 7), nonZero(r, 9, 2), nonZero(r, 9, 2)];
        const right = a * x + b;
        if (!right) return null;
        const eq = (p, q, d) => ({ t: `${lin(p, q).t} = ${num(d)}`, v: `${p}x${q}=${d}` });
        const essai = (p, q, d) => [eq(p, q, d), `Remplace ${X} par ${num(x)} : ${p} × ${par(x)} ${plus(q)} = ${num(p * x + q)}, pas ${num(d)}.`];
        return {
          params: { x, bonne: eq(a, b, right).t },
          statement: `De quelle équation le nombre ${num(x)} est-il la solution ?`,
          good: eq(a, b, right),
          wrong: [essai(a, -b, right), essai(a + 1, b, right), essai(a, b, a + x + b), essai(a, b, right + 2)].filter(([, w]) => w)
            .filter(([{ v }]) => v !== `${a}x${b}=${right}`),
          steps: [`Remplace ${X} par ${num(x)} dans chaque équation et teste l'égalité.`, `${a} × ${par(x)} ${plus(b)} = ${num(a * x)} ${plus(b)} = ${num(right)}.`, `L'égalité est vraie pour ${eq(a, b, right).t}.`]
        };
      },

      eq_traduire(r, c) {
        const [k, x, b] = [r.int(2, 6), r.int(3, 9), r.int(3, 12)];
        const [objet, autre] = shuffle(r, c.achats);
        const total = k * x + b;
        const eq = (t) => `${t} = ${total}`;
        if (k === b) return null;
        return {
          params: { k, b, total },
          statement: `Tu achètes ${n(k, objet)} à ${X} perles chacun${objet.f ? 'e' : ''} et ${un(autre)} à ${b} perles. Tu paies ${total} perles. Quelle équation traduit ce problème ?`,
          good: eq(lin(k, b).t),
          wrong: [
            [eq(`${k}(${lin(1, b).t})`), `Tu n'achètes qu'${autre.f ? 'une seule' : 'un seul'} ${autre.s} : ${b} n'est pas multiplié par ${k}.`],
            [eq(`${lin(k + b, 0).t}`), `${b} est un prix fixe : on ne l'ajoute pas au nombre d'objets.`],
            [eq(lin(1, k + b).t), `${n(k, objet)} à ${X} perles coûtent ${k} × ${X}, pas ${X} + ${k}.`],
            [eq(lin(k, -b).t), `Le prix ${b} s'ajoute à la dépense.`]
          ],
          steps: [`${n(k, objet)} à ${X} perles : ${k} × ${X} = ${lin(k, 0).t}.`, `On ajoute les ${b} perles de l'autre objet : ${lin(k, b).t}.`, `Le total est ${total}, donc ${lin(k, b).t} = ${total}.`]
        };
      }
    }
  },

  pythagore: {
    name: 'Théorème de Pythagore',
    templates: {
      pyth_hypotenuse(r) {
        const [a, b, h] = r.pick(TRIPLETS);
        if (h === 17 || h === 26) return null;
        const [A, B, C] = r.pick(NOMS);
        const [p, q] = shuffle(r, [a, b]);
        return {
          params: { p, q },
          statement: `Le triangle ${A + B + C} est rectangle en ${A}. ${A}${B} = ${cm(p)} et ${A}${C} = ${cm(q)}. Combien mesure ${B}${C} ?`,
          figure: { type: 'right', a: p, b: q, names: [A, B, C], labels: { a: cm(p), b: cm(q), c: '?' } },
          answer: h, unit: 'cm',
          steps: [`[${B}${C}] est l'hypoténuse, donc ${B}${C}^{2} = ${A}${B}^{2} + ${A}${C}^{2}.`, `${carre(p)} + ${carre(q)} = ${num(p * p)} + ${num(q * q)} = ${num(h * h)}.`,
            `${num(h)} × ${num(h)} = ${num(h * h)}, donc ${B}${C} = ${cm(h)}.`]
        };
      },

      pyth_cable(r, c) {
        const [a, b, h] = r.pick(TRIPLETS.filter((t) => t[0] > 2));
        const [sol, haut] = shuffle(r, [a, b]);
        const { cable, haut: top, bas } = c.lien;
        const versCable = r.chance(0.4);
        const good = versCable ? h : haut;
        const debut = `${cable}${versCable ? '' : ` de ${metres(h)}`} relie ${un(top)} à ${un(bas)}.`;
        return {
          params: versCable ? { sol, haut } : { sol, cable: h },
          statement: versCable
            ? `${debut} ${cap(le(top))} est ${metres(haut)} plus haut, et décal${top.f ? 'ée' : 'é'} de ${metres(sol)} à l'horizontale. Quelle est la longueur ${cable.startsWith('Une') ? `de la ${cable.split(' ')[1]}` : 'du câble'} ?`
            : `${debut} ${cap(le(top))} est décal${top.f ? 'ée' : 'é'} de ${metres(sol)} à l'horizontale. À quelle hauteur est-${top.f ? 'elle' : 'il'} au-dessus ${de(le(bas)).replace('de le ', 'du ')} ?`,
          figure: { type: 'right', a: sol, b: haut, names: ['', '', ''], labels: { a: metres(sol), b: versCable ? metres(haut) : '?', c: versCable ? '?' : metres(h) } },
          good, show: metres,
          wrong: versCable ? [
            [a + b, 'Tu as additionné les longueurs. Avec Pythagore, on additionne leurs carrés.'],
            [h + 1, 'Vérifie : le carré de ta réponse doit être égal à la somme des carrés.'],
            [Math.abs(b - a), 'L\'hypoténuse est le plus long côté du triangle.'],
            [h + 2, 'Vérifie : le carré de ta réponse doit être égal à la somme des carrés.']
          ] : [
            [h - sol, 'Tu as soustrait les longueurs. Avec Pythagore, on soustrait leurs carrés.'],
            [h + sol, `${cable} est l'hypoténuse : la hauteur est forcément plus courte.`],
            [good + 1, 'Vérifie : la somme des carrés doit être égale au carré de l\'hypoténuse.'],
            [good + 2, 'Vérifie : la somme des carrés doit être égale au carré de l\'hypoténuse.']
          ],
          steps: versCable
            ? ['Le triangle est rectangle et on cherche l\'hypoténuse.', `${carre(sol)} + ${carre(haut)} = ${num(sol * sol)} + ${num(haut * haut)} = ${num(h * h)}.`, `${h} × ${h} = ${num(h * h)}, donc la longueur est ${metres(h)}.`]
            : [`Le triangle est rectangle et l'hypoténuse mesure ${metres(h)}.`, `${carre(h)} ${MINUS} ${carre(sol)} = ${num(h * h)} ${MINUS} ${num(sol * sol)} = ${num(haut * haut)}.`, `${haut} × ${haut} = ${num(haut * haut)}, donc la hauteur est ${metres(haut)}.`]
        };
      },

      pyth_egalite(r) {
        const names = shuffle(r, [...r.pick(NOMS)]);
        const [R, P, Q] = names;
        const cote = (a, b) => [a, b].sort().join('');
        const [hyp, l1, l2] = [cote(P, Q), cote(R, P), cote(R, Q)];
        const eq = (a, b, c, op = '+') => `${a}^{2} = ${b}^{2} ${op} ${c}^{2}`;
        return {
          params: { droit: R, p: P, q: Q },
          statement: `Le triangle ${[...names].sort().join('')} est rectangle en ${R}. Quelle égalité est vraie ?`,
          good: eq(hyp, l1, l2),
          wrong: [
            [eq(l1, hyp, l2), `[${l1}] est un côté de l'angle droit. L'hypoténuse est [${hyp}], en face de ${R}.`],
            [eq(l2, l1, hyp), `[${l2}] est un côté de l'angle droit. L'hypoténuse est [${hyp}], en face de ${R}.`],
            [`${hyp} = ${l1} + ${l2}`, 'L\'égalité porte sur les carrés des longueurs, pas sur les longueurs.']
          ],
          steps: [`L'hypoténuse est le côté opposé à l'angle droit : [${hyp}].`, 'Son carré est égal à la somme des carrés des deux autres côtés.', `${eq(hyp, l1, l2)}.`]
        };
      },

      pyth_reciproque(r) {
        const vrai = r.chance(0.6);
        const [a, b, h] = vrai ? r.pick(TRIPLETS.filter((t) => t[2] <= 15 && t[0] > 2)) : r.pick([[4, 5, 6], [5, 6, 8], [4, 6, 7], [6, 7, 9], [2, 3, 4], [5, 7, 9], [6, 8, 11], [7, 8, 10], [4, 7, 8], [5, 11, 12], [3, 5, 6]]);
        const [A, B, C] = shuffle(r, [...r.pick(NOMS)]);
        const T = [A, B, C].sort().join('');
        const cote = (p, q) => [p, q].sort().join('');
        // L'angle droit éventuel est en A, face à [BC].
        const cotes = shuffle(r, [[cote(A, B), a], [cote(A, C), b], [cote(B, C), h]]);
        const somme = a * a + b * b;
        const oui = (s) => `Oui, en ${s}`;
        const non = 'Non, il n\'est pas rectangle';
        return {
          params: Object.fromEntries(cotes),
          statement: `Dans le triangle ${T}, ${cotes.map(([s, x]) => `${s} = ${cm(x)}`).join(', ')}. Est-il rectangle ?`,
          good: vrai ? oui(A) : non,
          wrong: vrai ? [
            [non, `Compare le carré du plus grand côté : ${carre(h)} = ${h * h} et ${carre(a)} + ${carre(b)} = ${somme}.`],
            [oui(B), `L'angle droit est en face du plus grand côté, [${cote(B, C)}].`],
            [oui(C), `L'angle droit est en face du plus grand côté, [${cote(B, C)}].`]
          ] : [A, B, C].map((s) => [oui(s), s === A ? `${a * a} + ${b * b} = ${somme}, mais ${carre(h)} = ${h * h} : ce n'est pas égal.` : `L'hypoténuse serait le plus grand côté, [${cote(B, C)}]. L'angle droit ne peut pas être en ${s}.`]),
          steps: [`Le plus grand côté est [${cote(B, C)}] : ${carre(h)} = ${h * h}.`, `Les deux autres : ${carre(a)} + ${carre(b)} = ${a * a} + ${b * b} = ${somme}.`,
            vrai ? `C'est égal : le triangle est rectangle en ${A}. Réponse : ${oui(A)}.` : `Ce n'est pas égal. Réponse : ${non}.`]
        };
      },

      pyth_carre(r) {
        const [a, b] = [r.int(2, 9), r.int(2, 9)];
        if (a >= b) return null;
        const [A, B, C] = r.pick(NOMS);
        const versHyp = r.chance(0.6);
        const good = versHyp ? a * a + b * b : b * b - a * a;
        const S = versHyp ? `${B}${C}` : `${A}${C}`;
        return {
          params: { a, b, cherche: versHyp ? 'hypotenuse' : 'cote' },
          statement: `Le triangle ${A + B + C} est rectangle en ${A}. ${A}${B} = ${cm(a)} et ${versHyp ? `${A}${C}` : `${B}${C}`} = ${cm(b)}. Que vaut ${S}^{2} ?`,
          good,
          wrong: [
            [versHyp ? (a + b) ** 2 : (b - a) ** 2, `Tu as calculé le carré de la ${versHyp ? 'somme' : 'différence'}. Il faut d'abord mettre chaque longueur au carré.`],
            [versHyp ? b * b - a * a : a * a + b * b, versHyp ? `[${S}] est l'hypoténuse : on additionne les carrés.` : `[${S}] n'est pas l'hypoténuse : on soustrait les carrés.`],
            [versHyp ? 2 * a + 2 * b : 2 * b - 2 * a, 'Mettre au carré, c\'est multiplier le nombre par lui-même, pas par 2.'],
            [good + 1, 'Revois les carrés.']
          ],
          steps: [versHyp ? `[${S}] est l'hypoténuse : ${S}^{2} = ${A}${B}^{2} + ${A}${C}^{2}.` : `L'hypoténuse est [${B}${C}] : ${S}^{2} = ${B}${C}^{2} ${MINUS} ${A}${B}^{2}.`,
            versHyp ? `${S}^{2} = ${carre(a)} + ${carre(b)} = ${a * a} + ${b * b} = ${good}.` : `${S}^{2} = ${carre(b)} ${MINUS} ${carre(a)} = ${b * b} ${MINUS} ${a * a} = ${good}.`]
        };
      }
    }
  },

  thales: {
    name: 'Théorème de Thalès',
    templates: {
      thales_longueur(r) {
        const T = r.pick(THALES);
        const [A, B, C, M, N] = T;
        const [am, k, mn] = [r.int(2, 6), r.pick([2, 3, 4, 5, 1.5, 2.5]), r.int(2, 9)];
        const [ab, bc] = [am * k, mn * k];
        if (!Number.isInteger(ab) || !Number.isInteger(bc) || bc > 40) return null;
        const versGrand = r.chance(0.6);
        const [cherche, donne] = versGrand ? [`${B}${C}`, [`${M}${N}`, mn]] : [`${M}${N}`, [`${B}${C}`, bc]];
        return {
          params: { am, ab, donne: donne[1], cherche: versGrand ? 'BC' : 'MN' },
          statement: `${configuration(T)}. ${A}${M} = ${cm(am)}, ${A}${B} = ${cm(ab)}, ${donne[0]} = ${cm(donne[1])}. Combien mesure ${cherche} ?`,
          figure: { type: 'thales', r1: 1 / k, r2: 1 / k, names: T, labels: { AM: cm(am), AB: cm(ab), [versGrand ? 'MN' : 'BC']: cm(donne[1]), [versGrand ? 'BC' : 'MN']: '?' } },
          answer: versGrand ? bc : mn, unit: 'cm',
          steps: [`(${M}${N}) // (${B}${C}), donc ${frac(A + M, A + B)} = ${frac(M + N, B + C)}.`,
            `${A}${B} ÷ ${A}${M} = ${ab} ÷ ${am} = ${num(k)} : le grand triangle est ${num(k)} fois plus grand.`,
            versGrand ? `${B}${C} = ${mn} × ${num(k)} = ${bc}, donc ${cm(bc)}.` : `${M}${N} = ${bc} ÷ ${num(k)} = ${mn}, donc ${cm(mn)}.`]
        };
      },

      thales_egalite(r) {
        const T = r.pick(THALES);
        const [A, B, C, M, N] = T;
        const [am, ab, an, ac, mb, nc, mn, bc] = [A + M, A + B, A + N, A + C, M + B, N + C, M + N, B + C];
        const trio = (p, q, s) => [p, q, s].map(([x, y]) => frac(x, y)).join(' = ');
        const inverse = r.chance(0.5);
        const good = inverse ? trio([ab, am], [ac, an], [bc, mn]) : trio([am, ab], [an, ac], [mn, bc]);
        return {
          params: { noms: T.join('') },
          statement: `${configuration(T)}. Quelle égalité donne le théorème de Thalès ?`,
          figure: { type: 'thales', r1: 0.6, r2: 0.6, names: T, labels: {} },
          good,
          wrong: [
            [inverse ? trio([ab, mb], [ac, nc], [bc, mn]) : trio([am, mb], [an, nc], [mn, bc]), `[${mb}] n'est pas un côté des deux triangles. Utilise ${ab}, le côté entier.`],
            [inverse ? trio([ab, am], [an, ac], [bc, mn]) : trio([am, ab], [ac, an], [mn, bc]), 'Garde toujours le même ordre : petit triangle sur grand triangle, ou l\'inverse.'],
            [inverse ? trio([ab, an], [ac, am], [bc, mn]) : trio([am, ac], [an, ab], [mn, bc]), `Compare des côtés portés par la même droite : ${am} avec ${ab}, ${an} avec ${ac}.`]
          ],
          steps: [`Les triangles ${A + M + N} et ${A + B + C} ont des côtés proportionnels.`, `On compare ${am} avec ${ab}, ${an} avec ${ac} et ${mn} avec ${bc}, toujours dans le même ordre.`, `${good}.`]
        };
      },

      thales_ombre(r, c) {
        const [am, k, mn] = [r.int(2, 5), r.int(2, 5), r.int(2, 6) / 2];
        const { objet, paroi } = c.lampe;
        const [ab, bc] = [am * k, clean(mn * k)];
        const e = objet.f ? 'e' : '';
        return {
          params: { am, ab, mn },
          statement: `Une lampe posée au sol en A éclaire ${un(objet)} de hauteur MN = ${metres(mn)}, situé${e} à AM = ${metres(am)}. Son ombre BC se projette sur ${paroi}, à AB = ${metres(ab)}. Quelle est la hauteur de l'ombre ?`,
          figure: { type: 'thales', ground: true, r1: 1 / k, r2: 1 / k, names: ['A', 'B', 'C', 'M', 'N'], ratio: bc / ab, labels: { AM: metres(am), AB: metres(ab), MN: metres(mn), BC: '?' } },
          answer: bc, unit: 'm',
          steps: [`${cap(le(objet))} et ${paroi} sont à la verticale, donc (MN) // (BC).`, `AB ÷ AM = ${ab} ÷ ${am} = ${k} : tout est ${k} fois plus grand.`, `BC = ${num(mn)} × ${k} = ${num(bc)}, donc ${metres(bc)}.`]
        };
      },

      thales_morceaux(r) {
        const T = r.pick(THALES);
        const [A, B, C, M, N] = T;
        const [am, mb, k] = [r.int(2, 8), r.int(1, 8), r.int(2, 5)];
        const ab = am + mb;
        const [mn, bc] = [am * k, ab * k];
        if (am === mb || gcd(am, mb) > 1 || bc > 45) return null;
        return {
          params: { am, mb, mn },
          statement: `${configuration(T)}. ${A}${M} = ${cm(am)}, ${M}${B} = ${cm(mb)} et ${M}${N} = ${cm(mn)}. Combien mesure ${B}${C} ?`,
          figure: { type: 'thales', r1: am / ab, r2: am / ab, names: T, labels: { AM: cm(am), MB: cm(mb), MN: cm(mn), BC: '?' } },
          good: bc, show: cm,
          wrong: [
            [mb * k, `Tu as utilisé ${M}${B}. Le côté du grand triangle est ${A}${B} = ${am} + ${mb}.`],
            [mn + mb, `Tu as ajouté ${mb}. Les longueurs sont proportionnelles : on multiplie.`],
            [mn * 2, 'Rien ne dit que le grand triangle est deux fois plus grand.'],
            [bc + k, 'Revois la multiplication.']
          ],
          steps: [`Côté du grand triangle : ${A}${B} = ${am} + ${mb} = ${ab}.`, `Thalès : ${frac(am, ab)} = ${frac(mn, B + C)}. Or ${mn} = ${am} × ${k}.`, `${B}${C} = ${ab} × ${k} = ${bc}, donc ${cm(bc)}.`]
        };
      },

      thales_perimetre(r) {
        const T = r.pick(THALES);
        const [A, B, C, M, N] = T;
        const [am, k] = [r.int(2, 6), r.int(2, 5)];
        // Dans un triangle, un côté est plus court que la moitié du périmètre.
        const p = r.int(2 * am + 1, 20);
        return {
          params: { am, ab: am * k, p },
          statement: `${configuration(T)}. ${A}${M} = ${cm(am)} et ${A}${B} = ${cm(am * k)}. Le périmètre de ${A + M + N} est ${cm(p)}. Quel est celui de ${A + B + C} ?`,
          figure: { type: 'thales', r1: 1 / k, r2: 1 / k, names: T, labels: { AM: cm(am), AB: cm(am * k) } },
          good: p * k, show: cm,
          wrong: [
            [p + am * k - am, `Tu as ajouté la différence des côtés. Chaque côté est multiplié par ${k}.`],
            [p * k * k, `Multiplier par ${k} × ${k} vaut pour les aires. Un périmètre est une longueur.`],
            [p * am, `Le coefficient est ${A}${B} ÷ ${A}${M} = ${k}, pas ${am}.`],
            [p + k, `On multiplie par ${k}, on n'ajoute pas ${k}.`]
          ],
          steps: [`${A}${B} ÷ ${A}${M} = ${am * k} ÷ ${am} = ${k}.`, `Avec Thalès, les trois côtés sont multipliés par ${k}, donc le périmètre aussi.`, `${p} × ${k} = ${p * k}, donc ${cm(p * k)}.`]
        };
      }
    }
  },

  moyennes: {
    name: 'Moyennes',
    templates: {
      moy_simple(r, c) {
        const m = r.pick(c.mesures);
        const count = r.pick([3, 4, 5]);
        const values = Array.from({ length: count }, () => r.int(m.min, m.max));
        const somme = values.reduce((s, x) => s + x, 0);
        if (somme % count || new Set(values).size < count) return null;
        return {
          params: Object.fromEntries(values.map((x, i) => [`x${i + 1}`, x])),
          statement: `${m.releve} : ${values.map((x) => qte(x, m.u)).join(' ; ')}. Calcule ${m.moyenne}.`,
          answer: somme / count, unit: m.u,
          steps: [`On additionne : ${values.join(' + ')} = ${somme}.`, `Il y a ${count} valeurs : ${somme} ÷ ${count} = ${somme / count}, donc ${qte(somme / count, m.u)}.`]
        };
      },

      moy_ponderee(r, c) {
        const { objet, g } = c.grammes;
        const [g1, g2] = shuffle(r, g);
        const [n1, n2] = [r.int(1, 8), r.int(1, 8)];
        const total = n1 * g1 + n2 * g2;
        const good = total / (n1 + n2);
        if (n1 === n2 || !Number.isInteger(good) || good * 2 === g1 + g2) return null;
        return {
          params: { n1, g1, n2, g2 },
          statement: `Tu pèses ${n(n1, objet)} de ${qte(g1, 'g')} et ${n(n2, objet)} de ${qte(g2, 'g')}. Quelle est la masse moyenne ${de(un(objet))} ?`,
          good, show: (x) => qte(x, 'g'),
          wrong: [
            [(g1 + g2) / 2, `Tu as fait la moyenne de ${g1} et ${g2}. Il n'y a pas autant d'objets de chaque masse.`],
            [total / 2, 'Divise par le nombre d\'objets, pas par 2.'],
            [total, `C'est la masse totale. Il reste à diviser par ${n1 + n2}.`],
            [good + 5, 'Revois la masse totale.']
          ],
          steps: [`Masse totale : ${n1} × ${g1} + ${n2} × ${g2} = ${num(n1 * g1)} + ${num(n2 * g2)} = ${num(total)}.`, `Nombre d'objets : ${n1} + ${n2} = ${n1 + n2}.`, `${num(total)} ÷ ${n1 + n2} = ${good}, donc ${qte(good, 'g')}.`]
        };
      },

      moy_manquante(r) {
        const count = r.pick([3, 4]);
        const M = r.int(8, 20);
        const known = Array.from({ length: count - 1 }, () => M + r.int(-5, 5));
        const somme = known.reduce((s, x) => s + x, 0);
        const x = M * count - somme;
        if (x < 3 || x > 30 || new Set([...known, x, M]).size < count + 1) return null;
        return {
          params: { M, count, ...Object.fromEntries(known.map((v, i) => [`x${i + 1}`, v])) },
          statement: `Après ${count} plongées, tu as ramassé en moyenne ${M} perles par plongée. Les ${count === 3 ? 'deux' : 'trois'} premières ont rapporté ${known.slice(0, -1).join(', ')} et ${known.at(-1)} perles. Combien de perles a rapporté la dernière ?`,
          answer: x, unit: 'perles',
          steps: [`Total des ${count} plongées : ${count} × ${M} = ${M * count}.`, `Déjà ramassé : ${known.join(' + ')} = ${somme}.`, `Dernière plongée : ${M * count} ${MINUS} ${somme} = ${x}, donc ${qte(x, 'perles')}.`]
        };
      },

      moy_ajout(r) {
        const [count, M, d] = [r.int(2, 5), r.int(8, 20), nonZero(r, 4)];
        const x = M + d * (count + 1);
        const good = M + d;
        if (x < 2) return null;
        return {
          params: { count, M, x },
          statement: `Après ${count} plongées, ta moyenne est de ${M} perles par plongée. La plongée suivante rapporte ${x} perles. Quelle est ta nouvelle moyenne ?`,
          good, show: (v) => qte(v, 'perles'),
          wrong: [
            [(M + x) / 2, `Tu as fait la moyenne de ${M} et ${x}. L'ancienne moyenne compte pour ${count} plongées.`],
            [M, 'La nouvelle plongée change la moyenne.'],
            [good + (d > 0 ? 1 : -1), 'Revois le nombre total de perles.'],
            [good + (d > 0 ? 2 : -2), 'Revois le nombre total de perles.']
          ],
          steps: [`Total après ${count} plongées : ${count} × ${M} = ${count * M}.`, `Avec la suivante : ${count * M} + ${x} = ${count * M + x}.`, `${count * M + x} ÷ ${count + 1} = ${good}, donc ${qte(good, 'perles')}.`]
        };
      },

      moy_decalage(r, c) {
        const m = r.pick(c.mesures);
        const [count, M, d] = [r.int(4, 12), r.int(m.min, m.max), r.int(2, 5)];
        const plusHaut = r.chance(0.6);
        const good = plusHaut ? M + d : M - d;
        if (d === count) return null;
        return {
          params: { count, M, d, sens: plusHaut ? 1 : -1 },
          statement: `${m.releve} : la moyenne de ${count} mesures est ${qte(M, m.u)}. L'appareil était mal réglé : chaque mesure doit être ${plusHaut ? 'augmentée' : 'diminuée'} de ${qte(d, m.u)}. Quelle est la moyenne corrigée ?`,
          good, show: (x) => qte(x, m.u),
          wrong: [
            [M, 'Si toutes les valeurs changent dans le même sens, la moyenne change aussi.'],
            [plusHaut ? M - d : M + d, `Les mesures ${plusHaut ? 'augmentent' : 'diminuent'} : la moyenne aussi.`],
            [plusHaut ? M + count * d : M + 2 * d, plusHaut ? `Le total augmente de ${count} × ${d}, mais il est ensuite divisé par ${count}.` : 'La moyenne ne peut pas monter quand toutes les mesures baissent.']
          ],
          steps: [`Le total ${plusHaut ? 'augmente' : 'diminue'} de ${count} × ${d} = ${count * d}.`, `On divise par ${count} : la moyenne ${plusHaut ? 'augmente' : 'diminue'} de ${d}.`, `${M} ${plusHaut ? '+' : MINUS} ${d} = ${good}, donc ${qte(good, m.u)}.`]
        };
      }
    }
  }
};
