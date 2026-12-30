/** Bilan : une page de journal de bord dont les lignes s'inscrivent une à une, les exercices d'abord. */
import { COMBO, PX_PER_M } from '../../core/config.js';
import { ITEMS } from '../../data/items.js';
import { LEVELS } from '../../data/levels.js';
import { ACHIEVEMENTS } from '../../data/achievements.js';
import { THEMES } from '../../data/questions/index.js';
import { button, clock, el, glyph, gradeMark, icon, number, panel, pearls, sizeCanvas } from '../dom.js';

const HEADLINES = {
  banked: 'Butin à bord', drowned: 'À court d’air', killed: 'Remonté par le treuil', abandoned: 'Plongée abandonnée'
};
/** Durée totale d'inscription des objets, quel que soit leur nombre (s). */
const WRITE_TIME = 2.2;

/* ---------------------------------------------------------------- Exercices (logique pure) */

/**
 * Bilan par thème, dans l'ordre où ils sont apparus.
 * @param {{theme:string, correct:boolean}[]} answers
 */
export function tallyAnswers(answers, grade) {
  const themes = [];
  for (const { theme, correct } of answers) {
    let line = themes.find((t) => t.id === theme);
    if (!line) themes.push((line = { id: theme, name: THEMES[grade]?.find((t) => t.id === theme)?.name ?? theme, right: 0, total: 0 }));
    line.total += 1;
    if (correct) line.right += 1;
  }
  const missed = themes.filter((t) => t.right < t.total);
  // À revoir : la plus faible part de réussite, puis le plus d'erreurs.
  missed.sort((a, b) => a.right / a.total - b.right / b.total || (b.total - b.right) - (a.total - a.right));
  return { themes, right: themes.reduce((n, t) => n + t.right, 0), total: answers.length, review: missed[0] ?? null };
}

/** « 5 justes sur 7 ». */
export const scoreLine = (right, total) => `${right} juste${right > 1 ? 's' : ''} sur ${total}`;

export function encouragement({ right, total, review }) {
  if (!total) return 'Aucun coffre tenté. Ils s’ouvrent avec un peu de calcul, et ce sont eux qui ouvrent les lieux suivants.';
  if (right === total) return total === 1 ? 'Un exercice, un juste. Continue comme ça.' : 'Sans faute ! Un lieu plus profond te donnera du fil à retordre.';
  const again = `À revoir : ${review.name[0].toLowerCase()}${review.name.slice(1)}.`;
  if (right / total >= 0.6) return `Du solide. ${again}`;
  if (right > 0) return `Chaque erreur t’a montré une méthode. ${again}`;
  return `C’est en se trompant qu’on apprend, et tu as vu la méthode. ${again}`;
}

/** Un conseil tiré de ce qui vient de se passer, pas une phrase au hasard. */
function advice({ result, progression, level }) {
  const { tally, outcome, items } = result;
  const weight = items.reduce((sum, item) => sum + item.weight, 0);
  const { capacity } = progression.stats();
  const { upgrades } = progression.save;
  if (outcome === 'banked') {
    if (!items.length) return 'Filet vide : les palourdes grandes ouvertes se vident sans risque, tant qu’elles ne tremblent pas.';
    return null;
  }
  if (outcome === 'drowned') {
    if (tally.hits > 0) return 'Chaque coup reçu vide une partie de la bouteille. Garde tes distances, ou passe d’un élan.';
    if (weight > capacity * 0.6 && tally.ballast === 0) return 'Un filet plein ralentit la remontée d’un tiers. Larguer un objet bon marché aurait sauvé tous les autres.';
    if (tally.airPockets === 0 && level.airPockets?.length) return 'Ce lieu cache des poches d’air. Repères-en une à l’aller, elle paiera le retour.';
    if (upgrades.oxygen < level.recommended.oxygen) return `Une bouteille de niveau ${level.recommended.oxygen} est conseillée ici.`;
    return 'Remonte quand l’aiguille passe la moitié : le retour coûte plus d’air que l’aller. Tu peux respirer en surface et replonger sans perdre ton filet.';
  }
  if (outcome === 'killed') {
    if (tally.dashes < 3) return 'L’élan rend intouchable un court instant. Garde-le pour traverser le danger, pas pour le fuir.';
    if (tally.stuns === 0) return 'L’outil étourdit les prédateurs pendant quelques secondes. Il se recharge : sers-t’en tôt.';
    return 'Une meilleure combinaison ajoute des cœurs et calme la pression.';
  }
  return 'Seul le butin ramené au bateau compte, même un petit filet.';
}

