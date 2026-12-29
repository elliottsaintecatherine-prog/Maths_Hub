/**
 * Classement en ligne : l'unique appel réseau vers un serveur de tout le jeu.
 * N'envoie que { score, version }, plus le pseudo si le joueur en a saisi un.
 * Tout échec est silencieux ; l'envoi est retenté à la fin de la plongée suivante.
 */
import { LEADERBOARD_TIMEOUT_MS } from '../core/config.js';

export function createLeaderboard({
  url = '', version, progression, fetchImpl = (...args) => globalThis.fetch(...args), timeoutMs = LEADERBOARD_TIMEOUT_MS
}) {
  const enabled = typeof url === 'string' && url.trim() !== '';
  const limit = Math.min(LEADERBOARD_TIMEOUT_MS, Math.max(0, timeoutMs));
  let pending = false;

  async function post(payload) {
    const abort = new AbortController();
    let timer;
    // La course garantit le délai même si l'implémentation de fetch ignore le signal.
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => { abort.abort(); reject(new Error('délai dépassé')); }, limit);
    });
    try {
      const response = await Promise.race([
        fetchImpl(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          cache: 'no-store',
          signal: abort.signal
        }),
        timeout
      ]);
      return response?.ok === true;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    enabled,
    /** @returns {Promise<boolean>} vrai si le serveur a accepté un nouveau record */
    async submitIfNeeded() {
      if (!enabled || pending) return false;
      const { record, pseudo } = progression.save;
      if (record.best <= record.sent) return false;
      const payload = { score: record.best, version };
      if (pseudo) payload.pseudo = pseudo;
      pending = true;
      try {
        if (!await post(payload)) return false;
        progression.markSent(payload.score);
        return true;
      } catch {
        return false;
      } finally {
        pending = false;
      }
    }
  };
}
