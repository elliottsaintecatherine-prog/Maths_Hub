/** Choix de la classe et du biome : une planche d'école, cinq cases de bande dessinée et une fiche de carte marine. */
import { PX_PER_M, challengeRules } from '../../core/config.js';
import { M_BIOME, M_GRADE } from '../../core/currency.js';
import { LEVELS } from '../../data/levels.js';
import { GRADES, THEMES } from '../../data/questions/index.js';
import { UPGRADES } from '../../data/upgrades.js';
import { button, el, glyph, gradeMark, icon, number, panel, pearls, plural, purse, setBlocked, sizeCanvas, stars, times } from '../dom.js';

const metres = (level) => Math.round(level.world.depth / PX_PER_M);
const nameOf = (id) => LEVELS.find((l) => l.id === id).name;
/** Difficulté δ du biome, de 1 à 5. */
const deltaOf = (level) => LEVELS.indexOf(level) + 1;
/** « 3 exercices de 48 s ». */
export const chestRule = (delta) => {
  const { total, limit } = challengeRules(delta);
  return `${plural(total, 'exercice')} de ${limit}\u00a0s`;
};
/** « Nombres entiers et décimaux, fractions simples et angles. » */
/** Ce qu'il reste à faire pour ouvrir un lieu : « Dépose encore 120 perles et réussis encore 2 exercices dans… ». */
export function unlockHint(place, pearlsLeft, rightLeft) {
  const steps = [pearlsLeft > 0 && `dépose encore ${pearls(pearlsLeft)}`, rightLeft > 0 && `réussis encore ${plural(rightLeft, 'exercice')}`].filter(Boolean).join(' et ');
  return `${steps[0].toUpperCase()}${steps.slice(1)} dans «\u00a0${place}\u00a0».`;
}

export const themeList = (grade) => {
  const names = THEMES[grade].map(({ name }, i) => (i ? name[0].toLowerCase() + name.slice(1) : name));
  return `${names.slice(0, -1).join(', ')} et ${names.at(-1)}.`;
};