/** Petite vignette du biome qui vient de s'ouvrir. */
function biomeCard(sprites, id) {
  const canvas = el('canvas', { class: 'news__card', 'aria-hidden': 'true' });
  try { sprites.drawBiomeCard(sizeCanvas(canvas, 56, 40), id, 56, 40); } catch { /* vignette vide */ }
  return canvas;
}

export function summaryScreen({ params, progression, sprites, actions, go, calm, after, sound, signal }) {
  const { result, applied } = params;
  const { training } = result;
  const level = LEVELS.find((l) => l.id === result.levelId);
  const won = result.outcome === 'banked';
  const pending = [];
  /** Étape d'inscription : cachée jusqu'à son tour, mais déjà présente pour les lecteurs d'écran. */
  const step = (node, wait, noise) => { node.classList.add('step'); pending.push({ node, wait, noise }); return node; };

  const pace = Math.min(0.2, WRITE_TIME / Math.max(1, result.items.length));
  const fresh = new Set(applied.newItems);
  // delete() ne réussit qu'une fois : l'étiquette ne va qu'au premier exemplaire.
  const lines = result.items.map((item) => step(el('li', {},
    icon(sprites, item.itemId, 26),
    el('span', { class: 'entry__name', text: ITEMS[item.itemId]?.name ?? 'Objet' }),
    fresh.delete(item.itemId) && el('span', { class: 'entry__new', text: 'nouveau' }),
    el('span', { class: 'entry__gain', text: won && !training ? `+${number(item.gain)}` : number(item.gain) })), pace, 'hover'));

  const sum = (label, value, kind = '') => step(el('div', { class: kind }, el('dt', { text: label }), el('dd', { text: value })), 0.16, 'hover');
  const totals = el('dl', { class: 'totals' },
    !training && won && sum('Perles gagnées', `+${number(applied.gold)}`, 'is-pearls'),
    !training && won && sum('Butin et combos', number(result.lootScore)),
    !training && won && sum('Profondeur', `+${number(result.depthScore)}`),
    !training && won && sum('Score', number(result.score), 'is-total'),
    !training && !won && result.items.length > 0 && sum('Filet perdu', pearls(result.items.reduce((n, i) => n + i.gain, 0)), 'is-total'));

  const stamp = training
    ? step(el('p', { class: 'stamp stamp--training', text: 'Entraînement' }), 0.3, 'click')
    : step(el('p', { class: `stamp ${won ? 'stamp--ok' : 'stamp--lost'}`, 'aria-hidden': 'true', text: won ? 'Déposé' : 'Perdu' }), 0.3, 'click');

  const marks = tallyAnswers(result.answers ?? [], result.grade);
  const exam = step(el('section', { class: 'exam', 'aria-label': 'Exercices' },
    el('h3', {}, marks.total ? `Exercices : ${scoreLine(marks.right, marks.total)}` : 'Aucun exercice', el('span', { class: 'exam__grade' }, gradeMark(result.grade))),
    marks.total > 0 && el('ul', {}, marks.themes.map(({ name, right, total }) => el('li', { class: right === total ? 'is-right' : 'is-missed' },
      glyph(right === total ? 'check' : 'cross', 18), el('span', { text: name }), el('strong', { text: `${right}/${total}` })))),
    el('p', { class: 'exam__note', text: encouragement(marks) })), 0.4, 'hover');

  const news = [];
  if (applied.newRecord) news.push(el('li', { class: 'news news--record' }, icon(sprites, 'trophy', 30), el('span', { text: 'Nouveau record' })));
  for (const id of applied.newStars) {
    news.push(el('li', { class: 'news' }, icon(sprites, 'star', 30), el('span', { text: level.stars.find((s) => s.id === id).label })));
  }
  for (const id of applied.unlocked) {
    news.push(el('li', { class: 'news' }, biomeCard(sprites, id), el('span', { text: `Nouveau lieu ouvert : ${LEVELS.find((l) => l.id === id).name}` })));
  }
  for (const id of applied.achievements) {
    news.push(el('li', { class: 'news' }, icon(sprites, 'trophy', 30), el('span', { text: `Succès : ${ACHIEVEMENTS.find((a) => a.id === id)?.name ?? ''}` })));
  }
  for (const line of news) step(line, 0.22, 'hover');

  // L'envoi au classement se termine après l'ouverture du bilan : la ligne se remplit à ce moment-là.
  const RANKED = {
    online: 'Score inscrit au classement mondial',
    guest: 'Score gardé sur cet appareil. Connecte-toi au Maths Hub pour le classement mondial',
    offline: 'Classement mondial injoignable : score gardé sur cet appareil'
  };
  const rankLine = el('button', { type: 'button', class: 'rankline', hidden: true, on: { click: () => go('codex', { tab: 'ranking' }) } });
  params.ranked?.then((state) => {
    if (signal.aborted || !RANKED[state]) return;
    rankLine.textContent = RANKED[state];
    rankLine.hidden = false;
  });

  const tip = training ? 'Plongée d’entraînement : ni perles, ni score, ni étoiles. Ton filet et tes records n’ont pas bougé.' : advice({ result, progression, level });
  const list = result.items.length > 0
    ? el('ul', { class: 'entries', tabindex: result.items.length > 8 ? '0' : null, 'aria-label': 'Objets' }, lines)
    : el('p', { class: 'entries entries--none', text: 'Rien dans le filet.' });
  const again = button('Replonger', { kind: 'brass', class: 'btn--big', sound: 'none', onClick: () => actions.startDive(level.id, { training }) });

  const node = el('div', {}, panel({ title: training ? 'Fin de l’entraînement' : HEADLINES[result.outcome], className: `panel--wide panel--summary ${won || training ? '' : 'is-lost'}`,
    foot: [
      button('Biomes', { onClick: () => go('levels', { level: applied.unlocked[0] ?? level.id }) }),
      button('Boutique', { onClick: () => go('shop') }), again] },
    el('div', { class: 'paper logpage' },
      el('div', { class: 'logpage__main' },
        el('p', { class: 'logpage__where', text: [level.name, `${number(result.maxDepth / PX_PER_M)}\u00a0m`, clock(result.time), result.bestCombo > 1 && `combo ×${Math.min(COMBO.max, result.bestCombo)}`].filter(Boolean).join(', ') }),
        list, exam),
      el('div', { class: 'logpage__side' }, totals, stamp, rankLine,
        news.length > 0 && el('ul', { class: 'newslist', 'aria-label': 'Nouveautés' }, news),
        tip && el('p', { class: 'tip', text: tip })))));

  /** Sur petit écran, la page finit sur le score plutôt que sur sa dernière ligne. */
  function showTotal() {
    // Les exercices d'abord, le score juste en dessous.
    if (exam && result.answers?.length) exam.scrollIntoView({ block: 'start' });
    else totals.querySelector('.is-total')?.scrollIntoView({ block: 'center' });
  }
  function finish() {
    if (!pending.length) return;
    for (const { node: line } of pending.splice(0)) line.classList.add('is-in');
    showTotal();
  }
  function write() {
    const next = pending.shift();
    if (!next) { showTotal(); return; }
    next.node.classList.add('is-in');
    if (next.noise) sound(next.noise);
    next.node.scrollIntoView({ block: 'nearest' });
    after(next.wait, write);
  }
  // Un clic ou une touche affiche tout de suite la page entière.
  node.addEventListener('pointerdown', finish);
  node.addEventListener('keydown', finish);

  return { node, parent: 'levels', focus: again, mounted() { if (calm()) finish(); else after(0.35, write); } };
}
