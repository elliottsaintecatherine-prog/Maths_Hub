/**
 * Tableau de bord de plongée et étiquettes de succès.
 * update() est appelé à chaque image : rien n'est écrit dans le DOM tant que la valeur affichée ne change pas.
 */
import { EVENTS } from '../core/eventBus.js';
import { MOTION, UI } from '../render/theme.js';
import { el, icon, number, pearlIcon, svg } from './dom.js';

/** Manomètre : arc de 265° ouvert vers le bas, en unités du dessin (104 × 104). */
const DIAL = { size: 104, c: 52, r: 38, sweep: 265 };
const START = 90 + (360 - DIAL.sweep) / 2;
const LOW = 0.25;

const point = (degrees, r) => {
  const a = (degrees * Math.PI) / 180;
  return [DIAL.c + Math.cos(a) * r, DIAL.c + Math.sin(a) * r].map((v) => v.toFixed(2)).join(' ');
};
const arc = (from, to, r) => {
  const a = START + DIAL.sweep * from;
  const b = START + DIAL.sweep * to;
  return `M${point(a, r)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${point(b, r)}`;
};

function gauge() {
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const angle = START + DIAL.sweep * (i / 10);
    return `M${point(angle, i % 5 ? 28.5 : 26)}L${point(angle, 31)}`;
  }).join('');
  const level = svg('path', { d: arc(0, 1, DIAL.r), class: 'gauge__level', pathLength: '1000', 'stroke-dasharray': '1000 2000' });
  const needle = svg('path', { d: 'M52 52 m22 -3.5 l15 3.5 l-15 3.5z', class: 'gauge__needle' });
  const pivot = svg('g', { class: 'gauge__pivot' }, needle);
  const node = svg('svg', { class: 'gauge', viewBox: '0 0 104 104', 'aria-hidden': 'true' },
    svg('defs', {}, svg('pattern', { id: 'low-air', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(60)' },
      svg('rect', { width: 5, height: 5, fill: UI.o2Track }), svg('rect', { width: 2.2, height: 5, fill: UI.o2Low }))),
    svg('circle', { cx: 52, cy: 52, r: 50.5, fill: UI.brassDark, stroke: UI.ink, 'stroke-width': 3 }),
    svg('circle', { cx: 52, cy: 52, r: 47, fill: UI.glass, stroke: UI.brass, 'stroke-width': 5 }),
    svg('path', { d: arc(0, 1, DIAL.r), class: 'gauge__track' }),
    svg('path', { d: arc(0, LOW, DIAL.r), class: 'gauge__low', stroke: 'url(#low-air)' }),
    level,
    svg('path', { d: ticks, class: 'gauge__ticks' }), pivot);
  return { node, level, pivot };
}

/**
 * Petit cadran de recharge, avec l'icône au centre et la touche dessous.
 * `thumb` : bouton tactile qui remplace le cadran sur téléphone et porte la même jauge.
 */
function cooldown(sprites, id, label, key, thumb) {
  const ring = svg('circle', { cx: 26, cy: 26, r: 21, class: 'dial__ring', pathLength: '100', 'stroke-dasharray': '100 200', transform: 'rotate(-90 26 26)' });
  const face = el('span', { class: 'dial__icon' }, icon(sprites, id, 30));
  const node = el('div', { class: 'dial' },
    el('div', { class: 'dial__face' },
      svg('svg', { viewBox: '0 0 52 52', 'aria-hidden': 'true' },
        svg('circle', { cx: 26, cy: 26, r: 24.5, fill: UI.glass, stroke: UI.ink, 'stroke-width': 3 }),
        svg('circle', { cx: 26, cy: 26, r: 21, class: 'dial__track' }), ring),
      face),
    el('kbd', { text: key }), el('span', { class: 'sr', text: label }));
  let shown = -1;
  return {
    node, face,
    set(ready) {
      const step = Math.round(Math.min(1, Math.max(0, ready)) * 50) * 2;
      if (step === shown) return;
      if (step === 100 && shown >= 0) node.classList.add('is-ready'); else if (step < 100) node.classList.remove('is-ready');
      node.classList.toggle('is-off', step < 100);
      ring.setAttribute('stroke-dasharray', `${step} 200`);
      thumb?.style.setProperty('--ready', `${step}%`);
      thumb?.classList.toggle('is-off', step < 100);
      shown = step;
    }
  };
}

