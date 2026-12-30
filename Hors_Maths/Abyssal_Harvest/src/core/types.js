/**
 * Types partagés (JSDoc). Aucun code exécutable : ce fichier est LE contrat entre les modules.
 * Positions en px logiques, y vers le bas, surface à y = 0. Angles en radians. Durées en secondes.
 */

/** @typedef {[number, number]} Point */
/** @typedef {'white'|'blue'|'gold'|'black'|'mythic'|'treasure'|'relic'|'common'|'uncommon'|'rare'|'epic'|'legendary'|'ultra'} Rarity   les six dernières : trouvailles (src/data/finds.js) */
/** @typedef {'lagon'|'kelp'|'epaves'|'fosse'|'faille'} BiomeId */
/** @typedef {'jellyfish'|'moray'|'shark'|'anglerfish'|'leviathan'} CreatureKind */
/** @typedef {CreatureKind|'clam'|'mine'|'vent'|'o2'} HazardSource */
/** @typedef {'oxygen'|'fins'|'lamp'|'suit'|'gear'|'net'} UpgradeId */
/** @typedef {'harpoon'|'decoy'} GearId */

/* ------------------------------------------------------------------ Données (src/data) */

/**
 * @typedef {Object} LootItem            Entrée de ITEMS (src/data/items.js), indexée par id.
 * @property {string} id                 pearl_white, pearl_blue, pearl_gold, pearl_black, pearl_mythic, treasure_*, relic_<biome>
 * @property {string} name
 * @property {string} description        Texte du Codex.
 * @property {Rarity} rarity
 * @property {number} value              Or, avant combo.
 * @property {number} weight             Occupe la capacité du filet.
 * @property {string} tint               Couleur #rrggbb (cohérente avec theme.js).
 * @property {BiomeId=} biome            Reliques et trouvailles.
 */

/**
 * @typedef {Object} SolidDef            Obstacle plein : polygone simple, convexe ou non.
 * @property {'rock'|'coral'|'hull'|'basalt'|'ground'} kind   ground = relief qui touche le bord ou le fond du monde
 * @property {Point[]} points            Sens quelconque, 3 points ou plus, sans auto-intersection.
 */

/**
 * @typedef {Object} LevelConfig         Entrée de LEVELS (src/data/levels.js), dans l'ordre des biomes.
 * @property {BiomeId} id
 * @property {number} index              0..4
 * @property {string} name
 * @property {string} tagline            Une phrase courte pour la carte de sélection.
 * @property {{width:number, depth:number}} world     depth = y du fond, en px
 * @property {{x:number}} boat           Le bateau flotte à y = 0.
 * @property {Point} spawn               Sous le bateau, dans l'eau.
 * @property {number} pressure           Conso d'O2 (O2/s) au plus profond, sans résistance. À la surface : 1.
 * @property {{start:number, full:number, max:number}} darkness  y où l'obscurité commence, y où elle est maximale, opacité max 0..1
 * @property {{oxygen:number, fins:number}} recommended           Niveaux d'amélioration conseillés (servent à la formule O2).
 * @property {{level:BiomeId|null, banked:number, right?:number}} unlock   Perles à déposer et exercices à réussir (toutes plongées confondues) dans le biome `level`.
 * @property {{id:string, label:string, type:'score'|'relic'|'items'|'noHit'|'combo', value:number}[]} stars   Exactement 3.
 * @property {SolidDef[]} solids
 * @property {{x:number,y:number,r:number,air:number}[]} airPockets      air = O2 total disponible, en secondes
 * @property {{x:number,y:number,w:number,h:number,fx:number,fy:number,period:number,active:number,phase:number}[]} currents   rectangle ; fx/fy en px/s² ; actif pendant `active` s toutes les `period` s (active = period : permanent)
 * @property {{x:number,y:number,rarity:Rarity,itemId:string,period:number,open:number,warn:number,phase:number}[]} clams     posée sur le sol en (x, y) ; open s ouverte dont les `warn` dernières en tremblant
 * @property {{x:number,y:number,itemId:string}[]} pearls        Perles libres (cachées dans le kelp, sous une arche...).
 * @property {{x:number,y:number,hold:number,loot:string[]}[]} chests      hold = durée de maintien de la touche d'action
 * @property {{x:number,y:number,itemId:string}} relic
 * @property {{x:number,y:number,h:number,sway:number}[]} kelp   pied en (x, y), hauteur h ; décor traversable
 * @property {{x:number,y:number,chain:number}[]} mines          mine en (x, y), chaîne vers le bas de longueur chain
 * @property {{x:number,y:number,w:number,h:number,period:number,warn:number,active:number,phase:number,push:number}[]} vents  bouche en (x, y), jet vers le haut de largeur w et hauteur h
 * @property {{kind:CreatureKind,x:number,y:number,path:Point[],speed:number,sight:number}[]} creatures  path : points de patrouille (moray : [tanière, extension maximale])
 * @property {{goldfish:Point[], updraft:Point[], goldenChest:Point[]}} eventSpots   Lieux possibles des événements dynamiques.
 * @property {{x:number,y:number,text:string}[]} signs           Tutoriel intégré au décor (ardoises, bouées) ; {move} {dash} {act} {drop} = touches
 * @property {{kind:string,x:number,y:number,scale:number,flip:boolean,layer:'back'|'front'}[]} decor   Purement visuel. kinds : coral_fan, coral_tube, coral_brain, anemone, sponge, shell, starfish, boulder, wreck_mast, wreck_rib, wreck_wheel, wreck_barrel, cannon, anchor, glow_plant, glow_shroom, bone, chimney, crystal, lava_crack
 */

