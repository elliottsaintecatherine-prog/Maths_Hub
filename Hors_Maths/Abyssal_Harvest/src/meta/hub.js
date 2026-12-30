/**
 * Lien avec le Maths Hub : classement commun (local et mondial) et compétences du profil.
 *
 * Réutilise les modules du hub, chargés seulement quand on en a besoin. Le score et les compétences partent sous le
 * compte de l'élève connecté ; un invité ne garde qu'un classement local. Rien ici ne lève d'erreur : sans hub, sans
 * réseau ou sans compte, le jeu continue normalement.
 */
import { GAME_TITLE } from '../core/config.js';

export const HUB_GAME_ID = 'abyssal-harvest';
/** Plafond commun à tous les jeux du hub ; humanCap : une plongée remarquable en faille, tout amélioré. */
export const HUB_SCORE = Object.freeze({ maxScore: 15600, humanCap: 8000 });

const HUB_ROOT = new URL('../../../../', import.meta.url);
const inHub = () => /\/Hors_Maths\/Abyssal_Harvest\//.test(import.meta.url);
const percent = (value) => Math.round(100 * Math.min(1, Math.max(0, value)));

/** Classe du jeu → année du profil (shared/competences.js). */
const YEARS = Object.freeze({ '6e': 'sixieme', '5e': 'cinquieme', '4e': 'quatrieme', '3e': 'troisieme' });
/** Par exercice : +10 réussi, −5 manqué, jamais sous zéro par plongée. Répondre au hasard ne rapporte presque rien. */
export const POINTS = Object.freeze({ right: 10, wrong: -5 });

/** Compétences de maths : elles comptent même si la plongée est perdue, l'élève a bien répondu. */
export function mathSkillsOf({ answers = [], grade }) {
  const points = new Map();
  for (const { theme, correct } of answers) points.set(theme, (points.get(theme) ?? 0) + (correct ? POINTS.right : POINTS.wrong));
  return [...points].filter(([, p]) => p > 0)
    .map(([theme, p]) => ({ annee: YEARS[grade], chapitre: 'programme', competence: theme, points: p }));
}

/**
 * Compétences de jeu exercées pendant une plongée réussie, de 0 à 100 points chacune (voir shared/competences.js).
 * @param {import('../core/types.js').DiveResult} result
 * @param {{capacity:number, depth:number}} context  capacité du filet, profondeur du biome en px
 */
export function skillsOf(result, { capacity, depth }) {
  if (result.outcome !== 'banked' || !result.items.length) return [];
  const { hits, nearMisses, stuns } = result.tally;
  const weight = result.items.reduce((sum, item) => sum + item.weight, 0);
  const points = {
    // Avoir rempli son filet avec l'air dont on disposait.
    gestion_ressources: percent(weight / capacity),
    // Être allé loin, sans le payer en blessures.
    prise_de_risque: percent((result.maxDepth / depth) * Math.max(0, 1 - 0.25 * hits)),
    // Esquives, prédateurs étourdis, prises enchaînées.
    reactivite: percent(0.2 * nearMisses + 0.15 * stuns + 0.2 * (result.bestCombo - 1))
  };
  return Object.entries(points).filter(([, p]) => p > 0)
    .map(([competence, p]) => ({ annee: 'transversal', chapitre: 'strategie', competence, points: p }));
}

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error('script indisponible')); };
    document.head.append(script);
  });
}

/** Chargement réel ; remplacé par une doublure dans les tests. */
async function loadHubModules() {
  if (!globalThis.ScolarisRanking) await loadScript(new URL('shared/classement.js', HUB_ROOT).href);
  let auth = null;
  // Sans compte joignable, le classement local reste utilisable.
  try { auth = await import(new URL('auth/supabase.js', HUB_ROOT).href); } catch { /* hors ligne */ }
  return { ranking: globalThis.ScolarisRanking, auth };
}

/**
 * @param {Object} o
 * @param {() => string} o.getPseudo          pseudo saisi dans les réglages, pour un invité
 * @param {boolean=} o.enabled
 * @param {() => Promise<{ranking:any, auth:any}>=} o.load
 */
export function createHub({ getPseudo, enabled = inHub(), load = loadHubModules }) {
  let ready = null;

  async function connect() {
    ready ??= (async () => {
      const { ranking, auth } = await load();
      ranking.init({ gameId: HUB_GAME_ID, gameLabel: GAME_TITLE, ...HUB_SCORE });
      globalThis._scolarisAuth = auth ? { saveGameScore: auth.saveGameScore, getLeaderboard: auth.getLeaderboard } : null;
      return { ranking, auth };
    })();
    try {
      const modules = await ready;
      // Sans réseau au premier essai, on retentera la prochaine fois.
      if (!modules.auth) ready = null;
      return modules;
    } catch {
      ready = null;
      return null;
    }
  }

  async function userName(auth) {
    try { return (await auth?.getCurrentUser())?.username ?? null; } catch { return null; }
  }

  return {
    enabled,

    /**
     * Inscrit une plongée au classement et ses compétences au profil. Une plongée perdue n'envoie que ses maths.
     * @returns {Promise<'online'|'guest'|'offline'|null>} null : rien à inscrire ou hub absent
     */
    async submit(result, context) {
      const math = mathSkillsOf(result);
      const scored = result.outcome === 'banked' && result.score > 0;
      if (!enabled || result.training || (!scored && !math.length)) return null;
      const modules = await connect();
      if (!modules) return null;
      const { ranking, auth } = modules;
      const user = await userName(auth);
      const competencies = [...math, ...skillsOf(result, context)];
      try {
        if (!scored) {
          if (user) await auth.saveCompetencies(HUB_GAME_ID, competencies);
          return null;
        }
        const saved = await ranking.saveScore(
          { name: user ?? (getPseudo() || 'Invité'), score: Math.min(HUB_SCORE.maxScore, result.score), biome: result.levelId },
          { competencies, skipOnline: !user }
        );
        if (saved.online) return 'online';
        return auth && !user ? 'guest' : 'offline';
      } catch {
        return null;
      }
    },

    /**
     * @param {'local'|'global'} scope
     * @returns {Promise<{user:string|null, rows:{rank:number, name:string, score:number, grade:string, label:string, me:boolean}[]}|null>}
     *   null : classement injoignable
     */
    async board(scope) {
      if (!enabled) return null;
      const modules = await connect();
      if (!modules || (scope === 'global' && !modules.auth)) return null;
      const { ranking, auth } = modules;
      const user = await userName(auth);
      const list = scope === 'global' ? await ranking.loadOnline(50) : ranking.loadLocal().slice(0, 50);
      return {
        user,
        rows: list.map(({ name, score }, i) => {
          const { grade, label } = ranking.calculerRang(score);
          return { rank: i + 1, name: String(name), score, grade, label, me: scope === 'global' && name === user };
        })
      };
    }
  };
}