function createToasts({ root, sprites, getSettings }) {
  const queue = [];
  let node = null;
  let timer = 0;

  function next() {
    timer = 0;
    node?.remove();
    node = null;
    const toast = queue.shift();
    if (!toast) return;
    node = el('div', { class: `toast ${getSettings().reducedMotion ? 'is-calm' : ''}` },
      el('span', { class: 'toast__string', 'aria-hidden': 'true' }),
      icon(sprites, 'trophy', 38),
      el('div', {}, el('strong', { text: toast.name }), el('span', { text: toast.description })));
    root.append(node);
    // Une file qui s'allonge défile plus vite.
    const seconds = queue.length > 2 ? MOTION.toast * 0.6 : MOTION.toast;
    timer = setTimeout(() => {
      node?.classList.add('is-leaving');
      timer = setTimeout(next, MOTION.base * 1000);
    }, seconds * 1000);
  }

  return {
    push(toast) { queue.push(toast); if (!node && !timer) next(); },
    destroy() { clearTimeout(timer); timer = 0; queue.length = 0; node?.remove(); node = null; }
  };
}

export function createHud({ root, toastRoot, bus, sprites, getSettings }) {
  const toasts = createToasts({ root: toastRoot, sprites, getSettings });
  const offs = [];
  /** Dernières valeurs écrites. */
  const last = {};
  let ui = null;

  /** Écrit seulement si `value` diffère de la dernière valeur affichée pour `key`. */
  function changed(key, value) {
    if (last[key] === value) return false;
    last[key] = value;
    return true;
  }
  const text = (key, node, value) => { if (changed(key, value)) node.textContent = value; };
  const flag = (key, node, name, value) => { if (changed(key, value)) node.classList.toggle(name, value); };
  function replay(node, name) {
    node.classList.remove(name);
    void node.offsetWidth; // relance l'animation
    node.classList.add(name);
  }

  const thumb = (name) => root.parentElement?.querySelector(`[data-press="${name}"]`);

  function build() {
    const dial = gauge();
    const airValue = el('strong', { class: 'air__value' });
    const airWord = el('span', { class: 'air__word' });
    const air = el('div', { class: 'air' }, dial.node, airValue, airWord);
    const hearts = el('div', { class: 'hearts', role: 'img' });
    const comboValue = el('strong');
    const comboPips = Array.from({ length: 3 }, () => el('span', { class: 'rivet' }));
    const combo = el('div', { class: 'plate combo', hidden: true }, el('span', { text: 'Combo' }), comboValue, el('span', { class: 'rivets' }, comboPips));
    const warning = el('p', { class: 'air__warning', text: 'Remonte', hidden: true });
    const training = el('p', { class: 'plate training-tag', text: 'Entraînement', hidden: true });
    const depth = el('strong', { class: 'depth__value' });
    const pressure = el('span', { class: 'depth__pressure' });
    const netValue = el('strong');
    const netWeight = el('span', { class: 'net__weight' });
    const netFill = el('span', { class: 'meter__fill' });
    const net = el('div', { class: 'net' },
      el('div', { class: 'net__line' }, pearlIcon(sprites, 22), netValue),
      el('div', { class: 'net__line' }, el('span', { class: 'meter' }, netFill), netWeight));
    const board = el('div', { class: 'plate board' },
      el('div', { class: 'depth' }, depth, el('span', { class: 'depth__unit', text: 'm' }), pressure), net);
    const dash = cooldown(sprites, 'fins', 'Élan', 'Espace', thumb('dash'));
    const gear = cooldown(sprites, 'harpoon', 'Outil', 'E', thumb('action'));
    root.replaceChildren(
      el('div', { class: 'hud__left' }, air, el('div', { class: 'hud__vitals' }, hearts, training, combo, warning)),
      board,
      el('div', { class: 'hud__dials' }, dash.node, gear.node));
    return { dial, air, airValue, airWord, warning, training, hearts, combo, comboValue, comboPips, depth, pressure, net, netValue, netWeight, netFill, dash, gear };
  }

  function drawHearts(hp, hpMax) {
    const before = last.hearts;
    if (!changed('hearts', `${hp}/${hpMax}`)) return;
    ui.hearts.setAttribute('aria-label', `${hp} vie${hp > 1 ? 's' : ''} sur ${hpMax}`);
    ui.hearts.replaceChildren(...Array.from({ length: hpMax }, (_, i) =>
      el('span', { class: i < hp ? 'heart' : 'heart heart--lost' }, icon(sprites, 'heart', 28, i < hp ? null : UI.hpEmpty))));
    if (before !== undefined && Number(before.split('/')[0]) > hp) ui.hearts.children[hp]?.classList.add('is-new');
  }

  offs.push(
    bus.on(EVENTS.ACHIEVEMENT, ({ name, description }) => toasts.push({ name, description })),
    bus.on(EVENTS.SETTINGS, ({ settings }) => root.classList.toggle('is-calm', settings.reducedMotion)),
    bus.on(EVENTS.HURT, ({ air }) => { if (ui && !root.hidden && air > 0) replay(ui.air, 'is-hit'); }),
    bus.on(EVENTS.NET_FULL, () => { if (ui && !root.hidden) replay(ui.net, 'is-refused'); })
  );

  return {
    show() {
      for (const key of Object.keys(last)) delete last[key];
      ui = build();
      root.classList.toggle('is-calm', getSettings().reducedMotion);
      root.hidden = false;
    },
    hide() { root.hidden = true; },

    /** @param {import('../core/types.js').HudSnapshot} s */
    update(s) {
      if (!ui || root.hidden) return;
      const ratio = s.o2Max > 0 ? Math.min(1, Math.max(0, s.o2 / s.o2Max)) : 0;
      const mark = Math.round(ratio * 500);
      if (changed('mark', mark)) {
        ui.dial.level.setAttribute('stroke-dasharray', `${mark * 2} 2000`);
        ui.dial.pivot.setAttribute('transform', `rotate(${(START + DIAL.sweep * (mark / 500)).toFixed(1)} 52 52)`);
      }
      text('air', ui.airValue, String(Math.ceil(s.o2)));
      const low = s.o2Low && !s.breathing;
      flag('low', ui.air, 'is-low', s.o2Low);
      flag('breathing', ui.air, 'is-breathing', s.breathing);
      text('word', ui.airWord, s.breathing && ratio < 0.995 ? '+ air' : 'air');
      if (changed('warning', low)) ui.warning.hidden = !low;
      drawHearts(Math.max(0, s.hp), s.hpMax);

      const training = Boolean(s.training);
      if (changed('training', training)) ui.training.hidden = !training;

      text('depth', ui.depth, String(Math.round(s.depthM)));
      const pressure = Math.round(s.pressure * 10) / 10;
      if (changed('pressure', pressure)) ui.pressure.textContent = pressure > 1 ? `air ×${String(pressure).replace('.', ',')}` : '';

      text('value', ui.netValue, number(s.netValue));
      text('weight', ui.netWeight, `${s.weight}/${s.capacity}`);
      const load = s.capacity > 0 ? Math.min(1, s.weight / s.capacity) : 0;
      if (changed('load', load)) ui.netFill.style.transform = `scaleX(${load})`;
      flag('full', ui.net, 'is-full', load >= 1);

      const pips = s.combo >= 5 ? 3 : Math.round(s.comboProgress * 3);
      const previous = last.combo;
      if (changed('combo', s.combo)) {
        ui.comboValue.textContent = `×${s.combo}`;
        if (previous !== undefined && s.combo > previous) replay(ui.combo, 'is-up');
      }
      if (changed('pips', pips)) ui.comboPips.forEach((pip, i) => pip.classList.toggle('is-in', i < pips));
      const idle = s.combo <= 1 && pips === 0;
      if (changed('comboIdle', idle)) ui.combo.hidden = idle;

      ui.dash.set(s.dashReady);
      ui.gear.set(s.gearReady);
      if (changed('gear', s.gear)) ui.gear.face.replaceChildren(icon(sprites, s.gear, 30));
    },

    destroy() {
      for (const off of offs) off();
      toasts.destroy();
      root.replaceChildren();
      ui = null;
    }
  };
}
