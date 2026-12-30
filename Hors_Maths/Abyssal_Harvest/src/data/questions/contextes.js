/**
 * Contextes de plongée, un par biome. Ils ne changent que l'habillage : les nombres viennent des gabarits,
 * sauf les grandeurs physiques (profondeur, vitesse, température), données ici pour rester plausibles.
 *
 *  lieu, carte    « dans le lagon », « du lagon »
 *  decor          début de phrase : « Tu longes le récif »
 *  prof           profondeurs plausibles (m)
 *  objets         ce que l'on compte ; lot : ce qui les contient
 *  achats         matériel vendu en perles
 *  pesee          objet pesé et masses possibles (kg)
 *  tailles        pluriel d'objets mesurés en mètres
 *  props          situations de proportionnalité : `x` objets → `x × k` unités (k entier dans ks)
 *  mobile         ce qui avance à vitesse constante, en mètres par minute
 *  surfaces       « Un banc de sable » (rectangulaire ou de forme carrée)
 *  formes         objets plats dont on étudie la forme
 *  lien           câble tendu entre un point haut et un point bas
 *  lampe          objet éclairé et paroi qui reçoit son ombre
 *  paralleles     deux droites parallèles et une sécante
 *  mesures        relevés dont on calcule la moyenne
 *  grammes        petit objet pesé en grammes
 *  colonie        population multipliée à chaque période
 *  carre          objets alignés en rangées
 *  cordes         ce qui relie deux points (réciproque de Thalès)
 */
import { PERLE, nom } from './outils.js';

const prix = (objet, ks) => ({ avant: '', a: objet, verbe: 'coûtent', b: PERLE, ks });