/**
 * @typedef {Object} UpgradeDef          Entrée de UPGRADES (src/data/upgrades.js), tableau de 6.
 * @property {UpgradeId} id
 * @property {string} name
 * @property {string} description
 * @property {{cost:number, label:string, effects:Partial<DiverStats>}[]} levels   Exactement 5 ; effects = valeurs absolues à ce niveau.
 */

/**
 * @typedef {Object} DiverStats          BASE_STATS + améliorations ; obtenu par computeStats(upgrades).
 * @property {number} o2Max @property {number} hpMax @property {number} speed @property {number} capacity
 * @property {number} magnet @property {number} lampRange @property {number} lampAngle   demi-angle du cône
 * @property {number} pressureResist @property {number} gearCooldown @property {number} gearRange @property {number} gearStun
 */

/**
 * @typedef {Object} AchievementDef      Entrée de ACHIEVEMENTS (src/data/achievements.js).
 * @property {string} id @property {string} name @property {string} description
 * @property {(save: SaveData, result: DiveResult|null) => boolean} test   Pur ; result = plongée qui vient de finir, sinon null.
 */

/* ------------------------------------------------------------------ État d'une plongée (src/engine) */

/**
 * @typedef {Object} InputState          Produit par src/core/input.js, lu par stepDive.
 * @property {number} x                  -1..1
 * @property {number} y                  -1..1 (norme du vecteur <= 1)
 * @property {boolean} dash              Vrai un seul pas de simulation par appui.
 * @property {boolean} action            Idem : harpon / leurre.
 * @property {boolean} actionHeld        Maintien : ouvrir un coffre.
 * @property {boolean} drop              Un seul pas : larguer du lest.
 */

/**
 * @typedef {Object} Entity              Base de toute entité dynamique.
 * @property {number} id @property {string} kind
 * @property {number} x @property {number} y
 * @property {number} px @property {number} py     Position au pas précédent (interpolation du rendu).
 * @property {number} r                  Rayon visuel approximatif.
 * @property {boolean} dead
 */

/**
 * @typedef {Object} PlayerFields
 * @property {number} vx @property {number} vy
 * @property {number} angle              Orientation du corps (direction de nage lissée). 0 = droite.
 * @property {number} facing             1 ou -1.
 * @property {number} kick               Phase du battement de palmes, avance avec la vitesse.
 * @property {number} hp @property {number} o2
 * @property {number} invuln             Secondes d'invincibilité restantes.
 * @property {number} dashTime @property {number} dashCd @property {number} gearCd
 * @property {boolean} breathing         Vrai si l'O2 remonte (surface ou poche).
 * @property {number} weight             Poids porté.
 * @property {CarriedItem[]} net
 * @typedef {Entity & PlayerFields} PlayerState
 */

