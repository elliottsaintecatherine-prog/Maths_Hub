/** Musée : casiers de bois pour le butin, liste des succès, carnet de statistiques. */
import { PX_PER_M } from '../../core/config.js';
import { UI } from '../../render/theme.js';
import { ACHIEVEMENTS } from '../../data/achievements.js';
import { ITEMS, ITEM_ORDER } from '../../data/items.js';
import { oddsOf } from '../../data/finds.js';
import { LEVELS } from '../../data/levels.js';
import { rankingPanel } from './ranking.js';
import { duration, el, icon, number, panel, pearls } from '../dom.js';

const RARITY = {
  white: 'commune', blue: 'peu commune', gold: 'rare', black: 'très rare', mythic: 'mythique', treasure: 'trésor', relic: 'relique',
  common: 'commun', uncommon: 'peu commun', rare: 'rare', epic: 'très rare', legendary: 'légendaire', ultra: 'ultra-rare'
};
const biomeName = (id) => LEVELS.find((l) => l.id === id)?.name ?? '';
const isFind = (item) => item.id.startsWith('find_');

const ROOM_NAMES = { lagon: 'Lagon', kelp: 'Kelp', epaves: 'Épaves', fosse: 'Fosse', faille: 'Faille' };
/** Salles du musée : une pour le butin classique, une par biome pour les trouvailles. */
const ROOMS = [
  { id: 'loot', label: 'Butin', groups: [
    { title: 'Perles', has: (item) => item.id.startsWith('pearl_') },
    { title: 'Trésors', has: (item) => item.rarity === 'treasure' },
    { title: 'Reliques', has: (item) => item.rarity === 'relic' }] },
  ...LEVELS.map((level) => ({ id: level.id, label: ROOM_NAMES[level.id], groups: [
    { title: `Trouvailles : ${level.name}`, has: (item) => isFind(item) && item.biome === level.id }] }))
];
const itemsOf = (room) => ITEM_ORDER.map((id) => ITEMS[id]).filter((item) => room.groups.some(({ has }) => has(item)));

/** « Perle rare », « Relique, Lagon & récif », « Trouvaille légendaire, Lagon & récif ». */
function kindOf(item) {
  if (isFind(item)) return `Objet ${RARITY[item.rarity]}, ${biomeName(item.biome)}`;
  if (item.biome) return `Relique, ${biomeName(item.biome)}`;
  return `${item.id.startsWith('pearl_') ? 'Perle ' : ''}${RARITY[item.rarity]}`;
}

function collection({ progression, sprites, memory }) {
  const owned = progression.save.collection;
  const label = el('div', { class: 'paper label', 'aria-live': 'polite' });
  const cabinet = el('div', { class: 'cabinet' });
  let cells = [];

  function describe(item, cell) {
    for (const other of cells) other.setAttribute('aria-pressed', String(other === cell));
    const count = owned[item.id] ?? 0;
    // Les chances sont affichées telles quelles : pas de mystère sur la difficulté.
    const odds = isFind(item) && [el('dt', { text: 'Chance' }), el('dd', { text: `1 sur ${number(oddsOf(item))}` })];
    label.replaceChildren(...(count
      ? [icon(sprites, item.id, 84), el('h3', { text: item.name }),
        el('p', { class: 'label__kind', text: kindOf(item) }),
        el('p', { class: 'label__text', text: item.description }),
        el('dl', { class: 'facts' },
          el('dt', { text: 'Valeur' }), el('dd', { text: pearls(item.value) }),
          el('dt', { text: 'Poids' }), el('dd', { text: number(item.weight) }), odds,
          el('dt', { text: 'Remontés' }), el('dd', { text: number(count) }))]
      : [icon(sprites, item.id, 84, UI.paperDark), el('h3', { text: isFind(item) ? `Objet ${RARITY[item.rarity]}` : 'Pas encore remonté' }),
        el('p', { class: 'label__text', text: isFind(item)
          ? `Il se cache dans «\u00a0${biomeName(item.biome)}\u00a0», en pleine eau ou dans un coffre.`
          : item.biome ? `Une relique dort quelque part dans «\u00a0${biomeName(item.biome)}\u00a0».` : 'Ce casier est encore vide. Il faudra le remplir en revenant jusqu’au bateau.' }),
        odds && el('dl', { class: 'facts' }, odds)]).flat().filter(Boolean));
  }

  function cellOf(item) {
    const count = owned[item.id] ?? 0;
    const cell = el('button', { type: 'button', class: `cell ${isFind(item) ? `cell--${item.rarity}` : ''} ${count ? '' : 'cell--unknown'}`, 'aria-pressed': 'false', 'aria-label': count ? `${item.name}, ${number(count)}` : `Objet inconnu${isFind(item) ? `, ${RARITY[item.rarity]}` : ''}` },
      icon(sprites, item.id, 54, count ? null : '#7d5a3a'),
      count ? el('span', { class: 'cell__count', text: `×${number(count)}` }) : el('span', { class: 'cell__mystery', text: '?' }));
    cell.addEventListener('click', () => {
      describe(item, cell);
      // Sur téléphone, la fiche est sous les casiers.
      label.scrollIntoView({ block: 'nearest' });
    });
    cell.addEventListener('focus', () => describe(item, cell));
    cells.push(cell);
    return cell;
  }

  const tabs = ROOMS.map((room) => {
    const list = itemsOf(room);
    const node = el('button', { type: 'button', class: 'room', on: { click: () => open(room) } },
      el('span', { text: room.label }), el('span', { class: 'room__count', text: `${list.filter((item) => owned[item.id]).length}/${list.length}` }));
    return node;
  });

  function open(room) {
    memory.room = room.id;
    ROOMS.forEach((other, i) => tabs[i].setAttribute('aria-pressed', String(other === room)));
    cells = [];
    const list = itemsOf(room);
    cabinet.replaceChildren(...room.groups.map(({ title, has }) => el('section', { class: 'drawer' }, el('h3', { class: 'drawer__title', text: title }),
      el('div', { class: `drawer__cells ${room.id === 'loot' ? '' : 'drawer__cells--finds'}` }, list.filter(has).map(cellOf)))));
    const first = Math.max(0, list.findIndex((item) => owned[item.id]));
    describe(list[first], cells[first]);
  }
  open(ROOMS.find((room) => room.id === memory.room) ?? ROOMS[0]);
  return el('div', { class: 'museum' }, el('div', { class: 'rooms', 'aria-label': 'Salles du musée' }, tabs), cabinet, label);
}

