/**
 * Compétences et jeux classés du hub, partagés par le profil (araignée, classements) et les tests.
 *
 * Règle : dans chaque jeu, les points d'une compétence s'additionnent jusqu'à un plafond, ce qui donne un
 * pourcentage. Si plusieurs jeux travaillent la même compétence, on prend la moyenne de leurs pourcentages.
 * Un jeu auquel l'élève n'a pas encore joué ne compte pas dans la moyenne.
 */

/** Jeux qui envoient des scores ; l'ordre est celui des onglets du profil. */
export const JEUX_CLASSES = [
  { id: 'voleur',          label: 'Le Voleur' },
  { id: 'vecthorreur',     label: 'Vecthorreur' },
  { id: 'trigo-reflex',    label: 'Trigo · Reflex' },
  { id: 'trigo-clic',      label: 'Trigo · Clic' },
  { id: 'neural_knockout', label: 'Neural KO' },
  { id: 'abyssal-harvest', label: 'Abyssal Harvest' },
  { id: 'lecture-musique', label: 'Lecture Musique' }
];

/**
 * annee → chapitre → competence.
 * maxPts : points cumulés donnant 100 % ; plafonds : exceptions par jeu, quand un jeu compte sur une autre échelle.
 */
export const ARBRE = {
  seconde: {
    label: 'Seconde', color: '#6366f1',
    chapitres: {
      fonctions: {
        label: 'Fonctions',
        competences: {
          calcul_image_lineaire:        { label: 'Image linéaire',        maxPts: 500 },
          calcul_image_quadratique:     { label: 'Image quadratique',     maxPts: 300 },
          calcul_antecedent:            { label: 'Antécédent',            maxPts: 500 },
          lecture_graphique_image:      { label: 'Lecture — image',       maxPts: 300 },
          lecture_graphique_antecedent: { label: 'Lecture — antécédent',  maxPts: 300 },
          identification_courbe:        { label: 'Identification courbe', maxPts: 400 }
        }
      },
      vecteurs: {
        label: 'Vecteurs',
        competences: {
          translation: { label: 'Translation et coordonnées', maxPts: 1000, plafonds: { vecthorreur: 15600 } }
        }
      },
      calcul: {
        label: 'Calcul mental',
        competences: {
          calcul_mental: { label: 'Calcul rapide', maxPts: 1000 },
          pourcentages:  { label: 'Pourcentages',  maxPts: 300 }
        }
      }
    }
  },
  premiere:  { label: 'Première',  color: '#8b5cf6', chapitres: {} },
  terminale: { label: 'Terminale', color: '#a855f7', chapitres: {} },
  // Savoir-faire qui ne dépendent d'aucun programme : les jeux de « Pause détente » s'y rangent.
  transversal: {
    label: 'Transversal', color: '#14b8a6',
    chapitres: {
      strategie: {
        label: 'Stratégie',
        competences: {
          gestion_ressources: { label: 'Gérer une ressource', maxPts: 1000 },
          prise_de_risque:    { label: 'Évaluer un risque',   maxPts: 1000 },
          reactivite:         { label: 'Réagir vite',         maxPts: 1000 }
        }
      }
    }
  }
};

export const nomDuJeu = (id) => JEUX_CLASSES.find((jeu) => jeu.id === id)?.label ?? id;

/**
 * @param {{game_id:string, annee:string, chapitre:string, competence:string, points:number}[]} lignes
 * @returns {{valeur:number, jeux:{id:string, valeur:number}[]}} pourcentage 0..100 et détail par jeu
 */
export function niveauCompetence(lignes, annee, chapitre, competence) {
  const def = ARBRE[annee]?.chapitres[chapitre]?.competences[competence];
  if (!def) return { valeur: 0, jeux: [] };
  const points = new Map();
  for (const l of lignes) {
    if (l.annee !== annee || l.chapitre !== chapitre || l.competence !== competence) continue;
    points.set(l.game_id, (points.get(l.game_id) ?? 0) + (Number(l.points) || 0));
  }
  const jeux = [...points].map(([id, total]) => ({
    id, valeur: Math.min(100, (total / (def.plafonds?.[id] ?? def.maxPts)) * 100)
  }));
  const valeur = jeux.length ? jeux.reduce((somme, jeu) => somme + jeu.valeur, 0) / jeux.length : 0;
  return { valeur, jeux };
}

/** Niveau d'un chapitre : moyenne de ses compétences, pondérée par leur plafond de points. */
export function niveauChapitre(lignes, annee, chapitre) {
  return moyennePonderee(Object.entries(ARBRE[annee].chapitres[chapitre].competences)
    .map(([cle, def]) => [niveauCompetence(lignes, annee, chapitre, cle).valeur, def.maxPts]));
}

/** Niveau d'une année : même calcul sur toutes les compétences de ses chapitres. */
export function niveauAnnee(lignes, annee) {
  return moyennePonderee(Object.entries(ARBRE[annee].chapitres).flatMap(([chapitre, { competences }]) =>
    Object.entries(competences).map(([cle, def]) => [niveauCompetence(lignes, annee, chapitre, cle).valeur, def.maxPts])));
}

function moyennePonderee(paires) {
  const poids = paires.reduce((somme, [, p]) => somme + p, 0);
  return poids ? paires.reduce((somme, [valeur, p]) => somme + valeur * p, 0) / poids : 0;
}
