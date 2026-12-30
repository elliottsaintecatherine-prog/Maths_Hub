/** Outils communs aux gabarits : nombres à la française, fractions, polynômes, accords. JS pur, sans DOM. */

export const NB = '\u00a0';
export const MINUS = '\u2212';

/* ---------------------------------------------------------------- Nombres */

/** Efface le bruit de virgule flottante (0,1 + 0,2) et le zéro négatif. */
export const clean = (x) => Math.round(x * 1e6) / 1e6 || 0;
export const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

/** 1234.5 → « 1 234,5 » ; -3 → « −3 ». */
export function num(x) {
  const [whole, decimals] = clean(Math.abs(x)).toFixed(6).split('.');
  const digits = decimals.replace(/0+$/, '');
  return (clean(x) < 0 ? MINUS : '') + whole.replace(/\B(?=(\d{3})+$)/g, NB) + (digits && `,${digits}`);
}

/** Nombre et unité : « 3,5 m », mais « 35° » sans espace. */
export const qte = (x, unit) => num(x) + (unit === '°' ? '' : NB) + unit;
/** Suite d'une somme : « + 3 » ou « − 3 ». */
export const plus = (x) => `${x < 0 ? MINUS : '+'} ${num(Math.abs(x))}`;
/** Nombre à multiplier : « (−3) » entre parenthèses s'il est négatif. */
export const par = (x) => (x < 0 ? `(${num(x)})` : num(x));

/* ---------------------------------------------------------------- Balisage. Un choix = { t: texte, v: valeur } */

export const frac = (n, d) => `\\frac{${typeof n === 'number' ? num(n) : n}}{${typeof d === 'number' ? num(d) : d}}`;
export const angle = (name) => `\\angle{${name}}`;
export const sqrt = (x) => `\\sqrt{${typeof x === 'number' ? num(x) : x}}`;
export const pow = (base, exponent) => `${base}^{${num(exponent)}}`;
export const X = '$x$';

/** Fraction écrite telle quelle. */
export const fr = (n, d) => ({ t: frac(n, d), v: n / d });
/** Résultat d'une division : entier, sinon fraction irréductible. */
export function rat(n, d) {
  const g = gcd(n, d) * Math.sign(d);
  const [a, b] = [n / g, d / g];
  return b === 1 ? { t: num(a), v: a } : { t: (a < 0 ? MINUS : '') + frac(Math.abs(a), b), v: a / b };
}

/** Terme « 3x », « x », « −x². » sans coefficient 1. */
const term = (a, letter) => (Math.abs(a) === 1 ? '' : num(Math.abs(a))) + letter;
/** a·x² + b·x + c, sans terme nul ni coefficient 1. */
export function polyText(a, b, c, letter = X) {
  let out = '';
  for (const [k, text] of [[a, term(a, `${letter}^{2}`)], [b, term(b, letter)], [c, num(Math.abs(c))]]) {
    if (k) out += out ? ` ${k < 0 ? MINUS : '+'} ${text}` : (k < 0 ? MINUS : '') + text;
  }
  return out || '0';
}
/** Deux écritures d'un même polynôme ont la même clé : elles ne peuvent pas être deux choix. */
export const polyKey = (a, b, c) => `P${[a, b, c].map(clean)}`;
export const poly = (a, b, c, letter) => ({ t: polyText(a, b, c, letter), v: polyKey(a, b, c) });
export const lin = (a, b, letter) => poly(0, a, b, letter);

/* ---------------------------------------------------------------- Mots */

/** @typedef {{s:string, p:string, f:boolean}} Noun  singulier, pluriel, féminin */
/** @returns {Noun} */
export const nom = (s, genre, p = `${s}s`) => ({ s, p, f: genre === 'f' });

/** Mots qui s'élident ; « hublot » a un h aspiré. */
const VOWEL = /^(?:[aeiouéèêâîœ]|heure|hippocampe)/i;
export const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1);
/** « de » ou « d’ » devant un mot. */
export const de = (word) => (VOWEL.test(word) ? `d’${word}` : `de ${word}`);
/** « 1 perle », « 1,5 litre », « 2 perles ». */
export const n = (count, noun) => num(count) + NB + (Math.abs(count) < 2 ? noun.s : noun.p);
export const un = (noun) => `${noun.f ? 'une' : 'un'} ${noun.s}`;
export const le = (noun) => (VOWEL.test(noun.s) ? `l’${noun.s}` : `${noun.f ? 'la' : 'le'} ${noun.s}`);
/** « du rocher », « de la bouée », « de l’ancre ». */
export const du = (noun) => (VOWEL.test(noun.s) || noun.f ? `de ${le(noun)}` : `du ${noun.s}`);
export const PERLE = nom('perle', 'f');

/** Typographie française : espaces insécables devant ? : ; ! % et dans les guillemets, apostrophes courbes. */
export const typo = (text) => text.replace(/'/g, '’').replace(/ ([?:;!»%])/g, `${NB}$1`).replace(/« /g, `«${NB}`);

/* ---------------------------------------------------------------- Tirage */

/** Mélange une copie de la liste (Fisher-Yates). */
export function shuffle(r, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
/** Entier non nul entre -max et max. */
export const nonZero = (r, max, min = 1) => r.int(min, max) * (r.chance(0.5) ? 1 : -1);
