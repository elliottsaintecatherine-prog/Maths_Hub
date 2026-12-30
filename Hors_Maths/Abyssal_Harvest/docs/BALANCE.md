# Rapport d'équilibrage

Produit par `node tools/balance/simulate.mjs` : 10000 plongées par combinaison, multiplicateur maximal 3.31.
Modèle statistique : voir les hypothèses en tête du script.

## 1. Plongées avant le premier achat (120 perles) : OK

| Classe | Élève à 60 % | Élève à 80 % | Élève à 95 % |
|---|---|---|---|
| 6e | 1.31 (97 % en 2 plongées) | 1.17 (98 % en 2 plongées) | 1.09 (99 % en 2 plongées) |
| 5e | 1.30 (97 % en 2 plongées) | 1.17 (98 % en 2 plongées) | 1.10 (99 % en 2 plongées) |
| 4e | 1.30 (97 % en 2 plongées) | 1.17 (98 % en 2 plongées) | 1.09 (99 % en 2 plongées) |
| 3e | 1.31 (97 % en 2 plongées) | 1.17 (98 % en 2 plongées) | 1.09 (99 % en 2 plongées) |

## 2. Perles par heure, et écart entre 95 % et 60 % : OK

| Biome | Classe | 60 % | 80 % | 95 % | Écart |
|---|---|---|---|---|---|
| lagon | 6e | 4239 | 4983 | 5581 | +32 % |
| lagon | 5e | 4392 | 5253 | 5922 | +35 % |
| lagon | 4e | 4617 | 5483 | 6242 | +35 % |
| lagon | 3e | 4789 | 5759 | 6559 | +37 % |
| kelp | 6e | 5484 | 6252 | 7005 | +28 % |
| kelp | 5e | 5554 | 6473 | 7291 | +31 % |
| kelp | 4e | 5727 | 6690 | 7603 | +33 % |
| kelp | 3e | 5870 | 6875 | 7993 | +36 % |
| epaves | 6e | 7438 | 8439 | 9593 | +29 % |
| epaves | 5e | 7558 | 8677 | 10220 | +35 % |
| epaves | 4e | 7737 | 9017 | 10653 | +38 % |
| epaves | 3e | 7901 | 9311 | 11207 | +42 % |
| fosse | 6e | 10600 | 11452 | 13494 | +27 % |
| fosse | 5e | 10788 | 11920 | 14277 | +32 % |
| fosse | 4e | 10846 | 12298 | 14988 | +38 % |
| fosse | 3e | 10953 | 12826 | 15881 | +45 % |
| faille | 6e | 19170 | 19873 | 22635 | +18 % |
| faille | 5e | 19474 | 20122 | 24101 | +24 % |
| faille | 4e | 19813 | 20866 | 25111 | +27 % |
| faille | 3e | 19805 | 21761 | 26477 | +34 % |

Perles par plongée, en 5e, selon qu'on ouvre ou non les coffres :

| Biome | Sans coffre | 60 % | 80 % | 95 % |
|---|---|---|---|---|
| lagon | 133 | 165 | 190 | 208 |
| kelp | 343 | 324 | 369 | 402 |
| epaves | 687 | 648 | 735 | 811 |
| fosse | 1312 | 1199 | 1349 | 1486 |
| faille | 2586 | 2538 | 2757 | 3125 |

Musée, sur 120 objets : 55 après 25 plongées, 90 après 100 plongées, 111 après 300 plongées, 115 après 1000 plongées.

Pour tout débloquer et tout acheter, en 5e : 30 plongées à 60 %, 28 plongées à 80 %, 25 plongées à 95 %.

## 3. Taux de ruine (plongée sans aucun butin)

| Biome | 60 % | 80 % | 95 % |
|---|---|---|---|
| lagon | 7 % | 6 % | 7 % |
| kelp | 9 % | 9 % | 9 % |
| epaves | 12 % | 11 % | 11 % |
| fosse | 14 % | 14 % | 14 % |
| faille | 16 % | 17 % | 17 % |

## 4. Budget d'O2, exercices compris : OK

| Biome | Exercices (s d’air) | Requis (s) | Disponible (s) | Ratio |
|---|---|---|---|---|
| lagon | 3.0 | 27.7 | 37.5 | 0.739 |
| kelp | 5.4 | 40.3 | 54.0 | 0.745 |
| epaves | 7.2 | 54.5 | 73.0 | 0.746 |
| fosse | 8.4 | 69.3 | 93.0 | 0.745 |
| faille | 9.0 | 86.9 | 116.5 | 0.746 |

## 5. Matrice de couverture : OK

110 cases biome × classe × thème, 0 sous 30 exercices distincts.
