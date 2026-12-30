/** Réglages. Chaque changement s'applique et s'enregistre aussitôt. */
import { GAME_VERSION, LEADERBOARD_URL } from '../../core/config.js';
import { EVENTS } from '../../core/eventBus.js';
import { PSEUDO_MAX } from '../../meta/storage.js';
import { button, el, panel, saveWarning } from '../dom.js';
import { keyList, touchOnly } from '../keys.js';

export function settingsScreen({ progression, from, back, on, sound, go }) {
  const settings = () => progression.save.settings;
  const refreshers = [];

  function slider(key, label) {
    const id = `set-${key}`;
    const input = el('input', { type: 'range', id, min: '0', max: '100', step: '5' });
    const value = el('output', { for: id });
    input.addEventListener('input', () => progression.setSettings({ [key]: Number(input.value) / 100 }));
    // Un petit bruit au relâchement donne le niveau réel.
    input.addEventListener('change', () => sound('click'));
    refreshers.push(() => {
      const percent = Math.round(settings()[key] * 100);
      if (Number(input.value) !== percent) input.value = String(percent);
      input.style.setProperty('--fill', `${percent}%`);
      value.textContent = `${percent}\u00a0%`;
      input.setAttribute('aria-valuetext', `${percent} %`);
    });
    return el('div', { class: 'setting' }, el('label', { for: id, text: label }), input, value);
  }

  function toggle(key, label, hint) {
    const node = el('button', { type: 'button', class: 'switch', role: 'switch' },
      el('span', { class: 'switch__text' }, el('span', { text: label }), hint && el('small', { text: hint })),
      el('span', { class: 'switch__state', 'aria-hidden': 'true' }), el('span', { class: 'switch__lever', 'aria-hidden': 'true' }));
    node.addEventListener('click', () => progression.setSettings({ [key]: !settings()[key] }));
    refreshers.push(() => {
      node.setAttribute('aria-checked', String(settings()[key]));
      node.querySelector('.switch__state').textContent = settings()[key] ? 'oui' : 'non';
    });
    return node;
  }

  const keys = el('div', { class: 'settings__keys' });
  const layouts = [['azerty', 'AZERTY'], ['qwerty', 'QWERTY']].map(([id, label]) => {
    const node = el('button', { type: 'button', class: 'choice', role: 'radio', text: label });
    node.addEventListener('click', () => progression.setSettings({ layout: id }));
    refreshers.push(() => node.setAttribute('aria-checked', String(settings().layout === id)));
    return node;
  });
  let shownLayout = null;
  refreshers.push(() => {
    if (settings().layout === shownLayout) return;
    shownLayout = settings().layout;
    keys.replaceChildren(keyList(shownLayout));
  });

  const pseudo = el('input', { type: 'text', id: 'set-pseudo', maxlength: String(PSEUDO_MAX), autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'done' });
  pseudo.value = progression.save.pseudo;
  pseudo.addEventListener('input', () => progression.setPseudo(pseudo.value));
  pseudo.addEventListener('change', () => { pseudo.value = progression.save.pseudo; });
  pseudo.addEventListener('keydown', (event) => { if (event.key === 'Enter') pseudo.blur(); });

  /* Réinitialisation en deux temps, absente pendant une plongée. */
  const reset = el('div', { class: 'reset' });
  let confirming = false;
  function drawReset(focus = false) {
    const nodes = confirming
      ? [el('p', { text: 'Perles, améliorations, musée, étoiles et succès seront perdus pour de bon. Tes réglages restent.' }),
        el('div', { class: 'row' },
          button('Garder ma partie', { onClick: () => { confirming = false; drawReset(true); } }),
          button('Tout effacer', { kind: 'danger', onClick: () => { progression.reset(); go('title'); } }))]
      : [button('Effacer la progression', { kind: 'paper', onClick: () => { confirming = true; drawReset(true); } })];
    reset.replaceChildren(...nodes);
    if (focus) reset.querySelector('button').focus();
  }
  drawReset();

  const refresh = () => { for (const fn of refreshers) fn(); };
  on(EVENTS.SETTINGS, refresh);

  const unsaved = saveWarning('Libère de la place ou quitte la navigation privée.');
  refreshers.push(() => { unsaved.hidden = progression.saved; });

  const inDive = from === 'pause';
  const node = el('div', {}, panel({ title: 'Réglages', onBack: back, className: 'panel--wide' },
    unsaved,
    el('div', { class: 'settings' },
      el('div', { class: 'paper settings__col' },
        el('h3', { text: 'Son' }), slider('volume', 'Volume général'), slider('music', 'Ambiance'), slider('sfx', 'Bruitages'), toggle('muted', 'Muet'),
        el('h3', { text: 'Confort' }),
        !touchOnly() && toggle('pointerSwim', 'Nager vers la souris', 'Bouton gauche maintenu'),
        toggle('reducedMotion', 'Mouvements réduits', 'Ni secousse, ni flash')),
      el('div', { class: 'paper settings__col' },
        el('div', { class: 'settings__head' }, el('h3', { text: 'Commandes' }),
          !touchOnly() && el('div', { class: 'choices', role: 'radiogroup', 'aria-label': 'Clavier' }, layouts)),
        keys,
        !inDive && [
          el('h3', { text: 'Joueur' }),
          el('div', { class: 'setting setting--text' }, el('label', { for: 'set-pseudo', text: 'Pseudo (facultatif)' }), pseudo),
          el('p', { class: 'hint', text: LEADERBOARD_URL
            ? 'Envoyé avec ton meilleur score, et rien d’autre. Le reste ne quitte pas cet appareil.'
            : 'Affiché dans le classement de cet appareil si tu n’as pas de compte Maths Hub.' }),
          reset],
        el('p', { class: 'hint', text: `Version ${GAME_VERSION}` })))));
  refresh();
  return {
    node, parent: inDive ? 'pause' : 'title',
    back() {
      if (!confirming) return false;
      confirming = false;
      drawReset(true);
      return true;
    }
  };
}
