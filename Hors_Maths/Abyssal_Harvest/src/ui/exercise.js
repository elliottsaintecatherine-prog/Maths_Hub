/**
 * Exercice de mathématiques : une page de carnet posée sur le coffre verrouillé.
 * Une question à la fois ; chaque bonne réponse ouvre un verrou du couvercle. Le moteur tient le temps et le résultat.
 */
import { EVENTS } from '../core/eventBus.js';
import { THEMES, answerText, checkAnswer } from '../data/questions/index.js';
import { button, el, glyph, gradeMark, secondsLeft } from './dom.js';
import { drawFigure } from './figure.js';
import { mathToSpeech, mathWidth, renderMath } from './math.js';
import { focusables, moveFocus } from './nav.js';

/** Un appui encore tenu en arrivant du jeu, ou un double appui, ne doit rien valider. */
const GUARD_MS = 260;
/** Avant de pouvoir quitter une explication : un peu plus long, le doigt vient de répondre. */
const LESSON_GUARD_MS = 500;
const NEXT_MS = 900;
/** « Laisser le coffre » reste armé ce temps-là. */
const LEAVE_MS = 4000;
const LAST_SECONDS = 10;
const LETTERS = ['A', 'B', 'C', 'D'];
/** Au-delà, une réponse ne tient plus sur une demi-largeur de téléphone. */
const SHORT_CHOICE = 14;
/** Dans la correction, les deux réponses côte à côte ne tiennent que si elles sont brèves. */
const SHORT_ANSWER = 12;

/* ---------------------------------------------------------------- Logique pure (testée sous Node) */

/** Touche → index du choix, ou -1. Les chiffres marchent sans Maj sur un clavier AZERTY. */
export function choiceOf(code, key) {
  const digit = /^(?:Digit|Numpad)([1-4])$/.exec(code ?? '');
  if (digit) return Number(digit[1]) - 1;
  return LETTERS.indexOf(String(key ?? '').toUpperCase());
}

/** Garde ce qui peut former un nombre ; « 3.5 » et « 3,5 » se valent, « - » devient un vrai signe moins à l'écran. */
export const cleanNumber = (text) => {
  const kept = String(text).replace(/[^\d,.\-−]/g, '').replace(/[.]/g, ',');
  const minus = /^[-−]/.test(kept) ? '−' : '';
  const [whole, ...rest] = kept.replace(/[-−]/g, '').split(',');
  return minus + whole + (rest.length ? `,${rest.join('')}` : '');
};
export const isNumber = (text) => /^−?(\d+(,\d+)?|,\d+)$/.test(text);

/** Deux colonnes si les quatre réponses sont courtes. */
export const isLong = (choices) => choices.some((choice) => mathWidth(choice) > SHORT_CHOICE);

/** Vrai une seule fois, quand le temps passe sous les dix dernières secondes. */
export const entersLastSeconds = (before, now) => before > LAST_SECONDS && now <= LAST_SECONDS && now > 0;

export const themeName = (grade, id) => THEMES[grade]?.find((theme) => theme.id === id)?.name ?? '';

/** Ce qui se passe après une bonne réponse. */
export const afterRight = (index, total) => {
  const left = total - index - 1;
  if (left <= 0) return 'Le coffre s’ouvre.';
  return left === 1 ? 'Encore un verrou.' : `Encore ${left} verrous.`;
};

const LESSON = {
  wrong: { title: 'Pas cette fois', note: 'Pas de panique : regardons où ça a coincé.' },
  timeout: { title: 'Temps écoulé', note: 'Avec la méthode en tête, tu iras plus vite.' },
  left: { title: 'Coffre laissé', note: 'Voici la méthode, pour le prochain coffre.' }
};

/* ---------------------------------------------------------------- Panneau */

