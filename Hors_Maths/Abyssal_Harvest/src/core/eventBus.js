/**
 * Bus d'événements : seul lien entre le moteur, le rendu, l'audio, l'interface et la progression.
 * Émettre un nom absent d'EVENTS lève une erreur : une faute de frappe se voit tout de suite.
 *
 * Les charges utiles des événements fréquents peuvent être réutilisées : ne pas les conserver.
 */
export const EVENTS = Object.freeze({
  // Plongée
  DIVE_START: 'dive:start',           // { levelId }
  DIVE_END: 'dive:end',               // { result: DiveResult }
  DEPOSIT: 'dive:deposit',            // { x, y, value, count }
  // Plongeur
  DASH: 'player:dash',                // { x, y, dx, dy }
  HURT: 'player:hurt',                // { x, y, hp, air, source }   air : secondes perdues ; source : HazardSource
  O2_LOW: 'player:o2low',             // { active }             bascule au passage sous / au-dessus de O2_LOW
  AIR: 'player:air',                  // { x, y, kind }         kind : 'surface' | 'pocket' (début d'inspiration)
  WALL: 'player:wall',                // { x, y, speed }
  // Butin
  PICKUP: 'loot:pickup',              // { x, y, itemId, rarity, value, gain, combo }  gain : perles (voir core/currency.js)
  NET_FULL: 'loot:full',              // { x, y }
  BALLAST: 'loot:ballast',            // { x, y, itemId, gain }
  COMBO: 'combo:change',              // { x, y, combo, previous }  combo 1..5
  NEAR_MISS: 'combo:nearmiss',        // { x, y, source }
  // Monde
  CLAM_WARN: 'clam:warn',             // { x, y }               tremblement, juste avant la fermeture
  CLAM_SHUT: 'clam:shut',             // { x, y, caught }
  CHEST_PROGRESS: 'chest:progress',   // { x, y, ratio }
  CHALLENGE_START: 'challenge:start', // { x, y, delta, total }  un coffre pose ses exercices, le monde se fige
  CHALLENGE_ANSWER: 'challenge:answer', // { correct, timeout, index, total }
  CHALLENGE_END: 'challenge:end',     // { x, y, success }
  CHEST_OPEN: 'chest:open',           // { x, y, golden }
  RELIC: 'relic:found',               // { x, y, itemId }
  MINE_ARM: 'mine:arm',               // { x, y }
  MINE_EXPLODE: 'mine:explode',       // { x, y, r }
  VENT: 'vent:phase',                 // { x, y, phase }        phase : 'warn' | 'active' | 'idle'
  CREATURE_ALERT: 'creature:alert',   // { x, y, kind }
  CREATURE_STUN: 'creature:stun',     // { x, y, kind }
  GEAR_FIRE: 'gear:fire',             // { x, y, dx, dy, gear, range }  gear : 'harpoon' | 'decoy'
  GEAR_READY: 'gear:ready',           // {}
  WORLD_EVENT: 'world:event',         // { x, y, kind }         kind : 'goldfish' | 'updraft' | 'goldenChest'
  // Méta
  ACHIEVEMENT: 'meta:achievement',    // { id, name, description }
  PURCHASE: 'meta:purchase',          // { id, level }
  SETTINGS: 'meta:settings',          // { settings }           après chaque changement de réglage
  STAR: 'meta:star',                  // { levelId, count }
  // Interface
  UI: 'ui:sound'                      // { kind }               kind : 'hover' | 'click' | 'back' | 'deny'
});

const KNOWN = new Set(Object.values(EVENTS));

export function createEventBus() {
  /** @type {Map<string, Set<Function>>} */
  const listeners = new Map();

  function check(type) {
    if (!KNOWN.has(type)) throw new Error(`Événement inconnu : ${type}`);
  }

  function on(type, fn) {
    check(type);
    let set = listeners.get(type);
    if (!set) listeners.set(type, (set = new Set()));
    set.add(fn);
    return () => set.delete(fn);
  }

  function emit(type, payload = {}) {
    check(type);
    const set = listeners.get(type);
    if (!set) return;
    for (const fn of set) {
      // Un abonné défaillant ne doit pas arrêter la partie.
      try { fn(payload); } catch (error) { console.error(`[bus] ${type}`, error); }
    }
  }

  return { on, emit, clear: () => listeners.clear(), count: () => [...listeners.values()].reduce((n, s) => n + s.size, 0) };
}
