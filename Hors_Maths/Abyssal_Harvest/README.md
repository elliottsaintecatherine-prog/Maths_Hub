# Abyssal Harvest

**Un jeu de plongée pour apprendre les maths du collège** : chaque coffre s'ouvre en réussissant des exercices du
programme de 6e, 5e, 4e ou 3e, au choix de l'élève.

Jeu de plongée jouable dans le navigateur. Remplis ton filet, puis regagne le bateau avant la dernière bulle d'air :
tant que le butin n'est pas à bord, il peut être perdu. La bouteille de départ ne tient que 20 secondes, et chaque coup
reçu en vide une partie : remonte respirer aussi souvent qu'il le faut.

## Lancer le jeu

Les modules JavaScript ne se chargent pas en ouvrant `index.html` d'un double-clic : il faut un petit serveur local.

```sh
cd Hors_Maths/Abyssal_Harvest
npx serve .                   # puis ouvrir l'adresse affichée
# ou, sans Node :
python3 -m http.server 8000   # puis http://localhost:8000
```

Aucune installation, aucune dépendance, aucune connexion nécessaire.

## Les maths

| Biome | δ | Exercices par coffre | Temps par exercice | Perles |
|---|---|---|---|---|
| Lagon & récif | 1 | 1 | 60 s | ×1 |
| Forêt de kelp | 2 | 2 | 54 s | ×1,15 |
| Cimetière d'épaves | 3 | 3 | 48 s | ×1,3 |
| Fosse bioluminescente | 4 | 4 | 42 s | ×1,5 |
| Faille volcanique | 5 | 5 | 36 s | ×1,7 |

- La classe règle le contenu et multiplie le butin des coffres : 6e ×1, 5e ×1,1, 4e ×1,2, 3e ×1,3.
- Ouvrir le biome suivant demande des perles déposées **et** des exercices réussis : 3, 6, 9 puis 12.
- Une erreur ferme le coffre pour cette plongée et affiche la méthode. Elle ne coûte ni cœur ni perles.
- Pendant un exercice, le monde est figé et l'air baisse dix fois moins vite, sans jamais noyer.
- **Entraînement** : tous les biomes sont ouverts, rien n'est gagné ni perdu.
- Les exercices réussis alimentent les compétences de la classe sur le profil du Maths Hub.

Règles et contrat des exercices : `docs/MATHS.md`. Équilibrage : `docs/BALANCE.md`.

## La collection

120 objets au musée : 5 perles, 5 trésors, 5 reliques et 105 trouvailles (21 par biome). Une trouvaille remplace trois
perles libres sur dix, et chaque coffre ouvert en donne une.

| Rareté | Chances par trouvaille |
|---|---|
| Commun | 58 % |
| Peu commun | 28 % |
| Rare | 10,5 % |
| Très rare | 3 % |
| Légendaire | 0,499 % |
| Ultra-rare | 0,001 %, soit 1 sur 100 000 (un seul objet par biome) |

Un ultra-rare ne pèse rien et reste acquis même si la plongée est perdue. Catalogue et chances : `src/data/finds.js` ;
dessins : `src/render/draw/finds/`.

## Touches

| Action | Clavier | Souris / tactile |
|---|---|---|
| Nager | ZQSD (WASD en QWERTY) ou flèches | doigt posé sur l'écran ; clic maintenu si « nage au pointeur » est activée |
| Élan | Espace ou Maj | bouton Élan |
| Outil (harpon ou leurre), ouvrir un coffre (maintenir) | E | clic droit ; bouton Outil |
| Larguer l'objet le moins cher | X (aussi Q en QWERTY) | bouton Lest |
| Pause | P ou Échap | bouton Pause |
| Couper le son | M | réglages |

Sur un clavier AZERTY, `Q` sert à nager vers la gauche : le lest se largue donc avec `X`.

## Données et vie privée

Toute la progression (perles, améliorations, musée, réglages) reste dans le `localStorage` du navigateur.

**Classement et compétences du Maths Hub** (`src/meta/hub.js`) : après une plongée réussie, un élève connecté au hub
envoie son score et ses points de compétences sous son compte, comme dans les autres jeux. Un invité n'envoie rien : son
score reste dans le classement de l'appareil. Le jeu servi seul, hors du hub, n'a pas de classement.

| Compétence du profil | Points |
|---|---|
| Thèmes de 6e à 3e | +10 par exercice réussi, −5 par erreur (jamais négatif), même si la plongée est perdue |
| Transversal : gérer une ressource | part du filet remplie, sur 100 |
| Transversal : évaluer un risque | profondeur atteinte, moins 25 % par coup reçu, sur 100 |
| Transversal : réagir vite | esquives, prédateurs étourdis, combo, sur 100 |

Si plusieurs jeux travaillent la même compétence, le profil affiche la moyenne (`shared/competences.js`).

Un second classement, indépendant du hub, est **désactivé par défaut**. Pour l'activer, renseigner `LEADERBOARD_URL` dans
`src/core/config.js`. Le jeu envoie alors, après une plongée et seulement si le record a progressé, un `POST` JSON
`{ "score": 1234, "version": "1.0.0" }`, avec `"pseudo"` si le joueur en a saisi un. Il n'envoie rien d'autre.
Le serveur doit autoriser l'origine du jeu (CORS) et répondre par un code 2xx. Un score envoyé par un navigateur peut
être falsifié : c'est au serveur de borner et de filtrer.

## Développement

| Commande | Effet |
|---|---|
| `node tools/balance/simulate.mjs` | rapport d'équilibrage (60 combinaisons, 10 000 plongées chacune) |
| `npm test` | tests des niveaux, du moteur et de la progression (Node 22, sans installation) |
| `blender -b -P tools/blender/generate_assets.py` | régénère les 15 sprites et `assets/manifest.json` (Blender 4) |

- `?debug` dans l'adresse expose `window.__abyssal` ; `?sprites=0` force le dessin procédural de secours.
- Architecture et propriété des fichiers : `docs/CONTRACTS.md`. Charte graphique : `docs/ART_BIBLE.md`.
- Polices Alfa Slab One et Barlow Semi Condensed, licence OFL (textes dans `assets/fonts/`).
