/** Rappel des touches, selon la disposition choisie. Le jeu lit des positions physiques (voir core/input.js). */
import { el } from './dom.js';

const MOVE = { azerty: ['Z', 'Q', 'S', 'D'], qwerty: ['W', 'A', 'S', 'D'] };
/** La touche physique KeyQ largue aussi : c'est « A » sur un clavier AZERTY. */
const DROP = { azerty: ['X', 'A'], qwerty: ['X', 'Q'] };

export const keysFor = (layout) => [
  { label: 'Nager', keys: MOVE[layout], extra: 'ou les flèches' },
  { label: 'Élan', keys: ['Espace'], extra: 'ou Maj' },
  { label: 'Outil, ouvrir un coffre', keys: ['E'], extra: 'ou clic droit' },
  { label: 'Larguer du lest', keys: DROP[layout] },
  { label: 'Pause', keys: ['P', 'Échap'] },
  { label: 'Couper le son', keys: ['M'] }
];

const TOUCH = [
  { label: 'Nager', extra: 'gardez le doigt posé, le plongeur le suit' },
  { label: 'Élan', extra: 'gros bouton de droite' },
  { label: 'Outil', extra: 'un appui ; maintenir près d’un coffre pour l’ouvrir' },
  { label: 'Lest', extra: 'jette l’objet le moins cher' }
];

/** Sur un appareil sans souris, on explique les gestes plutôt que les touches. */
export const touchOnly = () => matchMedia('(pointer: coarse) and (hover: none)').matches;

export function keyList(layout) {
  const rows = touchOnly() ? TOUCH : keysFor(layout);
  return el('dl', { class: 'keys' }, rows.map(({ label, keys = [], extra }) => [
    el('dt', { text: label }),
    el('dd', {}, keys.map((key) => el('kbd', { text: key })), extra && el('span', { class: 'keys__extra', text: extra }))
  ]));
}
