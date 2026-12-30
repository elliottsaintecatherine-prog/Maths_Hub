import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { glue, mathToSpeech, mathWidth, parseMath } from '../src/ui/math.js';
import { afterRight, choiceOf, cleanNumber, entersLastSeconds, isLong, isNumber, themeName } from '../src/ui/exercise.js';
import { gradeName, pearls, secondsLeft, times } from '../src/ui/dom.js';
import { chestRule, themeList } from '../src/ui/screens/levels.js';
import { encouragement, scoreLine, tallyAnswers } from '../src/ui/screens/summary.js';
import { solved } from '../src/ui/screens/codex.js';
import { M_BIOME, M_GRADE } from '../src/core/currency.js';
import { GRADES, THEMES, answerText, checkAnswer, exerciseBank } from '../src/data/questions/index.js';

const text = (value) => ({ type: 'text', value });

/* ------------------------------------------------------------------ Balisage */

test('balisage : fraction, exposant, racine, angle et variable', () => {
  assert.deepEqual(parseMath('\\frac{3}{4}'), [{ type: 'frac', num: [text('3')], den: [text('4')] }]);
  assert.deepEqual(parseMath('$x$^{2}'), [{ type: 'var', body: [text('x')] }, { type: 'sup', body: [text('2')] }]);
  assert.deepEqual(parseMath('2\\sqrt{12} cm'), [text('2'), { type: 'sqrt', body: [text('12')] }, text(' cm')]);
  assert.deepEqual(parseMath('\\angle{ABC}'), [{ type: 'angle', body: [text('ABC')] }]);
  assert.deepEqual(parseMath('Rien à signaler.'), [text('Rien à signaler.')]);
});

test('balisage : imbrications', () => {
  const [frac] = parseMath('\\frac{\\sqrt{$x$^{2} + 1}}{\\frac{1}{2}}');
  assert.equal(frac.num[0].type, 'sqrt');
  assert.deepEqual(frac.num[0].body.map((n) => n.type), ['var', 'sup', 'text']);
  assert.equal(frac.den[0].type, 'frac');
});

test('balisage mal formé : texte brut, jamais d’erreur', () => {
  const broken = ['\\frac{3}', '\\frac{3}{4', '\\frac{}{4}', '\\sqrt', '\\sqrt12', 'x^2', 'x^', '$x', '$$', '\\inconnu{3}', '\\', '^{', '\\frac{a{b}}{c}', '\\sqrt{$x}'];
  for (const source of broken) {
    assert.deepEqual(parseMath(source), [text(source)], source);
    assert.equal(mathToSpeech(source), source);
    assert.equal(mathWidth(source), source.length);
  }
  assert.deepEqual(parseMath('{a} et }'), [text('{a} et }')]);
  assert.deepEqual(parseMath(null), []);
  assert.deepEqual(parseMath(undefined), []);
  assert.deepEqual(parseMath(12), [text('12')]);
  assert.deepEqual(parseMath('<img src=x onerror=alert(1)>'), [text('<img src=x onerror=alert(1)>')]);
});

test('texte lu', () => {
  const cases = {
    '\\frac{3}{4}': '3 sur 4',
    '$x$^{2}': 'x au carré',
    '5 cm^{3}': '5 cm au cube',
    '10^{−3}': '10 puissance moins 3',
    '\\sqrt{12}': 'racine de 12',
    '2\\sqrt{3} + 1': '2 racine de 3 plus 1',
    '\\angle{ABC} = 90°': 'angle A B C égale 90°',
    'L’angle \\angle{ABC} mesure 90°.': 'L’angle A B C mesure 90°.',
    '\\frac{$x$ + 1}{2}': 'fraction x plus 1, sur 2, fin de fraction',
    'Calcule \\frac{1}{2} × 6.': 'Calcule 1 sur 2 fois 6.'
  };
  for (const [source, expected] of Object.entries(cases)) assert.equal(mathToSpeech(source), expected);
  assert.equal(mathToSpeech('Sans balisage : 3 + 4 ?'), 'Sans balisage : 3 + 4 ?');
});

test('largeur estimée et disposition des réponses', () => {
  assert.equal(mathWidth('\\frac{12}{4}'), 3);
  assert.equal(isLong(['3 m', '\\frac{12}{4}', '2\\sqrt{3}', '10']), false);
  assert.equal(isLong(['3 m', '4 m', 'Le réservoir sera vide', '5 m']), true);
});

test('espaces insécables : unité et ponctuation double', () => {
  assert.equal(glue('Il reste 12 m ?'), 'Il reste 12\u00a0m\u00a0?');
  assert.equal(glue('« Kelp » : 3 min'), '«\u00a0Kelp\u00a0»\u00a0: 3\u00a0min');
  assert.equal(glue('AB = 6 cm et 3 + 2 = 5'), 'AB\u00a0=\u00a06\u00a0cm et 3 +\u00a02 =\u00a05');
  assert.equal(glue('3 mètres et 4 sacs'), '3 mètres et 4 sacs');
});

/* ------------------------------------------------------------------ Exercice */

test('touches : 1 à 4 (AZERTY compris) et A à D', () => {
  assert.equal(choiceOf('Digit1', '&'), 0);
  assert.equal(choiceOf('Numpad4', '4'), 3);
  assert.equal(choiceOf('KeyQ', 'a'), 0);
  assert.equal(choiceOf('KeyD', 'D'), 3);
  assert.equal(choiceOf('Digit5', '5'), -1);
  assert.equal(choiceOf('Enter', 'Enter'), -1);
  assert.equal(choiceOf(undefined, undefined), -1);
});

