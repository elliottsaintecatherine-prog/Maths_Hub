/**
 * Gabarits de 6e. Un gabarit reçoit (r : tirage, c : contexte du biome) et rend un brouillon :
 *   { params, statement, steps, figure? } + { good, wrong: [[choix, erreur probable]], show? } ou { answer, unit? }
 * `wrong` est classé du plus au moins plausible ; index.js garde les trois premiers qui restent distincts.
 */
import { MINUS, NB, angle, cap, clean, de, fr, frac, gcd, n, num, qte, un } from './outils.js';

const metres = (x) => qte(x, 'm');
const degres = (x) => qte(x, '°');

/* ---------------------------------------------------------------- Situations de proportionnalité (6e et 5e) */

/** « En une heure, 3 palourdes filtrent 12 litres d'eau. » */
export const situation = (p, x, y) => `${cap(`${p.avant}${n(x, p.a)} ${p.verbe} ${n(y, p.b)}`)}.`;
export const demande = (p, x) => `La situation est proportionnelle. Combien ${de(p.b.p)} pour ${n(x, p.a)} ?`;

/* ---------------------------------------------------------------- Comparaison de décimaux */

const RANG = ['dixièmes', 'centièmes', 'millièmes'];
/** Première différence entre deux nombres de même partie entière : rang et chiffres. */
function premierEcart(a, b) {
  const [da, db] = [a, b].map((x) => x.toFixed(3).split('.')[1]);
  const i = [0, 1, 2].find((k) => da[k] !== db[k]);
  return { rang: RANG[i], a: da[i], b: db[i] };
}

