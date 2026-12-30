/** Pause en plongée. Tout ce qui fait perdre le filet demande un second appui. */
import { button, el, panel } from '../dom.js';
import { keyList } from '../keys.js';

export function pauseScreen({ progression, actions, go }) {
  function risky(label, warning, kind, run) {
    const node = button(label, { kind, onClick: () => {
      if (node.dataset.armed) { run(); return; }
      node.dataset.armed = '1';
      node.lastChild.textContent = warning;
    } });
    node.addEventListener('blur', () => { delete node.dataset.armed; node.lastChild.textContent = label; });
    return node;
  }
  const resume = button('Reprendre', { kind: 'brass', class: 'btn--big', onClick: actions.resume });
  return {
    node: el('div', {}, panel({ title: 'Pause', className: 'panel--pause' },
      el('div', { class: 'stack' }, resume,
        button('Réglages', { onClick: () => go('settings') }),
        risky('Recommencer', 'Perdre ce filet et recommencer', 'paper', actions.restart),
        risky('Abandonner', 'Perdre ce filet et sortir', 'danger', actions.abandon)),
      el('div', { class: 'paper pause__keys' }, keyList(progression.save.settings.layout)))),
    focus: resume
  };
}