test('champ numérique : saisie nettoyée et validée', () => {
  assert.equal(cleanNumber('-3.5'), '−3,5');
  assert.equal(cleanNumber('1 200 m'), '1200');
  assert.equal(cleanNumber('1,2,3'), '1,23');
  assert.equal(cleanNumber('4-2'), '42');
  assert.equal(cleanNumber('abc'), '');
  for (const good of ['12', '−3,5', '0,25', ',5']) assert.ok(isNumber(good), good);
  for (const bad of ['', '−', ',', '3,', '−,']) assert.ok(!isNumber(bad), bad);
});

test('temps restant : arrondi vers le haut, une seule annonce à dix secondes', () => {
  assert.equal(secondsLeft(53.2), '54\u00a0s');
  assert.equal(secondsLeft(10), '10\u00a0s');
  assert.equal(secondsLeft(0), '0\u00a0s');
  assert.equal(secondsLeft(-1), '0\u00a0s');
  assert.ok(entersLastSeconds(11, 10));
  assert.ok(entersLastSeconds(Infinity, 7));
  assert.ok(!entersLastSeconds(10, 9));
  assert.ok(!entersLastSeconds(48, 47));
  assert.ok(!entersLastSeconds(12, 0));
});

test('suite d’une bonne réponse', () => {
  assert.equal(afterRight(0, 1), 'Le coffre s’ouvre.');
  assert.equal(afterRight(3, 5), 'Encore un verrou.');
  assert.equal(afterRight(0, 5), 'Encore 4 verrous.');
});

test('vrais exercices : balisage compris, réponse acceptée après la saisie du panneau', () => {
  const plain = (nodes) => nodes.every((n) => (n.type === 'text' ? !/[\\^$]/.test(n.value) : [n.body, n.num, n.den].filter(Boolean).every(plain)));
  for (const grade of GRADES) for (const { id, name } of THEMES[grade]) {
    assert.equal(themeName(grade, id), name);
    for (const exercise of exerciseBank({ grade, theme: id, biome: 'kelp', count: 12 })) {
      const texts = [exercise.statement, ...exercise.explanation, ...(exercise.choices ?? []), ...(exercise.mistakes ?? []), exercise.unit ?? '', answerText(exercise)];
      for (const source of texts) {
        assert.ok(plain(parseMath(source)), `${exercise.id} : ${source}`);
        if (parseMath(source).some((n) => n.type !== 'text')) assert.doesNotMatch(mathToSpeech(source), /[\\^${}]/, source);
      }
      if (exercise.kind !== 'number') continue;
      const typed = cleanNumber(String(exercise.answer));
      assert.ok(isNumber(typed), `${exercise.id} : ${typed}`);
      assert.ok(checkAnswer(exercise, typed.replace('−', '-')), `${exercise.id} : ${typed}`);
    }
  }
});

/* ------------------------------------------------------------------ Libellés */

test('perles et multiplicateurs', () => {
  assert.equal(pearls(1), '1\u00a0perle');
  assert.equal(pearls(1278), '1\u00a0278\u00a0perles');
  assert.deepEqual(Object.values(M_GRADE).map(times), ['×1', '×1,10', '×1,20', '×1,30']);
  assert.deepEqual(M_BIOME.map(times), ['×1', '×1,15', '×1,30', '×1,50', '×1,70']);
});

test('règle des coffres et programme des classes', () => {
  assert.equal(chestRule(1), '1\u00a0exercice de 60\u00a0s');
  assert.equal(chestRule(5), '5\u00a0exercices de 36\u00a0s');
  for (const grade of GRADES) {
    assert.match(themeList(grade), / et [^,]+\.$/);
    assert.notEqual(gradeName(grade), grade);
  }
});

test('bilan : par thème, thème à revoir et encouragement', () => {
  const answers = [['angles', true], ['angles', false], ['distributivite', false], ['symetrie_axiale', true]].map(([theme, correct]) => ({ theme, correct }));
  const marks = tallyAnswers(answers, '5e');
  assert.deepEqual(marks.themes.map((t) => [t.id, t.right, t.total]), [['angles', 1, 2], ['distributivite', 0, 1], ['symetrie_axiale', 1, 1]]);
  assert.equal(marks.review.id, 'distributivite');
  assert.equal(scoreLine(marks.right, marks.total), '2 justes sur 4');
  assert.equal(scoreLine(1, 1), '1 juste sur 1');
  assert.equal(scoreLine(0, 2), '0 juste sur 2');
  assert.match(encouragement(marks), /À revoir/);
  const perfect = tallyAnswers([{ theme: 'angles', correct: true }], '5e');
  assert.equal(perfect.review, null);
  assert.doesNotMatch(encouragement(perfect), /revoir/);
  assert.match(encouragement(tallyAnswers([], '5e')), /Aucun coffre/);
  assert.equal(tallyAnswers([{ theme: 'inconnu', correct: false }], '5e').review.name, 'inconnu');
});

test('carnet : exercices réussis', () => {
  assert.equal(solved(42, 8), '42 sur 50');
  assert.equal(solved(undefined, undefined), 'aucun');
});

test('interface : ni innerHTML, ni tiret cadratin, ni or, ni pièce', () => {
  const root = new URL('../src/ui/', import.meta.url);
  for (const file of readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js'))) {
    const code = readFileSync(new URL(file, root), 'utf8');
    assert.doesNotMatch(code, /innerHTML|insertAdjacentHTML|\u2014/, file);
    assert.doesNotMatch(code, /['"`][^'"`\n]*(\bpièces?\b|\bd’or\b|\bOr gagné)[^'"`\n]*['"`]/, file);
  }
});
