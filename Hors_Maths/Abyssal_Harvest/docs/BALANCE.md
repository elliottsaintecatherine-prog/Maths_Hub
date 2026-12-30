# Rapport d'équilibrage

Produit par `node tools/balance/simulate.mjs` : 10000 plongées par combinaison, multiplicateur maximal 3.31.
Modèle statistique : voir les hypothèses en tête du script.

## 1. Plongées avant le premier achat (120 perles) : OK

| Classe | Élève à 60 % | Élève à 80 % | Élève à 95 % |
|---|---|---|---|
| 6e | 1.31 (97 % en 2 plongées) | 1.18 (98 % en 2 plongées) | 1.09 (99 % en 2 plongées) |
| 5e | 1.32 (97 % en 2 plongées) | 1.18 (98 % en 2 plongées) | 1.10 (99 % en 2 plongées) |
| 4e | 1.32 (97 % en 2 plongées) | 1.18 (98 % en 2 plongées) | 1.10 (99 % en 2 plongées) |
| 3e | 1.31 (97 % en 2 plongées) | 1.18 (99 % en 2 plongées) | 1.10 (99 % en 2 plongées) |

## 2. Perles par heure, et écart entre 95 % et 60 % : OK

| Biome | Classe | 60 % | 80 % | 95 % | Écart |
|---|---|---|---|---|---|
| lagon | 6e | 4034 | 4733 | 5227 | +30 % |
| lagon | 5e | 4208 | 4884 | 5474 | +30 % |
| lagon | 4e | 4352 | 5135 | 5762 | +32 % |
| lagon | 3e | 4505 | 5362 | 6045 | +34 % |
| kelp | 6e | 5358 | 5956 | 6594 | +23 % |
| kelp | 5e | 5418 | 6139 | 6863 | +27 % |
| kelp | 4e | 5489 | 6302 | 7169 | +31 % |
| kelp | 3e | 5597 | 6510 | 7453 | +33 % |
| epaves | 6e | 7262 | 8198 | 9578 | +32 % |
| epaves | 5e | 7493 | 8512 | 10080 | +35 % |
| epaves | 4e | 7573 | 8843 | 10579 | +40 % |
| epaves | 3e | 7743 | 9254 | 11163 | +44 % |
| fosse | 6e | 10332 | 11545 | 13667 | +32 % |
| fosse | 5e | 10476 | 11889 | 14636 | +40 % |
| fosse | 4e | 10571 | 12430 | 15397 | +46 % |
| fosse | 3e | 10806 | 12722 | 16153 | +49 % |
| faille | 6e | 17859 | 18465 | 21165 | +19 % |
| faille | 5e | 18108 | 19195 | 22527 | +24 % |
| faille | 4e | 18246 | 19792 | 23642 | +30 % |
| faille | 3e | 18329 | 20343 | 25157 | +37 % |

Perles par plongée, en 5e, selon qu'on ouvre ou non les coffres :

| Biome | Sans coffre | 60 % | 80 % | 95 % |
|---|---|---|---|---|
| lagon | 134 | 161 | 182 | 200 |
| kelp | 333 | 318 | 356 | 390 |
| epaves | 645 | 627 | 701 | 772 |
| fosse | 1178 | 1135 | 1304 | 1460 |
| faille | 2343 | 2298 | 2593 | 2919 |

Pour tout débloquer et tout acheter, en 5e : 30 plongées à 60 %, 28 plongées à 80 %, 26 plongées à 95 %.

## 3. Taux de ruine (plongée sans aucun butin)

| Biome | 60 % | 80 % | 95 % |
|---|---|---|---|
| lagon | 6 % | 7 % | 7 % |
| kelp | 9 % | 9 % | 9 % |
| epaves | 12 % | 12 % | 11 % |
| fosse | 14 % | 14 % | 14 % |
| faille | 17 % | 16 % | 17 % |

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