/** @typedef {{itemId:string, value:number, gain:number, points:number, weight:number}} CarriedItem  gain = perles ; points = valeur × combo ×1 à ×5, pour le score */
/** @typedef {'6e'|'5e'|'4e'|'3e'} Grade */
/** @typedef {{chest:ChestEntity, delta:number, index:number, total:number, time:number, limit:number, status:'asking'|'right'|'wrong'}} Challenge  Série d'exercices d'un coffre (docs/MATHS.md) ; time = secondes restantes */

/** @typedef {Entity & {rarity:Rarity, itemId:string, phase:'closed'|'opening'|'open'|'warn'|'closing', openness:number, taken:boolean}} ClamEntity */
/** @typedef {Entity & {itemId:string, rarity:Rarity, vx:number, vy:number, age:number, settle:boolean}} LootEntity   kind 'loot' ; perles libres, reliques, contenu de coffre, lest largué */
/** @typedef {Entity & {opened:boolean, jammed:boolean, progress:number, golden:boolean, ttl:number}} ChestEntity   progress 0..1 ; ttl = Infinity sauf coffre doré */
/** @typedef {Entity & {chain:number, anchorX:number, anchorY:number, armed:boolean, fuse:number}} MineEntity */
/** @typedef {Entity & {w:number, h:number, phase:'idle'|'warn'|'active', t:number, ratio:number}} VentEntity */
/** @typedef {Entity & {state:'patrol'|'alert'|'chase'|'recover'|'stunned', stateTime:number, vx:number, vy:number, facing:number, angle:number, anim:number, originX:number, originY:number, sight:number}} CreatureEntity */
/** @typedef {Entity & {air:number, airMax:number}} AirPocketEntity */
/** @typedef {Entity & {w:number, h:number, fx:number, fy:number, on:boolean, strength:number}} CurrentEntity   x, y = coin haut gauche ; strength 0..1 lissé */
/** @typedef {Entity & {vx:number, vy:number, facing:number, ttl:number}} FishEntity   Poisson doré bonus */
/** @typedef {Entity & {gear:GearId, vx:number, vy:number, ttl:number, dirX:number, dirY:number}} GearShot   harpoon : onde ; decoy : leurre qui attire */
/** @typedef {ClamEntity|ChestEntity|LootEntity} Loot */
/** @typedef {MineEntity|VentEntity|CreatureEntity} Hazard */

/**
 * @typedef {Object} GameState           « dive » : tout l'état d'une plongée. Le rendu et le HUD le lisent sans le modifier.
 * @property {LevelConfig} level
 * @property {DiverStats} stats
 * @property {GearId} gear
 * @property {number} time               Temps simulé.
 * @property {PlayerState} player
 * @property {{x:number,y:number,px:number,py:number,w:number,h:number}} camera   Coin haut gauche ; w/h = vue logique.
 * @property {ClamEntity[]} clams @property {ChestEntity[]} chests @property {LootEntity[]} loot
 * @property {MineEntity[]} mines @property {VentEntity[]} vents @property {CreatureEntity[]} creatures
 * @property {AirPocketEntity[]} airPockets @property {CurrentEntity[]} currents
 * @property {FishEntity[]} fish @property {GearShot[]} shots
 * @property {{count:number, multiplier:number, best:number}} combo
 * @property {number} pressure           Conso d'O2 actuelle (O2/s).
 * @property {number} maxDepth           Plus grande profondeur atteinte, px.
 * @property {boolean} armed             Vrai après DIVE_ARM_DEPTH_M.
 * @property {number} boatHold           0..1, progression du dépôt au bateau.
 * @property {DiveStats} tally
 * @property {Grade} grade @property {number} delta   Difficulté du biome, 1 à 5.
 * @property {boolean} training          Entraînement : aucune conséquence économique.
 * @property {Challenge|null} challenge   Non nul : le monde est figé.
 * @property {{theme:string, correct:boolean}[]} answers
 * @property {boolean} over
 * @property {DiveResult|null} result
 */

