/**
 * Balisage math → DOM et texte lu à voix haute.
 * Reconnu : \frac{a}{b}, ^{n}, \sqrt{a}, \angle{ABC} (imbricables) et $x$ (variable en italique).
 * Un balisage mal formé s'affiche tel quel : une coquille dans un énoncé ne doit pas arrêter la partie.
 */
import { el, svg } from './dom.js';

/**
 * @typedef {{type:'text', value:string}
 *   | {type:'frac', num:MathNode[], den:MathNode[]}
 *   | {type:'sup'|'sqrt'|'angle'|'var', body:MathNode[]}} MathNode
 */

const COMMANDS = ['frac', 'sqrt', 'angle'];

/** Lit `source` ; lève une erreur au premier défaut. */
function read(source) {
  let at = 0;
  const fail = () => { throw new SyntaxError(`Balisage math, position ${at}`); };

  function group() {
    if (source[at] !== '{') fail();
    at += 1;
    const body = sequence('}');
    if (!body.length) fail();
    return body;
  }

  /** `end` : caractère attendu pour finir ('}' ou '$'), ou null au premier niveau. */
  function sequence(end) {
    const nodes = [];
    let text = '';
    const flush = () => { if (text) nodes.push({ type: 'text', value: text }); text = ''; };
    while (at < source.length) {
      const c = source[at];
      if (c === end) { at += 1; flush(); return nodes; }
      if (c === '\\') {
        const name = COMMANDS.find((command) => source.startsWith(`${command}{`, at + 1)) ?? fail();
        at += name.length + 1;
        flush();
        nodes.push(name === 'frac' ? { type: name, num: group(), den: group() } : { type: name, body: group() });
      } else if (c === '^') {
        at += 1;
        flush();
        nodes.push({ type: 'sup', body: group() });
      } else if (c === '$') {
        // Un « $ » dans une accolade ouvre une variable ; dans une variable, il la ferme (traité plus haut).
        at += 1;
        flush();
        const body = sequence('$');
        if (!body.length) fail();
        nodes.push({ type: 'var', body });
      } else if (end !== null && (c === '{' || c === '}')) fail();
      else { text += c; at += 1; }
    }
    if (end !== null) fail();
    flush();
    return nodes;
  }
  return sequence(null);
}

/** @returns {MathNode[]} ne lève jamais d'erreur */
export function parseMath(source) {
  const text = source === null || source === undefined ? '' : String(source);
  try { return read(text); } catch { return [{ type: 'text', value: text }]; }
}

/* ---------------------------------------------------------------- Texte lu */