export const CONTEXTS = Object.freeze({
  lagon: {
    lieu: 'dans le lagon', carte: 'du lagon', decor: 'Tu longes le récif', prof: [8, 18],
    objets: [nom('palourde', 'f'), nom('coquillage', 'm'), nom('oursin', 'm'), nom('étoile de mer', 'f', 'étoiles de mer')],
    lot: nom('panier', 'm'),
    achats: [nom('tuba', 'm'), nom('masque', 'm'), nom('filet', 'm')],
    pesee: { objet: nom('panier de coquillages', 'm', 'paniers de coquillages'), kg: [0.5, 1.2, 1.5, 2.4, 2.5, 3.5, 4.5] },
    tailles: 'coraux',
    props: [
      { avant: 'En une heure, ', a: nom('palourde', 'f'), verbe: 'filtrent', b: nom('litre d’eau', 'm', 'litres d’eau'), ks: [3, 4, 5, 6], continu: true },
      { avant: '', a: nom('panier', 'm'), verbe: 'contiennent', b: nom('coquillage', 'm'), ks: [6, 8, 9, 12, 15] },
      prix(nom('tuba', 'm'), [4, 6, 7, 8])
    ],
    mobile: { nom: nom('tortue', 'f'), verbe: 'nage', v: [15, 20, 25, 30] },
    surfaces: ['Un banc de sable', 'Une terrasse de corail', 'Un parc à palourdes'],
    formes: ['Une dalle de corail', 'Une table de récif', 'Une balise du lagon'],
    lien: { cable: 'Une corde tendue', haut: nom('bouée', 'f'), bas: nom('rocher', 'm') },
    lampe: { objet: nom('corail', 'm', 'coraux'), paroi: 'le récif' },
    paralleles: 'Deux cordes parallèles sont coupées par une troisième corde',
    mesures: [
      { releve: 'Températures du lagon', moyenne: 'la température moyenne', u: '°C', min: 23, max: 30 },
      { releve: 'Diamètres de coraux', moyenne: 'le diamètre moyen', u: 'cm', min: 20, max: 60 }
    ],
    grammes: { objet: nom('coquillage', 'm'), g: [10, 20, 30, 40] },
    colonie: { qui: 'Une colonie d’algues microscopiques', periode: nom('jour', 'm') },
    carre: nom('coquillage', 'm'), cordes: 'cordes'
  },
  kelp: {
    lieu: 'dans la forêt de kelp', carte: 'de la forêt de kelp', decor: 'Tu longes une tige de kelp', prof: [12, 24],
    objets: [nom('algue', 'f'), nom('crabe', 'm'), nom('hippocampe', 'm'), nom('ormeau', 'm', 'ormeaux')],
    lot: nom('sac', 'm'),
    achats: [nom('couteau', 'm', 'couteaux'), nom('cordage', 'm'), nom('gilet', 'm')],
    pesee: { objet: nom('botte d’algues', 'f', 'bottes d’algues'), kg: [1.5, 2.5, 3.5, 4.2, 4.5, 6.5, 7.5] },
    tailles: 'algues',
    props: [
      { avant: '', a: nom('mètre de cordage', 'm', 'mètres de cordage'), verbe: 'portent', b: nom('kilogramme d’algues', 'm', 'kilogrammes d’algues'), ks: [3, 4, 6, 8], continu: true },
      { avant: '', a: nom('sac', 'm'), verbe: 'contiennent', b: nom('ormeau', 'm', 'ormeaux'), ks: [6, 8, 9, 12, 15] },
      prix(nom('couteau', 'm', 'couteaux'), [4, 6, 7, 8])
    ],
    mobile: { nom: nom('loutre', 'f'), verbe: 'nage', v: [30, 40, 50, 60] },
    surfaces: ['Un champ d’algues', 'Une clairière', 'Une parcelle de kelp'],
    formes: ['Une plaque de culture', 'Un cadre à algues', 'Une balise de la forêt'],
    lien: { cable: 'Un câble tendu', haut: nom('flotteur', 'm'), bas: nom('pied d’algue', 'm', 'pieds d’algue') },
    lampe: { objet: nom('pied d’algue', 'm', 'pieds d’algue'), paroi: 'le rocher voisin' },
    paralleles: 'Deux tiges de kelp parallèles sont coupées par un câble droit',
    mesures: [
      { releve: 'Hauteurs d’algues', moyenne: 'la hauteur moyenne', u: 'm', min: 8, max: 25 },
      { releve: 'Vitesses du courant', moyenne: 'la vitesse moyenne', u: 'm/min', min: 10, max: 40 }
    ],
    grammes: { objet: nom('ormeau', 'm', 'ormeaux'), g: [100, 200, 300, 400] },
    colonie: { qui: 'Une population de petites crevettes', periode: nom('semaine', 'f') },
    carre: nom('pied d’algue', 'm', 'pieds d’algue'), cordes: 'cordages'
  },
  epaves: {
    lieu: 'dans le cimetière d’épaves', carte: 'du cimetière d’épaves', decor: 'Tu longes la coque d’un cargo', prof: [20, 38],
    objets: [nom('pièce d’or', 'f', 'pièces d’or'), nom('boulon', 'm'), nom('lingot', 'm'), nom('hublot', 'm')],
    lot: nom('coffre', 'm'),
    achats: [nom('torche', 'f'), nom('pied-de-biche', 'm', 'pieds-de-biche'), nom('grappin', 'm')],
    pesee: { objet: nom('maillon de chaîne', 'm', 'maillons de chaîne'), kg: [1.5, 2.5, 3.5, 5.5, 7.5, 8.5, 12.5] },
    tailles: 'chaînes',
    props: [
      { avant: '', a: nom('mètre de chaîne', 'm', 'mètres de chaîne'), verbe: 'pèsent', b: nom('kilogramme', 'm'), ks: [6, 8, 9, 12], continu: true },
      { avant: '', a: nom('caisse', 'f'), verbe: 'contiennent', b: nom('boulon', 'm'), ks: [6, 8, 9, 12, 15] },
      prix(nom('torche', 'f'), [4, 6, 7, 8])
    ],
    mobile: { nom: nom('phoque', 'm'), verbe: 'nage', v: [40, 50, 60, 80] },
    surfaces: ['Un plancher de cale', 'Une plaque de tôle', 'Une salle des machines'],
    formes: ['Un hublot', 'Une plaque de tôle', 'Une trappe de cale'],
    lien: { cable: 'Une chaîne tendue', haut: nom('treuil', 'm'), bas: nom('ancre', 'f') },
    lampe: { objet: nom('caisse', 'f'), paroi: 'la coque' },
    paralleles: 'Deux ponts parallèles d’un cargo sont coupés par un mât tombé',
    mesures: [
      { releve: 'Longueurs de chaînes', moyenne: 'la longueur moyenne', u: 'm', min: 10, max: 40 },
      { releve: 'Profondeurs d’épaves', moyenne: 'la profondeur moyenne', u: 'm', min: 20, max: 38 }
    ],
    grammes: { objet: nom('boulon', 'm'), g: [20, 30, 40, 50] },
    colonie: { qui: 'Une colonie de bactéries mangeuses de fer', periode: nom('jour', 'm') },
    carre: nom('rivet', 'm'), cordes: 'chaînes'
  },
  fosse: {
    lieu: 'dans la fosse', carte: 'de la fosse', decor: 'Ta lampe éclaire la paroi', prof: [30, 58],
    objets: [nom('lanterne', 'f'), nom('méduse', 'f'), nom('calmar', 'm'), nom('poisson-lanterne', 'm', 'poissons-lanternes')],
    lot: nom('bocal', 'm', 'bocaux'),
    achats: [nom('lanterne', 'f'), nom('batterie', 'f'), nom('ampoule', 'f')],
    pesee: { objet: nom('batterie', 'f'), kg: [0.8, 1.2, 1.5, 2.5, 3.5, 4.5, 6.5] },
    tailles: 'méduses',
    props: [
      { avant: '', a: nom('batterie', 'f'), verbe: 'alimentent un projecteur pendant', b: nom('heure', 'f'), ks: [3, 4, 5, 6], continu: true },
      { avant: '', a: nom('guirlande', 'f'), verbe: 'portent', b: nom('lanterne', 'f'), ks: [6, 8, 9, 12, 15] },
      prix(nom('ampoule', 'f'), [4, 6, 7, 8])
    ],
    mobile: { nom: nom('robot', 'm'), verbe: 'avance', v: [15, 20, 25, 30] },
    surfaces: ['Une zone éclairée', 'Un tapis de lichen lumineux', 'Une corniche'],
    formes: ['Un réflecteur', 'Une vitre de lanterne', 'Un panneau lumineux'],
    lien: { cable: 'Un câble tendu', haut: nom('lanterne', 'f'), bas: nom('robot', 'm') },
    lampe: { objet: nom('éponge', 'f'), paroi: 'la paroi' },
    paralleles: 'Deux galeries parallèles sont coupées par un tunnel droit',
    mesures: [
      { releve: 'Portées de lanternes', moyenne: 'la portée moyenne', u: 'm', min: 6, max: 24 },
      { releve: 'Durées de batteries', moyenne: 'la durée moyenne', u: 'h', min: 5, max: 20 }
    ],
    grammes: { objet: nom('ampoule', 'f'), g: [20, 30, 40, 50] },
    colonie: { qui: 'Une colonie de plancton lumineux', periode: nom('nuit', 'f') },
    carre: nom('ampoule', 'f'), cordes: 'câbles'
  },
  faille: {
    lieu: 'dans la faille', carte: 'de la faille', decor: 'Tu évites un évent brûlant', prof: [40, 78],
    objets: [nom('capteur', 'm'), nom('cristal', 'm', 'cristaux'), nom('crevette', 'f'), nom('pierre de lave', 'f', 'pierres de lave')],
    lot: nom('bac', 'm'),
    achats: [nom('capteur', 'm'), nom('bouclier', 'm'), nom('thermomètre', 'm')],
    pesee: { objet: nom('bloc de lave', 'm', 'blocs de lave'), kg: [1.5, 2.4, 2.5, 3.5, 4.5, 5.5, 8.5] },
    tailles: 'cheminées',
    props: [
      { avant: 'En une minute, ', a: nom('évent', 'm'), verbe: 'rejettent', b: nom('litre d’eau chaude', 'm', 'litres d’eau chaude'), ks: [20, 30, 40, 60], continu: true },
      { avant: '', a: nom('caisse', 'f'), verbe: 'contiennent', b: nom('capteur', 'm'), ks: [6, 8, 9, 12, 15] },
      prix(nom('thermomètre', 'm'), [4, 6, 7, 8])
    ],
    mobile: { nom: nom('sonde', 'f'), verbe: 'avance', v: [10, 12, 15, 20] },
    surfaces: ['Une dalle de basalte', 'Un champ de lave', 'Une terrasse de soufre'],
    formes: ['Un bouclier thermique', 'Une dalle de basalte', 'Une plaque de cuivre'],
    lien: { cable: 'Un câble tendu', haut: nom('capteur', 'm'), bas: nom('balise', 'f') },
    lampe: { objet: nom('cheminée', 'f'), paroi: 'la falaise' },
    paralleles: 'Deux fissures parallèles sont coupées par une coulée de lave droite',
    mesures: [
      { releve: 'Températures près des évents', moyenne: 'la température moyenne', u: '°C', min: 30, max: 80 },
      { releve: 'Pressions mesurées', moyenne: 'la pression moyenne', u: 'bars', min: 8, max: 14 }
    ],
    grammes: { objet: nom('cristal', 'm', 'cristaux'), g: [20, 30, 40, 50] },
    colonie: { qui: 'Une colonie de bactéries des évents', periode: nom('heure', 'f') },
    carre: nom('capteur', 'm'), cordes: 'câbles'
  }
});
