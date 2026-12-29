/**
 * Clavier, souris et tactile → InputState.
 *
 * Déplacement et actions lus par position physique (`event.code`) : ZQSD en AZERTY et WASD en
 * QWERTY sont les mêmes touches. M et P sont lus par caractère, car M change de place en AZERTY.
 */
const MOVE = {
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]
};
const DASH = new Set(['Space', 'ShiftLeft', 'ShiftRight']);
const DROP = new Set(['KeyX', 'KeyQ']);
/** Distance (px logiques) à partir de laquelle la nage au pointeur est à pleine vitesse. */
const POINTER_FULL = 110;
const POINTER_DEAD = 16;

/**
 * @param {Object} o
 * @param {HTMLElement} o.surface           zone de jeu (pointeur)
 * @param {HTMLElement} o.touchRoot         conteneur des boutons [data-press]
 * @param {() => boolean} o.isPlaying
 * @param {() => {pointerSwim:boolean}} o.getSettings
 * @param {(clientX:number, clientY:number) => {x:number,y:number}|null} o.toDiver  vecteur plongeur → pointeur, px logiques
 * @param {{pause:() => void, mute:() => void, touch:() => void}} o.actions
 */
export function createInput({ surface, touchRoot, isPlaying, getSettings, toDiver, actions }) {
  const abort = new AbortController();
  const opts = { signal: abort.signal };
  const held = new Set();
  const pointer = { id: null, x: 0, y: 0 };
  let mouseAction = false;
  let touchAction = false;
  /** @type {import('./types.js').InputState} */
  const state = { x: 0, y: 0, dash: false, action: false, actionHeld: false, drop: false };

  function clear() {
    held.clear();
    pointer.id = null;
    mouseAction = touchAction = false;
    state.x = state.y = 0;
    state.dash = state.action = state.drop = state.actionHeld = false;
  }

  const typing = (target) => target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || typing(event.target)) return;
    const key = event.key.toLowerCase();
    if (!event.repeat && key === 'm') { actions.mute(); return; }
    if (!event.repeat && (key === 'p' || event.code === 'Escape')) { event.preventDefault(); actions.pause(); return; }
    if (!isPlaying()) return;
    const known = event.code in MOVE || DASH.has(event.code) || DROP.has(event.code) || event.code === 'KeyE';
    if (!known) return;
    event.preventDefault();
    // Une direction encore tenue à la reprise après une pause compte de nouveau.
    if (event.code in MOVE) held.add(event.code);
    if (event.repeat) return;
    held.add(event.code);
    if (DASH.has(event.code)) state.dash = true;
    else if (DROP.has(event.code)) state.drop = true;
    else if (event.code === 'KeyE') state.action = true;
  }, opts);
  window.addEventListener('keyup', (event) => held.delete(event.code), opts);
  window.addEventListener('blur', clear, opts);

  surface.addEventListener('contextmenu', (event) => event.preventDefault(), opts);
  surface.addEventListener('pointerdown', (event) => {
    if (!isPlaying()) return;
    if (event.pointerType === 'touch') actions.touch();
    if (event.button !== 0 || pointer.id !== null) return;
    if (event.pointerType === 'mouse' && !getSettings().pointerSwim) return;
    pointer.id = event.pointerId;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    surface.setPointerCapture?.(event.pointerId);
  }, opts);
  // Second bouton tenu avec le premier : le navigateur n'émet que « mousedown », pas « pointerdown ».
  surface.addEventListener('mousedown', (event) => {
    if (event.button === 2 && isPlaying()) state.action = mouseAction = true;
  }, opts);
  window.addEventListener('mouseup', (event) => { if (event.button === 2) mouseAction = false; }, opts);
  surface.addEventListener('pointermove', (event) => {
    if (event.pointerId !== pointer.id) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  }, opts);
  const release = (event) => { if (event.pointerId === pointer.id) pointer.id = null; };
  window.addEventListener('pointerup', release, opts);
  window.addEventListener('pointercancel', release, opts);

  for (const button of touchRoot.querySelectorAll('[data-press]')) {
    const kind = button.dataset.press;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      if (kind === 'pause') { actions.pause(); return; }
      if (!isPlaying()) return;
      state[kind] = true;
      if (kind === 'action') { touchAction = true; button.setPointerCapture?.(event.pointerId); }
    }, opts);
    const up = () => { if (kind === 'action') touchAction = false; };
    button.addEventListener('pointerup', up, opts);
    button.addEventListener('pointercancel', up, opts);
  }

  return {
    state,
    clear,
    /** À appeler avant chaque pas de simulation. */
    sample() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE[code];
        if (move) { x += move[0]; y += move[1]; }
      }
      x = Math.sign(x);
      y = Math.sign(y);
      if (x === 0 && y === 0 && pointer.id !== null) {
        const v = toDiver(pointer.x, pointer.y);
        const d = v ? Math.hypot(v.x, v.y) : 0;
        if (d > POINTER_DEAD) {
          const k = Math.min(1, d / POINTER_FULL) / d;
          x = v.x * k;
          y = v.y * k;
        }
      }
      const n = Math.hypot(x, y);
      if (n > 1) { x /= n; y /= n; }
      state.x = x;
      state.y = y;
      state.actionHeld = held.has('KeyE') || mouseAction || touchAction;
      return state;
    },
    /** À appeler après chaque pas : un appui ne vaut que pour un pas. */
    consume() { state.dash = state.action = state.drop = false; },
    destroy() { abort.abort(); clear(); }
  };
}
