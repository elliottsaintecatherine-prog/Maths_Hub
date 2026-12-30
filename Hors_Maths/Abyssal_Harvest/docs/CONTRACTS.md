# Contrats entre modules

Chaque module reçoit ses dépendances en paramètre et n'écrit que dans ses fichiers. Les types sont dans
`src/core/types.js`, les événements dans `src/core/eventBus.js`, les constantes dans `src/core/config.js`.

## Données : `src/data/`
```js
// items.js
export const ITEMS            // Record<string, LootItem>
export const ITEM_ORDER       // string[] : ordre d'affichage du Codex
export function getItem(id)   // LootItem ; lève une erreur si l'id est inconnu
// levels.js
export const LEVELS           // LevelConfig[5]
export function getLevel(id)
export function checkO2Budget(level)  // { required, available, ratio } selon la formule du cahier des charges
// upgrades.js
export const UPGRADES         // UpgradeDef[6] : oxygen, fins, lamp, suit, gear, net
export const GEARS            // { harpoon:{id,name,description}, decoy:{…} } ; les deux sont disponibles dès le départ, une seule équipée
export function computeStats(upgrades) // DiverStats = BASE_STATS + niveaux
// achievements.js
export const ACHIEVEMENTS     // AchievementDef[12+]
```

## Moteur : `src/engine/` (ni DOM, ni audio, ni import de rendu ; exécutable sous Node)
```js
// entities.js
export function createDive({ level, stats, gear, bus, view, seed }) // GameState (view = {w,h} px logiques)
export function stepDive(dive, input, dt)   // avance d'un pas fixe, mute dive, émet sur le bus
export function abandonDive(dive)           // termine avec outcome 'abandoned'
export function resizeView(dive, view)
// loop.js
export function createLoop({ step, render }) // { start(), stop(), pause(), resume(), hitstop(seconds), running, paused }
//   step(dt) à pas fixe (LOOP.step) ; render(alpha, frameDt) à chaque image, aussi en pause (alpha = 1).
//   Pendant un hitstop, step n'est pas appelé, render si.
// physics.js, collisions.js, ai.js : internes au moteur, fonctions pures autant que possible.
//   collisions.js exporte aussi buildSolids(level) et circleHitsSolids(solids, x, y, r) (réutilisés par les tests).
```
Règles : un `dive` terminé (`over`) porte `result` et émet DIVE_END une seule fois ; `stepDive` devient alors sans effet.

## Rendu : `src/render/` (lit `dive`, ne le modifie jamais)
```js
// renderer.js
export function createRenderer({ canvas, assets, sprites, bus, getSettings })
// → { view:{w,h}, resize(), setLevel(level), render(dive, alpha, frameDt), renderTitle(time, frameDt), destroy() }
//   resize() recalcule la taille (VIEW, devicePixelRatio) et met à jour l'objet view en place.
//   Le rendu s'abonne au bus pour particules, secousses, flashs et textes flottants.
// lighting.js : createLighting() ; particles.js : createParticles(capacity) à réserve fixe (pool)
// sprites.js
export function createSprites({ assets })
// → toutes les routines de dessin d'entités (sprite Blender si disponible, sinon procédural) et :
//   drawIcon(ctx, id, x, y, size)   id = itemId | UpgradeId | GearId | 'coin' | 'star' | 'star_empty' | 'lock' | 'trophy' | 'heart'
//   drawBiomeCard(ctx, biomeId, w, h)   vignette illustrée d'un biome pour l'écran de sélection
```

## Audio, sauvegarde, interface
```js
// audio/synth.js
export function createAudio({ bus, getSettings }) // { unlock(), setScene('title'|'dive'|'menu', levelId?), update({depthRatio, o2Low, o2Ratio, paused}), suspend(), resume(), destroy() }
// meta/storage.js
export function createStorage({ backend })  // { load(): SaveData, save(data): boolean, reset(): SaveData, available }
export function defaultSave()
// meta/progression.js
export function createProgression({ storage, bus })
// → { save (SaveData vivant), buy(id):boolean, costOf(id):number|null, setGear(id), setSettings(patch), setPseudo(text),
//     isUnlocked(levelId), unlockProgress(levelId):{have,need}, stats():DiverStats,
//     applyResult(result):{ gold, newRecord, newStars:string[], unlocked:string[], newItems:string[], achievements:string[] },
//     reset() }
// meta/leaderboard.js
export function createLeaderboard({ url, version, progression, fetchImpl, timeoutMs }) // { enabled, submitIfNeeded():Promise<boolean> }
// meta/hub.js : classement et compétences du Maths Hub (modules du hub chargés à la demande)
export function createHub({ getPseudo, enabled, load }) // { enabled, submit(result, {capacity, depth}):Promise<état>, board('local'|'global'):Promise<{user, rows}|null> }
export function skillsOf(result, { capacity, depth })   // compétences de la plongée, 0 à 100 points chacune
// ui/hud.js
export function createHud({ root, toastRoot, bus, sprites, getSettings }) // { show(), hide(), update(snapshot:HudSnapshot), destroy() } ; gère aussi les toasts de succès
// ui/menus.js
export function createMenus({ root, bus, progression, sprites, hub, actions })
// → { show(name, params?), hide(), current, back():boolean, destroy() }
//   name : 'title' | 'levels' | 'shop' | 'codex' | 'settings' | 'pause' | 'summary' (params = { result, applied })
//   actions (fournies par main.js) : startDive(levelId), resume(), restart(), abandon(), quitToTitle()
```
`main.js` seul relie les modules, crée la boucle et tient l'état de l'application.

## Propriété des fichiers
| Fichiers | Propriétaire |
|---|---|
| `index.html`, `src/core/*`, `src/main.js`, `docs/CONTRACTS.md`, `README.md`, `package.json` | Orchestrateur |
| `docs/ART_BIBLE.md`, `src/render/theme.js`, `assets/fonts/*` | 0 · Direction artistique |
| `src/data/*`, `tests/data.test.js` | 1 · Niveaux et économie |
| `src/engine/*`, `tests/engine.test.js` | 2 · Moteur |
| `tools/blender/*`, `assets/sprites/*`, `assets/manifest.json` | 3 · Blender |
| `src/render/renderer.js`, `lighting.js`, `particles.js`, `sprites.js` | 4 · Rendu |
| `src/audio/*`, `src/meta/*`, `src/ui/*`, `style.css`, `tests/meta.test.js` | 5 · Audio, progression, interface |

## Touches
Positions physiques (`event.code`), donc ZQSD sur AZERTY et WASD sur QWERTY sans réglage. La touche Q d'un clavier
AZERTY sert à aller à gauche : le lest se largue avec **X** partout, et aussi avec la touche physique `KeyQ`
(« Q » en QWERTY, « A » en AZERTY).