/**
 * @param {Object} o
 * @param {HTMLElement} o.root   conteneur #exercise
 * @param {{emit:Function}} o.bus
 * @param {() => {reducedMotion:boolean}} o.getSettings
 * @param {{answer:(correct:boolean, theme:string) => void, next:() => void}} o.actions
 */
export function createExercisePanel({ root, bus, getSettings, actions }) {
  const abort = new AbortController();
  const signal = abort.signal;
  const sound = (kind) => bus.emit(EVENTS.UI, { kind });

  /** @type {'closed'|'asking'|'sent'|'right'|'wrong'} */
  let phase = 'closed';
  /** @type {any} question affichée : { exercise, index, total, limit, delta, grade, training } */
  let current = null;
  let ui = null;
  /** Index du choix ou texte saisi ; null si rien n'a été répondu. */
  let given = null;
  let left = false;
  let guardedUntil = 0;
  let shown = Infinity;
  let gauge = -1;
  let nextTimer = 0;
  let leaveTimer = 0;

  const live = el('p', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  const stage = el('div', { class: 'exo-stage' });
  root.replaceChildren(stage, live);

  /** Un menu (la pause) couvre le panneau : il ne doit alors rien recevoir. */
  const covered = () => root.parentElement?.querySelector('.menus > .screen') != null;
  const tooSoon = () => performance.now() < guardedUntil;
  const guard = (ms) => { guardedUntil = performance.now() + ms; };
  const announce = (text) => { live.textContent = ''; live.textContent = text; };

  /* ------------------------------ Construction */

  function verrous({ index, total }, solved) {
    return el('span', { class: 'exo__bolts', 'aria-hidden': 'true' }, Array.from({ length: total }, (_, i) =>
      el('span', { class: `bolt ${i < solved ? 'is-open' : i === index ? 'is-here' : ''}` }, i < solved && glyph('check', 14))));
  }

  function lid(title, { exercise, grade }, aside, training = false) {
    return el('header', { class: 'exo__lid' },
      el('h2', { id: 'exo-title', text: title }),
      el('div', { class: 'exo__about' }, ui.bolts,
        el('p', {}, gradeMark(grade), `, ${themeName(grade, exercise.theme)}`, training && el('span', { class: 'exo__training', text: 'Entraînement' }))),
      aside);
  }

  /** Une figure ratée ne doit pas priver l'élève de l'énoncé. */
  function figureOf({ figure }) {
    if (!figure) return null;
    try {
      const node = drawFigure(figure);
      return node ? el('div', { class: 'exo__figure' }, node) : null;
    } catch { return null; }
  }

  function choiceButtons(exercise) {
    return exercise.choices.map((choice, i) => el('button', {
      type: 'button', class: 'choice-plate', on: { click: () => choose(i) }
    }, el('span', { class: 'choice-plate__letter', text: LETTERS[i] }), renderMath(choice), el('span', { class: 'choice-plate__mark' })));
  }

  function numberField(exercise) {
    const input = el('input', {
      type: 'text', id: 'exo-field', class: 'exo__input', inputmode: 'decimal', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false',
      enterkeyhint: 'done', maxlength: '14', 'aria-describedby': 'exo-field-help'
    });
    const help = el('p', { class: 'exo__help', id: 'exo-field-help' });
    input.addEventListener('input', () => {
      const clean = cleanNumber(input.value);
      if (clean !== input.value) {
        // Le curseur reste derrière le même caractère.
        const at = cleanNumber(input.value.slice(0, input.selectionStart ?? undefined)).length;
        input.value = clean;
        input.setSelectionRange(at, at);
      }
      help.textContent = '';
    });
    // Beaucoup de claviers numériques de téléphone n'ont pas de signe moins.
    const sign = button('+/−', { class: 'exo__sign', 'aria-label': 'Changer le signe', onClick: () => {
      input.value = input.value.startsWith('−') ? input.value.slice(1) : `−${input.value}`;
      input.focus();
    } });
    // Sans cela, appuyer sur un bouton ferme puis rouvre le clavier du téléphone.
    sign.addEventListener('pointerdown', (event) => event.preventDefault());
    const submit = () => {
      if (phase !== 'asking') return;
      if (!isNumber(input.value)) {
        help.textContent = 'Écris un nombre, par exemple 12 ou 3,5.';
        sound('deny');
        input.focus();
        return;
      }
      answer(input.value);
    };
    const node = el('div', { class: 'exo__field' },
      el('label', { for: 'exo-field', text: 'Ta réponse' }),
      el('div', { class: 'exo__entry' }, sign, el('span', { class: 'exo__slot' }, input, exercise.unit && el('span', { class: 'exo__unit' }, renderMath(exercise.unit)))),
      button('Valider', { kind: 'brass', class: 'btn--big', sound: 'none', onClick: submit }), help);
    return { node, input, submit };
  }

  function build() {
    const { exercise, index, total, limit } = current;
    const timed = Number.isFinite(limit) && limit > 0;
    const time = el('strong', { text: timed ? secondsLeft(limit) : '' });
    const fill = el('span', { class: 'exo__level' });
    const aside = timed && el('div', { class: 'exo__time', role: 'timer', 'aria-label': 'Temps restant' }, glyph('clock', 18), time);
    const statement = el('div', { class: 'exo__statement', id: 'exo-statement' }, renderMath(exercise.statement));
    const figure = figureOf(exercise);
    const page = el('div', { class: `paper exo__page ${figure ? 'has-figure' : ''}`, tabindex: '-1', role: 'group', 'aria-labelledby': 'exo-statement' }, statement, figure);
    const field = exercise.kind === 'number' ? numberField(exercise) : null;
    const choices = field ? [] : choiceButtons(exercise);
    const answers = field ? field.node
      : el('div', { class: `exo__choices ${isLong(exercise.choices) ? 'is-long' : ''}`, role: 'group', 'aria-label': 'Réponses' }, choices);
    const leave = button('Laisser le coffre', { class: 'exo__leave', sound: 'none', onClick: askLeave });
    ui = { time, fill, page, statement, choices, field, leave, bolts: verrous(current, index) };
    ui.lid = lid(`Exercice ${index + 1} sur ${total}`, current, aside, current.training);
    ui.body = el('div', { class: 'exo__body' }, page, answers);
    ui.box = el('section', { class: `exo ${field ? 'exo--number' : 'exo--choice'}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'exo-title' },
      ui.lid, timed && el('div', { class: 'exo__gauge', 'aria-hidden': 'true' }, fill),
      ui.body,
      el('footer', { class: 'exo__foot' }, el('p', { class: 'exo__hint', text: 'Prends le temps de réfléchir : cela ne coûte qu’un peu d’air.' }), leave));
    return ui.box;
  }

  /** Réduit l'énoncé par paliers si la page déborde (long texte, petit téléphone, clavier ouvert). */
  function fit() {
    ui?.checkMore?.();
    if (!ui || (phase !== 'asking' && phase !== 'sent')) return;
    for (let step = 0; step <= 3; step++) {
      ui.box.dataset.fit = String(step);
      if ([ui.page, ui.body, ui.box].every((node) => node.scrollHeight <= node.clientHeight + 1)) return;
    }
  }

  /* ------------------------------ Répondre */

  function answer(value) {
    if (phase !== 'asking' || tooSoon()) return;
    given = value;
    phase = 'sent';
    stopLeave();
    ui.field?.input.blur();
    let correct = false;
    try { correct = checkAnswer(current.exercise, typeof value === 'string' ? value.replace('−', '-') : value) === true; } catch (error) { console.error('[exercice]', error); }
    actions.answer(correct, current.exercise.theme);
  }
  const choose = (index) => {
    if (phase === 'right') { advance(); return; }
    if (index < current.exercise.choices.length) answer(index);
  };

  function stopLeave() {
    clearTimeout(leaveTimer);
    leaveTimer = 0;
    if (!ui?.leave.dataset.armed) return;
    delete ui.leave.dataset.armed;
    ui.leave.lastChild.textContent = 'Laisser le coffre';
  }
  /** Renoncer vaut une erreur : le premier appui l'explique, le second confirme. */
  function askLeave() {
    if (phase !== 'asking' || tooSoon()) return;
    if (ui.leave.dataset.armed) {
      left = true;
      phase = 'sent';
      sound('back');
      actions.answer(false, current.exercise.theme);
      return;
    }
    ui.leave.dataset.armed = '1';
    ui.leave.lastChild.textContent = 'Compte comme une erreur : laisser ?';
    sound('click');
    guard(GUARD_MS);
    leaveTimer = setTimeout(stopLeave, LEAVE_MS);
  }

  /** Suite : exercice suivant, coffre ouvert ou retour à la nage. main.js décide et rappelle show() ou hide(). */
  function advance() {
    if ((phase !== 'right' && phase !== 'wrong') || tooSoon()) return;
    if (covered()) return;
    clearTimeout(nextTimer);
    if (phase === 'wrong') sound('click');
    actions.next();
  }
  function autoNext() {
    // La pause est arrivée entre-temps : on attend son départ.
    if (covered()) { nextTimer = setTimeout(autoNext, 300); return; }
    advance();
  }

  /* ------------------------------ Résultat */

  function mark(node, name, label) {
    node.classList.add(name === 'check' ? 'is-right' : 'is-wrong');
    node.querySelector('.choice-plate__mark').replaceChildren(glyph(name, 22), el('span', { class: 'sr', text: label }));
  }

  function showRight() {
    const { index, total, exercise } = current;
    const text = afterRight(index, total);
    const open = verrous(current, index + 1);
    open.children[index].classList.add('is-new');
    ui.bolts.replaceWith(open);
    ui.box.classList.add('is-right');
    for (const [i, node] of ui.choices.entries()) if (i === exercise.answer) mark(node, 'check', ' Juste'); else node.classList.add('is-out');
    ui.page.append(el('p', { class: 'exo__stamp', 'aria-hidden': 'true', text: 'Juste\u00a0!' }));
    ui.box.querySelector('.exo__hint').textContent = text;
    // Caché mais toujours à sa place : la page ne bouge pas sous le doigt.
    ui.leave.style.visibility = 'hidden';
    announce(`Juste ! ${text}`);
    guard(GUARD_MS);
    nextTimer = setTimeout(autoNext, NEXT_MS);
  }

  function rightAnswer(exercise) {
    try { return answerText(exercise); } catch { return String(exercise.choices?.[exercise.answer] ?? exercise.answer); }
  }

  function showLesson(timeout) {
    const { exercise } = current;
    const { title, note } = LESSON[left ? 'left' : timeout ? 'timeout' : 'wrong'];
    const chosen = !timeout && !left && given !== null;
    const mine = chosen && (typeof given === 'number' ? exercise.choices[given] : `${given}${exercise.unit ? `\u00a0${exercise.unit}` : ''}`);
    const mistake = chosen && typeof given === 'number' && exercise.mistakes?.[given];
    const figure = figureOf(exercise);
    const lesson = el('div', { class: `paper exo__lesson ${figure ? 'has-figure' : ''}`, tabindex: '0', role: 'group', 'aria-label': 'Explication' },
      el('div', { class: 'exo__recall' }, el('p', {}, renderMath(exercise.statement)), figure),
      el('div', { class: 'exo__answer' }, el('dl', { class: `exo__verdict ${mine && [mine, rightAnswer(exercise)].some((text) => mathWidth(text) > SHORT_ANSWER) ? 'is-wide' : ''}` },
        el('div', { class: 'is-right' }, el('dt', {}, glyph('check', 20), 'Bonne réponse'), el('dd', {}, renderMath(rightAnswer(exercise)))),
        mine && el('div', { class: 'is-wrong' }, el('dt', {}, glyph('cross', 20), 'Ta réponse'), el('dd', {}, renderMath(mine), mistake && el('p', {}, renderMath(mistake))))),
      el('div', { class: 'exo__method' }, el('h3', { text: 'Pas à pas' }),
        el('ol', {}, (exercise.explanation ?? []).map((line) => el('li', {}, el('span', {}, renderMath(line))))))));
    // Rien ne dit qu'une page défile sur un téléphone : une languette le signale tant qu'il reste à lire.
    const more = el('button', { type: 'button', class: 'exo__more', tabindex: '-1', 'aria-hidden': 'true', on: {
      click: () => lesson.scrollBy({ top: lesson.clientHeight * 0.7, behavior: getSettings().reducedMotion ? 'auto' : 'smooth' })
    } }, glyph('down', 22));
    const checkMore = () => { more.hidden = lesson.scrollTop + lesson.clientHeight >= lesson.scrollHeight - 12; };
    lesson.addEventListener('scroll', checkMore, { passive: true });
    ui.checkMore = checkMore;
    ui.lesson = lesson;
    ui.field = null;
    const go = button('Continuer la plongée', { kind: 'brass', class: 'btn--big', sound: 'none', onClick: advance });
    ui.lid = lid(title, current);
    ui.box = el('section', { class: 'exo exo--lesson', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'exo-title' },
      ui.lid, el('div', { class: 'exo__body' }, lesson, more),
      el('footer', { class: 'exo__foot' }, el('p', { class: 'exo__hint', text: 'Ce coffre reste fermé. Lis tranquillement : l’air ne baisse plus.' }), go));
    ui.lid.append(el('p', { class: 'exo__cheer', text: note }));
    stage.replaceChildren(ui.box);
    announce(`${title}. Bonne réponse : ${mathToSpeech(rightAnswer(exercise))}.`);
    checkMore();
    guard(LESSON_GUARD_MS);
    focusHome();
  }

  /* ------------------------------ Clavier, focus, écran */

  function trapTab(event) {
    const nodes = focusables(root);
    if (!nodes.length) return;
    const at = nodes.indexOf(document.activeElement);
    const edge = event.shiftKey ? 0 : nodes.length - 1;
    if (at !== -1 && at !== edge) return;
    if (at === -1 && root.contains(document.activeElement) && !event.shiftKey) return;
    event.preventDefault();
    nodes[event.shiftKey ? nodes.length - 1 : 0].focus();
  }

  /** Sans rien valider tant que l'appui est tenu depuis le jeu (event.repeat) ou trop récent. */
  function onKey(event) {
    if (phase === 'closed' || covered() || event.ctrlKey || event.metaKey || event.altKey) return;
    const { key, code, target } = event;
    const typing = target === ui.field?.input;
    if (key === 'Escape' && typing) {
      event.preventDefault();
      event.stopPropagation();
      ui.page.focus({ preventScroll: true });
      return;
    }
    // Pause et muet restent à core/input.js ; tout le reste appartient au panneau.
    if (!typing && (key === 'Escape' || /^[pm]$/i.test(key))) return;
    event.stopPropagation();
    if (key === 'Tab') { trapTab(event); return; }
    const validates = key === 'Enter' || key === ' ';
    if (validates && (event.repeat || tooSoon())) { event.preventDefault(); return; }
    if (phase === 'right' && validates) { event.preventDefault(); advance(); return; }
    if (phase === 'wrong') {
      if (key === 'Enter' && target.tagName !== 'BUTTON') { event.preventDefault(); advance(); }
      return;
    }
    if (phase !== 'asking') return;
    if (typing) { if (key === 'Enter') { event.preventDefault(); ui.field.submit(); } return; }
    if (key.startsWith('Arrow')) { if (moveFocus(ui.box, key)) event.preventDefault(); return; }
    if (ui.field) {
      // Taper un chiffre sans avoir touché le champ l'y envoie quand même.
      if (/^[\d,.\-]$/.test(key) && !event.repeat) ui.field.input.focus();
      return;
    }
    const index = choiceOf(code, key);
    if (index === -1 || event.repeat) return;
    event.preventDefault();
    choose(index);
  }

  /** Le panneau occupe la partie visible de l'écran : le clavier du téléphone ne cache ni l'énoncé ni le champ. */
  const view = globalThis.visualViewport ?? null;
  function place() {
    if (phase === 'closed') return;
    const height = view?.height ?? innerHeight;
    root.style.setProperty('--view-top', `${Math.round(view?.offsetTop ?? 0)}px`);
    root.style.setProperty('--view-height', `${Math.round(height)}px`);
    root.classList.toggle('is-typing', innerHeight - height > 120);
    fit();
  }
  view?.addEventListener('resize', place, { signal });
  view?.addEventListener('scroll', place, { signal });
  window.addEventListener('resize', place, { signal });
  window.addEventListener('keydown', onKey, { signal, capture: true });
  // Un clic sur la page, le tampon ou le fond après « Juste ! » : on n'attend pas la suite automatique.
  root.addEventListener('click', () => { if (phase === 'right') advance(); }, { signal });
  document.fonts?.ready.then(fit);

  /** Au clavier, le champ est prêt à écrire ; au doigt, on lit d'abord l'énoncé en entier. */
  function focusHome() {
    const field = matchMedia('(pointer: fine)').matches ? ui.field?.input : null;
    (field ?? ui.lesson ?? ui.page).focus({ preventScroll: true });
  }

  return {
    get open() { return phase !== 'closed'; },

    show(question) {
      clearTimeout(nextTimer);
      stopLeave();
      current = question;
      given = null;
      left = false;
      shown = Infinity;
      gauge = -1;
      ui = null;
      live.textContent = '';
      phase = 'asking';
      root.hidden = false;
      root.classList.toggle('is-calm', Boolean(getSettings().reducedMotion));
      stage.replaceChildren(build());
      guard(GUARD_MS);
      place();
      focusHome();
    },

    /** Appelé à chaque image : n'écrit que si la valeur affichée change. */
    tick(remaining, limit) {
      // Au retour de la pause, plus rien n'a le focus.
      if (phase !== 'closed' && document.activeElement === document.body && !covered()) focusHome();
      if (phase !== 'asking' || !(limit > 0)) return;
      const seconds = Math.max(0, Math.ceil(remaining - 1e-6));
      const step = Math.round(Math.min(1, Math.max(0, remaining / limit)) * 400);
      if (step !== gauge) { gauge = step; ui.fill.style.transform = `scaleX(${step / 400})`; }
      if (seconds !== shown) {
        if (entersLastSeconds(shown, seconds)) announce(`Il reste ${seconds} secondes.`);
        shown = seconds;
        ui.time.textContent = secondsLeft(remaining);
        ui.box.classList.toggle('is-late', seconds <= LAST_SECONDS);
      }
    },

    reveal({ correct, timeout = false }) {
      if (phase !== 'asking' && phase !== 'sent') return;
      phase = correct ? 'right' : 'wrong';
      stopLeave();
      if (correct) showRight(); else showLesson(timeout);
    },

    hide() {
      if (phase === 'closed') return;
      phase = 'closed';
      clearTimeout(nextTimer);
      clearTimeout(leaveTimer);
      if (root.contains(document.activeElement)) document.activeElement.blur();
      stage.replaceChildren();
      live.textContent = '';
      root.hidden = true;
      root.classList.remove('is-typing');
      ui = current = null;
    },

    destroy() { this.hide(); abort.abort(); root.replaceChildren(); }
  };
}