const SIGNS = { '×': ' fois ', '÷': ' divisé par ', '−': ' moins ', '=': ' égale ', '≈': ' environ égal à ', '+': ' plus ', '≠': ' différent de ', '≤': ' inférieur ou égal à ', '≥': ' supérieur ou égal à ' };
const spoken = (text) => text.replace(/[×÷−=≈+≠≤≥]/g, (sign) => SIGNS[sign]);
const tidy = (text) => text.replace(/[ \u00a0]+/g, ' ').replace(/ ([,.)])/g, '$1').replace(/\( /g, '(').trim();
/** Un nombre ou un mot seul se lit sans borne ; une expression a besoin d'un « fin de… ». */
const simple = (text) => !/ /.test(text.replace(/^moins /, ''));

function speak(nodes) {
  let out = '';
  for (const node of nodes) {
    if (node.type === 'text') { out += spoken(node.value); continue; }
    if (node.type === 'frac') {
      const [num, den] = [tidy(speak(node.num)), tidy(speak(node.den))];
      out += simple(num) && simple(den) ? ` ${num} sur ${den} ` : ` fraction ${num}, sur ${den}, fin de fraction `;
      continue;
    }
    const body = tidy(speak(node.body));
    if (node.type === 'var') out += body;
    else if (node.type === 'sup') out += { 2: ' au carré ', 3: ' au cube ' }[body] ?? ` puissance ${body}${simple(body) ? '' : ','} `;
    else if (node.type === 'sqrt') out += ` racine de ${body}${simple(body) ? '' : ', fin de racine'} `;
    // « l'angle ABC » : le mot est souvent déjà dans la phrase.
    else out += `${/angles?[ \u00a0]$/i.test(out) ? '' : ' angle '}${[...body].join(' ')} `;
  }
  return out;
}

/** « \frac{3}{4} » → « 3 sur 4 » ; le texte sans balisage est rendu tel quel. */
export function mathToSpeech(source) {
  const nodes = parseMath(source);
  if (nodes.every((node) => node.type === 'text')) return nodes.map((node) => node.value).join('');
  return tidy(speak(nodes));
}

/** Largeur approximative à l'écran, en caractères : sert à choisir la disposition des réponses. */
export function mathWidth(source) {
  const measure = (nodes) => nodes.reduce((sum, node) => {
    if (node.type === 'text') return sum + node.value.length;
    if (node.type === 'frac') return sum + Math.max(measure(node.num), measure(node.den)) + 1;
    return sum + measure(node.body) + (node.type === 'sqrt' ? 1 : 0);
  }, 0);
  return measure(parseMath(source));
}

/* ---------------------------------------------------------------- DOM */

/** Trait étiré à la taille de son contenu, d'épaisseur constante. */
const stroke = (name, viewBox, d) => svg('svg', { class: name, viewBox, preserveAspectRatio: 'none', focusable: 'false' },
  svg('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));

/** Au-delà, un bloc sans espace peut quand même passer à la ligne. */
const RUN_MAX = 26;

const BUILD = {
  frac: ({ num, den }) => el('span', { class: 'm-frac' }, el('span', { class: 'm-frac__num' }, draw(num)), el('span', { class: 'm-frac__den' }, draw(den))),
  sqrt: ({ body }) => el('span', { class: 'm-sqrt' }, stroke('m-sqrt__sign', '0 0 10 20', 'M0.8 12.5 L3 11.4 L6 19 L10 0.8'), el('span', { class: 'm-sqrt__body' }, draw(body))),
  angle: ({ body }) => el('span', { class: 'm-angle' }, stroke('m-angle__hat', '0 0 20 6', 'M1 5.2 L10 1 L19 5.2'), el('span', {}, draw(body))),
  sup: ({ body }) => el('sup', { class: 'm-sup' }, draw(body)),
  var: ({ body }) => el('i', { class: 'm-var' }, draw(body))
};

/** Une unité ne quitte pas son nombre, une longueur sa valeur (« BC = 6 m »), un signe ce qui le suit, une ponctuation double son mot. */
export const glue = (text) => text
  .replace(/(\d) (?=(?:[mcdk]?m|[mck]?g|[mcd]?L|s|h|min|°C?|%|€|perles?|bars?)(?![\p{L}\d]))/gu, '$1\u00a0')
  .replace(/(?<![\p{L}\d])(\p{Lu}{1,3}) = (?=[\d−])/gu, '$1\u00a0=\u00a0')
  .replace(/([+−×÷=]) (?=\S|$)/g, '$1\u00a0')
  .replace(/ (?=[?!:;»])/g, '\u00a0').replace(/« /g, '«\u00a0');

/** Ce qui se touche sans espace reste sur la même ligne : « 2√3 », « (x² », « 5 cm ». */
function draw(nodes) {
  const out = [];
  let run = [];
  let width = 0;
  const flush = () => {
    if (run.length > 1 && width <= RUN_MAX) out.push(el('span', { class: 'm-run' }, run)); else out.push(...run);
    run = [];
    width = 0;
  };
  for (const node of nodes) {
    if (node.type !== 'text') { run.push(BUILD[node.type](node)); width += 3; continue; }
    for (const piece of glue(node.value).split(/( +)/)) {
      if (!piece) continue;
      if (piece[0] === ' ') { flush(); out.push(piece); } else { run.push(piece); width += piece.length; }
    }
  }
  flush();
  return out;
}

/**
 * Énoncé ou réponse prêt à insérer. Le dessin est caché aux lecteurs d'écran, qui reçoivent la phrase lue.
 * @returns {HTMLElement} un <span class="math">
 */
export function renderMath(source) {
  const nodes = parseMath(source);
  if (nodes.every((node) => node.type === 'text')) return el('span', { class: 'math', text: glue(nodes.map((node) => node.value).join('')) });
  return el('span', { class: 'math' },
    el('span', { 'aria-hidden': 'true' }, draw(nodes)), el('span', { class: 'sr', text: mathToSpeech(source) }));
}
