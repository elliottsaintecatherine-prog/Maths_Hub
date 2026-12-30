/** Exercices de mathématiques du collège. Contrat : docs/MATHS.md. Même graine, même exercice. */
import { createRng } from '../../core/rng.js';
import { CONTEXTS } from './contextes.js';
import { clean, num, qte, shuffle, typo } from './outils.js';
import { SIXIEME } from './6e.js';
import { CINQUIEME } from './5e.js';
import { QUATRIEME } from './4e.js';
import { TROISIEME } from './3e.js';

/** classe → thème → { name, templates: { gabarit: (r, contexte) => brouillon | null } } */
const PROGRAMME = { '6e': SIXIEME, '5e': CINQUIEME, '4e': QUATRIEME, '3e': TROISIEME };

export const GRADES = Object.freeze(Object.keys(PROGRAMME));
export const THEMES = Object.freeze(Object.fromEntries(GRADES.map((grade) =>
  [grade, Object.freeze(Object.entries(PROGRAMME[grade]).map(([id, { name }]) => Object.freeze({ id, name })))])));

function templatesOf(grade, theme) {
  const found = PROGRAMME[grade]?.[theme];
  if (!found) throw new Error(`Thème inconnu : ${grade} ${theme}`);
  return found.templates;
}
/** Noms des gabarits d'un thème. */
export const templateNames = (grade, theme) => Object.keys(templatesOf(grade, theme));

/** Empreinte FNV-1a : deux graines voisines donnent des tirages sans rapport. */
function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/* ---------------------------------------------------------------- Mise en forme */

/** Un choix : nombre (écrit par `show`), texte, ou { t: texte, v: valeur }. */
function option(choice, show) {
  if (typeof choice === 'number') return { t: show(choice), v: clean(choice) };
  return typeof choice === 'string' ? { t: choice, v: choice } : choice;
}
const keyOf = ({ v }) => (typeof v === 'number' ? v.toPrecision(9) : v);

/** Garde les trois premiers distracteurs de valeurs différentes, puis mélange. null s'il en manque. */
function buildChoices(r, { good, wrong, show = num }) {
  const options = [{ ...option(good, show), good: true, why: '' }];
  const seen = new Set([keyOf(options[0])]);
  for (const [choice, why] of wrong) {
    const next = { ...option(choice, show), why };
    if (options.length === 4 || seen.has(keyOf(next))) continue;
    seen.add(keyOf(next));
    options.push(next);
  }
  if (options.length < 4) return null;
  const mixed = shuffle(r, options);
  return { choices: mixed.map(({ t }) => typo(t)), answer: mixed.findIndex((o) => o.good), mistakes: mixed.map(({ why }) => typo(why)) };
}

/**
 * Exercice déterministe. `template` force un gabarit (tests).
 * Un gabarit rend null quand les valeurs tirées ne conviennent pas : on retire.
 */
export function generateExercise({ grade, theme, biome, seed, template }) {
  const templates = templatesOf(grade, theme);
  const context = CONTEXTS[biome];
  if (!context) throw new Error(`Biome inconnu : ${biome}`);
  const r = createRng(hash(`${grade}/${theme}/${biome}/${seed}`));
  const name = template ?? r.pick(Object.keys(templates));
  for (let attempt = 0; attempt < 500; attempt++) {
    const draft = templates[name](r, context);
    const body = draft && ('good' in draft ? buildChoices(r, draft) : { answer: clean(draft.answer), ...(draft.unit && { unit: draft.unit }) });
    if (!body) continue;
    return {
      id: `${grade}-${theme}-${biome}-${seed}`, grade, theme, biome, template: name, params: draft.params,
      statement: typo(draft.statement), kind: 'good' in draft ? 'choice' : 'number', ...body,
      explanation: draft.steps.map(typo), ...(draft.figure && { figure: draft.figure })
    };
  }
  throw new Error(`Gabarit sans tirage valable : ${grade} ${theme} ${name}`);
}

/** `count` exercices aux énoncés tous distincts. */
export function exerciseBank({ grade, theme, biome, count = 30, seed = 1 }) {
  const bank = new Map();
  for (let i = 0; bank.size < count; i++) {
    if (i > count * 200) throw new Error(`Banque trop petite : ${grade} ${theme} ${biome}`);
    const exercise = generateExercise({ grade, theme, biome, seed: `${seed}.${i}` });
    if (!bank.has(exercise.statement)) bank.set(exercise.statement, exercise);
  }
  return [...bank.values()];
}

/** Liste sans fin : tours complets mélangés, sans deux fois de suite le même élément. */
function rounds(r, list) {
  let queue = [];
  let last = null;
  return () => {
    if (!queue.length) {
      queue = shuffle(r, list);
      if (list.length > 1 && queue[0] === last) queue.push(queue.shift());
    }
    return (last = queue.shift());
  };
}

/** Paquet d'une plongée : les thèmes tournent, puis les gabarits de chaque thème ; aucun énoncé ne revient. */
export function createDeck({ grade, biome, seed }) {
  const r = createRng(hash(`paquet/${grade}/${biome}/${seed}`));
  const nextTheme = rounds(r, Object.keys(PROGRAMME[grade]));
  const nextTemplate = Object.fromEntries(Object.keys(PROGRAMME[grade]).map((theme) => [theme, rounds(r, templateNames(grade, theme))]));
  const seen = new Set();
  let draw = 0;
  return {
    next() {
      const theme = nextTheme();
      for (let attempt = 0; ; attempt++) {
        const exercise = generateExercise({ grade, theme, biome, seed: `${seed}.${draw++}`, template: nextTemplate[theme]() });
        // Après des centaines de tirages déjà vus, mieux vaut une redite qu'un jeu bloqué.
        if (seen.has(exercise.statement) && attempt < 300) continue;
        seen.add(exercise.statement);
        return exercise;
      }
    }
  };
}

/* ---------------------------------------------------------------- Réponses */

/** « −1 200,5 » → -1200.5 ; null si ce n'est pas un nombre. */
function parseNumber(text) {
  const plain = String(text).replace(/\s/g, '').replace(/[\u2212\u2013]/g, '-').replace(',', '.');
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null;
}

/** `given` : index du choix, ou nombre saisi (« 3,5 », « 1 200 », « −4 »). */
export function checkAnswer(exercise, given) {
  if (given === null || given === undefined) return false;
  if (exercise.kind === 'choice') return given === exercise.answer;
  const value = parseNumber(given);
  return value !== null && Math.abs(value - exercise.answer) < 1e-9;
}

/** Bonne réponse, en balisage math. */
export function answerText({ kind, choices, answer, unit }) {
  if (kind === 'choice') return choices[answer];
  return unit ? qte(answer, unit) : num(answer);
}
