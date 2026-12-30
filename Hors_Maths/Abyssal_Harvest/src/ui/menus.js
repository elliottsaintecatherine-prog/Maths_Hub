/**
 * Menus d'Abyssal Harvest : un écran à la fois, en DOM par-dessus le canvas.
 * Ce fichier tient la navigation, le focus, le clavier et les sons ; chaque écran est dans screens/.
 */
import { EVENTS } from '../core/eventBus.js';
import { titleScreen } from './screens/title.js';
import { levelsScreen } from './screens/levels.js';
import { shopScreen } from './screens/shop.js';
import { codexScreen } from './screens/codex.js';
import { settingsScreen } from './screens/settings.js';
import { pauseScreen } from './screens/pause.js';
import { summaryScreen } from './screens/summary.js';
import { focusables, moveFocus } from './nav.js';

const SCREENS = {
  title: titleScreen, levels: levelsScreen, shop: shopScreen, codex: codexScreen,
  settings: settingsScreen, pause: pauseScreen, summary: summaryScreen
};
/** Juste après l'ouverture, on ignore les validations : le joueur appuyait peut-être encore sur Espace. */
const GUARD_MS = 260;
/** Au bilan, on martelait peut-être l'élan : longue attente, prolongée tant que les appuis continuent. */
const SUMMARY_GUARD_MS = 900;
const SUMMARY_QUIET_MS = 500;

export function createMenus({ root, bus, progression, sprites, hub, actions }) {
  const abort = new AbortController();
  const listen = (type, fn, capture = false) => root.addEventListener(type, fn, { signal: abort.signal, capture });
  /** @type {{name:string, node:HTMLElement, close:() => void, back?:() => boolean, opener:string}|null} */
  let screen = null;
  /** Aucune validation avant cet instant (performance.now()). */
  let guardedUntil = 0;
  /** Ce que les écrans gardent d'une visite à l'autre (biome choisi, onglet). */
  const memory = {};

  const sound = (kind) => bus.emit(EVENTS.UI, { kind });
  const calm = () => progression.save.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;

  function clear() {
    screen?.close();
    screen?.node.remove();
    screen = null;
  }

  function show(name, params = {}) {
    if (!Object.hasOwn(SCREENS, name)) throw new Error(`Écran inconnu : ${name}`);
    // D'où vient-on ? Sert au retour ; un retour ne change pas l'origine de l'écran retrouvé.
    const from = screen?.name ?? null;
    const origin = params.from ?? from;
    clear();
    const life = new AbortController();
    const timers = new Set();
    const cleanups = [];
    const kit = {
      progression, sprites, hub, actions, params, memory, sound, calm,
      from: origin,
      signal: life.signal,
      go: (next, nextParams) => show(next, nextParams),
      back: () => back(),
      on: (type, fn) => cleanups.push(bus.on(type, fn)),
      cleanup: (fn) => cleanups.push(fn),
      after(seconds, fn) {
        const id = setTimeout(() => { timers.delete(id); fn(); }, seconds * 1000);
        timers.add(id);
        return () => { clearTimeout(id); timers.delete(id); };
      }
    };
    const built = SCREENS[name](kit);
    const node = built.node;
    node.classList.add('screen', `screen--${name}`);
    node.classList.toggle('is-calm', calm());
    screen = {
      name, node, params, origin, back: built.back, parent: built.parent,
      close() {
        life.abort();
        for (const id of timers) clearTimeout(id);
        for (const fn of cleanups) fn();
      }
    };
    root.append(node);
    guardedUntil = performance.now() + (name === 'summary' ? SUMMARY_GUARD_MS : GUARD_MS);
    built.mounted?.();
    (built.focus ?? focusables(node)[0])?.focus({ preventScroll: true });
  }

  function hide() {
    if (root.contains(document.activeElement)) document.activeElement.blur();
    clear();
  }

  /** @returns {boolean} vrai si le retour a été traité ici ; faux sur l'écran titre, la pause ou sans menu */
  function back() {
    if (!screen) return false;
    const handled = screen.back?.() === true;
    if (!handled && !screen.parent) return false;
    if (!handled) show(screen.parent);
    sound('back');
    return true;
  }

  /** Vrai si l'appui arrive trop tôt ; au bilan, il repousse alors l'échéance. */
  function tooSoon() {
    const now = performance.now();
    if (now >= guardedUntil) return false;
    if (screen?.name === 'summary') guardedUntil = Math.max(guardedUntil, now + SUMMARY_QUIET_MS);
    return true;
  }

  listen('keydown', (event) => {
    const { target, key } = event;
    const typing = target instanceof HTMLInputElement;
    // Touche tenue en arrivant du jeu : elle ne doit rien valider.
    if ((key === 'Enter' || key === ' ') && (event.repeat || tooSoon())) { event.preventDefault(); return; }
    if (typing && key === 'Escape') {
      // input.js ignore les touches frappées dans un champ : le retour est traité ici.
      event.preventDefault();
      event.stopPropagation();
      if (target.type === 'text') target.blur(); else back();
      return;
    }
    if (typing && (target.type === 'text' || (target.type === 'range' && /Left|Right|Home|End|Page/.test(key)))) return;
    if (key.startsWith('Arrow') && screen && moveFocus(screen.node, key)) event.preventDefault();
  });
  listen('click', (event) => {
    const node = event.target instanceof Element ? event.target.closest('button, a') : null;
    if (!node) return;
    if (event.detail > 0 && tooSoon()) { event.preventDefault(); event.stopPropagation(); return; }
    if (node.getAttribute('aria-disabled') === 'true') sound('deny');
    else if (node.dataset.sound !== 'none') sound(node.dataset.sound ?? 'click');
  }, true);
  listen('pointerover', (event) => {
    if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    const node = event.target.closest('button, a');
    if (node && !node.contains(event.relatedTarget)) sound('hover');
  });

  // La partie a changé dans un autre onglet : on redessine l'écran qui l'affiche.
  const stopReload = progression.onReload(() => {
    if (screen && screen.name !== 'pause' && screen.name !== 'summary') show(screen.name, { ...screen.params, from: screen.origin });
  });

  return {
    show, hide, back,
    get current() { return screen?.name ?? null; },
    destroy() { abort.abort(); stopReload(); clear(); }
  };
}
