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

export function createMenus({ root, bus, progression, sprites, actions }) {
  const abort = new AbortController();
  const listen = (type, fn, capture = false) => root.addEventListener(type, fn, { signal: abort.signal, capture });
  /** @type {{name:string, node:HTMLElement, close:() => void, back?:() => boolean, opener:string}|null} */
  let screen = null;
  let openedAt = 0;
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
    clear();
    const life = new AbortController();
    const timers = new Set();
    const cleanups = [];
    const kit = {
      progression, sprites, actions, params, memory, sound, calm,
      from: params.from ?? from,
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
      name, node, back: built.back, parent: built.parent,
      close() {
        life.abort();
        for (const id of timers) clearTimeout(id);
        for (const fn of cleanups) fn();
      }
    };
    root.append(node);
    openedAt = performance.now();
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

  const fresh = () => performance.now() - openedAt < GUARD_MS;

  listen('keydown', (event) => {
    const { target, key } = event;
    const typing = target instanceof HTMLInputElement;
    // Touche tenue en arrivant du jeu : elle ne doit rien valider.
    if ((key === 'Enter' || key === ' ') && (event.repeat || fresh())) { event.preventDefault(); return; }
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
    const node = event.target instanceof Element ? event.target.closest('button') : null;
    if (!node) return;
    if (event.detail > 0 && fresh()) { event.preventDefault(); event.stopPropagation(); return; }
    if (node.getAttribute('aria-disabled') === 'true') sound('deny');
    else if (node.dataset.sound !== 'none') sound(node.dataset.sound ?? 'click');
  }, true);
  listen('pointerover', (event) => {
    if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    const node = event.target.closest('button');
    if (node && !node.contains(event.relatedTarget)) sound('hover');
  });

  return {
    show, hide, back,
    get current() { return screen?.name ?? null; },
    destroy() { abort.abort(); clear(); }
  };
}
