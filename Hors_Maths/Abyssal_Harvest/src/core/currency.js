/**
 * Monnaie unique du jeu : la perle. Tout montant gagné, dépensé ou affiché passe par ce module.
 *
 * récompense = base_butin × M_niveau × M_biome × M_combo, plafonnée par MAX_MULTIPLIER (environ 3,3).
 * M_niveau récompense le travail : il ne s'applique qu'au butin des coffres, pas aux perles ramassées en nageant.
 * Le combo ×1 à ×5 du score de classement n'a aucun effet ici : voir scoreMultiplier().
 */
export const CURRENCY_ID = 'perle';   // identifiant stable, réutilisable par les autres jeux
export const HUB_RATE = 1.0;          // 1 perle = 1 unité de monnaie du hub
export const SHARED_WALLET = false;   // true = même portefeuille que les autres jeux

/** Clé du solde commun, tenue par economy.js à la racine du hub. */
const HUB_BALANCE_KEY = 'scolaris_balance';

export const M_GRADE = Object.freeze({ '6e': 1, '5e': 1.1, '4e': 1.2, '3e': 1.3 });
/** Par difficulté δ, de 1 à 5. */
export const M_BIOME = Object.freeze([1, 1.15, 1.3, 1.5, 1.7]);
export const MONEY_COMBO = Object.freeze({ step: 0.1, every: 4, max: 5 });

/** c = nombre de prises enchaînées. */
export const moneyCombo = (c) => 1 + MONEY_COMBO.step * Math.min(MONEY_COMBO.max, Math.floor(Math.max(0, c) / MONEY_COMBO.every));
export const MAX_MULTIPLIER = M_GRADE['3e'] * M_BIOME[4] * moneyCombo(Infinity);

/**
 * Perles rapportées par un objet.
 * @param {number} base         valeur de l'objet
 * @param {{grade:string|null, delta:number, combo:number}} context  grade null : butin libre, sans exercice
 */
export function reward(base, { grade, delta, combo }) {
  const factor = (grade === null ? 1 : M_GRADE[grade]) * M_BIOME[delta - 1] * moneyCombo(combo);
  return Math.round(base * Math.min(MAX_MULTIPLIER, factor));
}

/** « 1 perle », « 12 perles » ; le nombre est mis en forme par l'appelant s'il le souhaite. */
export const unit = (amount) => (Math.abs(amount) < 2 ? 'perle' : 'perles');

export const toHub = (pearls) => Math.floor(pearls * HUB_RATE);
export const fromHub = (amount) => Math.floor(amount / HUB_RATE);

/**
 * Portefeuille. Seul endroit qui lit ou écrit un solde.
 * @param {Object} o
 * @param {() => {gold:number}} o.getSave   sauvegarde du jeu (portefeuille propre)
 * @param {boolean=} o.shared
 * @param {Storage|null=} o.backend         localStorage du hub (portefeuille partagé)
 */
export function createWallet({ getSave, shared = SHARED_WALLET, backend = null }) {
  const readHub = () => Math.max(0, Math.floor(Number(backend.getItem(HUB_BALANCE_KEY)) || 0));
  function writeHub(amount) {
    backend.setItem(HUB_BALANCE_KEY, String(amount));
    globalThis.dispatchEvent?.(new CustomEvent('scolaris-balance', { detail: amount }));
  }
  const useHub = shared && backend !== null;

  return {
    get balance() { return useHub ? fromHub(readHub()) : getSave().gold; },
    credit(pearls) {
      const amount = Math.max(0, Math.round(pearls));
      if (useHub) writeHub(readHub() + toHub(amount)); else getSave().gold += amount;
      return amount;
    },
    /** @returns {boolean} faux, sans rien changer, si le solde ne suffit pas */
    debit(pearls) {
      const amount = Math.max(0, Math.round(pearls));
      if (this.balance < amount) return false;
      if (useHub) writeHub(readHub() - Math.ceil(amount * HUB_RATE)); else getSave().gold -= amount;
      return true;
    }
  };
}
