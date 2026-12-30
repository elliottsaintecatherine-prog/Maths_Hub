/** Boutique : six étagères à cinq rivets, et le choix de l'outil. */
import { BASE_STATS, PX_PER_M } from '../../core/config.js';
import { EVENTS } from '../../core/eventBus.js';
import { GEARS, UPGRADES } from '../../data/upgrades.js';
import { button, el, glyph, icon, number, panel, pearlIcon, pearls, purse, setBlocked } from '../dom.js';

const decimal = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
/** Effet « de série », dans les mêmes mots que les libellés des niveaux. */
const STOCK = {
  oxygen: `${BASE_STATS.o2Max} s d’air`,
  fins: 'Nage de base',
  lamp: `Portée ${Math.round(BASE_STATS.lampRange / PX_PER_M)} m`,
  suit: `${BASE_STATS.hpMax} cœurs, pression entière`,
  gear: `Recharge ${decimal(BASE_STATS.gearCooldown)} s, effet ${decimal(BASE_STATS.gearStun)} s`,
  net: `Capacité ${BASE_STATS.capacity}, aimant ${decimal(BASE_STATS.magnet / PX_PER_M)} m`
};

export function shopScreen({ progression, sprites, from, back, on }) {
  const wallet = purse(sprites, progression.balance);
  const status = el('p', { class: 'sr', role: 'status' });

  const shelves = UPGRADES.map((upgrade) => {
    const rivets = upgrade.levels.map(() => el('span', { class: 'rivet' }));
    const now = el('span', { class: 'effect__now' });
    const next = el('span', { class: 'effect__next' });
    const arrow = el('span', { class: 'effect__arrow' }, glyph('next', 16), el('span', { class: 'sr', text: ' puis ' }));
    const label = el('span');
    const missing = el('span', { class: 'shelf__missing' });
    const buy = el('button', { type: 'button', class: 'btn btn--brass btn--price', dataset: { sound: 'none' } }, pearlIcon(sprites, 22), label);
    buy.addEventListener('click', () => {
      if (!progression.buy(upgrade.id)) return;
      status.textContent = `${upgrade.name}, niveau ${progression.save.upgrades[upgrade.id]}.`;
    });
    const row = el('li', { class: 'shelf' },
      icon(sprites, upgrade.id, 52),
      el('div', { class: 'shelf__text' },
        el('h3', { class: 'shelf__name', text: upgrade.name }),
        el('p', { class: 'shelf__about', text: upgrade.description }),
        el('p', { class: 'effect' }, now, arrow, next)),
      el('div', { class: 'shelf__buy' },
        el('span', { class: 'rivets', 'aria-hidden': 'true' }, rivets), buy, missing));

    function refresh() {
      const level = progression.save.upgrades[upgrade.id];
      const cost = progression.costOf(upgrade.id);
      const { balance } = progression;
      rivets.forEach((r, i) => r.classList.toggle('is-in', i < level));
      now.textContent = level ? upgrade.levels[level - 1].label : STOCK[upgrade.id];
      const max = cost === null;
      arrow.hidden = next.hidden = max;
      if (!max) next.textContent = upgrade.levels[level].label;
      buy.classList.toggle('is-max', max);
      label.textContent = max ? 'Au maximum' : number(cost);
      setBlocked(buy, max || balance < cost);
      buy.dataset.sound = max || balance < cost ? '' : 'none';
      missing.textContent = !max && balance < cost ? `Il manque ${number(cost - balance)}` : '';
      buy.setAttribute('aria-label', max
        ? `${upgrade.name} : niveau maximal`
        : `${upgrade.name}, niveau ${level} sur 5. Acheter le niveau ${level + 1} pour ${pearls(cost)}${balance < cost ? `, il manque ${number(cost - balance)}` : ''}`);
      row.classList.toggle('is-max', max);
    }
    return { id: upgrade.id, row, rivets, refresh };
  });

  function refreshAll() {
    wallet.set(progression.balance);
    for (const shelf of shelves) shelf.refresh();
  }

  on(EVENTS.PURCHASE, ({ id, level }) => {
    refreshAll();
    const rivet = shelves.find((s) => s.id === id)?.rivets[level - 1];
    rivet?.classList.add('is-new');
  });

  const gears = Object.values(GEARS).map((gear) => {
    const node = el('button', { type: 'button', class: 'tool', role: 'radio' },
      icon(sprites, gear.id, 44),
      el('span', { class: 'tool__text' }, el('strong', { text: gear.name }), el('span', { text: gear.description })),
      el('span', { class: 'tool__mark' }, glyph('check', 18)));
    node.addEventListener('click', () => { progression.setGear(gear.id); refreshGear(); });
    return { id: gear.id, node };
  });
  function refreshGear() {
    for (const { id, node } of gears) node.setAttribute('aria-checked', String(progression.save.gear === id));
  }

  refreshAll();
  refreshGear();
  const node = el('div', {}, panel({
    title: 'Boutique', onBack: back, className: 'panel--wide',
    aside: el('div', { class: 'panel__aside' }, wallet.node)
  },
  el('ul', { class: 'shelves' }, shelves.map((s) => s.row)),
  el('div', { class: 'tools' },
    el('h3', { class: 'tools__title', text: 'Outil emporté' }),
    el('div', { class: 'tools__row', role: 'radiogroup', 'aria-label': 'Outil emporté' }, gears.map((g) => g.node))),
  status));
  return { node, parent: from === 'levels' || from === 'summary' ? 'levels' : 'title', focus: shelves[0].row.querySelector('button') };
}
