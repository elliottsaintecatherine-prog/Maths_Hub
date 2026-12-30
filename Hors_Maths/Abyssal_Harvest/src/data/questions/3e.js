/** Gabarits de 3e. Même format que 6e.js. */
import { MINUS, X, angle, cap, clean, de, frac, gcd, le, lin, n, nonZero, num, par, plus, poly, polyKey, qte, rat, shuffle, sqrt, un } from './outils.js';

const cm = (x) => qte(x, 'cm');
const metres = (x) => qte(x, 'm');
const NOMS = ['ABC', 'EFG', 'RST', 'KLM', 'IJK', 'DOR'];
const cote = (p, q) => [p, q].sort().join('');

/** Racine écrite k√m, avec sa valeur. */
const racine = (k, m) => ({ t: (k === 1 ? '' : num(k)) + sqrt(m), v: k * Math.sqrt(m) });
/** Ensemble de solutions « −3 et 5 », dans l'ordre croissant ; chaque solution est un choix { t, v } ou un nombre. */
function solutions(...list) {
  const items = list.map((x) => (typeof x === 'number' ? { t: num(x), v: x } : x)).sort((p, q) => p.v - q.v);
  const distinct = items.filter((x, i) => !i || x.v !== items[i - 1].v);
  return { t: distinct.map(({ t }) => t).join(' et ') + (distinct.length === 1 ? ' seulement' : ''), v: `S${distinct.map(({ v }) => v.toFixed(6))}` };
}

/** Valeurs trigonométriques exactes (0,5 et 1) ou arrondies au dixième. */
const TRIGO = {
  sin: { 24: 0.4, 30: 0.5, 37: 0.6, 44: 0.7, 53: 0.8, 64: 0.9 },
  cos: { 26: 0.9, 37: 0.8, 46: 0.7, 53: 0.6, 60: 0.5, 66: 0.4 },
  tan: { 22: 0.4, 31: 0.6, 39: 0.8, 45: 1, 50: 1.2, 56: 1.5 }
};
const exact = (f, deg) => ['sin30', 'cos60', 'tan45'].includes(f + deg);
const donnee = (f, deg) => `${f} ${qte(deg, '°')} ${exact(f, deg) ? '=' : '≈'} ${num(TRIGO[f][deg])}`;

/** Droites de la réciproque de Thalès : A, B, C, M sur [AB], N sur [AC]. */
const THALES = [['A', 'B', 'C', 'M', 'N'], ['S', 'E', 'F', 'P', 'R'], ['O', 'A', 'B', 'C', 'D'], ['I', 'K', 'L', 'G', 'H']];
const place = ([A, B, C, M, N]) => `${M} est sur [${A}${B}] et ${N} est sur [${A}${C}]`;