function trophies({ progression, sprites }) {
  const earned = progression.save.achievements;
  const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  return el('ul', { class: 'paper trophies', tabindex: '0', 'aria-label': 'Succès' }, ACHIEVEMENTS.map((a) => {
    const at = earned[a.id];
    return el('li', { class: at ? 'is-done' : '' },
      icon(sprites, 'trophy', 34, at ? null : UI.paperDark),
      el('div', {}, el('h3', { text: a.name }), el('p', { text: a.description }),
        at ? el('p', { class: 'trophies__date', text: `Obtenu le ${date.format(at)}` }) : el('span', { class: 'sr', text: 'À obtenir' })));
  }));
}

/** « 42 sur 50 » ; une vieille sauvegarde n'a pas ces compteurs. */
export const solved = (right = 0, wrong = 0) => (right + wrong > 0 ? `${number(right)} sur ${number(right + wrong)}` : 'aucun');

function logbook({ progression }) {
  const s = progression.save.stats;
  const lines = [
    ['Plongées', number(s.dives)], ['Retours au bateau', number(s.banked)], ['Filets perdus', number(s.lost)],
    ['Perles gagnées en tout', number(s.goldEarned)], ['Record de score', number(progression.save.record.best)],
    ['Point le plus profond', `${number(s.maxDepth / PX_PER_M)}\u00a0m`], ['Temps sous l’eau', duration(s.playTime)],
    ['Meilleur combo', s.bestCombo > 1 ? `×${number(s.bestCombo)}` : 'aucun'], ['Esquives de justesse', number(s.nearMisses)],
    ['Prédateurs étourdis', number(s.stuns)], ['Palourdes vidées', number(s.clams)], ['Coffres ouverts', number(s.chests)],
    ['Exercices réussis', solved(s.right, s.wrong)]
  ];
  return el('dl', { class: 'paper ledger' }, lines.map(([k, v]) => el('div', {}, el('dt', { text: k }), el('dd', { text: v }))));
}

export function codexScreen(kit) {
  const { progression, back, from, memory, params } = kit;
  const found = ITEM_ORDER.filter((id) => progression.save.collection[id]).length;
  const won = Object.keys(progression.save.achievements).length;
  const TABS = [
    { id: 'collection', label: `Collection ${found}/${ITEM_ORDER.length}`, build: collection },
    { id: 'trophies', label: `Succès ${won}/${ACHIEVEMENTS.length}`, build: trophies },
    { id: 'logbook', label: 'Carnet', build: logbook },
    { id: 'ranking', label: 'Classement', build: rankingPanel }
  ];
  const body = el('div', { class: 'tabpanel', role: 'tabpanel', id: 'codex-panel' });
  const tabs = TABS.map((tab) => {
    const node = el('button', { type: 'button', class: 'tab', role: 'tab', id: `tab-${tab.id}`, 'aria-controls': 'codex-panel', text: tab.label });
    node.addEventListener('click', () => open(tab.id));
    return node;
  });
  function open(id) {
    memory.codexTab = id;
    TABS.forEach((tab, i) => tabs[i].setAttribute('aria-selected', String(tab.id === id)));
    body.setAttribute('aria-labelledby', `tab-${id}`);
    body.replaceChildren(TABS.find((tab) => tab.id === id).build(kit));
    body.scrollTop = 0;
  }
  const current = params.tab ?? memory.codexTab ?? 'collection';
  open(current);
  return {
    node: el('div', {}, panel({ title: 'Musée', onBack: back, className: 'panel--wide panel--codex',
      aside: el('div', { class: 'panel__aside tabs', role: 'tablist', 'aria-label': 'Rubriques du musée' }, tabs) }, body)),
    parent: from === 'levels' || from === 'summary' ? 'levels' : 'title',
    focus: tabs[TABS.findIndex((tab) => tab.id === current)]
  };
}
