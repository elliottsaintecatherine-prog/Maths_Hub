# Contrat « mathématiques » (addendum v2)

Le jeu fait travailler le programme du collège. Deux axes indépendants : la **classe** (6e, 5e, 4e, 3e : le contenu) et
la **difficulté δ du biome** (1 à 5 : la pression). Un coffre s'ouvre après δ exercices réussis d'affilée, chacun en
`60 − 6 × (δ − 1)` secondes. Une erreur ou un temps écoulé : le coffre reste fermé, une explication s'affiche. Jamais
de cœur perdu. Pendant un exercice, le monde est figé ; seul l'air baisse, dix fois moins vite, sans jamais noyer.

## Exercices : `src/data/questions/`
```js
// index.js
export const GRADES   // ['6e', '5e', '4e', '3e']
export const THEMES   // { '6e': [{ id, name }], … }
export function generateExercise({ grade, theme, biome, seed })            // Exercise, déterministe
export function exerciseBank({ grade, theme, biome, count = 30, seed = 1 }) // Exercise[] aux énoncés tous distincts
export function createDeck({ grade, biome, seed })                          // { next(): Exercise } : alterne les thèmes, ne répète pas
export function checkAnswer(exercise, given)                                // boolean ; given = index du choix, ou texte saisi (« 3,5 »)
export function answerText(exercise)                                        // bonne réponse, en balisage math
```
```js
/** @typedef {Object} Exercise
 *  id        string, stable pour une graine donnée
 *  grade, theme, biome, template   string (template = gabarit, sert aux tests)
 *  params    Record<string, number|string> : valeurs tirées, pour recalculer la réponse autrement
 *  statement string, balisage math ci-dessous, 220 caractères au plus
 *  kind      'choice' | 'number'
 *  choices   string[4] distincts (kind 'choice') ; answer = index du bon choix
 *  answer    number ; unit string facultatif (kind 'number')
 *  explanation string[] : 1 à 4 étapes courtes qui montrent la méthode
 *  mistakes  string[4]|undefined : pour chaque mauvais choix, l'erreur probable en une phrase (chaîne vide pour le bon)
 *  figure    Figure|undefined
 */
```
**Balisage math** (tout le reste est du texte brut) : `\frac{3}{4}`, `^{5}`, `\sqrt{12}`, `\angle{ABC}`, imbricables. Variable en
italique : `$x$`. Le rendu est fait par `src/ui/math.js` en DOM, jamais en HTML.

**Figures** : `src/ui/figure.js` exporte `drawFigure(figure)` → `SVGElement` avec `role="img"` et un `aria-label` descriptif.

### Thèmes (identifiants figés : ce sont aussi les compétences du profil)
| Classe | Thèmes |
|---|---|
| 6e | `entiers_decimaux`, `fractions_simples`, `proportionnalite`, `perimetres_aires`, `angles` |
| 5e | `fractions_decimaux`, `symetrie_axiale`, `angles`, `distributivite`, `proportionnalite` |
| 4e | `puissances`, `developpement_factorisation`, `equations_premier_degre`, `pythagore`, `thales`, `moyennes` |
| 3e | `identites_remarquables`, `racines_carrees`, `equations_produit`, `trigonometrie`, `fonctions_lineaires`, `thales_reciproque` |

## Moteur
`dive.challenge` vaut `null`, ou : `{ chest, delta, index, total, time, limit, status }`, `status` : `'asking'` | `'right'` | `'wrong'`.
```js
export function answerChallenge(dive, correct, theme) // 'asking' → 'right' ou 'wrong' ; false aussi pour un renoncement
export function nextChallenge(dive)                   // 'right' → question suivante ou ouverture ; 'wrong' → coffre bloqué, retour au jeu
```
Événements : `CHALLENGE_START { x, y, delta, total }`, `CHALLENGE_ANSWER { correct, timeout, index, total }`, `CHALLENGE_END { x, y, success }`.
Temps écoulé : le moteur passe lui-même en `'wrong'` (événement avec `timeout: true`). `result.answers : { theme, correct }[]`.
`result.grade`, `result.delta`, `result.training` (plongée d'entraînement : aucune conséquence économique, rien d'envoyé).

## Interface
```js
// ui/exercise.js
export function createExercisePanel({ root, bus, getSettings, actions }) 
// actions : { answer(correct, theme), next() } ; → { show({ exercise, index, total, limit, delta, grade, training }), tick(secondsLeft, limit), reveal({ correct, timeout }), hide(), open, destroy() }
```
`main.js` tire l'exercice (`createDeck`), l'affiche, appelle `tick` à chaque image et relaie les réponses au moteur.

## Monnaie : `src/core/currency.js`
La perle, seule monnaie. `reward()` applique les multiplicateurs, `createWallet()` tient le solde.
Score de classement : `S = Σ (valeur × combo ×1 à ×5) + 10 × profondeur maximale en mètres`, indépendant des perles.
