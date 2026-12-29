/** Choix du biome : cinq cases de bande dessinée et une fiche de carte marine. */
import { PX_PER_M } from '../../core/config.js';
import { LEVELS } from '../../data/levels.js';
import { UPGRADES } from '../../data/upgrades.js';
import { button, el, glyph, icon, number, panel, plural, purse, setBlocked, sizeCanvas, stars } from '../dom.js';

const metres = (level) => Math.round(level.world.depth / PX_PER_M);
const nameOf = (id) => LEVELS.find((l) => l.id === id).name;

export function levelsScreen({ progression, sprites, actions, params, memory, sound, go, back, cleanup }) {
  const { save } = progression;
  const furthest = LEVELS.filter((l) => progression.isUnlocked(l.id)).at(-1).id;
  let selected = params.level ?? memory.level ?? furthest;

  const sheet = el('div', { class: 'paper sheet', 'aria-live': 'polite' });

  function launch(id) {
    if (!progression.isUnlocked(id)) { sound('deny'); return; }
    memory.level = id;
    actions.startDive(id);
  }

  const strips = LEVELS.map((level) => {
    const open = progression.isUnlocked(level.id);
    const { have, need } = progression.unlockProgress(level.id);
    const canvas = el('canvas', { class: 'strip__art', 'aria-hidden': 'true' });
    const earned = save.levels[level.id].stars.length;
    const node = el('button', {
      type: 'button', class: `strip ${open ? '' : 'strip--locked'}`, role: 'radio', 'aria-checked': 'false', dataset: { sound: 'none', id: level.id },
      'aria-label': open ? `${level.name}, ${plural(earned, 'étoile')} sur 3` : `${level.name}, verrouillé, ${number(have)} pièces sur ${number(need)}`
    },
      canvas,
      !open && el('span', { class: 'strip__lock' }, icon(sprites, 'lock', 40),
        el('span', { class: 'meter' }, bar(have / need)),
        el('span', { class: 'strip__count', text: `${number(have)} / ${number(need)}` })),
      el('span', { class: 'strip__plank' }, el('span', { class: 'strip__name', text: level.name }), open && stars(sprites, earned, 3, 20)));
    node.addEventListener('click', (event) => {
      // Entrée sur la case déjà choisie : on plonge. À la souris, le bouton de la fiche s'en charge.
      if (event.detail === 0 && selected === level.id) launch(level.id);
      else { select(level.id); sound('click'); }
    });
    node.addEventListener('focus', () => select(level.id));
    return { level, node, canvas };
  });

  function bar(ratio) {
    const fill = el('span', { class: 'meter__fill' });
    fill.style.transform = `scaleX(${Math.min(1, ratio)})`;
    return fill;
  }

  function drawArt() {
    for (const { level, canvas } of strips) {
      const { width, height } = canvas.getBoundingClientRect();
      if (width < 1 || height < 1) continue;
      const ctx = sizeCanvas(canvas, width, height);
      try { sprites.drawBiomeCard(ctx, level.id, width, height); } catch { /* case unie, couleur de fond CSS */ }
    }
  }

  /** Matériel conseillé, une ligne par pièce : le budget d'air suppose la bouteille ET les palmes. */
  function advice(level) {
    const wanted = UPGRADES.filter((u) => level.recommended[u.id] > 0);
    const line = (enough, text) => el('span', { class: `advice ${enough ? 'advice--ok' : 'advice--low'}` }, glyph(enough ? 'check' : 'cross', 16), text);
    if (!wanted.length) return line(true, 'Équipement de départ');
    return wanted.map(({ id, name }) => {
      const need = level.recommended[id];
      const owned = save.upgrades[id];
      return line(owned >= need, `${name} niveau ${need}${owned >= need ? '' : owned ? `, tu as le ${owned}` : ', à acheter'}`);
    });
  }

  function renderSheet() {
    const level = LEVELS.find((l) => l.id === selected);
    const open = progression.isUnlocked(level.id);
    const { have, need } = progression.unlockProgress(level.id);
    const mine = save.levels[level.id];
    const dive = button('Plonger', { kind: 'brass', class: 'btn--big', sound: 'none', onClick: () => launch(level.id) });
    setBlocked(dive, !open);
    sheet.replaceChildren(
      el('div', { class: 'sheet__about' },
        el('h3', { class: 'sheet__name', text: level.name }),
        el('p', { class: 'sheet__tagline', text: level.tagline }),
        el('dl', { class: 'facts' },
          el('dt', { text: 'Fond' }), el('dd', { text: `${metres(level)}\u00a0m` }),
          el('dt', { text: 'Conseillé' }), el('dd', { class: 'advices' }, advice(level)),
          mine.best > 0 && [el('dt', { text: 'Ton record' }), el('dd', { text: number(mine.best) })])),
      el('ul', { class: 'goals', 'aria-label': 'Étoiles à gagner' }, level.stars.map((star) => {
        const done = mine.stars.includes(star.id);
        return el('li', { class: done ? 'is-done' : '' }, icon(sprites, done ? 'star' : 'star_empty', 24),
          el('span', { text: star.label }), done && el('span', { class: 'sr', text: ' (gagnée)' }));
      })),
      el('div', { class: 'sheet__go' },
        !open && el('p', { text: `Dépose encore ${plural(need - have, 'pièce')} dans «\u00a0${nameOf(level.unlock.level)}\u00a0».` }),
        dive));
  }

  function select(id) {
    if (id === selected && sheet.childElementCount) return;
    selected = memory.level = id;
    for (const { level, node } of strips) {
      const on = level.id === id;
      node.setAttribute('aria-checked', String(on));
      node.tabIndex = on ? 0 : -1;
    }
    renderSheet();
  }

  const group = el('div', { class: 'strips', role: 'radiogroup', 'aria-label': 'Biomes' }, strips.map((s) => s.node));
  group.addEventListener('keydown', (event) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key] ?? 0;
    const next = strips[strips.findIndex((s) => s.level.id === selected) + move];
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    next?.node.focus();
  });

  const { node: money } = purse(sprites, save.gold);
  const node = el('div', {}, panel({
    title: 'Où plonger ?', onBack: back, className: 'panel--wide',
    aside: el('div', { class: 'panel__aside' }, button('Boutique', { class: 'btn--shop', onClick: () => go('shop') }), money)
  }, group, sheet));

  const first = selected;
  selected = null;
  select(first);
  return {
    node, parent: 'title',
    focus: strips.find((s) => s.level.id === selected).node,
    mounted() {
      drawArt();
      const observer = new ResizeObserver(drawArt);
      observer.observe(group);
      cleanup(() => observer.disconnect());
    }
  };
}
