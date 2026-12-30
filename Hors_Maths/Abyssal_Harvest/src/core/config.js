/**
 * Constantes globales d'Abyssal Harvest.
 * Unités : le pixel logique (px), la seconde (s). PX_PER_M convertit pour l'affichage.
 * Axe y vers le bas ; la surface de l'eau est à y = 0, l'air est à y < 0.
 */
export const GAME_TITLE = 'Abyssal Harvest';
export const GAME_VERSION = '1.0.0';

/** URL du classement en ligne. Vide = module réseau totalement désactivé. */
export const LEADERBOARD_URL = '';
export const LEADERBOARD_TIMEOUT_MS = 5000;

export const SAVE_KEY = 'abyssal-harvest:save';
export const SAVE_SCHEMA = 1;

/** Hauteur logique visible ; la largeur suit le ratio de l'écran, bornée. Téléphone couché : vue rapprochée, plus lisible. */
export const VIEW = Object.freeze({ height: 720, shortHeight: 540, shortScreen: 500, minWidth: 480, maxWidth: 1600, maxDpr: 2 });

export const LOOP = Object.freeze({ step: 1 / 60, maxFrame: 0.05, maxSubSteps: 4 });

export const PX_PER_M = 24;

export const PHYSICS = Object.freeze({
  /** Vitesse terminale = stats.speed ; accélération = speed * accelFactor. */
  accelFactor: 3.2,
  /** Freinage exponentiel (1/s) sans direction demandée. */
  idleDrag: 2.1,
  /** Légère flottabilité (px/s², négatif = vers le haut) sans direction demandée. */
  buoyancy: -14,
  /** Pénalité de poids : vitesse *= 1 - weightPenaltyMax * min(1, poids / capacité). */
  weightPenaltyMax: 0.34,
  /** Part de la pénalité appliquée hors remontée (elle est entière en remontée). */
  weightPenaltySide: 0.45,
  dashImpulse: 430,
  dashDuration: 0.2,
  dashCooldown: 1.1,
  dashO2: 0.8,
  dashInvuln: 0.24,
  playerRadius: 15,
  /** Les zones de dégâts sont réduites de ce facteur : indulgence. */
  hitboxForgiveness: 0.78,
  /** Rayon supplémentaire d'une esquive rasante. */
  nearMissMargin: 30,
  nearMissCooldown: 2.5,
  hurtInvuln: 1.4,
  knockback: 320
});

/** Valeurs de base du plongeur, améliorations à 0. L'O2 se compte en secondes à pression 1. */
export const BASE_STATS = Object.freeze({
  o2Max: 20,
  hpMax: 3,
  speed: 200,
  capacity: 10,
  magnet: 26,
  lampRange: 230,
  lampAngle: 0.62,
  /** 0..1 : réduit la surconsommation due à la pression et les dégâts thermiques. */
  pressureResist: 0,
  gearCooldown: 7,
  gearRange: 170,
  gearStun: 2.2
});

/** Air perdu à chaque coup, en part de la bouteille pleine : le danger pèse autant avec une petite qu'une grande. */
export const HIT_AIR = Object.freeze({
  clam: 0.1, vent: 0.12, jellyfish: 0.15, moray: 0.18, anglerfish: 0.2, shark: 0.22, mine: 0.25, leviathan: 0.3
});

/** Mètres sous lesquels le retour au bateau termine la plongée (évite une fin au départ). */
export const DIVE_ARM_DEPTH_M = 6;
export const BOAT_ZONE = Object.freeze({ halfWidth: 120, depth: 70, holdTime: 0.5 });
export const SURFACE_BREATH_RATE = 22;

/** Coffres à exercices, selon la difficulté δ du biome (1 à 5) : nombre d'exercices et secondes pour chacun. */
export const challengeRules = (delta) => ({ total: delta, limit: 60 - 6 * (delta - 1) });
/** Réfléchir immobile consomme dix fois moins d'air que nager, et jamais les dernières secondes de réserve. */
export const CHALLENGE = Object.freeze({ airPerSecond: 0.1, reserve: 3, graceAfter: 1.2 });
/** Points de score par mètre de profondeur maximale. */
export const SCORE_PER_METRE = 10;

export const COMBO = Object.freeze({ perStep: 3, max: 5 });

export const O2_LOW = 0.25;
export const DEBUG = false;
