# Abyssal Harvest : bible graphique

Source unique des valeurs : `src/render/theme.js`. Si ce document et le thème divergent, le thème fait foi.

## 1. Intention

Une planche de bande dessinée maritime : trait net, aplats posés à la gouache, ombres franches, grain de papier.
Le jeu se reconnaît sur une capture à quatre signes :

1. **Le ciré jaune.** Le plongeur porte un ciré jaune, des manches marinière et des palmes ivoire. C'est le seul grand aplat jaune à l'écran.
2. **La crête claire.** Tout relief jouable a un bord supérieur clair et épais (sable, mousse, vase, os, cendre) sous un contour sombre.
3. **L'eau est une couleur, pas un bleu.** Turquoise, olive, gris d'acier, encre, braise : chaque biome change de famille de teinte.
4. **Danger pointu, butin rond.** Tout ce qui blesse a des angles ; tout ce qui rapporte est rond avec un éclat ivoire.

### Interdits
- Halo, flou lumineux, `shadowBlur`, mode `lighter` en grande surface. La lumière est un aplat à bord net.
- Néon, arc-en-ciel, violet ou cyan génériques. Noir et blanc purs (#000, #fff) en contour ou en fond.
- Dégradés sur les objets. Seuls l'eau et le ciel en ont un ; les objets ont 3 tons en aplats.
- Verre dépoli, ombres portées floues, cartes flottantes, grands arrondis (rayon maximal 4 px, cadrans exceptés), emoji.
- Texture photographique, reflet chromé, relief gaufré, contour d'épaisseur variable selon l'échelle.

## 2. Trait et lumière

| Trait | px logiques | Emploi |
|---|---|---|
| `LINE.hair` | 1 | hachures, nervures, rides de l'eau |
| `LINE.thin` | 1,75 | détails intérieurs, flore, perles, liseré clair |
| `LINE.body` | 3 | contour de tout objet jouable, plongeur, créatures, roche |
| `LINE.bold` | 4,5 | léviathan, coque du bateau, cadres d'interface |

- L'épaisseur est constante **à l'écran** : si un objet est dessiné sous `ctx.scale(s, s)`, diviser `lineWidth` par `s`.
- `lineJoin` et `lineCap` en `round`. Contour extérieur fermé, traits intérieurs ouverts, qui ne touchent pas le bord.
- La couleur du contour est l'encre de l'objet (`ink`), jamais une encre unique pour tous. Arrière-plans `far` et `mid` : **sans contour**.
- **Lumière unique : en haut, légèrement à gauche, à 22° de la verticale.** Vecteur vers la source : `LIGHT = (-0,37 ; -0,93)`.
- Trois tons : `light` sur 15 % de la surface (bord haut gauche), `base` sur 55 %, `shade` sur 30 % (dessous et droite), limite franche.
- Les créatures se retournent avec leur sens de nage. Leur ombre est donc **sous le ventre**, sans côté : on peut faire un miroir sans contredire la lumière.
- `shade()` éclaircit vers l'ivoire #fff8e6 et assombrit vers l'encre #0b161d : jamais vers le blanc ou le noir.

## 3. Palettes par biome

| Rôle | lagon | kelp | epaves | fosse | faille |
|---|---|---|---|---|---|
| Ciel haut / horizon | #a9dbe0 / #fbeecb | #d9cf9a / #f3e3ae | #b4bfc4 / #dfddd0 | #33445c / #7d8a92 | #4a4248 / #a5786a |
| Eau, surface | #8adbcb | #97a24a | #93a9b4 | #24476b | #2c2830 |
| Eau, milieu (45 %) | #52c0ba | #4a7a42 | #5a7484 | #142a45 | #4a2528 |
| Eau, fond | #2c9ea3 | #215038 | #2a3f4e | #070f1b | #8a3219 |
| Plan lointain `far` | #74cfc4 | #6f8c45 | #768e9b | #1d3855 | #6a2f24 |
| Plan moyen `mid` | #3aa9a8 | #33633c | #445c6b | #10223a | #351b1f |
| Avant-plan `near` | #17646c | #12301f | #182731 | #040911 | #100a0e |
| Roche `rock` | #9a4f3c | #3a281d | #a39e8e | #53657c | #7a7274 |
| Roche, ombre | #6f3430 | #251812 | #6d6c66 | #313f54 | #4b444a |
| Roche, crête | #f6e0b0 | #c99a45 | #d8d2bd | #a9b9c0 | #c4b7ae |
| Roche, encre | #3a1a1c | #170f0b | #1b2830 | #060c14 | #140a0c |
| Flore 1 | #e9806a | #8f8a2c | #8a4a30 | #a8d6a4 | #d14a1c |
| Flore 2 | #f3b95f | #c99a45 | #5f7a6c | #5f9a86 | #8c5a4a |
| Flore 3 | #2f7f5f | #5d6b22 | #b57a4a | #38566a | #cbb79a |
| Accent | #e9806a | #c99a45 | #8a4a30 | #a8d6a4 | #d14a1c |
| **Danger** | #7f1236 | #ff6a3d | #ff6b52 | #ff7460 | #ff962e |
| **Butin** | #fff7d6 | #fff3b8 | #fff3c9 | #fff6cf | #e2fbf3 |
| Obscurité `dark` | #0f4a55 | #0c2318 | #101d27 | #03070e | #0c0709 |
| Particules | #fdf6dc | #e9dc9a | #d3d6cc | #b9c9c4 | #d9a184 |

Caractère et matière de chaque lieu :
- **lagon** : plein soleil, terre cuite et corail contre turquoise. Rayons larges, caustiques visibles sur la crête de sable. Roches rondes, trouées.
- **kelp** : sous-bois. Lames verticales du haut en bas, lumière olive dorée entre les tiges. Roches en racines, crête de mousse ocre.
- **epaves** : ciel couvert, vase pâle, eau d'acier. Droites, membrures, tôles rivetées ; la rouille n'apparaît que sur les épaves (`PROPS.wreck`).
- **fosse** : parois verticales osseuses, crête pâle. La bioluminescence est un **semis de points et de filets** vert lichen, 3 à 8 px, sans halo.
- **faille** : dégradé inversé, l'eau s'éclaire par le bas. Orgues basaltiques à angles vifs, cendre qui **monte**. Fissures #d14a1c larges de 3 à 6 px.

### Lisibilité du danger et du butin
- Danger : triangle, dent, crochet ou zigzag, aplat `danger`, contour `CONTRAST[biome].contour`, puis liseré clair `CONTRAST[biome].rim` de 1,75 px **à l'extérieur** du contour s'il est défini (lagon, kelp, epaves).
- Butin : cercle ou goutte, aplat clair, contour sombre, éclat ivoire en haut à gauche. Jamais de triangle isolé près d'un butin.
- Au lagon, l'accent danger est **sombre** (lie-de-vin) car l'eau est très claire ; ailleurs il est clair. Ne pas utiliser le rouge d'un biome dans un autre.
- L'écart de luminosité entre danger et butin vaut au moins 1,8, y compris en vision deutéranope et protanope simulée.
- **Obscurité** : le calque écrase tout contraste (1,1 sans correction). Après lui, redessiner les signaux avec `globalAlpha = max(CONTRAST[biome].pierce, visibilité)` : yeux, leurre, dents, voyant de mine, bouche de cheminée en alerte, éclat des perles, coffres. Seulement ces détails, pas les corps entiers.
- Le bord du cône de lampe est net, en 2 paliers (cœur, puis pénombre à 50 %), et non un dégradé flou. Garder autour du plongeur un disque dégagé de 46 px.

## 4. Formes

Tailles en px logiques, à l'échelle 1.

**Plongeur** (long 66, haut 28 à plat, tête à droite). Corps en haricot, tête 1/3 du corps : une figurine, pas un nageur olympique. Ciré #f4b62c, ombre #c27a1b sous le ventre.
Capuche ronde, masque ovale #284b63 avec vitre #bfe6e2 et un seul reflet oblique. Bras tendu rayé ivoire #f6ecd4 / bleu #284b63 (3 rayures).
Bouteille bleue #3c6e86 posée sur le dos, robinet en laiton. Palmes ivoire **très longues** (24 px), qui portent toute l'animation. Filet à la ceinture : il gonfle avec le poids porté. Dans fosse et faille, ajouter un liseré `DIVER.rim` de 1 px sur le dos.

**Bateau** (coque 210, hauteur totale 130). Petit caseyeur breton : coque ventrue #c8452f, liston ivoire, ligne de flottaison bleue, cabine ivoire décalée vers l'arrière à toit bleu, mât court avec fanion jaune, pneu en défense. Étrave nettement relevée. Aucun nom lisible sur la coque.

**Palourde** (62 × 44). Deux valves en éventail à 5 côtes, bord en vagues, un peu d'algue à gauche. Fermée : dôme bas et fente sombre. Entrouverte (22°) : mince bande de chair. Ouverte (62°) : chair corail #e9a49a, coussin central pour la perle. Alerte : tremblement de 2 px et 3 petits traits de choc au-dessus.

**Coffre** (64 × 50). Bois #8a552f à 3 planches, couvercle bombé, 2 ferrures et serrure ronde en laiton, coins usés. Ouvert à 105°, butin en dôme avec 3 pièces rondes et une gemme. Coffre doré : couleurs `golden*`, plus 4 rayons en traits.

**Mine** (corps 44, avec cornes 60). Sphère d'acier #4a5560, 8 cornes **coniques** ivoire sale, bande ivoire équatoriale, 2 coulures de rouille, anneau de chaîne en bas. Voyant éteint #7a2a24, allumé #ff6b52. Maillons de chaîne ovales, un sur deux vu de profil.

**Perles** (diamètre 20, mythique 26) : la rareté se lit au motif, pas seulement à la teinte.
| Rareté | Base / ombre / lumière / encre | Motif |
|---|---|---|
| white | #f4eddc / #c0b8a6 / #fffdf4 / #3a3a3c | éclat rond seul |
| blue | #5b92cc / #335c94 / #cfe6f6 / #14263f | un arc clair en bas |
| gold | #eab23a / #ab6c1c / #fff0b4 / #46260d | deux arcs, 4 petits rayons fixes |
| black | #434955 / #23262f / #c3d0d3 / #0d1016 | croissant clair épais, liseré clair extérieur |
| mythic | #f29ba0 / #b8505f / #fff0e6 / #4a1524 | flamme en S (perle de conque), 5 rayons tournants |

**Trésors** : cuivre #d58a35, objets trapus (coupe, sextant, cloche). **Reliques** : bronze vert-de-gris #52a78e, silhouette géométrique, posées sur un cercle de laiton.

**Méduse** (cloche 46 × 34, filaments 40). Cloche framboise #a82c50 en bonnet, bord dentelé à 6 pointes, 2 taches claires. 5 filaments en rubans #fbe3cf, ondulants. Deux yeux en points.
**Murène** (tête 34, corps visible 90 à 160). Ruban épais olive #8f8b33 tacheté de #565521, ventre crème, mâchoire ouverte carrée à dents triangulaires, gencive #e4502f. Le corps sort toujours d'un trou à bord sombre.
**Requin** (170 × 62). Fuseau tendu, dorsale triangulaire haute (1/3 du corps), museau en coin, ventre #dfe4da très large pour rester lisible sur l'eau grise, 3 ouïes, œil rond crème à paupière plate. En chasse : gueule ouverte, 7 dents.
**Poisson-lanterne** (116 × 84). Une bouche avec un poisson autour : la gueule prend 55 % du corps. Brun #7d4d47, dents longues irrégulières crème, nageoires minuscules. Leurre #d8f0a0 : disque plein de 9 px à 4 traits fins, sans halo ; il se confond de loin avec un butin, mais il **oscille**.
**Léviathan** (420 × 150). Tête cuirassée en 5 plaques d'os #cbb79a sur corps #4b3f49, joints braise #ff962e, œil fendu, corps en segments décroissants. Seule créature en `LINE.bold`. Il entre toujours par le bord de l'écran.
**Poisson doré** (34 × 20). Goutte orangée, queue en deux pétales ronds : du butin, donc aucun angle.

## 5. Texture des aplats

- Grain de papier : une tuile de bruit 256 × 256 générée une fois, posée en `multiply` sur l'image finie, `GRAIN.opacity` (0,035), fixe par rapport à l'écran.
- Trame à la plume : hachures à 60°, parallèles, espacées de 7 px, `LINE.hair`, couleur `rockInk` à `OPACITY.hatch`. Seulement dans les zones d'ombre de la roche, du bois et du bateau.
- Bord de pinceau : les crêtes et les limites base/ombre ondulent de 1 à 3 px, avec une graine fixe. Jamais de tremblement d'une image à l'autre.
- Rayons : 4 à 6 trapèzes inclinés de 22°, bords nets, `rayAlpha`. Caustiques : filets clairs de 1,75 px sur les crêtes du premier tiers, `causticAlpha`.

## 6. Sprites Blender

- **Couleur** : `view_transform = 'Standard'`, look `None`, exposition 0, gamma 1. AgX et Filmic faussent les hex. Convertir chaque hex sRGB en linéaire avant de l'affecter à un nœud.
- **Matériau toon** : Diffuse BSDF → Shader to RGB → ColorRamp `CONSTANT` à 3 arrêts : `shade` de 0 à 0,30, `base` de 0,30 à 0,82, `light` au-delà → Emission. Ni spéculaire, ni AO, ni texture d'image.
- **Lumière** : un seul Sun, angle 0, orienté selon `LIGHT` avec un peu de face (vecteur vers la source, x droite, z haut, y vers la caméra : -0,33 ; 0,82 ; 0,46). Pour `shark`, `anglerfish` et `jellyfish`, x = 0. Monde noir, ombres portées coupées.
- **Caméra** : orthographique, face à l'objet, sans plongée. Bateau, coffre et palourde : 8° de plongée admis. Créatures et bateau **tournés vers la droite**.
- **Fond** : `film_transparent`, PNG RGBA 8 bits, alpha non prémultiplié, marge vide de 4 % sur chaque bord. Aucune ombre au sol.
- **Contour** : coque inversée (Solidify, normales retournées, matériau émissif `ink`) ou Freestyle. Épaisseur en px du PNG = `LINE.body × largeur PNG / worldWidth`. Teinté selon l'objet, continu, sans trou.
- **Détails** : épaisseur minimale de 1,75 px à l'affichage. Tout ce qui est plus fin disparaît : le grossir ou l'enlever.

| id | PNG | worldWidth | contour (px PNG) | pivot |
|---|---|---|---|---|
| boat | 512 × 320 | 260 | 6 | ligne de flottaison, centre |
| clam_closed, clam_half, clam_open | 256 × 256 | 84 | 9 | centre du dessous, **identique pour les 3** |
| chest_closed, chest_open | 256 × 256 | 84 | 9 | centre du dessous, identique pour les 2 |
| mine | 256 × 256 | 72 | 11 | centre de la sphère |
| pearl_* | 128 × 128 | 34 | 7 (`LINE.thin`) | centre de la perle |
| shark | 512 × 256 | 190 | 8 | centre du corps |
| anglerfish | 384 × 288 | 132 | 9 | centre du corps |
| jellyfish | 256 × 256 | 78 | 10 | centre de la cloche, filaments compris |

Couleurs exactes, dans l'ordre base / ombre / lumière / encre :
| Objet | Corps | Autres matériaux |
|---|---|---|
| boat | #c8452f / #8a2a24 / #e8775a / #14262e | bande et cabine #f3ead6 / #c9b993, quille #284b63, toit #3c6e86, pont #a8713f, vitre #bfe6e2, laiton #c9973f, cordage #d9c08a, fanion #f4b62c |
| clam_* | #7f6a86 / #4f3f5a / #c6b3b8 / #241a2b | lèvre #efe0cf, chair #e9a49a / #b9646a, algue #6f8c45 |
| chest_* | #8a552f / #54301d / #bd8347 / #2a150d | métal #c9973f / #7d5520 / #f0d08a, intérieur #2f1a14, or #eab23a / #ab6c1c / #fff0b4 |
| mine | #4a5560 / #2b333c / #8d9aa0 / #0f161c | cornes #c9b993 / #8f7f5c, bande #f3ead6, rouille #9a5233, voyant éteint #7a2a24 |
| shark | #3b5262 / #243541 / — / #101c24 | ventre #dfe4da, gueule #c4574a, œil et dents #fdf3cf |
| anglerfish | #7d4d47 / #4a2b2e / #c79a84 / #170b10 | leurre #d8f0a0, œil et dents #fdf3cf |
| jellyfish | #a82c50 / #6f1a3c / #f2a9a0 / #3a0f22 | filaments et yeux #fbe3cf |
| pearl_* | voir le tableau des perles | motif modelé en relief ou en matériau distinct |

La palourde ouverte est livrée **sans perle** (elle dépend du niveau). Le voyant allumé de la mine, le leurre et les rayons des perles sont ajoutés par le canvas.
Contrôle : le sprite posé à côté de sa version procédurale doit avoir le même gabarit à 5 % près et les mêmes hex dominants.

## 7. Interface

Un poste de pilotage de bateau de pêche : **bois verni, laiton, cadrans, papier de carte marine**. Pas de panneau générique.

- **Panneau** : bois `wood`, 3 ou 4 lignes de planches `woodDark` (1,75 px), contour `ink` 3 px, filet de laiton 3 px à 8 px du bord, vis rondes de 9 px aux 4 coins. Rayon 3 px. Aucun `box-shadow` flou ; ombre franche permise : `0 4px 0 #3b2317`.
- **Papier** : fond `paper`, contour `ink` 1,75 px, lignes de sonde `paperLine` de 1 px en courbes, coin corné en haut à droite. Il porte tous les textes longs.
- **Espacements** : 4, 8, 12, 16, 24, 32, 48 px. Marge intérieure de panneau 24, de papier 16. Zone sûre du HUD : 20 px plus `env(safe-area-inset-*)`.
- **HUD** : en haut à gauche, manomètre d'O2 (diamètre 104, arc de 265° ouvert vers le bas, valeur au centre). À sa droite, 3 casques de scaphandre pour la vie. En haut à droite, profondimètre (chiffres et « m ») puis valeur du filet. En bas au centre, dash et outil en deux petits cadrans de 48. Rien au centre de l'écran.
- **Jauge d'O2** : `o2` sur `o2Track`, graduations en `brassLight`. Sous 25 % : arc `o2Low`, zone hachurée, aiguille qui bat à `MOTION.pulse`, légende « AIR ». L'alerte ne dépend donc pas de la couleur.
- **Boutons** : hauteur 46 (minimum tactile 44), marge horizontale 20, rayon 3, contour `ink` 3 px, libellé 700 à 19 px.

| État | Principal (laiton) | Secondaire (papier) | Destructif |
|---|---|---|---|
| repos | fond #c2913f, texte #2b1b0c, ombre 0 4px 0 #6e4a1c | fond #f1e6cc, texte #1f2f38, ombre 0 4px 0 #a08c62 | fond #b3271e, texte #f1e6cc, ombre 0 4px 0 #6d1712 |
| survol | fond #d9ab55, monte de 1 px | fond #fbf4e0, monte de 1 px | fond #bd3226, monte de 1 px |
| appui | descend de 3 px, ombre 0 1px 0 | idem | idem |
| focus | contour extérieur 3 px #ffe08a décalé de 3 px | idem ; #1d5d73 si posé sur du papier | #ffe08a |
| désactivé | fond #958770, texte #2b1b0c, ombre nulle, hachures, cadenas dessiné | idem | idem |

- **Biomes** : 5 vignettes en bandes verticales façon planche de BD, gouttière de 10 px, bandeau de titre en bois en bas. Verrouillée : vignette en `mix(…, UI.veil, 0.7)`, cadenas de laiton et progression chiffrée.
- **Boutique** : 6 étagères ; niveaux en 5 rivets, pleins (laiton) ou creux (`woodDark`). **Musée** : casiers de bois ; objet inconnu en silhouette `paperDark` avec « ? ».
- **Bilan** : page de journal de bord. Les lignes s'inscrivent une à une, le total est tamponné à l'encre `ok` (dépôt) ou `danger` (perte).
- **Succès** : étiquette de papier attachée par une ficelle, entrée par la droite, `MOTION.toast` à l'écran.
- **Icônes** : dessinées, trait 2 px, coins ronds, 24 ou 32 px, 2 aplats au plus.

## 8. Typographie

- **Alfa Slab One** (400) : lettres peintes sur une coque. Titres et noms de biomes, **à partir de 20 px**, casse normale, interlettrage 0,01 em. Jamais pour une phrase.
- **Barlow Semi Condensed** (500, 700) : lettrage de signalisation, chiffres tabulaires. Textes, boutons, cadrans. Toujours `font-variant-numeric: tabular-nums` sur les valeurs qui changent.
- Échelle : 14 (légende, minimum) · 16 · 19 · 24 · 32 · 44 · 76 (titre du jeu, `clamp(40px, 8vw, 92px)`). Interligne 1,4 pour le texte, 1,05 pour les titres. Pas de texte courant en capitales.
- Accents français, œ, Œ, « », ’, …, €, × et − sont présents. **Absents** : flèches (→ ←), Ÿ et l'espace fine insécable U+202F. Dessiner les flèches ; utiliser l'espace insécable U+00A0 (donc formater les nombres puis remplacer U+202F).
- Dans le canvas, attendre `document.fonts.ready` avant de mettre du texte en cache.

```css
@font-face {
  font-family: "Alfa Slab One";
  src: url("assets/fonts/alfa-slab-one-latin-400-normal.woff2") format("woff2");
  font-weight: 400; font-style: normal; font-display: swap;
}
@font-face {
  font-family: "Barlow Semi Condensed";
  src: url("assets/fonts/barlow-semi-condensed-latin-500-normal.woff2") format("woff2");
  font-weight: 400 500; font-style: normal; font-display: swap;
}
@font-face {
  font-family: "Barlow Semi Condensed";
  src: url("assets/fonts/barlow-semi-condensed-latin-700-normal.woff2") format("woff2");
  font-weight: 600 700; font-style: normal; font-display: swap;
}
```

Licences OFL 1.1 : `assets/fonts/OFL-AlfaSlabOne.txt` et `assets/fonts/OFL-BarlowSemiCondensed.txt`.

## 9. Mouvement

- Durées dans `MOTION`. Interface : 0,14 à 0,22 s, courbe `out`. `back` est réservé aux récompenses (perle prise, étoile, tampon).
- Eau et flore : lent et ample (`sway` 5,2 s, houle 6,5 s). Danger : bref et sec. Le contraste de rythme sert d'alerte.
- Anticipation obligatoire avant tout dégât : 0,35 s au moins, avec changement de **silhouette** (gueule ouverte, cornes dressées, bouche de cheminée qui gonfle), pas seulement de couleur.
- Particules de BD : petits traits, ronds vides, étoiles à 4 branches. Durée 0,3 à 0,9 s, disparition par la taille plutôt que par l'opacité.
- Plongeur : écrasement et étirement de 8 % au plus. Secousse d'écran de 6 px et 0,25 s au plus.

## 10. Accessibilité

- Une information est toujours portée par deux indices : couleur et forme, ou couleur et mouvement.
- Texte : contraste d'au moins 4,5 (`CONTRAST.minText`) ; pictogrammes et jauges : 3. Texte posé sur l'eau : toujours sur un cartouche de bois ou de papier.
- Mouvement réduit (`settings.reducedMotion` ou `prefers-reduced-motion`) : ni secousse, ni flash, ni parallaxe de souris ; transitions en fondu de 0,14 s ; les alertes deviennent fixes.
- Aucun clignotement au-dessus de 3 par seconde. Le flash de dégât plafonne à `OPACITY.hurtFlash`.
- Focus clavier toujours visible, ordre de tabulation égal à l'ordre de lecture, cibles d'au moins 44 px.
