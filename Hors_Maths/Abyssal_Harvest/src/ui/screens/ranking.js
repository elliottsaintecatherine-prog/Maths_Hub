/** Classement du hub : onglet du musée. Local sur l'appareil, mondial avec un compte Maths Hub. */
import { el, number } from '../dom.js';

const HUB_LOGIN = '../../login.html';
const SCOPES = [{ id: 'global', label: 'Mondial' }, { id: 'local', label: 'Cet appareil' }];

export function rankingPanel({ hub, signal, memory }) {
  const note = el('p', { class: 'ranking__note' });
  const list = el('ol', { class: 'ranking__list', tabindex: '0', 'aria-label': 'Classement' });
  const buttons = SCOPES.map(({ id, label }) =>
    el('button', { type: 'button', class: 'btn btn--paper ranking__scope', text: label, on: { click: () => open(id) } }));
  let asked = 0;

  const say = (text) => { note.textContent = text; };

  async function open(scope) {
    memory.rankingScope = scope;
    SCOPES.forEach(({ id }, i) => buttons[i].setAttribute('aria-pressed', String(id === scope)));
    const turn = ++asked;
    list.replaceChildren();
    say('Chargement…');
    const board = await hub.board(scope).catch(() => null);
    // L'écran a pu être fermé, ou l'autre onglet choisi, pendant la requête.
    if (signal.aborted || turn !== asked) return;
    if (!board) { say(hub.enabled ? 'Classement mondial injoignable. Vérifie ta connexion.' : 'Le classement s’ouvre depuis le Maths Hub.'); return; }
    say(board.rows.length ? '' : 'Aucun score pour l’instant. Le premier filet déposé ouvrira la liste.');
    if (scope === 'global' && !board.user) {
      note.append(' Pour y figurer, ', el('a', { href: HUB_LOGIN, text: 'connecte-toi au Maths Hub' }), '.');
    }
    list.replaceChildren(...board.rows.map((row) => el('li', { class: row.me ? 'is-me' : '' },
      el('span', { class: 'ranking__rank', text: String(row.rank) }),
      el('span', { class: 'ranking__name', text: row.name }),
      el('span', { class: 'ranking__grade', text: row.grade, title: row.label }),
      el('strong', { text: number(row.score) }))));
  }
  open(memory.rankingScope ?? 'global');
  return el('div', { class: 'paper ranking' }, el('div', { class: 'ranking__scopes' }, buttons), note, list);
}