export const SIXIEME = {
  entiers_decimaux: {
    name: 'Nombres entiers et décimaux',
    templates: {
      dec_profondeur(r, c) {
        const [a1, b2] = [r.int(1, 9), r.int(11, 89)];
        if (b2 % 10 === 0) return null;
        const [ea, eb] = [r.int(...c.prof), r.int(1, 4)];
        const [a, b] = [clean(ea + a1 / 10), clean(eb + b2 / 100)];
        const descend = r.chance(0.5);
        const good = clean(descend ? a + b : a - b);
        const retenue = descend ? a1 * 10 + b2 >= 100 : a1 * 10 < b2;
        return {
          params: { a, b, sens: descend ? 1 : -1 },
          statement: `${c.decor}, à ${metres(a)} de profondeur. Tu ${descend ? 'descends encore' : 'remontes'} de ${metres(b)}. À quelle profondeur es-tu ?`,
          good, show: metres,
          wrong: [
            [descend ? ea + eb + (a1 + b2) / 100 : ea - eb + Math.abs(b2 - a1) / 100, `Tu as calculé avec ${a1} et ${b2} après la virgule. Écris ${num(a)}0 pour aligner dixièmes et centièmes.`],
            [descend === retenue ? good - 1 : good + 1, retenue ? 'Tu as oublié la retenue.' : 'Tu as compté une retenue de trop.'],
            [descend ? a - b : a + b, descend ? 'En descendant, la profondeur augmente : il faut ajouter.' : 'En remontant, la profondeur diminue : il faut soustraire.']
          ],
          steps: [`Tu ${descend ? 'descends : la profondeur augmente' : 'remontes : la profondeur diminue'}.`,
            `Aligne les virgules : ${num(a)} = ${num(a)}0.`,
            `${num(a)}0 ${descend ? '+' : MINUS} ${num(b)} = ${num(good)}, donc ${metres(good)}.`]
        };
      },

      dec_comparer(r, c) {
        const e = r.int(2, 9);
        const t = r.int(3, 8);
        const [u, v] = [r.int(1, 9), r.int(1, 9)];
        const values = r.pick([
          [e + t / 10, e + (t - 1) / 10 + u / 100, e + (t - 2) / 10 + u / 100 + v / 1000, e + u / 100],
          [e + t / 10 + u / 100, e + t / 10, e + (t - 1) / 10 + 0.09 + v / 1000, e + v / 100],
          [e + t / 10, e + t / 100, e + (t - 1) / 10 + u / 100 + v / 1000, e + (t - 1) / 10]
        ]).map(clean);
        const plusGrande = r.chance(0.5);
        const sorted = [...values].sort((a, b) => (plusGrande ? b - a : a - b));
        const [good, ...others] = sorted;
        const order = r.pick([[2, 0, 3, 1], [1, 3, 0, 2], [3, 1, 2, 0], [0, 2, 1, 3]]).map((i) => values[i]);
        const mot = plusGrande ? 'petit' : 'grand';
        const why = (x) => {
          const d = premierEcart(x, good);
          return `Compare chiffre par chiffre : ${d.a} ${d.a < 2 ? d.rang.slice(0, -1) : d.rang}, c'est plus ${mot} que ${d.b}. Le nombre de chiffres après la virgule ne compte pas.`;
        };
        const d = premierEcart(good, others[0]);
        return {
          params: { a: order[0], b: order[1], c: order[2], d: order[3], cherche: plusGrande ? 'max' : 'min' },
          statement: `Longueurs de quatre ${c.tailles} : ${order.map(metres).join(' ; ')}. Quelle est la plus ${plusGrande ? 'grande' : 'petite'} longueur ?`,
          good, wrong: others.map((x) => [x, why(x)]), show: metres,
          steps: [`Les quatre nombres ont la même partie entière : ${e}.`,
            'Compare ensuite les dixièmes, puis les centièmes si besoin.',
            `Face à ${num(others[0])}, les ${d.rang} décident : ${d.a} est plus ${plusGrande ? 'grand' : 'petit'} que ${d.b}. La réponse est ${metres(good)}.`]
        };
      },

      dec_puissance10(r) {
        const x = clean(r.int(102, 989) / r.pick([10, 100]));
        const k = r.pick([10, 100, 1000]);
        const fois = r.chance(0.5);
        if (Number.isInteger(x) || (!fois && k === 1000)) return null;
        const good = fois ? x * k : x / k;
        const zeros = String(k).length - 1;
        const [whole] = String(x).split('.').map(Number);
        const rangs = `${zeros} rang${zeros > 1 ? 's' : ''}`;
        return {
          params: { x, k, op: fois ? 'fois' : 'divise' },
          statement: `Calcule ${num(x)} ${fois ? '×' : '÷'} ${num(k)}.`,
          good,
          wrong: [
            [fois ? clean(whole * k + (x - whole)) : x * k, fois ? 'Tu as multiplié seulement la partie entière.' : 'Tu as multiplié. En divisant, le résultat doit être plus petit.'],
            [fois ? good * 10 : good / 10, `Tu as décalé d'un rang de trop : ${num(k)} a ${zeros} zéro${zeros > 1 ? 's' : ''}.`],
            [fois ? good / 10 : good * 10, `Il manque un rang : ${num(k)} a ${zeros} zéros.`],
            [fois ? good * 100 : good / 100, `Tu as décalé de deux rangs de trop : ${num(k)} a ${zeros} zéro${zeros > 1 ? 's' : ''}.`]
          ].filter(([v]) => clean(v) !== x),
          steps: [`${fois ? 'Multiplier' : 'Diviser'} par ${num(k)} donne à chaque chiffre une valeur ${num(k)} fois plus ${fois ? 'grande' : 'petite'}.`,
            `En pratique, la virgule se décale de ${rangs} vers la ${fois ? 'droite' : 'gauche'}.`,
            `${num(x)} ${fois ? '×' : '÷'} ${num(k)} = ${num(good)}.`]
        };
      },

      dec_masse(r, c) {
        const kg = r.pick(c.pesee.kg);
        const k = r.int(3, 10);
        const { objet } = c.pesee;
        return {
          params: { kg, k },
          statement: `${cap(un(objet))} pèse ${qte(kg, 'kg')}. Combien pèsent ${n(k, objet)} identiques ?`,
          answer: kg * k, unit: 'kg',
          steps: [`On répète ${k} fois la même masse : c'est une multiplication.`,
            `${num(kg * 10)} × ${k} = ${num(kg * 10 * k)}, puis on divise par 10 car ${num(kg)} = ${num(kg * 10)} ÷ 10.`,
            `${k} × ${num(kg)} = ${num(kg * k)}, donc ${qte(kg * k, 'kg')}.`]
        };
      },

      dec_rang(r) {
        const digits = [];
        while (digits.length < 5) { const d = r.int(1, 9); if (!digits.includes(d)) digits.push(d); }
        const RANGS = ['dizaines', 'unités', 'dixièmes', 'centièmes', 'millièmes'];
        const x = clean(digits[0] * 10 + digits[1] + digits[2] / 10 + digits[3] / 100 + digits[4] / 1000);
        const [i, traps] = r.pick([[0, [2, 1, 3]], [2, [0, 3, 1]], [3, [2, 4, 0]], [4, [2, 3, 1]]]);
        const place = i === 0 ? 'deuxième chiffre avant la virgule' : `${['premier', 'deuxième', 'troisième'][i - 2]} chiffre après la virgule`;
        return {
          params: { x, rang: RANGS[i] },
          statement: `Dans le nombre ${num(x)}, quel est le chiffre des ${RANGS[i]} ?`,
          good: digits[i], wrong: traps.map((k) => [digits[k], `${digits[k]} est le chiffre des ${RANGS[k]}.`]),
          steps: [i === 0 ? 'Avant la virgule, on lit de droite à gauche : unités, puis dizaines.' : 'Après la virgule, on lit : dixièmes, centièmes, millièmes.',
            `Le chiffre des ${RANGS[i]} est le ${place} : ${digits[i]}.`]
        };
      }
    }
  },

  fractions_simples: {
    name: 'Fractions simples',
    templates: {
      frac_quantite(r, c) {
        const d = r.pick([2, 3, 4, 5, 6, 8, 10]);
        const a = r.int(1, d - 1);
        const k = r.int(2, 10);
        if (gcd(a, d) > 1 || d * k > 60) return null;
        const objet = r.pick(c.objets);
        const total = d * k;
        return {
          params: { a, d, total },
          statement: `Tu comptes ${n(total, objet)} ${c.lieu}. Tu en photographies ${frac(a, d)}. Combien ${de(objet.p)} photographies-tu ?`,
          answer: a * k,
          steps: [`${frac(1, d)} de ${total}, c'est ${total} ÷ ${d} = ${k}.`,
            a === 1 ? `Tu photographies donc ${n(k, objet)}.` : `${frac(a, d)} de ${total}, c'est ${a} fois plus : ${a} × ${k} = ${a * k}.`]
        };
      },

      frac_egale(r) {
        const d = r.int(2, 9);
        const a = r.int(1, d - 1);
        const k = r.int(2, 6);
        if (gcd(a, d) > 1) return null;
        return {
          params: { a, d },
          statement: `Quelle fraction est égale à ${frac(a, d)} ?`,
          good: fr(a * k, d * k),
          wrong: [
            [fr(a + k, d + k), `Ajouter ${k} en haut et en bas change la fraction. Il faut multiplier.`],
            [fr(a * k, d), 'Tu as multiplié seulement le numérateur.'],
            [fr(a, d * k), 'Tu as multiplié seulement le dénominateur.'],
            [fr(d * k, a * k), 'Tu as échangé le numérateur et le dénominateur.']
          ],
          steps: ['Une fraction ne change pas si on multiplie le numérateur et le dénominateur par le même nombre.',
            `Ici, on multiplie par ${k} : ${a} × ${k} = ${a * k} et ${d} × ${k} = ${d * k}.`,
            `Donc ${frac(a, d)} = ${frac(a * k, d * k)}.`]
        };
      },

      frac_decimal(r) {
        const [a, d] = r.pick([[1, 2], [3, 2], [5, 2], [7, 2], [1, 4], [3, 4], [5, 4], [7, 4], [1, 5], [2, 5], [3, 5], [4, 5], [6, 5], [7, 5], [8, 5],
          [3, 10], [7, 10], [9, 10], [13, 10], [27, 10], [3, 100], [7, 100], [21, 100], [37, 100], [9, 100]]);
        const x = clean(a / d);
        const coller = (p, q) => Number(`${p}.${q}`);
        const versDecimal = r.chance(0.6);
        // Dénominateur 100 : 0,03 = 3 centièmes ; sinon on ramène à un dénominateur 10 ou 100.
        const dix = 10 % d === 0 ? 10 : 100;
        const egal = d === dix ? '' : `${frac(a, d)} = ${frac(a * dix / d, dix)}`;
        const mot = dix === 10 ? 'dixièmes' : 'centièmes';
        const centieme = a * dix / d;
        const lecture = `${n(centieme, { s: mot.slice(0, -1), p: mot })}, c'est ${num(x)}`;
        if (versDecimal) {
          return {
            params: { a, d, sens: 'decimal' },
            statement: `Quelle est l'écriture décimale de ${frac(a, d)} ?`,
            good: x,
            wrong: [
              [coller(a, d), `La barre de fraction n'est pas une virgule : ${frac(a, d)}, c'est ${a} ÷ ${d}.`],
              [d >= 10 ? a * 10 / d : coller(0, `${a}${d}`), d >= 10 ? `Il y a ${d} parts dans une unité : revois le rang du dernier chiffre.` : `${a} et ${d} ne sont pas les chiffres du résultat : calcule ${a} ÷ ${d}.`],
              [d >= 10 ? a / d / 10 : a / 10, d >= 10 ? 'Tu as mis un zéro de trop après la virgule.' : `${num(a / 10)}, c'est ${frac(a, 10)}, pas ${frac(a, d)}.`],
              [coller(d, a), 'Tu as échangé les deux nombres.']
            ],
            steps: [`${frac(a, d)}, c'est ${a} ÷ ${d}.`, ...(egal ? [`On peut aussi écrire ${egal}.`] : []), `${cap(lecture)}. Donc ${frac(a, d)} = ${num(x)}.`]
          };
        }
        const chiffres = Number(String(x).replace('.', ''));
        return {
          params: { a, d, sens: 'fraction' },
          statement: `Quelle fraction est égale à ${num(x)} ?`,
          good: fr(a, d),
          wrong: [
            [fr(chiffres, dix === 10 ? 100 : 10), `Regarde le rang du dernier chiffre de ${num(x)}.`],
            [fr(1, chiffres), `Les chiffres de ${num(x)} ne vont pas au dénominateur.`],
            [fr(d, a), 'Tu as échangé le numérateur et le dénominateur.'],
            [fr(a, d * 2), `Calcule ${a} ÷ ${d * 2} : ce n'est pas ${num(x)}.`],
            [fr(a + 1, d), `${frac(a + 1, d)} est un peu trop grand.`]
          ],
          steps: [`${num(x)} se lit ${n(centieme, { s: mot.slice(0, -1), p: mot })} : ${frac(centieme, dix)}.`,
            egal ? `En simplifiant, ${frac(centieme, dix)} = ${frac(a, d)}.` : `Donc ${num(x)} = ${frac(a, d)}.`]
        };
      },

      frac_somme(r, c) {
        const d = r.pick([5, 6, 7, 8, 9, 10, 11, 12]);
        const [a, b] = [r.int(1, d - 2), r.int(1, d - 2)];
        if (a + b >= d || a === b || gcd(a + b, d) > 1) return null;
        return {
          params: { a, b, d },
          statement: `Tu remplis ${frac(a, d)} d'un ${c.lot.s}, puis encore ${frac(b, d)}. Quelle fraction du ${c.lot.s} est remplie ?`,
          good: fr(a + b, d),
          wrong: [
            [fr(a + b, 2 * d), `Tu as additionné les dénominateurs. La taille des parts ne change pas : on garde ${d}.`],
            [fr(a * b, d), 'Tu as multiplié les numérateurs. Il faut les additionner.'],
            [fr(Math.abs(a - b), d), 'Tu as soustrait. Le mot « encore » indique une addition.'],
            [fr(a + b + 1, d), 'Recompte les parts : il y en a une de trop.']
          ],
          steps: ['Les parts ont la même taille : le dénominateur ne change pas.',
            `On ajoute les numérateurs : ${a} + ${b} = ${a + b}.`,
            `${frac(a, d)} + ${frac(b, d)} = ${frac(a + b, d)}.`]
        };
      },

      frac_barre(r, c) {
        const d = r.int(5, 10);
        const a = r.int(1, d - 2);
        if (2 * a === d || gcd(a, d) > 1) return null;
        const quoi = r.pick(['Ta jauge d\'air est représentée', 'La charge de ta lampe est représentée', `Le remplissage d'un ${c.lot.s} est représenté`, `Un trajet ${c.lieu} est représenté`]);
        return {
          params: { a, d },
          statement: `${quoi} par cette bande, partagée en parts égales. Quelle fraction de la bande est coloriée ?`,
          figure: { type: 'bar', parts: d, filled: a },
          good: fr(a, d),
          wrong: [
            [fr(a, d - a), 'Tu as comparé les parts coloriées aux parts blanches. Le dénominateur est le nombre total de parts.'],
            [fr(d - a, d), 'C\'est la fraction de la bande qui n\'est pas coloriée.'],
            [fr(d, a), 'Tu as échangé : le nombre total de parts va au dénominateur.']
          ],
          steps: [`La bande est partagée en ${d} parts égales : le dénominateur est ${d}.`,
            `${a === 1 ? 'Une part est coloriée' : `${a} parts sont coloriées`} : le numérateur est ${a}.`,
            `La fraction coloriée est ${frac(a, d)}.`]
        };
      }
    }
  },

  proportionnalite: {
    name: 'Proportionnalité',
    templates: {
      prop_multiple(r, c) {
        const p = r.pick(c.props);
        const k = r.pick(p.ks);
        const x = r.int(2, 5);
        const m = r.int(2, 5);
        const y = x * k;
        return {
          params: { x, y, x2: x * m },
          statement: `${situation(p, x, y)} ${demande(p, x * m)}`,
          answer: y * m,
          steps: [`${n(x * m, p.a)}, c'est ${m} fois plus que ${n(x, p.a)}.`,
            `On multiplie aussi l'autre quantité par ${m} : ${num(y)} × ${m} = ${num(y * m)}.`]
        };
      },

      prop_unite(r, c) {
        const p = r.pick(c.props);
        const k = r.pick(p.ks);
        const x = r.int(2, 6);
        const x2 = r.int(3, 9);
        if (x2 % x === 0 || x % x2 === 0) return null;
        const [y, y2] = [x * k, x2 * k];
        const ecart = Math.abs(x2 - x);
        return {
          params: { x, y, x2 },
          statement: `${situation(p, x, y)} ${demande(p, x2)}`,
          good: y2,
          wrong: [
            [y + x2 - x, `Tu as ${x2 > x ? 'ajouté' : 'enlevé'} ${ecart} des deux côtés. En proportionnalité, on passe par l'unité.`],
            [x2 > x ? y2 + k : y2 - k || y2 + k, `Compte bien ${x2} fois la valeur d'une unité.`],
            [y * 2 === y2 ? y * 3 : y * 2, `Doubler donnerait la valeur pour ${2 * x}, pas pour ${x2}.`],
            [y2 + x, `Cherche d'abord la valeur pour 1 : ${num(y)} ÷ ${x}.`]
          ],
          steps: [`Pour 1, on divise : ${num(y)} ÷ ${x} = ${num(k)}.`, `Pour ${x2}, on multiplie : ${num(k)} × ${x2} = ${num(y2)}.`]
        };
      },

      prop_meme_prix(r, c) {
        const objet = r.pick(c.achats);
        const [x, x2] = [r.int(2, 5), r.int(3, 9)];
        const prix = r.int(3, 9);
        if (x === x2) return null;
        const lot = (q, total) => ({ t: `${n(q, objet)} pour ${num(total)}${NB}perles`, v: total / q });
        const y = x * prix;
        const autre = (q, p) => [lot(q, q * p), `Ici, un objet coûte ${q * p} ÷ ${q} = ${p} perles, pas ${prix}.`];
        return {
          params: { x, y },
          statement: `Le lot « ${n(x, objet)} pour ${num(y)} perles » est en vente. Quel autre lot a le même prix par objet ?`,
          good: lot(x2, x2 * prix),
          wrong: [
            [lot(x2 + 1, y + x2 + 1 - x), `Tu as ajouté ${Math.abs(x2 + 1 - x)} des deux côtés : le prix d'un objet change.`],
            autre(x2 - 1, prix + 1), autre(x2 + 2, prix - 1), autre(x2 + 3, prix + 1)
          ],
          steps: [`Prix d'un objet : ${num(y)} ÷ ${x} = ${prix} perles.`,
            `On cherche le lot où chaque objet coûte ${prix} perles.`,
            `${x2} × ${prix} = ${x2 * prix}, donc ${lot(x2, x2 * prix).t}.`]
        };
      },

      prop_vitesse(r, c) {
        const { nom: qui, verbe } = c.mobile;
        const v = r.pick(c.mobile.v);
        const [t, t2] = [r.int(2, 5), r.int(3, 10)];
        if (t === t2) return null;
        const pronom = qui.f ? 'elle' : 'il';
        return {
          params: { t, d: v * t, t2 },
          statement: `${cap(c.lieu)}, ${un(qui)} ${verbe} à vitesse constante : ${pronom} parcourt ${metres(v * t)} en ${qte(t, 'min')}. Quelle distance parcourt-${pronom} en ${qte(t2, 'min')} ?`,
          answer: v * t2, unit: 'm',
          steps: [`En 1 min : ${v * t} ÷ ${t} = ${v}, donc ${metres(v)}.`, `En ${qte(t2, 'min')} : ${v} × ${t2} = ${num(v * t2)}, donc ${metres(v * t2)}.`]
        };
      },

      prop_carte(r, c) {
        const k = r.pick([5, 10, 20, 25, 50]);
        const [x, x2] = [r.int(2, 5), r.int(3, 10)];
        if (x2 % x === 0 || x === x2) return null;
        const [y, y2] = [x * k, x2 * k];
        return {
          params: { x, y, x2 },
          statement: `Sur la carte ${c.carte}, ${qte(x, 'cm')} représentent ${metres(y)} en vrai. Quelle distance réelle représentent ${qte(x2, 'cm')} ?`,
          good: y2, show: metres,
          wrong: [
            [y + x2 - x, `Tu as ${x2 > x ? 'ajouté' : 'enlevé'} ${Math.abs(x2 - x)}. Sur une carte, on multiplie toujours par le même nombre.`],
            [y * x2, `Tu as multiplié par ${num(y)}, la distance pour ${x} cm. Cherche d'abord la distance pour 1 cm.`],
            [y2 + k, `Tu as compté 1 cm de trop.`],
            [y2 - k, 'Tu as compté 1 cm de moins.']
          ],
          steps: [`1 cm représente ${y} ÷ ${x} = ${k}, donc ${metres(k)}.`, `${x2} cm représentent ${k} × ${x2} = ${num(y2)}, donc ${metres(y2)}.`]
        };
      }
    }
  },

  perimetres_aires: {
    name: 'Périmètres et aires',
    templates: {
      rect_aire_perimetre(r, c) {
        const [l, w] = [r.int(5, 14), r.int(2, 9)];
        if (l <= w) return null;
        const aire = r.chance(0.5);
        const surface = r.pick(c.surfaces);
        const [A, P] = [l * w, 2 * (l + w)];
        return {
          params: { l, w, cherche: aire ? 'aire' : 'perimetre' },
          statement: `${surface} rectangulaire mesure ${metres(l)} sur ${metres(w)}. ${aire ? 'Quelle est son aire ?' : 'Quel est son périmètre ?'}`,
          figure: { type: 'rect', w: l, h: w, labels: { w: metres(l), h: metres(w) } },
          good: aire ? A : P, show: (x) => qte(x, aire ? 'm²' : 'm'),
          wrong: aire ? [
            [P, 'C\'est le nombre de mètres du périmètre, le tour. L\'aire mesure la surface.'],
            [l + w, 'Tu as additionné. Pour l\'aire d\'un rectangle, on multiplie longueur et largeur.'],
            [2 * A, 'Inutile de doubler : longueur × largeur suffit.'],
            [A / 2, 'On divise par 2 pour un triangle rectangle, pas pour un rectangle.']
          ] : [
            [A, 'C\'est le nombre de mètres carrés de l\'aire. Le périmètre, c\'est la longueur du tour.'],
            [l + w, 'Tu as compté deux côtés seulement. Un rectangle en a quatre.'],
            [2 * l + w, 'Il manque un côté : compte deux longueurs et deux largeurs.'],
            [P + 2, 'Revois ton addition.']
          ],
          steps: aire
            ? ['Aire d\'un rectangle = longueur × largeur.', `${l} × ${w} = ${A}, donc ${qte(A, 'm²')}.`]
            : ['Le périmètre est la longueur du tour : deux longueurs et deux largeurs.', `2 × (${l} + ${w}) = 2 × ${l + w} = ${P}, donc ${metres(P)}.`]
        };
      },

      rect_cote(r, c) {
        const [l, w] = [r.int(6, 15), r.int(2, 9)];
        if (l <= w) return null;
        const surface = r.pick(c.surfaces);
        const cas = r.pick(['aire', 'perimetre', 'carre']);
        if (cas === 'carre') {
          return {
            params: { cas, valeur: 4 * l },
            statement: `${surface} de forme carrée a un périmètre de ${metres(4 * l)}. Quelle est la longueur d'un côté ?`,
            answer: l, unit: 'm',
            steps: ['Un carré a 4 côtés de même longueur.', `${4 * l} ÷ 4 = ${l}, donc ${metres(l)}.`]
          };
        }
        const aire = cas === 'aire';
        return {
          params: { cas, valeur: aire ? l * w : 2 * (l + w), l },
          statement: `${surface} rectangulaire a ${aire ? `une aire de ${qte(l * w, 'm²')}` : `un périmètre de ${metres(2 * (l + w))}`}. Sa longueur est ${metres(l)}. Quelle est sa largeur ?`,
          answer: w, unit: 'm',
          steps: aire
            ? [`Aire = longueur × largeur, donc ${l * w} = ${l} × largeur.`, `Largeur : ${l * w} ÷ ${l} = ${w}, donc ${metres(w)}.`]
            : [`Une longueur et une largeur font la moitié du tour : ${2 * (l + w)} ÷ 2 = ${l + w}.`, `Largeur : ${l + w} ${MINUS} ${l} = ${w}, donc ${metres(w)}.`]
        };
      },

      triangle_aire(r) {
        const [a, b] = [r.int(3, 12), r.int(2, 10)];
        if (a === b || (a * b) % 2) return null;
        const A = a * b / 2;
        const names = r.pick([['A', 'B', 'C'], ['E', 'F', 'G'], ['R', 'S', 'T'], ['K', 'L', 'M']]);
        const cm = (x) => qte(x, 'cm');
        return {
          params: { a, b },
          statement: `Le triangle ${names.join('')} est rectangle en ${names[0]}, avec ${names[0]}${names[1]} = ${cm(a)} et ${names[0]}${names[2]} = ${cm(b)}. Quelle est son aire ?`,
          figure: { type: 'right', a, b, names, labels: { a: cm(a), b: cm(b) } },
          good: A, show: (x) => qte(x, 'cm²'),
          wrong: [
            [a * b, 'C\'est l\'aire du rectangle entier. Le triangle rectangle en est la moitié.'],
            [a + b, 'Tu as additionné les deux côtés. L\'aire se calcule avec une multiplication.'],
            [2 * a * b, 'Il faut diviser par 2, pas multiplier par 2.'],
            [2 * (a + b), 'C\'est un calcul de périmètre de rectangle.']
          ],
          steps: ['Un triangle rectangle est la moitié d\'un rectangle.',
            `Aire du rectangle : ${a} × ${b} = ${a * b}.`, `Aire du triangle : ${a * b} ÷ 2 = ${A}, donc ${qte(A, 'cm²')}.`]
        };
      },

      equerre_aire(r) {
        const [W, H, w, h] = [r.int(5, 10), r.int(4, 8), r.int(2, 4), r.int(2, 4)];
        if (w > W - 2 || h > H - 2 || W === H || w === h) return null;
        const [plein, coin] = [W * H, w * h];
        return {
          params: { W, H, w, h },
          statement: `Dans un rectangle de ${metres(W)} sur ${metres(H)}, on découpe un coin rectangulaire de ${metres(w)} sur ${metres(h)}. Quelle est l'aire de la partie qui reste ?`,
          figure: { type: 'ell', W, H, w, h, u: 'm' },
          good: plein - coin, show: (x) => qte(x, 'm²'),
          wrong: [
            [plein, 'Tu as oublié d\'enlever le coin découpé.'],
            [plein + coin, 'Le coin est découpé : il faut soustraire son aire, pas l\'ajouter.'],
            [2 * (W + H), 'C\'est un calcul de périmètre. On cherche une aire.'],
            [coin, 'C\'est l\'aire du coin découpé, pas de ce qui reste.']
          ],
          steps: [`Grand rectangle : ${W} × ${H} = ${plein}.`, `Coin découpé : ${w} × ${h} = ${coin}.`,
            `Reste : ${plein} ${MINUS} ${coin} = ${plein - coin}, donc ${qte(plein - coin, 'm²')}.`]
        };
      },

      equerre_perimetre(r) {
        const [W, H, w, h] = [r.int(5, 10), r.int(4, 8), r.int(2, 4), r.int(2, 4)];
        if (w > W - 2 || h > H - 2 || W === H || w === h) return null;
        const P = 2 * (W + H);
        return {
          params: { W, H, w, h },
          statement: `Dans un rectangle de ${metres(W)} sur ${metres(H)}, on découpe un coin rectangulaire de ${metres(w)} sur ${metres(h)}. Quel est le périmètre de la partie qui reste ?`,
          figure: { type: 'ell', W, H, w, h, u: 'm' },
          good: P, show: metres,
          wrong: [
            [P - w - h, 'On enlève deux morceaux du tour, mais on en ajoute deux de même longueur.'],
            [P - 2 * (w + h), 'Tu as soustrait le périmètre du coin. Suis le contour avec ton doigt pour voir.'],
            [P + w + h, 'Les bords du coin découpé remplacent les anciens, ils ne s\'ajoutent pas.'],
            [W * H - w * h, 'C\'est un calcul d\'aire. On cherche la longueur du tour.']
          ],
          steps: ['Suis le contour : les deux bords du coin découpé remplacent deux bords de même longueur.',
            'Le périmètre est donc le même que celui du rectangle entier.', `2 × (${W} + ${H}) = ${P}, donc ${metres(P)}.`]
        };
      }
    }
  },

  angles: {
    name: 'Angles',
    templates: {
      angle_nature(r) {
        const deg = r.chance(0.2) ? r.pick([90, 180]) : r.pick([r.int(15, 85), r.int(95, 170)]);
        const NATURES = { aigu: 'entre 0° et 90°', droit: '90°', obtus: 'entre 90° et 180°', plat: '180°' };
        const good = deg < 90 ? 'aigu' : deg === 90 ? 'droit' : deg < 180 ? 'obtus' : 'plat';
        const nom = r.pick(['AOB', 'EFG', 'RST', 'MNP']);
        return {
          params: { deg },
          statement: `L'angle ${angle(nom)} mesure ${degres(deg)}. Comment appelle-t-on cet angle ?`,
          good: `un angle ${good}`,
          wrong: Object.keys(NATURES).filter((k) => k !== good).map((k) => [`un angle ${k}`, `Un angle ${k} mesure ${NATURES[k]}.`]),
          steps: ['Compare la mesure à 90° (angle droit) et à 180° (angle plat).',
            deg === 90 || deg === 180 ? `${degres(deg)} : c'est exactement la mesure d'un angle ${good}.` : `${degres(deg)} est ${NATURES[good]} : c'est un angle ${good}.`]
        };
      },

      angle_difference(r) {
        const total = r.int(12, 34) * 5;
        const part = r.int(4, 28) * 5;
        if (total - part < 25 || part * 2 === total) return null;
        const [O, A, B, C] = r.pick(['OABC', 'SEFG', 'IRST', 'KLMN']);
        return {
          params: { total, part },
          statement: `La demi-droite [${O}${C}) partage l'angle ${angle(A + O + B)} en deux. On sait que ${angle(A + O + B)} = ${degres(total)} et ${angle(A + O + C)} = ${degres(part)}. Combien mesure ${angle(C + O + B)} ?`,
          figure: { type: 'angle', deg: total, names: [A, O, B], inner: { deg: part, name: C }, labels: { inner: degres(part) } },
          answer: total - part, unit: '°',
          steps: [`Les angles ${angle(A + O + C)} et ${angle(C + O + B)} forment ensemble l'angle ${angle(A + O + B)}.`,
            `${total} ${MINUS} ${part} = ${total - part}, donc ${angle(C + O + B)} = ${degres(total - part)}.`]
        };
      },

      angle_rapporteur(r, c) {
        const deg = r.pick([20, 30, 40, 50, 60, 70, 80, 100, 110, 120, 130, 140, 150, 160]);
        const names = r.pick([['A', 'O', 'B'], ['E', 'F', 'G'], ['R', 'S', 'T'], ['M', 'N', 'P']]);
        const nom = angle(names.join(''));
        const debut = r.pick([`Sur la carte ${c.carte}, tu mesures l'angle ${nom}.`, `Tu mesures l'angle ${nom} entre deux routes de plongée.`]);
        return {
          params: { deg },
          statement: `${debut} Le côté [${names[1]}${names[0]}) passe par 0. Quelle mesure lis-tu ?`,
          figure: { type: 'protractor', deg, names, side: r.pick(['right', 'left']) },
          good: deg, show: degres,
          wrong: [
            [180 - deg, `Tu as lu l'autre graduation. Pars du 0 placé sur [${names[1]}${names[0]}). L'angle est ${deg < 90 ? 'aigu' : 'obtus'}.`],
            [deg + 10, 'Tu as compté une graduation de trop. Chaque petit trait vaut 10°.'],
            [deg - 10, 'Tu as compté une graduation de moins. Chaque petit trait vaut 10°.']
          ],
          steps: [`Pars du 0 placé sur le côté [${names[1]}${names[0]}) et suis la même graduation.`,
            `Le côté [${names[1]}${names[2]}) tombe sur ${deg} : l'angle mesure ${degres(deg)}.`,
            `Vérifie : l'angle est plus ${deg < 90 ? 'petit' : 'grand'} qu'un angle droit, c'est cohérent.`]
        };
      },

      angle_partage(r) {
        if (r.chance(0.5)) {
          const total = r.int(12, 85) * 2;
          const [O, A, B, M] = r.pick(['OABM', 'SEFG', 'IRST']);
          return {
            params: { total, k: 2 },
            statement: `La demi-droite [${O}${M}) est la bissectrice de l'angle ${angle(A + O + B)}, qui mesure ${degres(total)}. Combien mesure ${angle(A + O + M)} ?`,
            answer: total / 2, unit: '°',
            steps: ['La bissectrice partage l\'angle en deux angles égaux.', `${total} ÷ 2 = ${total / 2}, donc ${angle(A + O + M)} = ${degres(total / 2)}.`]
          };
        }
        const [nom, total, parts] = r.pick([['droit', 90, [2, 3, 5, 6, 9, 10]], ['plat', 180, [3, 4, 5, 6, 9, 10, 12]]]);
        const k = r.pick(parts);
        return {
          params: { total, k },
          statement: `On partage un angle ${nom} en ${k} angles égaux. Combien mesure chacun de ces angles ?`,
          answer: total / k, unit: '°',
          steps: [`Un angle ${nom} mesure ${degres(total)}.`, `${total} ÷ ${k} = ${total / k}, donc chaque angle mesure ${degres(total / k)}.`]
        };
      },

      angle_boussole(r, c) {
        const CAPS = ['le nord', 'l\'est', 'le sud', 'l\'ouest'];
        const start = r.int(0, 3);
        const VIRAGES = [['de 90° vers la droite', 1], ['de 90° vers la gauche', 3], ['de 180°', 2], ['de 270° vers la droite', 3], ['de 270° vers la gauche', 1]];
        const [[t1, q1], [t2, q2]] = [r.pick(VIRAGES), r.pick(VIRAGES)];
        if (t1 === t2 || (q1 + q2) % 4 === 0) return null;
        const at = (q) => CAPS[(start + q) % 4];
        const good = at(q1 + q2);
        const why = (cap4) => (cap4 === at(q1) ? 'C\'est ta direction après le premier virage. Fais aussi le second.'
          : cap4 === at(0) ? 'C\'est ta direction de départ. Refais les virages un par un.'
            : cap4 === at(4 - q1 + 4 - q2) ? 'Tu as inversé la gauche et la droite.' : 'Refais les virages un par un, en t\'aidant d\'un petit dessin.');
        return {
          params: { depart: CAPS[start], t1, t2 },
          statement: `${cap(c.lieu)}, tu regardes vers ${CAPS[start]}. Tu tournes ${t1}, puis ${t2}. Vers où regardes-tu maintenant ?`,
          good, wrong: CAPS.filter((x) => x !== good).map((x) => [x, why(x)]),
          steps: ['Un quart de tour mesure 90°, un demi-tour 180°, trois quarts de tour 270°.',
            `Au départ : ${at(0)}. Après le premier virage : ${at(q1)}.`, `Après le second virage : ${good}.`]
        };
      }
    }
  }
};
