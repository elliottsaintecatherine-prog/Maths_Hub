# Rapport d'équilibrage

Produit par `node tools/balance/simulate.mjs` : 10000 plongées par combinaison, multiplicateur maximal 3.31.
Modèle statistique : voir les hypothèses en tête du script.

## 1. Plongées avant le premier achat (120 perles) : OK

| Classe | Élève à 60 % | Élève à 80 % | Élève à 95 % |
|---|---|---|---|
| 6e | 1.31 (97 % en 2 plongées) | 1.18 (98 % en 2 plongées) | 1.09 (99 % en 2 plongées) |
| 5e | 1.26 (97 % en 2 plongées) | 1.16 (99 % en 2 plongées) | 1.09 (99 % en 2 plongées) |
| 4e | 1.22 (98 % en 2 plongées) | 1.13 (99 % en 2 plongées) | 1.08 (99 % en 2 plongées) |
| 3e | 1.19 (98 % en 2 plongées) | 1.11 (99 % en 2 plongées) | 1.08 (99 % en 2 plongées) |

## 2. Perles par heure, et écart entre 95 % et 60 % : OK

| Biome | Classe | 60 % | 80 % | 95 % | Écart |
|---|---|---|---|---|---|
| lagon | 6e | 4034 | 4733 | 5227 | +30 % |
| lagon | 5e | 4441 | 5119 | 5713 | +29 % |
| lagon | 4e | 4834 | 5624 | 6261 | +30 % |
| lagon | 3e | 5205 | 6075 | 6777 | +30 % |
| kelp | 6e | 5358 | 5956 | 6594 | +23 % |
| kelp | 5e | 5800 | 6506 | 7218 | +24 % |
| kelp | 4e | 6301 | 7086 | 7942 | +26 % |
| kelp | 3e | 6817 | 7689 | 8612 | +26 % |
| epaves | 6e | 7262 | 8198 | 9578 | +32 % |
| epaves | 5e | 8083 | 9011 | 10504 | +30 % |
| epaves | 4e | 8741 | 9833 | 11405 | +30 % |
| epaves | 3e | 9517 | 10774 | 12437 | +31 % |
| fosse | 6e | 10376 | 11657 | 13813 | +33 % |
| fosse | 5e | 11385 | 12703 | 15369 | +35 % |
| fosse | 4e | 12344 | 13964 | 16720 | +35 % |
| fosse | 3e | 13483 | 14936 | 18038 | +34 % |
| faille | 6e | 17890 | 18561 | 21306 | +19 % |
| faille | 5e | 19753 | 20520 | 23556 | +19 % |
| faille | 4e | 21500 | 22355 | 25556 | +19 % |
| faille | 3e | 23143 | 24105 | 27969 | +21 % |

Pour tout débloquer et tout acheter, en 5e : 29 plongées à 60 %, 27 plongées à 80 %, 25 plongées à 95 %.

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
| lagon | 3.0 | 27.7 | 37.5 | 0.74 |
| kelp | 5.4 | 40.3 | 54.0 | < 0.75 |
| epaves | 7.2 | 54.5 | 73.0 | < 0.75 |
| fosse | 8.4 | 69.3 | 93.0 | < 0.75 |
| faille | 9.0 | 86.9 | 116.5 | < 0.75 |

## 5. Matrice de couverture : OK

110 cases biome × classe × thème, 0 sous 30 exercices distincts.