export const TROISIEME = {
  identites_remarquables: {
    name: 'Identités remarquables',
    templates: {
      ident_carre(r) {
        const [a, b] = [r.pick([1, 1, 1, 2, 3]), nonZero(r, 9)];
        if (gcd(a, b) > 1) return null;
        const p = lin(a, b).t;
        const good = poly(a * a, 2 * a * b, b * b);
        const ax = lin(a, 0).t;
        return {
          params: { expr: `(${p})^{2}`, a, b },
          statement: `Développe (${p})^{2}.`,
          good,
          wrong: [
            [poly(a * a, 0, b * b), `Tu as oublié le double produit : 2 × ${ax} × ${num(Math.abs(b))}.`],
            [poly(a * a, a * b, b * b), 'Le produit des deux termes compte deux fois : c\'est le double produit.'],
            ...(b < 0 ? [[poly(a * a, 2 * a * b, -b * b), `Le dernier terme est un carré : ${par(b)}^{2} est positif.`], [poly(a * a, 0, -b * b), 'C\'est le développement d\'un produit (a + b)(a − b), pas d\'un carré.']] : []),
            ...(a > 1 ? [[poly(a, 2 * a * b, b * b), `Le carré de ${ax} est ${a * a}${X}^{2} : le ${a} est aussi au carré.`]] : []),
            [poly(a * a, 2 * a * b, 2 * Math.abs(b)), `Le dernier terme est ${Math.abs(b)}^{2} = ${b * b}, pas 2 × ${Math.abs(b)}.`]
          ].filter(([{ v }]) => v !== good.v),
          steps: [`On utilise (a ${b < 0 ? MINUS : '+'} b)^{2} = a^{2} ${b < 0 ? MINUS : '+'} 2ab + b^{2}, avec a = ${ax} et b = ${Math.abs(b)}.`,
            `Double produit : 2 × ${ax} × ${Math.abs(b)} = ${lin(2 * a * Math.abs(b), 0).t}.`, `(${p})^{2} = ${good.t}.`]
        };
      },

      ident_conjugues(r) {
        const [a, b] = [r.pick([1, 1, 2, 3, 4, 5]), r.int(1, 10)];
        if (gcd(a, b) > 1) return null;
        const [p, q] = shuffle(r, [lin(a, b).t, lin(a, -b).t]);
        const good = poly(a * a, 0, -b * b);
        const ax = lin(a, 0).t;
        return {
          params: { expr: `(${p})(${q})`, a, b },
          statement: `Développe (${p})(${q}).`,
          good,
          wrong: [
            [poly(a * a, 0, b * b), `${b} × (${MINUS}${b}) est négatif : le second carré est soustrait.`],
            [poly(a * a, -2 * a * b, b * b), 'C\'est le développement de (a − b)^{2}. Ici, les signes sont différents.'],
            [poly(a * a, 0, -2 * b), `${b}^{2} = ${b * b}, ce n'est pas 2 × ${b}.`],
            [poly(a, 0, -b * b), `Le carré de ${ax} est ${a * a}${X}^{2}.`],
            [poly(a * a, 2 * a * b, -b * b), 'Les termes en $x$ sont opposés : ils s\'annulent.']
          ],
          steps: [`On reconnaît (a + b)(a ${MINUS} b) = a^{2} ${MINUS} b^{2}, avec a = ${ax} et b = ${b}.`, a === 1 ? `Ici, b^{2} = ${b}^{2} = ${b * b}.` : `(${ax})^{2} = ${lin(a * a, 0).t}^{2} et ${b}^{2} = ${b * b}.`, `Résultat : ${good.t}.`]
        };
      },

      ident_factoriser(r) {
        const [a, b] = [r.pick([1, 1, 1, 2, 3]), r.int(2, 9)];
        if (gcd(a, b) > 1) return null;
        const forme = r.pick(['difference', 'somme', 'ecart']);
        const [p, m] = [lin(a, b).t, lin(a, -b).t];
        const ax = lin(a, 0).t;
        const A = a * a;
        const B = b * b;
        const carres = { t: `(${p})^{2}`, v: polyKey(A, 2 * a * b, B) };
        const ecarts = { t: `(${m})^{2}`, v: polyKey(A, -2 * a * b, B) };
        const conj = { t: `(${p})(${m})`, v: polyKey(A, 0, -B) };
        const gros = (k) => ({ t: `(${lin(a, k).t})^{2}`, v: polyKey(A, 2 * a * k, k * k) });
        const expr = poly(A, { difference: 0, somme: 2 * a * b, ecart: -2 * a * b }[forme], forme === 'difference' ? -B : B);
        const cas = {
          difference: { good: conj, steps: [`C'est une différence de deux carrés : a^{2} ${MINUS} b^{2} = (a + b)(a ${MINUS} b).`, `${lin(A, 0).t}^{2} est le carré de ${ax}, et ${B} est le carré de ${b}.`],
            wrong: [[ecarts, `En développant (${m})^{2}, on trouve un double produit et un dernier terme positif.`], [{ t: `(${lin(a, B).t})(${lin(a, -B).t})`, v: polyKey(A, 0, -B * B) }, `Prends la racine carrée de ${B} : c'est ${b}.`], [carres, `En développant (${p})^{2}, on trouve un double produit.`]] },
          somme: { good: carres, steps: ['On reconnaît a^{2} + 2ab + b^{2} = (a + b)^{2}.', `a = ${ax}, b = ${b}, et 2ab = 2 × ${ax} × ${b} = ${lin(2 * a * b, 0).t} : c'est bien le terme du milieu.`],
            wrong: [[ecarts, 'Le double produit est positif : il faut un signe + dans la parenthèse.'], [conj, 'Ce produit donnerait une différence de deux carrés, sans terme en $x$.'], [gros(B), `Prends la racine carrée de ${B} : c'est ${b}.`]] },
          ecart: { good: ecarts, steps: [`On reconnaît a^{2} ${MINUS} 2ab + b^{2} = (a ${MINUS} b)^{2}.`, `a = ${ax}, b = ${b}, et 2ab = 2 × ${ax} × ${b} = ${lin(2 * a * b, 0).t} : c'est bien le terme du milieu.`],
            wrong: [[carres, 'Le double produit est négatif : il faut un signe − dans la parenthèse.'], [conj, 'Ce produit donnerait une différence de deux carrés, sans terme en $x$.'], [gros(-B), `Prends la racine carrée de ${B} : c'est ${b}.`]] }
        }[forme];
        return {
          params: { expr: expr.t }, statement: `Factorise ${expr.t}.`, good: cas.good, wrong: cas.wrong,
          steps: [...cas.steps, `${expr.t} = ${cas.good.t}.`]
        };
      },

      ident_calcul(r, c) {
        const [base, e] = [r.pick([20, 30, 40, 50, 60, 70, 80, 90, 100]), r.int(1, 2)];
        const forme = r.pick(['plus', 'moins', 'conj']);
        const [p, q] = { plus: [base + e, base + e], moins: [base - e, base - e], conj: [base + e, base - e] }[forme];
        const good = p * q;
        const objets = r.chance(0.5);
        const calcul = {
          plus: [`${p}^{2} = (${base} + ${e})^{2} = ${base}^{2} + 2 × ${base} × ${e} + ${e}^{2}.`, `${num(base * base)} + ${2 * base * e} + ${e * e} = ${num(good)}.`],
          moins: [`${p}^{2} = (${base} ${MINUS} ${e})^{2} = ${base}^{2} ${MINUS} 2 × ${base} × ${e} + ${e}^{2}.`, `${num(base * base)} ${MINUS} ${2 * base * e} + ${e * e} = ${num(good)}.`],
          conj: [`${p} × ${q} = (${base} + ${e})(${base} ${MINUS} ${e}) = ${base}^{2} ${MINUS} ${e}^{2}.`, `${num(base * base)} ${MINUS} ${e * e} = ${num(good)}.`]
        }[forme];
        return {
          params: { p, q },
          statement: objets ? `Tu observes ${p} rangées de ${n(q, c.carre)} ${c.lieu}. Combien ${de(c.carre.p)} y a-t-il ? Pense à une identité remarquable.`
            : `Calcule de tête ${p === q ? `${p}^{2}` : `${p} × ${q}`} avec une identité remarquable.`,
          answer: good,
          steps: [...(objets ? [`On calcule ${p} × ${q}.`] : []), ...calcul]
        };
      },

      ident_trou(r) {
        const [a, b] = [r.pick([1, 1, 2, 3, 4, 5]), r.int(2, 12)];
        if (gcd(a, b) > 1) return null;
        const s = r.chance(0.5) ? 1 : -1;
        const milieu = r.chance(0.6);
        const signe = s > 0 ? '+' : MINUS;
        const aa = `${lin(a * a, 0).t}^{2}`;
        const k = '$k$';
        return {
          params: { a, b: s * b, cherche: milieu ? 'milieu' : 'fin' },
          statement: `Trouve le nombre ${k} : (${lin(a, s * b).t})^{2} = ${milieu ? `${aa} ${signe} ${k}${X} + ${b * b}` : `${aa} ${signe} ${lin(2 * a * b, 0).t} + ${k}`}.`,
          answer: milieu ? 2 * a * b : b * b,
          steps: [`(a ${signe} b)^{2} = a^{2} ${signe} 2ab + b^{2}, avec a = ${lin(a, 0).t} et b = ${b}.`,
            milieu ? `${k} vient du double produit : 2 × ${a === 1 ? '' : `${a} × `}${b} = ${2 * a * b}, donc ${k} = ${2 * a * b}.` : `${k} est le carré de ${b} : ${b}^{2} = ${b * b}.`]
        };
      }
    }
  },

  racines_carrees: {
    name: 'Racines carrées',
    templates: {
      rac_somme(r) {
        const [a, b, h] = r.pick([[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 6, 10], [4, 3, 5], [2, 5], [1, 7], [4, 6], [3, 7], [2, 9], [5, 8], [4, 9], [6, 7], [10, 3], [10, 7]]);
        const sousRacine = h !== undefined && r.chance(0.5);
        const [A, B] = [a * a, b * b];
        const expr = sousRacine ? sqrt(`${A} + ${B}`) : `${sqrt(A)} + ${sqrt(B)}`;
        return {
          params: { expr },
          statement: `Calcule ${expr}.`,
          good: sousRacine ? h : a + b,
          wrong: [
            sousRacine ? [a + b, `La racine d'une somme n'est pas la somme des racines. Calcule d'abord ${A} + ${B}.`]
              : [racine(1, A + B), 'La somme des racines n\'est pas la racine de la somme. Calcule chaque racine.'],
            [A + B, sousRacine ? 'Il reste à prendre la racine carrée.' : 'Il manque les racines carrées.'],
            [(A + B) / 2, 'La racine carrée n\'est pas la moitié du nombre.'],
            [a * b, 'Tu as multiplié. Ici, c\'est une somme.']
          ],
          steps: sousRacine
            ? [`On calcule d'abord sous la racine : ${A} + ${B} = ${h * h}.`, `${h}^{2} = ${h * h}, donc ${sqrt(h * h)} = ${h}.`]
            : [`${a}^{2} = ${A}, donc ${sqrt(A)} = ${a}.`, `${b}^{2} = ${B}, donc ${sqrt(B)} = ${b}.`, `${a} + ${b} = ${a + b}.`]
        };
      },

      rac_simplifier(r) {
        const [k, m] = [r.pick([2, 3, 4, 5, 6, 10]), r.pick([2, 3, 5, 6, 7])];
        const x = k * k * m;
        if (x > 300) return null;
        return {
          params: { x },
          statement: `Écris ${sqrt(x)} sous la forme a${sqrt('b')}, avec b entier le plus petit possible.`,
          good: racine(k, m),
          wrong: [
            [racine(k * k, m), `${sqrt(k * k)} = ${k} : seul ${k} sort de la racine, pas ${k * k}.`],
            ...(k === 4 ? [] : [[racine(m, k), `C'est ${k * k} qui est un carré parfait : ${k} sort, ${m} reste.`]]),
            [k * m, `${m} n'est pas un carré parfait : il reste sous la racine.`],
            [racine(k + 1, m), `Vérifie : ${k + 1}^{2} × ${m} = ${(k + 1) ** 2 * m}, pas ${x}.`]
          ],
          steps: [`On cherche un carré parfait : ${x} = ${k * k} × ${m}.`, `${sqrt(x)} = ${sqrt(k * k)} × ${sqrt(m)}.`, `${sqrt(k * k)} = ${k}, donc ${sqrt(x)} = ${racine(k, m).t}.`]
        };
      },

      rac_encadrer(r, c) {
        const k = r.int(2, 11);
        const x = r.int(k * k + 1, (k + 1) ** 2 - 1);
        const entre = (a, b = a + 1) => ({ t: `entre ${a} et ${b}`, v: a + b / 1000 });
        const demi = Math.floor(x / 2);
        const contexte = r.chance(0.5);
        return {
          params: { x },
          statement: contexte ? `${r.pick(c.formes)} de forme carrée a une aire de ${qte(x, 'dm²')}. Son côté mesure ${sqrt(x)} dm. Entre quels entiers consécutifs est ce nombre ?`
            : `Entre quels entiers consécutifs se trouve ${sqrt(x)} ?`,
          good: entre(k),
          wrong: [
            [entre(demi), 'La racine carrée n\'est pas la moitié du nombre.'],
            [entre(k + 1), `${k + 1}^{2} = ${(k + 1) ** 2}, c'est déjà plus grand que ${x}.`],
            [entre(k - 1), `${k}^{2} = ${k * k}, c'est encore plus petit que ${x}.`],
            [entre(x - 1, x), `Tu as encadré ${x}, pas sa racine carrée.`]
          ],
          steps: [`On cherche les carrés parfaits autour de ${x}.`, `${k}^{2} = ${k * k} et ${k + 1}^{2} = ${(k + 1) ** 2}, et ${k * k} < ${x} < ${(k + 1) ** 2}.`, `Donc ${sqrt(x)} est ${entre(k).t}.`]
        };
      },

      rac_produit(r) {
        const forme = r.pick(['produit', 'carre', 'quotient']);
        if (forme === 'carre') {
          const [k, m] = [r.int(2, 6), r.pick([2, 3, 5, 7])];
          const expr = `(${racine(k, m).t})^{2}`;
          return {
            params: { expr }, statement: `Calcule ${expr}.`, good: k * k * m,
            wrong: [[k * m, `Le ${k} est aussi au carré : ${k}^{2} = ${k * k}.`], [k * k * m * m, `(${sqrt(m)})^{2} = ${m}, pas ${m * m}.`], [2 * k * m, 'Mettre au carré, ce n\'est pas multiplier par 2.'], [racine(k * k, m), `${sqrt(m)} est aussi au carré : (${sqrt(m)})^{2} = ${m}.`]],
            steps: [`Chaque facteur est mis au carré : ${k}^{2} × (${sqrt(m)})^{2}.`, `${k}^{2} = ${k * k} et (${sqrt(m)})^{2} = ${m}.`, `${k * k} × ${m} = ${k * k * m}.`]
          };
        }
        if (forme === 'produit') {
          const [m, p, q] = [r.pick([2, 3, 5]), r.int(1, 4), r.int(1, 6)];
          const [a, b, good] = [m * p * p, m * q * q, m * p * q];
          if (p === q || a * b > 1000) return null;
          const expr = `${sqrt(a)} × ${sqrt(b)}`;
          return {
            params: { expr }, statement: `Calcule ${expr}.`, good,
            wrong: [[a * b, 'Il manque la racine carrée du produit.'], [racine(1, a + b), 'C\'est un produit : multiplie les nombres sous les racines, ne les additionne pas.'], [a * b / 2, 'La racine carrée n\'est pas la moitié.'], [good + 1, 'Revois la racine carrée du produit.']],
            steps: [`${sqrt('a')} × ${sqrt('b')} = ${sqrt('a × b')}.`, `${a} × ${b} = ${num(a * b)}.`, `${good}^{2} = ${num(a * b)}, donc ${expr} = ${good}.`]
          };
        }
        const [m, k] = [r.pick([2, 3, 5, 6, 7]), r.int(2, 6)];
        const a = m * k * k;
        const expr = frac(sqrt(a), sqrt(m));
        return {
          params: { expr }, statement: `Calcule ${expr}.`, good: k,
          wrong: [[k * k, `Il reste à prendre la racine carrée de ${k * k}.`], [racine(1, a - m), 'C\'est un quotient : divise les nombres sous les racines, ne les soustrais pas.'], [k * k / 2, 'La racine carrée n\'est pas la moitié.'], [k + 1, 'Revois la division.']],
          steps: [`On regroupe sous une seule racine : ${a} ÷ ${m} = ${k * k}.`, `${sqrt(k * k)} = ${k}.`]
        };
      },

      rac_carre(r, c) {
        const k = r.int(3, 15);
        const surface = r.pick(c.surfaces);
        const perimetre = k !== 4 && r.chance(0.5);
        return {
          params: { aire: k * k, cherche: perimetre ? 'perimetre' : 'cote' },
          statement: `${surface} de forme carrée a une aire de ${qte(k * k, 'm²')}. Quel${perimetre ? ' est son périmètre' : 'le est la longueur de son côté'} ?`,
          answer: perimetre ? 4 * k : k, unit: 'm',
          steps: [`Aire d'un carré = côté × côté, donc côté = ${sqrt(k * k)}.`, `${k} × ${k} = ${k * k}, donc le côté mesure ${metres(k)}.`,
            ...(perimetre ? [`Périmètre : 4 × ${k} = ${4 * k}, donc ${metres(4 * k)}.`] : [])]
        };
      }
    }
  },

  equations_produit: {
    name: 'Équations produit',
    templates: {
      prod_solutions(r) {
        const [p, q] = [nonZero(r, 9), nonZero(r, 9)];
        if (p === q || p === -q) return null;
        const [f, g] = [lin(1, -p).t, lin(1, -q).t];
        const good = solutions(p, q);
        return {
          params: { expr: `(${f})(${g})` },
          statement: `Quelles sont les solutions de l'équation (${f})(${g}) = 0 ?`,
          good,
          wrong: [
            [solutions(-p, -q), `Attention aux signes : ${f} = 0 donne ${X} = ${num(p)}, pas ${num(-p)}.`],
            [solutions(p, -q), `Vérifie la seconde parenthèse : ${g} = 0 donne ${X} = ${num(q)}.`],
            [solutions(-p, q), `Vérifie la première parenthèse : ${f} = 0 donne ${X} = ${num(p)}.`]
          ],
          steps: ['Un produit est nul si l\'un de ses facteurs est nul.', `${f} = 0 donne ${X} = ${num(p)}.`, `${g} = 0 donne ${X} = ${num(q)}.`, `Solutions : ${good.t}.`]
        };
      },

      prod_coefficient(r) {
        const [a, b, q] = [r.int(2, 5), nonZero(r, 12), nonZero(r, 7)];
        const p = rat(-b, a);
        if (p.v === q || p.v === -q || (gcd(a, b) !== a && a !== 2)) return null;
        const [f, g] = [lin(a, b).t, lin(1, -q).t];
        const good = solutions(p, q);
        return {
          params: { expr: `(${f})(${g})` },
          statement: `Quelles sont les solutions de l'équation (${f})(${g}) = 0 ?`,
          good,
          wrong: [
            [solutions(-b, q), `${lin(a, 0).t} = ${num(-b)} : il reste à diviser par ${a}.`],
            [solutions(rat(b, a), -q), 'Attention aux signes : quand un terme change de côté, il change de signe.'],
            [solutions(rat(b, a), q), `${f} = 0 donne ${lin(a, 0).t} = ${num(-b)}, pas ${num(b)}.`]
          ],
          steps: ['Un produit est nul si l\'un de ses facteurs est nul.', `${f} = 0 donne ${lin(a, 0).t} = ${num(-b)}, donc ${X} = ${p.t}.`, `${g} = 0 donne ${X} = ${num(q)}.`, `Solutions : ${good.t}.`]
        };
      },

      prod_carre(r) {
        const type = r.pick(['parfait', 'parfait', 'racine', 'negatif']);
        const k = r.int(2, 12);
        const m = r.pick([2, 3, 5, 6, 7, 10, 11, 13]);
        const c = { parfait: k * k, racine: m, negatif: -k * k }[type];
        const s = type === 'racine' ? { t: sqrt(m), v: Math.sqrt(m) } : { t: num(k), v: k };
        const moins = { t: MINUS + s.t, v: -s.v };
        const deux = solutions(moins, s);
        const aucune = { t: 'aucune solution', v: 'S' };
        const demi = c / 2;
        const negatif = type === 'negatif';
        return {
          params: { c },
          statement: `Quelles sont les solutions de l'équation ${X}^{2} = ${num(c)} ?`,
          good: negatif ? aucune : deux,
          wrong: negatif ? [
            [deux, `${k}^{2} et (${MINUS}${k})^{2} valent tous les deux ${k * k}, pas ${num(c)}.`],
            [solutions(moins), `(${MINUS}${k})^{2} = ${k * k} : un carré n'est jamais négatif.`],
            [solutions(demi), `${X}^{2}, c'est ${X} × ${X}, pas 2 × ${X}.`]
          ] : [
            [solutions(s), `Il y a une seconde solution : (${moins.t})^{2} = ${c} aussi.`],
            [solutions(-demi, demi), `${X}^{2}, c'est ${X} × ${X}, pas 2 × ${X}.`],
            [aucune, `${c} est positif : il y a deux solutions opposées.`]
          ],
          steps: negatif
            ? ['Un carré est toujours positif ou nul.', `${num(c)} est négatif : l'équation n'a aucune solution.`]
            : [`${c} est positif : l'équation a deux solutions opposées, ${sqrt(c)} et ${MINUS}${sqrt(c)}.`, ...(type === 'parfait' ? [`${k}^{2} = ${c}, donc ${sqrt(c)} = ${k}.`] : []), `Solutions : ${deux.t}.`]
        };
      },

      prod_factoriser(r) {
        const [a, q] = [r.pick([1, 1, 2, 3, 4]), nonZero(r, 9)];
        const b = -a * q;
        const expr = poly(a, b, 0).t;
        const f = a === 1 ? X : lin(a, 0).t;
        const good = solutions(0, q);
        return {
          params: { expr },
          statement: `Quelles sont les solutions de l'équation ${expr} = 0 ?`,
          good,
          wrong: [
            [solutions(q), `Tu as divisé par ${X} et perdu une solution : 0 convient aussi.`],
            [solutions(0, -q), `Vérifie le signe : ${lin(1, -q).t} = 0 donne ${X} = ${num(q)}.`],
            ...(a > 1 ? [[solutions(0, -b), `Factorise aussi par ${a}, ou divise par ${a} à la fin.`]] : []),
            [solutions(-q, q), `Il y a un terme en ${X} : factorise par ${X} d'abord.`]
          ],
          steps: [`On factorise : ${expr} = ${f}(${lin(1, -q).t}).`, 'Un produit est nul si l\'un de ses facteurs est nul.', `${X} = 0 ou ${lin(1, -q).t} = 0, donc ${X} = 0 ou ${X} = ${num(q)}.`, `Solutions : ${good.t}.`]
        };
      },

      prod_inverse(r) {
        const [p, q] = [nonZero(r, 9), nonZero(r, 9)];
        if (p === q || p === -q) return null;
        const eq = (a, b) => ({ t: `(${lin(1, a).t})(${lin(1, b).t}) = 0`, v: polyKey(1, a + b, a * b) });
        return {
          params: { p, q },
          statement: `Quelle équation a pour solutions ${solutions(p, q).t} ?`,
          good: eq(-p, -q),
          wrong: [
            [eq(p, q), `Remplace ${X} par ${num(p)} : ${num(p)} ${plus(p)} = ${num(2 * p)}, ce n'est pas 0.`],
            [eq(p, -q), `Remplace ${X} par ${num(p)} dans la première parenthèse : on ne trouve pas 0.`],
            [eq(-p, q), `Remplace ${X} par ${num(q)} dans la seconde parenthèse : on ne trouve pas 0.`]
          ],
          steps: [`Pour que ${num(p)} soit solution, il faut le facteur ${lin(1, -p).t}, nul quand ${X} = ${num(p)}.`, `Pour ${num(q)}, il faut le facteur ${lin(1, -q).t}.`, `L'équation est ${eq(-p, -q).t}.`]
        };
      },

      prod_retour(r, c) {
        const [a, T, m] = [r.int(2, 6), r.int(3, 12), r.pick([1, 1, 2])];
        const t = '$t$';
        const facteur = `${num(m * T)} ${MINUS} ${m === 1 ? '' : m}${t}`;
        return {
          params: { a, m, total: m * T },
          statement: `Un robot part explorer le fond ${c.carte}. Au bout de ${t} minutes, sa profondeur est ${a}${t}(${facteur}) mètres. Après combien de minutes est-il de retour à la surface ?`,
          answer: T, unit: 'min',
          steps: [`À la surface, la profondeur est 0 : ${a}${t}(${facteur}) = 0.`, `Un facteur est nul : ${t} = 0 (le départ) ou ${facteur} = 0.`,
            `${facteur} = 0 donne ${t} = ${m === 1 ? T : `${m * T} ÷ ${m} = ${T}`}, donc ${qte(T, 'min')}.`]
        };
      }
    }
  },

  trigonometrie: {
    name: 'Trigonométrie',
    templates: {
      trig_rapport(r) {
        const [R, P, Q] = shuffle(r, [...r.pick(NOMS)]);
        const T = [R, P, Q].sort().join('');
        const f = r.pick(['cos', 'sin', 'tan']);
        const [adj, opp, hyp] = [cote(R, P), cote(R, Q), cote(P, Q)];
        const RAPPORT = { cos: [adj, hyp], sin: [opp, hyp], tan: [opp, adj] };
        const MOT = { cos: 'côté adjacent sur hypoténuse', sin: 'côté opposé sur hypoténuse', tan: 'côté opposé sur côté adjacent' };
        const nom = angle(R + P + Q);
        const good = frac(...RAPPORT[f]);
        return {
          params: { droit: R, sommet: P, autre: Q, f },
          statement: `Le triangle ${T} est rectangle en ${R}. À quel quotient est égal ${f} ${nom} ?`,
          figure: { type: 'right', a: 4, b: 3, names: [R, P, Q], labels: {}, mark: 'P' },
          good,
          wrong: [
            ...['cos', 'sin', 'tan'].filter((g) => g !== f).map((g) => [frac(...RAPPORT[g]), `C'est ${g} ${nom} : ${MOT[g]}.`]),
            [frac(...[...RAPPORT[f]].reverse()), `Tu as inversé le quotient : ${f}, c'est ${MOT[f]}.`]
          ],
          steps: [`Pour ${nom} : l'hypoténuse est [${hyp}], le côté adjacent [${adj}], le côté opposé [${opp}].`, `${{ cos: 'Cosinus', sin: 'Sinus', tan: 'Tangente' }[f]} = ${MOT[f]}.`, `${f} ${nom} = ${good}.`]
        };
      },

      trig_choisir(r) {
        const [R, P, Q] = shuffle(r, [...r.pick(NOMS)]);
        const T = [R, P, Q].sort().join('');
        const S = { adj: cote(R, P), opp: cote(R, Q), hyp: cote(P, Q) };
        const NOM = { adj: 'côté adjacent', opp: 'côté opposé', hyp: 'hypoténuse' };
        const [f, u, v] = r.pick([['cos', 'adj', 'hyp'], ['sin', 'opp', 'hyp'], ['tan', 'opp', 'adj']]);
        const [connu, cherche] = shuffle(r, [u, v]);
        const autres = { cos: 'le côté adjacent et l\'hypoténuse', sin: 'le côté opposé et l\'hypoténuse', tan: 'le côté opposé et le côté adjacent' };
        const deg = r.pick([25, 28, 32, 35, 40, 48, 52, 55, 65]);
        const nom = angle(R + P + Q);
        const outil = { cos: 'le cosinus', sin: 'le sinus', tan: 'la tangente' };
        return {
          params: { droit: R, sommet: P, autre: Q, connu: S[connu], cherche: S[cherche] },
          statement: `Le triangle ${T} est rectangle en ${R}. On connaît ${nom} = ${qte(deg, '°')} et la longueur ${S[connu]}. Quel outil permet de calculer directement ${S[cherche]} ?`,
          figure: { type: 'right', a: 4, b: 3, names: [R, P, Q], labels: {}, mark: 'P' },
          good: outil[f],
          wrong: [
            ...['cos', 'sin', 'tan'].filter((g) => g !== f).map((g) => [outil[g], `${cap(outil[g])} relie ${autres[g]}. Ce n'est pas le cas ici.`]),
            ['le théorème de Pythagore', 'Avec Pythagore, il faut déjà connaître deux longueurs.']
          ],
          steps: [`Pour ${nom}, [${S[connu]}] est ${connu === 'hyp' ? 'l\'' : 'le '}${NOM[connu]}.`, `[${S[cherche]}] est ${cherche === 'hyp' ? 'l\'' : 'le '}${NOM[cherche]}.`, `L'outil qui relie ces deux côtés est ${outil[f]}.`]
        };
      },

      trig_longueur(r) {
        const f = r.pick(['cos', 'sin', 'tan']);
        const deg = Number(r.pick(Object.keys(TRIGO[f])));
        const k = TRIGO[f][deg];
        const L = r.pick([2, 3, 4, 5, 6, 8, 10, 20]);
        const [R, P, Q] = r.pick(NOMS);
        const [adj, opp, hyp] = [R + P, R + Q, P + Q];
        const [cherche, connu] = { cos: [adj, hyp], sin: [opp, hyp], tan: [opp, adj] }[f];
        const cles = { [adj]: 'a', [opp]: 'b', [hyp]: 'c' };
        const rad = deg * Math.PI / 180;
        const nom = angle(R + P + Q);
        const ex = exact(f, deg);
        return {
          params: { f, deg, k, L },
          statement: `Le triangle ${R + P + Q} est rectangle en ${R}, ${nom} = ${qte(deg, '°')} et ${connu} = ${cm(L)}. On donne ${donnee(f, deg)}. ${ex ? `Combien mesure ${cherche} ?` : `Avec cette valeur, combien trouves-tu pour ${cherche} ?`}`,
          figure: { type: 'right', a: Math.cos(rad), b: Math.sin(rad), names: [R, P, Q], labels: { [cles[connu]]: cm(L), [cles[cherche]]: '?' }, mark: 'P', markLabel: qte(deg, '°') },
          answer: L * k, unit: 'cm',
          steps: [`${f} ${nom} = ${frac(cherche, connu)}.`, `Donc ${cherche} = ${connu} × ${f} ${qte(deg, '°')}.`, `${cherche} ${ex ? '=' : '≈'} ${L} × ${num(k)} = ${num(L * k)}, soit ${cm(L * k)}.`]
        };
      },

      trig_cable(r, c) {
        const deg = r.pick([30, 37, 53]);
        const L = r.pick([10, 20, 30, 40, 50]);
        const [s, k] = { 30: [0.5, 0.87], 37: [0.6, 0.8], 53: [0.8, 0.6] }[deg];
        const { cable, haut: top, bas } = c.lien;
        const hauteur = r.chance(0.6);
        const good = L * (hauteur ? s : k);
        if (deg === 30 && !hauteur) return null;
        const rad = deg * Math.PI / 180;
        const leCable = `${cable.startsWith('Une') ? 'La' : 'Le'} ${cable.split(' ')[1]}`;
        const [ex, env] = deg === 30 ? ['=', ''] : ['≈', ' environ'];
        return {
          params: { deg, L, sin: s, cos: k, cherche: hauteur ? 'hauteur' : 'horizontale' },
          statement: `${cable} de ${metres(L)} relie ${un(bas)} à ${un(top)}. ${cable.startsWith('Une') ? 'Elle' : 'Il'} fait ${qte(deg, '°')} avec l'horizontale. On donne sin ${qte(deg, '°')} ${ex} ${num(s)} et cos ${qte(deg, '°')} ≈ ${num(k)}. ${hauteur
            ? `De quelle hauteur${env} ${le(top)} domine-t-${top.f ? 'elle' : 'il'} ${le(bas)} ?` : `Quelle est${env && ', environ,'} la distance horizontale entre les deux ?`}`,
          figure: { type: 'right', a: Math.cos(rad), b: Math.sin(rad), names: ['', '', ''], labels: { c: metres(L), [hauteur ? 'b' : 'a']: '?' }, mark: 'P', markLabel: qte(deg, '°') },
          good, show: metres,
          wrong: [
            [L * (hauteur ? k : s), hauteur ? 'Tu as utilisé le cosinus : il donne la distance horizontale.' : 'Tu as utilisé le sinus : il donne la hauteur.'],
            [L, `C'est la longueur totale. ${leCable} est l'hypoténuse, le plus long côté du triangle.`],
            [L * 2, `${leCable} est l'hypoténuse : aucun côté ne peut être plus long.`],
            [good + 1, 'Revois la multiplication.']
          ],
          steps: [`L'hypoténuse mesure ${metres(L)}. On cherche le côté ${hauteur ? 'opposé' : 'adjacent'} à l'angle de ${qte(deg, '°')}.`,
            `${hauteur ? 'Hauteur' : 'Distance'} = ${L} × ${hauteur ? 'sin' : 'cos'} ${qte(deg, '°')}.`, `${L} × ${num(hauteur ? s : k)} = ${num(good)}, donc${env} ${metres(good)}.`]
        };
      },

      trig_valeur(r) {
        const [a, b, h] = r.pick([[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13], [8, 15, 17], [15, 8, 17], [7, 24, 25], [24, 7, 25]]);
        const [R, P, Q] = r.pick(NOMS);
        const f = r.pick(['cos', 'sin', 'tan']);
        const [adj, opp, hyp] = [R + P, R + Q, P + Q];
        const V = { cos: [a, h], sin: [b, h], tan: [b, a] };
        const L = { cos: [adj, hyp], sin: [opp, hyp], tan: [opp, adj] };
        const nom = angle(R + P + Q);
        const f2 = (g) => ({ t: frac(...V[g]), v: V[g][0] / V[g][1] });
        return {
          params: { a, b, h, f },
          statement: `Le triangle ${R + P + Q} est rectangle en ${R}. ${adj} = ${cm(a)}, ${opp} = ${cm(b)} et ${hyp} = ${cm(h)}. Que vaut ${f} ${nom} ?`,
          figure: { type: 'right', a, b, names: [R, P, Q], labels: { a: cm(a), b: cm(b), c: cm(h) }, mark: 'P' },
          good: f2(f),
          wrong: [
            ...['cos', 'sin', 'tan'].filter((g) => g !== f).map((g) => [f2(g), `C'est ${g} ${nom} = ${frac(...L[g])}.`]),
            [{ t: frac(V[f][1], V[f][0]), v: V[f][1] / V[f][0] }, `Tu as inversé le quotient : ${f} ${nom} = ${frac(...L[f])}.`]
          ],
          steps: [`Pour ${nom} : [${adj}] est le côté adjacent, [${opp}] le côté opposé, [${hyp}] l'hypoténuse.`, `${f} ${nom} = ${frac(...L[f])} = ${frac(...V[f])}.`]
        };
      },

      trig_angle(r) {
        const f = r.pick(['cos', 'sin', 'tan']);
        const table = Object.entries(TRIGO[f]).map(([deg, v]) => [Number(deg), v]);
        const [deg, k] = r.pick(table);
        const connu = r.pick([5, 10, 20, 30]);
        const petit = clean(connu * k);
        if (!Number.isInteger(petit) || petit === connu) return null;
        const [R, P, Q] = r.pick(NOMS);
        const [adj, opp, hyp] = [R + P, R + Q, P + Q];
        const [haut, bas] = { cos: [adj, hyp], sin: [opp, hyp], tan: [opp, adj] }[f];
        const others = shuffle(r, table.filter(([d]) => d !== deg)).slice(0, 2);
        const nom = angle(R + P + Q);
        const rappel = [[deg, k], ...others].sort((x, y) => x[0] - y[0]).map(([d]) => donnee(f, d)).join(' ; ');
        const quotient = `${frac(haut, bas)} = ${frac(petit, connu)} = ${num(k)}`;
        return {
          params: { f, petit, connu, table: [deg, ...others.map(([d]) => d)].join(' ') },
          statement: `${R + P + Q} est rectangle en ${R}, ${haut} = ${cm(petit)} et ${bas} = ${cm(connu)}. On donne ${rappel}. Combien mesure environ ${nom} ?`,
          good: deg, show: (x) => qte(x, '°'),
          wrong: [
            [90 - deg, `C'est l'autre angle aigu, ${angle(R + Q + P)}.`],
            ...others.map(([d, v]) => [d, `${f} ${qte(d, '°')} ${d === 60 && f === 'cos' || d === 30 && f === 'sin' || d === 45 && f === 'tan' ? 'vaut' : 'vaut environ'} ${num(v)}, mais ${frac(petit, connu)} = ${num(k)}.`])
          ],
          steps: [`[${haut}] et [${bas}] : on utilise ${{ cos: 'le cosinus', sin: 'le sinus', tan: 'la tangente' }[f]} de ${nom}.`, `${f} ${nom} = ${quotient}.`, `On lit dans les données : ${nom} mesure environ ${qte(deg, '°')}.`]
        };
      }
    }
  },

  fonctions_lineaires: {
    name: 'Fonctions linéaires',
    templates: {
      lin_image(r) {
        const a = r.pick([nonZero(r, 9, 2), nonZero(r, 9, 2), 0.5, 1.5, 2.5, -0.5, -1.5]);
        const x = nonZero(r, 10, 2);
        const [f, y] = [r.pick(['f', 'g', 'h']), a * x];
        return {
          params: { a, x },
          statement: `La fonction ${f} est définie par ${f}(${X}) = ${lin(a, 0).t}. Quelle est l'image de ${num(x)} ?`,
          good: y,
          wrong: [
            [-y, 'Vérifie la règle des signes dans le produit.'],
            [a + x, `${lin(a, 0).t}, c'est ${num(a)} fois ${X} : on multiplie, on n'ajoute pas.`],
            [x / a, `Tu as divisé : ce serait l'antécédent de ${num(x)}.`],
            [y + a, 'Revois la multiplication.']
          ].filter(([v]) => Number.isInteger(v * 10)),
          steps: [`Pour trouver l'image de ${num(x)}, on remplace ${X} par ${num(x)}.`, `${f}(${num(x)}) = ${num(a)} × ${par(x)} = ${num(y)}.`]
        };
      },

      lin_antecedent(r, c) {
        const p = r.pick(c.props);
        const k = r.pick(p.ks);
        const x = r.int(3, 12);
        const y = k * x;
        return {
          params: { a: k, y },
          statement: `${cap(p.avant)}${X} ${p.a.p} ${p.verbe} f(${X}) ${p.b.p}, avec f(${X}) = ${lin(k, 0).t}. Quel est l'antécédent de ${num(y)} par f ?`,
          answer: x,
          steps: [`On cherche ${X} tel que f(${X}) = ${num(y)}, donc ${lin(k, 0).t} = ${num(y)}.`, `${X} = ${num(y)} ÷ ${k} = ${x}.`, `Vérifie : f(${x}) = ${k} × ${x} = ${num(y)}.`]
        };
      },

      lin_coefficient(r) {
        const [x, a] = [r.int(2, 10) * (r.chance(0.3) ? -1 : 1), r.pick([2, 3, 4, 5, 6, 7, 8, -2, -3, -4, -5, 0.5, 1.5, 2.5, -0.5, -1.5])];
        const y = a * x;
        if (!Number.isInteger(y) || Math.abs(y) === 1) return null;
        const f = r.pick(['f', 'g', 'h']);
        return {
          params: { x, y },
          statement: `${f} est une fonction linéaire et ${f}(${num(x)}) = ${num(y)}. Quel est le coefficient de ${f} ?`,
          good: a,
          wrong: [
            [rat(x, y), `Tu as divisé dans l'autre sens. Le coefficient est l'image divisée par le nombre de départ.`],
            [y - x, 'Une fonction linéaire multiplie par un même nombre. Elle n\'ajoute pas.'],
            [-a, 'Vérifie la règle des signes dans la division.'],
            [x * y, `On cherche le nombre qui, multiplié par ${num(x)}, donne ${num(y)}.`]
          ],
          steps: [`Une fonction linéaire s'écrit ${f}(${X}) = a${X}.`, `Donc a × ${par(x)} = ${num(y)}.`, `a = ${num(y)} ÷ ${par(x)} = ${num(a)}.`]
        };
      },

      lin_graphique(r, c) {
        const [x, y] = [r.int(1, 4), nonZero(r, 5)];
        if (gcd(x, y) > 1 || Math.abs(y) === x) return null;
        const good = rat(y, x);
        const f = r.pick(['f', 'g', 'h']);
        return {
          params: { x, y },
          statement: `Observe ce graphique. La droite représente la fonction linéaire ${f}. Quel est le coefficient de ${f} ?`,
          figure: { type: 'graph', x, y },
          good,
          wrong: [
            [rat(x, y), 'Tu as divisé l\'abscisse par l\'ordonnée. C\'est l\'inverse.'],
            [rat(-y, x), `Regarde si la droite monte ou descend : le coefficient est ${y > 0 ? 'positif' : 'négatif'}.`],
            [y, `C'est l'ordonnée du point marqué. Elle correspond à ${X} = ${x}, pas à ${X} = 1.`],
            [x, 'C\'est l\'abscisse du point marqué.'],
            [y + x, 'On divise l\'ordonnée par l\'abscisse, on n\'additionne pas.']
          ],
          steps: [`On lit le point marqué sur la droite : (${x} ; ${num(y)}).`, `Donc ${f}(${x}) = ${num(y)}, c'est-à-dire a × ${x} = ${num(y)}.`, `a = ${x === 1 ? num(y) : `${num(y)} ÷ ${x} = ${good.t}`}.`]
        };
      },

      lin_pourcentage(r, c) {
        const t = r.pick([5, 10, 15, 20, 25, 30, 40, 50, 60]);
        const hausse = r.chance(0.5);
        const objet = r.pick(c.achats);
        const k = clean(1 + (hausse ? t : -t) / 100);
        const f = (a, b = 0) => ({ t: `f(${X}) = ${lin(a, b).t}`, v: polyKey(0, a, b) });
        return {
          params: { t, sens: hausse ? 1 : -1 },
          statement: `Le prix ${de(un(objet))} ${hausse ? 'augmente' : 'baisse'} de ${t} %. Quelle fonction donne le nouveau prix à partir de l'ancien prix ${X} ?`,
          good: f(k),
          wrong: [
            [f(1, hausse ? t : -t), `${t} % ne veut pas dire ${t} perles : cela dépend du prix de départ.`],
            [f(t / 100), `C'est seulement ${hausse ? 'l\'augmentation' : 'la réduction'}, pas le nouveau prix.`],
            [f(clean(1 - (hausse ? t : -t) / 100)), `Le prix ${hausse ? 'augmente : le coefficient est plus grand que 1' : 'baisse : le coefficient est plus petit que 1'}.`],
            [f(clean(1 + (hausse ? t : -t) / 1000)), 'Revois la conversion du pourcentage.']
          ],
          steps: [`${hausse ? 'Augmenter' : 'Baisser'} de ${t} %, c'est passer de 100 % à ${hausse ? 100 + t : 100 - t} %.`, `On multiplie par ${frac(hausse ? 100 + t : 100 - t, 100)} = ${num(k)}.`, `Donc ${f(k).t}.`]
        };
      }
    }
  },

  thales_reciproque: {
    name: 'Réciproque de Thalès',
    templates: {
      recip_conclure(r) {
        const T = r.pick(THALES);
        const [A, B, C, M, N] = T;
        const k = r.pick([2, 3, 4]);
        const [am, an] = [r.int(2, 6), r.int(2, 6)];
        const vrai = r.chance(0.55);
        const [ab, ac] = [am * k, an * k + (vrai ? 0 : r.pick([-1, 1, 2]))];
        if (am === an || ac <= an) return null;
        const [p, q] = [frac(am, ab), frac(an, ac)];
        const [r1, r2] = [rat(am, ab), rat(an, ac)];
        // « 3/9 = 1/3 », ou « 3/8 » seul s'il est déjà irréductible.
        const reduit = (q, s) => (q === s.t ? q : `${q} = ${s.t}`);
        const CHOIX = {
          oui: ['Oui, les deux quotients sont égaux', `${reduit(p, r1)} et ${reduit(q, r2)} : ce n'est pas égal.`],
          non: ['Non, les deux quotients sont différents', `Simplifie : ${reduit(p, r1)} et ${reduit(q, r2)}.`],
          toujours: ['Oui, c\'est toujours vrai dans un triangle', `C'est faux en général : il faut comparer ${frac(A + M, A + B)} et ${frac(A + N, A + C)}.`],
          inconnu: [`On ne peut pas savoir sans ${B}${C}`, `${B}${C} est inutile : comparer ${frac(A + M, A + B)} et ${frac(A + N, A + C)} suffit.`]
        };
        const bon = vrai ? 'oui' : 'non';
        return {
          params: { am, ab, an, ac },
          statement: `${place(T)}. ${A}${M} = ${cm(am)}, ${A}${B} = ${cm(ab)}, ${A}${N} = ${cm(an)}, ${A}${C} = ${cm(ac)}. Les droites (${M}${N}) et (${B}${C}) sont-elles parallèles ?`,
          figure: { type: 'thales', r1: am / ab, r2: an / ac, names: T, labels: { AM: cm(am), AB: cm(ab), AN: cm(an), AC: cm(ac) } },
          good: CHOIX[bon][0], wrong: Object.keys(CHOIX).filter((c) => c !== bon).map((c) => CHOIX[c]),
          steps: [`${frac(A + M, A + B)} = ${reduit(p, r1)} et ${frac(A + N, A + C)} = ${reduit(q, r2)}.`,
            vrai ? 'Les points sont dans le même ordre : la réciproque de Thalès s\'applique, les droites sont parallèles.' : 'Si les droites étaient parallèles, Thalès donnerait des quotients égaux. Elles ne sont pas parallèles.', `${CHOIX[bon][0]}.`]
        };
      },

      recip_longueur(r, c) {
        const [am, k, an] = [r.int(2, 8), r.pick([2, 3, 4, 5, 1.5, 2.5]), r.int(2, 9)];
        const [ab, ac] = [am * k, an * k];
        if (am === an || !Number.isInteger(ab) || !Number.isInteger(ac)) return null;
        return {
          params: { am, ab, ac },
          statement: `Deux ${c.cordes} partent d'un point A vers B et C. M est sur [AB], N sur [AC]. AM = ${metres(am)}, AB = ${metres(ab)}, AC = ${metres(ac)}. Quelle longueur AN rend (MN) parallèle à (BC) ?`,
          figure: { type: 'thales', r1: 1 / k, r2: 1 / k, names: ['A', 'B', 'C', 'M', 'N'], labels: { AM: metres(am), AB: metres(ab), AC: metres(ac), AN: '?' } },
          answer: an, unit: 'm',
          steps: [`Il faut ${frac('AM', 'AB')} = ${frac('AN', 'AC')}.`, `AB ÷ AM = ${ab} ÷ ${am} = ${num(k)}, donc AC doit être ${num(k)} fois plus grand que AN.`, `AN = ${ac} ÷ ${num(k)} = ${an}, donc ${metres(an)}.`]
        };
      },

      recip_papillon(r) {
        const [A, B, O, C, D] = r.pick([['A', 'B', 'O', 'C', 'D'], ['E', 'F', 'I', 'G', 'H'], ['M', 'N', 'S', 'P', 'R']]);
        const [oa, ob, k] = [r.int(2, 6), r.int(2, 6), r.pick([2, 3, 4, 1.5])];
        const [oc, od] = [oa * k, ob * k];
        if (oa === ob || !Number.isInteger(oc) || !Number.isInteger(od)) return null;
        return {
          params: { oa, ob, oc },
          statement: `(${A}${C}) et (${B}${D}) se coupent en ${O}, situé entre ${A} et ${C} et entre ${B} et ${D}. ${O}${A} = ${cm(oa)}, ${O}${C} = ${cm(oc)}, ${O}${B} = ${cm(ob)}. Pour quelle longueur ${O}${D} a-t-on (${A}${B}) // (${C}${D}) ?`,
          figure: { type: 'butterfly', oa, ob, oc, od, names: [A, B, O, C, D], labels: { OA: cm(oa), OB: cm(ob), OC: cm(oc), OD: '?' } },
          good: od, show: cm,
          wrong: [
            [oc + ob - oa, `Tu as ajouté le même écart. Il faut des longueurs proportionnelles, donc multiplier.`],
            ...(Number.isInteger(oa * oc / ob) ? [[oa * oc / ob, `Associe les longueurs portées par la même droite : ${O}${A} avec ${O}${C}, ${O}${B} avec ${O}${D}.`]] : []),
            [oc, `${O}${C} et ${O}${D} ne sont égales que si ${O}${A} et ${O}${B} le sont.`],
            [od + 1, 'Revois la multiplication.'],
            [od + 2, 'Revois la multiplication.']
          ],
          steps: [`Il faut ${frac(O + A, O + C)} = ${frac(O + B, O + D)}.`, `${O}${C} ÷ ${O}${A} = ${oc} ÷ ${oa} = ${num(k)}.`, `${O}${D} = ${ob} × ${num(k)} = ${od}, donc ${cm(od)}.`]
        };
      },

      recip_egalite(r) {
        const T = r.pick(THALES);
        const [A, B, C, M, N] = T;
        const [am, ab, an, ac, mb, nc] = [A + M, A + B, A + N, A + C, M + B, N + C];
        const eq = ([a, b], [c, d]) => `${frac(a, b)} = ${frac(c, d)}`;
        const inverse = r.chance(0.5);
        return {
          params: { noms: T.join('') },
          statement: `${place(T)}. Quelle égalité suffit pour prouver que (${M}${N}) et (${B}${C}) sont parallèles ?`,
          figure: { type: 'thales', r1: 0.55, r2: 0.55, names: T, labels: {} },
          good: inverse ? eq([ab, am], [ac, an]) : eq([am, ab], [an, ac]),
          wrong: [
            [eq([am, mb], [an, ac]), `Le premier quotient compare ${am} à un morceau, le second ${an} au côté entier. Il faut comparer de la même façon.`],
            [inverse ? eq([ab, am], [an, ac]) : eq([am, ab], [ac, an]), 'Les deux quotients doivent être écrits dans le même ordre.'],
            [eq([am, ac], [an, ab]), `Associe les points portés par la même droite : ${am} avec ${ab}, ${an} avec ${ac}.`],
            [eq([ab, mb], [an, nc]), 'Il faut comparer de la même façon sur les deux côtés.']
          ],
          steps: [`${A}, ${M}, ${B} sont alignés dans le même ordre que ${A}, ${N}, ${C}.`, 'On compare les deux côtés issus du même sommet, dans le même ordre.', `Il faut vérifier : ${inverse ? eq([ab, am], [ac, an]) : eq([am, ab], [an, ac])}.`]
        };
      },

      recip_morceaux(r) {
        const T = r.pick(THALES);
        const [A, B, C, M, N] = T;
        const [am, an, k] = [r.int(2, 6), r.int(2, 6), r.pick([2, 3, 4, 1.5])];
        const [mb, nc] = [am * k, an * k];
        if (am === an || !Number.isInteger(mb) || !Number.isInteger(nc)) return null;
        return {
          params: { am, mb, an },
          statement: `${place(T)}. ${A}${M} = ${cm(am)}, ${M}${B} = ${cm(mb)} et ${A}${N} = ${cm(an)}. Pour quelle longueur ${N}${C} les droites (${M}${N}) et (${B}${C}) sont-elles parallèles ?`,
          figure: { type: 'thales', r1: am / (am + mb), r2: an / (an + nc), names: T, labels: { AM: cm(am), MB: cm(mb), AN: cm(an), NC: '?' } },
          good: nc, show: cm,
          wrong: [
            [an + nc, `C'est la longueur ${A}${C}. Il reste à enlever ${A}${N}.`],
            [mb + an - am, 'Tu as ajouté le même écart. Il faut des longueurs proportionnelles, donc multiplier.'],
            [mb, `${N}${C} = ${M}${B} ne conviendrait que si ${A}${N} = ${A}${M}.`],
            [nc + 1, 'Revois la multiplication.']
          ],
          steps: [`Il faut le même quotient des deux côtés : ${frac(A + M, M + B)} = ${frac(A + N, N + C)}.`,
            `${M}${B} ÷ ${A}${M} = ${mb} ÷ ${am} = ${num(k)}.`, `${N}${C} = ${an} × ${num(k)} = ${nc}, donc ${cm(nc)}.`]
        };
      }
    }
  }
};