/** @typedef {{nearMisses:number, grazes:number, hits:number, stuns:number, clams:number, chests:number, ballast:number, dashes:number, airPockets:number, events:number}} DiveStats  nearMisses = esquives récompensées (2 au plus par danger) ; grazes = total */

/**
 * @typedef {Object} DiveResult
 * @property {BiomeId} levelId
 * @property {'banked'|'drowned'|'killed'|'abandoned'} outcome
 * @property {CarriedItem[]} items       Déposés si banked, perdus sinon.
 * @property {number} gold               Perles déposées (0 si perdu).
 * @property {number} score              lootScore + depthScore ; 0 si la plongée est perdue ou le filet vide.
 * @property {number} lootScore @property {number} depthScore
 * @property {Grade} grade @property {number} delta @property {boolean} training
 * @property {{theme:string, correct:boolean}[]} answers
 * @property {number} bestCombo @property {number} maxDepth  px
 * @property {number} time
 * @property {DiveStats} tally
 */

/* ------------------------------------------------------------------ Progression (src/meta) */

/** @typedef {Record<UpgradeId, number>} UpgradeState   Niveaux 0..5 */

/**
 * @typedef {Object} Settings
 * @property {number} volume 0..1 @property {number} music 0..1 @property {number} sfx 0..1 @property {boolean} muted
 * @property {'azerty'|'qwerty'} layout @property {boolean} pointerSwim   nager vers le pointeur (bouton gauche maintenu / doigt)
 * @property {boolean} reducedMotion     Coupe secousses, hitstop et flashs.
 */

/**
 * @typedef {Object} SaveData            localStorage[SAVE_KEY], JSON.
 * @property {number} schema
 * @property {number} gold               Perles (portefeuille propre au jeu, voir core/currency.js).
 * @property {Grade} grade               Classe choisie pour les exercices.
 * @property {UpgradeState} upgrades
 * @property {GearId} gear
 * @property {Record<string, number>} collection   itemId -> nombre déposé (Codex et musée)
 * @property {Record<BiomeId, {banked:number, right:number, best:number, stars:string[], dives:number}>} levels   stars = ids obtenus
 * @property {Record<string, number>} achievements itemId -> horodatage d'obtention
 * @property {{dives:number, banked:number, lost:number, deaths:number, nearMisses:number, stuns:number, chests:number, clams:number, right:number, wrong:number, goldEarned:number, maxDepth:number, playTime:number, bestCombo:number}} stats
 * @property {{best:number, sent:number}} record   best = record local ; sent = dernier record accepté par le serveur
 * @property {string} pseudo             Facultatif, 0..16 caractères.
 * @property {Settings} settings
 */

/* ------------------------------------------------------------------ Interface */

/**
 * @typedef {Object} HudSnapshot         Construit par main.js à chaque image, objet réutilisé.
 * @property {number} o2 @property {number} o2Max @property {boolean} breathing @property {boolean} o2Low
 * @property {number} hp @property {number} hpMax
 * @property {number} depthM @property {number} pressure
 * @property {number} weight @property {number} capacity
 * @property {number} netValue @property {number} netCount
 * @property {number} combo @property {number} comboProgress   0..1 vers le palier suivant
 * @property {number} dashReady 0..1 @property {number} gearReady 0..1 @property {GearId} gear
 * @property {number} boatDx @property {number} boatDy         vecteur plongeur -> bateau, px
 * @property {number} boatHold 0..1
 * @property {boolean} training
 */

/** @typedef {{id:string, img:HTMLImageElement, w:number, h:number, pivot:[number,number], worldWidth:number}} Sprite */
/** @typedef {{load:() => Promise<void>, get:(id:string) => Sprite|null, count:number}} AssetStore */

export {};