export function levelsScreen({ progression, sprites, actions, params, memory, sound, go, back, cleanup }) {
  const { save } = progression;
  const furthest = LEVELS.filter((l) => progression.isUnlocked(l.id)).at(-1).id;
  let training = memory.training === true;
  const usable = (id) => training || progression.isUnlocked(id);
  let selected = params.level ?? memory.level ?? furthest;

  const sheet = el('div', { class: 'paper sheet', 'aria-live': 'polite' });
  /** Toujours visible : au bas de la page sur téléphone, à côté de la fiche ailleurs. */
  const launcher = el('div', { class: 'launch' });

  function launch(id) {
    if (!usable(id)) { sound('deny'); return; }
    memory.level = id;
    actions.startDive(id, { training });
  }

  const strips = LEVELS.map((level) => {
    const locked = !progression.isUnlocked(level.id);
    const { have, need, right, rightNeed } = progression.unlockProgress(level.id);
    const canvas = el('canvas', { class: 'strip__art', 'aria-hidden': 'true' });
    const earned = save.levels[level.id].stars.length;
    const node = el('button', {
      type: 'button', class: 'strip', role: 'radio', 'aria-checked': 'false', dataset: { sound: 'none', id: level.id }
    },
      canvas,
      locked && el('span', { class: 'strip__lock' }, icon(sprites, 'lock', 40),
        el('span', { class: 'meter' }, bar(need + rightNeed > 0 ? (have / need + (rightNeed ? right / rightNeed : 1)) / 2 : 1)),
        el('span', { class: 'strip__count' }, `${number(have)} / ${number(need)}`, rightNeed > 0 && el('span', { text: `${right} / ${rightNeed} justes` }))),
      el('span', { class: 'strip__plank' }, el('span', { class: 'strip__name', text: level.name }),
        el('span', { class: 'strip__foot' }, !locked && stars(sprites, earned, 3, 20), difficulty(deltaOf(level)))));
    node.addEventListener('click', (event) => {
      // Entrée sur la case déjà choisie : on plonge. À la souris, le bouton de la fiche s'en charge.
      if (event.detail === 0 && selected === level.id) launch(level.id);
      else { select(level.id); sound('click'); }
    });
    node.addEventListener('focus', () => select(level.id));
    /** L'entraînement ouvre toutes les cases sans rien débloquer. */
    function refresh() {
      const shut = !usable(level.id);
      node.classList.toggle('strip--locked', shut);
      node.setAttribute('aria-label', `${level.name}, difficulté ${deltaOf(level)} sur 5, ${shut ? `verrouillé, ${number(have)} perles sur ${number(need)}, ${right} exercices justes sur ${rightNeed}` : `${plural(earned, 'étoile')} sur 3`}`);
    }
    return { level, node, canvas, refresh };
  });

  /** Autant de verrous que d'exercices par coffre. */
  function difficulty(delta) {
    return el('span', { class: 'locks', 'aria-hidden': 'true' }, Array.from({ length: 5 }, (_, i) => el('span', { class: i < delta ? 'is-in' : '' })));
  }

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
    const open = usable(level.id);
    const { have, need, right, rightNeed } = progression.unlockProgress(level.id);
    const delta = deltaOf(level);
    const mine = save.levels[level.id];
    const dive = button(training ? 'S’entraîner' : 'Plonger', { kind: 'brass', class: 'btn--big', sound: 'none', onClick: () => launch(level.id) });
    setBlocked(dive, !open);
    sheet.replaceChildren(
      el('div', { class: 'sheet__about' },
        el('h3', { class: 'sheet__name', text: level.name }),
        el('p', { class: 'sheet__tagline', text: level.tagline }),
        el('dl', { class: 'facts' },
          el('dt', { text: 'Coffres' }), el('dd', { text: `${chestRule(delta)}${delta > 1 ? ' à la suite' : ''}` }),
          el('dt', { text: 'Perles' }), el('dd', { text: training ? 'aucune en entraînement' : `${times(M_BIOME[delta - 1])} dans ce lieu` }),
          el('dt', { text: 'Fond' }), el('dd', { text: `${metres(level)}\u00a0m` }),
          el('dt', { text: 'Conseillé' }), el('dd', { class: 'advices' }, advice(level)),
          mine.best > 0 && [el('dt', { text: 'Ton record' }), el('dd', { text: number(mine.best) })])),
      training ? el('p', { text: 'En entraînement, les étoiles ne comptent pas : tu peux ne penser qu’aux exercices. Une erreur montre la méthode, comme en plongée.' }) : el('ul', { class: 'goals', 'aria-label': 'Étoiles à gagner' }, level.stars.map((star) => {
        const done = mine.stars.includes(star.id);
        return el('li', { class: done ? 'is-done' : '' }, icon(sprites, done ? 'star' : 'star_empty', 24),
          el('span', { text: star.label }), done && el('span', { class: 'sr', text: ' (gagnée)' }));
      })));
    launcher.replaceChildren(...[
      // Sur téléphone, la fiche est plus bas : l'essentiel se lit ici.
      open && el('p', { class: 'launch__rule', 'aria-hidden': 'true', text: `${level.name} : ${chestRule(delta)} par coffre${training ? '' : `, perles ${times(M_BIOME[delta - 1])}`}` }),
      !open && el('p', { text: unlockHint(nameOf(level.unlock.level), need - have, rightNeed - right) }),
      dive].filter(Boolean));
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

  /* La classe décide du contenu ; elle se choisit avant le lieu. */
  const themes = el('p', { class: 'school__themes', 'aria-live': 'polite' });
  const grades = GRADES.map((grade) => {
    const node = el('button', { type: 'button', class: 'grade-plate', role: 'radio', on: { click: () => pickGrade(grade) } },
      gradeMark(grade), el('span', { class: 'grade-plate__pearls' }, el('span', { class: 'grade-plate__word', text: 'coffres ' }), times(M_GRADE[grade])));
    return { grade, node };
  });
  function refreshGrade() {
    for (const { grade, node } of grades) {
      node.setAttribute('aria-checked', String(grade === progression.save.grade));
      node.tabIndex = grade === progression.save.grade ? 0 : -1;
    }
    themes.replaceChildren(el('strong', { text: 'Au programme : ' }), themeList(progression.save.grade));
  }
  function pickGrade(grade) {
    progression.setGrade(grade);
    refreshGrade();
  }
  const schoolGroup = el('div', { class: 'school__grades', role: 'radiogroup', 'aria-label': 'Ta classe' }, grades.map((g) => g.node));
  schoolGroup.addEventListener('keydown', (event) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key] ?? 0;
    if (!move) return;
    event.preventDefault();
    event.stopPropagation();
    const next = grades[grades.findIndex((g) => g.grade === progression.save.grade) + move];
    if (!next) return;
    pickGrade(next.grade);
    next.node.focus();
  });

  const trainer = el('button', { type: 'button', class: 'switch school__training', role: 'switch' },
    el('span', { class: 'switch__text' }, el('span', { text: 'Entraînement' }),
      el('small', { text: 'Tous les lieux ouverts. Ni perles, ni score, ni étoiles en jeu.' })),
    el('span', { class: 'switch__state', 'aria-hidden': 'true' }), el('span', { class: 'switch__lever', 'aria-hidden': 'true' }));
  trainer.addEventListener('click', () => { training = memory.training = !training; refreshTraining(); });
  function refreshTraining() {
    trainer.setAttribute('aria-checked', String(training));
    trainer.querySelector('.switch__state').textContent = training ? 'oui' : 'non';
    for (const strip of strips) strip.refresh();
    if (sheet.childElementCount) renderSheet();
  }
  const school = el('div', { class: 'paper school' },
    el('div', { class: 'school__class' }, el('h3', { text: 'Ta classe' }), el('span', { class: 'school__legend', 'aria-hidden': 'true', text: 'perles' }), schoolGroup), themes, trainer);
  refreshGrade();
  refreshTraining();

  const { node: money } = purse(sprites, progression.balance);
  const node = el('div', {}, panel({
    title: 'Où plonger ?', onBack: back, className: 'panel--wide',
    aside: el('div', { class: 'panel__aside' }, button('Boutique', { class: 'btn--shop', onClick: () => go('shop') }), money)
  }, school, group, sheet, launcher));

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
