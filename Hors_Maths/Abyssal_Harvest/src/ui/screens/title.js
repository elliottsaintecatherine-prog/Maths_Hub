/** Écran titre : le nom du jeu plonge sous la ligne de flottaison, le menu pend au fil de sonde. */
import { GAME_TITLE } from '../../core/config.js';
import { DIVER, FONTS, INK, PROPS } from '../../render/theme.js';
import { button, el, number, saveWarning, svg } from '../dom.js';

/** Le jeu est une des salles du Maths Hub, deux dossiers plus haut. */
const HUB_URL = '../../index.html';

const WAVE = 'M-20 110 C 40 94 88 94 140 108 S 240 124 296 108 S 400 92 456 108 S 560 124 616 108 S 700 94 790 108 V 420 H -20 Z';

/** Composition typographique : « Abyssal » à moitié immergé, « Harvest » déjà dessous, en ciré jaune. */
function logo() {
  const letters = (text, attrs) => svg('text', { 'font-family': FONTS.title, 'letter-spacing': 5, text, ...attrs });
  const abyssal = { x: 14, y: 146, 'font-size': 168 };
  // « Harvest » se cale contre la jambe du « y ».
  const harvest = { x: 334, y: 252, 'font-size': 96 };
  const outline = { fill: INK.sea, stroke: INK.sea, 'stroke-width': 17, 'stroke-linejoin': 'round' };
  return svg('svg', { class: 'logo', viewBox: '0 0 764 274', 'aria-hidden': 'true', focusable: 'false' },
    svg('defs', {},
      svg('clipPath', { id: 'logo-under' }, svg('path', { d: WAVE })),
      svg('clipPath', { id: 'logo-letters' }, letters('Abyssal', abyssal))),
    svg('g', { transform: 'translate(0 7)' }, letters('Abyssal', { ...abyssal, ...outline }), letters('Harvest', { ...harvest, ...outline })),
    letters('Abyssal', { ...abyssal, ...outline }),
    letters('Harvest', { ...harvest, ...outline }),
    letters('Abyssal', { ...abyssal, fill: PROPS.boat.band }),
    svg('g', { 'clip-path': 'url(#logo-under)' }, letters('Abyssal', { ...abyssal, fill: PROPS.boat.base })),
    svg('g', { 'clip-path': 'url(#logo-letters)' }, svg('path', { d: WAVE, fill: 'none', stroke: INK.sea, 'stroke-width': 5 })),
    letters('Harvest', { ...harvest, fill: DIVER.suit }),
    // Trois bulles s'échappent de la ligne basse.
    ...[[298, 236, 13], [270, 214, 8], [252, 236, 5]].map(([cx, cy, r]) =>
      svg('circle', { cx, cy, r, fill: PROPS.bubble.base, stroke: INK.sea, 'stroke-width': 4 })));
}

export function titleScreen({ progression, go }) {
  const { record, stats, levels } = progression.save;
  const starCount = Object.values(levels).reduce((n, l) => n + l.stars.length, 0);
  const entry = (label, target, kind = 'paper') => el('li', {}, button(label, { kind, onClick: () => go(target) }));
  const dive = button('Plonger', { kind: 'brass', class: 'btn--big', onClick: () => go('levels') });
  const node = el('section', { 'aria-labelledby': 'game-title' },
    el('h1', { id: 'game-title', class: 'title__name' }, el('span', { class: 'sr', text: GAME_TITLE }), logo()),
    el('nav', { class: 'sounding', 'aria-label': 'Menu principal' },
      el('ul', {}, el('li', {}, dive), entry('Boutique', 'shop'), entry('Musée', 'codex'), entry('Réglages', 'settings'),
        el('li', {}, el('a', { class: 'btn btn--paper btn--hub', href: HUB_URL, dataset: { sound: 'back' } }, el('span', { text: 'Maths Hub' }))))),
    !progression.saved ? saveWarning() : stats.dives > 0 && el('button', { type: 'button', class: 'title__record', 'aria-describedby': 'record-hint', on: { click: () => go('codex', { tab: 'ranking' }) } },
      el('span', { text: 'Record' }), el('strong', { text: number(record.best) }),
      el('span', { text: 'Étoiles' }), el('strong', { text: `${starCount}/15` }),
      el('span', { class: 'sr', id: 'record-hint', text: 'Voir le classement' })));
  return { node, focus: dive };
}
