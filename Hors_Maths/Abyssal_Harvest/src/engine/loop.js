/** Boucle de jeu à pas fixe : la simulation avance par pas de LOOP.step, le rendu interpole entre deux pas. */
import { LOOP } from '../core/config.js';

/**
 * @param {Object} o
 * @param {(dt:number) => void} o.step
 * @param {(alpha:number, frameDt:number) => void} o.render
 * @param {(fn:(time:number) => void) => number=} o.request   remplaçable dans les tests
 * @param {(id:number) => void=} o.cancel
 */
export function createLoop({
  step, render,
  request = (fn) => requestAnimationFrame(fn),
  cancel = (id) => cancelAnimationFrame(id)
}) {
  let handle = null;
  let last = null;
  let acc = 0;
  let alpha = 1;
  let freeze = 0;
  let paused = false;

  function advance(frameDt) {
    if (freeze > 0) {
      // L'image reste figée : ni pas, ni changement d'alpha, donc aucun saut à la reprise.
      freeze -= frameDt;
      return;
    }
    acc += frameDt;
    let steps = 0;
    while (acc >= LOOP.step && steps < LOOP.maxSubSteps && !paused && freeze <= 0) {
      acc -= LOOP.step;
      steps += 1;
      step(LOOP.step);
    }
    // Retard impossible à rattraper : on l'oublie plutôt que d'accélérer le jeu.
    if (steps === LOOP.maxSubSteps) acc = Math.min(acc, LOOP.step);
    alpha = Math.min(1, acc / LOOP.step);
  }

  function frame(time) {
    // Demandée d'abord : une erreur dans un pas ne doit pas tuer la boucle.
    handle = request(frame);
    const frameDt = last === null ? 0 : Math.min(LOOP.maxFrame, Math.max(0, (time - last) / 1000));
    last = time;
    if (!paused) advance(frameDt);
    render(paused ? 1 : alpha, frameDt);
  }

  return {
    start() {
      if (handle !== null) return;
      last = null;
      handle = request(frame);
    },
    stop() {
      if (handle !== null) cancel(handle);
      handle = null;
    },
    pause() { paused = true; },
    resume() {
      if (!paused) return;
      paused = false;
      last = null;
      freeze = 0;
      // La pause affichait alpha = 1 : on repart du même point, sans recul d'un pas.
      acc = LOOP.step;
    },
    hitstop(seconds) { freeze = Math.max(freeze, seconds); },
    get running() { return handle !== null; },
    get paused() { return paused; }
  };
}
