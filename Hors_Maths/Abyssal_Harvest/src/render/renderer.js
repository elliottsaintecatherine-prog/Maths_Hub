/**
 * Rendu d'une plongée : ordre des couches, caméra, réactions aux événements du bus.
 * Lit `dive`, ne le modifie jamais. Tout ce qui est fixe est cuit au chargement du niveau.
 */
import { ITEMS } from '../data/items.js';
import { VIEW, LOOP, O2_LOW, PX_PER_M } from '../core/config.js';
import { EVENTS } from '../core/eventBus.js';
import { BIOMES, CONTRAST, FONTS, GRAIN, INK, LINE, LOOT, MOTION, OPACITY, PROPS, UI } from './theme.js';
import { TAU, clamp, disc, flat, hash, lerp, P, put, setLine } from './draw/shapes.js';
import { createBackdrop, swell } from './draw/backdrop.js';
import { createTerrain } from './draw/terrain.js';
import { bakeDecor, bakeKelp, bakeSign, decorInfo, packKelp, KELP_STEP } from './draw/decor.js';
import { createPose, drawDiver, drawDiverBurst } from './draw/diver.js';
import { bakeFinish, bakeGasp, createTags } from './draw/juice.js';
import { createClearance } from './draw/clearance.js';
import { createPace } from './draw/pace.js';
import { createTitle } from './draw/title.js';
import { createLighting } from './lighting.js';
import { createParticles, KIND } from './particles.js';

const SIGN_FONT = `700 17px ${FONTS.body}`;
const SIGN_FADE = 0.18;
/** Image figée plus longtemps qu'un arrêt sur image : c'est une pause. */
const PAUSED_AFTER = 0.2;
const SHAKE_TIME = 0.25;
const SHAKE_MAX = 6;
const CAUSTIC_DASH = [16, 22, 7, 30, 24, 18];
const THREAD_DASH = [3, 9];
const SOLID = [];
const KEYS = {
  azerty: { move: 'ZQSD', dash: 'Espace', act: 'E', drop: 'X' },
  qwerty: { move: 'WASD', dash: 'Espace', act: 'E', drop: 'X' },
  touch: { move: 'le doigt', dash: 'Élan', act: 'Outil', drop: 'Lest' }
};
const NBSP = '\u00a0';
const money = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, NBSP);

/** Trouvailles annoncées en grand quand on les ramasse. */
const FIND_CALL = { epic: 'TRÈS RARE !', legendary: 'LÉGENDAIRE !', ultra: 'ULTRA-RARE !!!' };

export function createRenderer({ canvas, assets, sprites, bus, getSettings }) {
  const g = canvas.getContext('2d', { alpha: false });
  const view = { w: 1280, h: VIEW.height };
  let scale = 1;

  const backdrop = createBackdrop();
  const terrain = createTerrain();
  const lighting = createLighting();
  const particles = createParticles(420);
  const tags = createTags();
  const title = createTitle({ sprites, assets });
  const pose = createPose();
  const env = { t: 0, biome: 'lagon', calm: false };

  let level = null;
  let finish = null, gaspBlue = null, gaspRed = null;
  /** @type {{img:object, x:number, y:number, flip:number, sway:number, tilt:number, seed:number, hw:number, h:number, light:number[]|null, scale:number, front:boolean}[]} */
  let decor = [];
  let kelpParts = null, kelpDim = null;
  const signs = new Map();
  /** Opacité courante des ardoises en vue. */
  const signFade = new Map();
  const clearance = createClearance(canvas);
  const pace = createPace();
  let measuredW = 0, still = 0;
  let clock = 0;               // temps du monde dessiné ; figé en pause et pendant un arrêt sur image
  let lastDive = null;
  let shake = 0, shakeForce = 0, flash = 0, flashTone = UI.danger, burst = 0;
  let breath = 0, sway = 0;
  let camX = 0, camY = 0;

  const blast = { x: 0, y: 0, r: 0, t: 0 };

  const calm = () => Boolean(getSettings()?.reducedMotion);

  /* ---------------------------------------------------------------- Réactions */

  const jolt = (force) => { if (!calm()) { shake = SHAKE_TIME; shakeForce = Math.min(SHAKE_MAX, Math.max(force, shakeForce * (shake / SHAKE_TIME))); } };
  const flare = (tone, amount) => { if (!calm()) { flash = amount; flashTone = tone; } };

  const off = [
    bus.on(EVENTS.PICKUP, ({ x, y, itemId, rarity, gain, combo }) => {
      const c = LOOT[rarity] ?? LOOT.white;
      const rare = rarity === 'mythic' || rarity === 'relic' || rarity === 'black' || rarity === 'gold' || rarity in FIND_CALL;
      particles.burst(KIND.spark, x, y, rare ? 12 : 7, rare ? 190 : 130, rare ? 9 : 7, 0.55, c.light);
      particles.burst(KIND.bubble, x, y, 4, 60, 3.4, 0.7);
      tags.add(`+${money(gain)}`, x, y - 34, combo > 1 || rare ? 'gold' : 'gain', rarity === 'mythic' || rarity === 'relic');
      if (rarity in FIND_CALL) {
        tags.add(FIND_CALL[rarity], x, y - 66, 'gold', true);
        tags.add(ITEMS[itemId].name.toUpperCase(), x, y - 96, 'gain');
        if (rarity !== 'epic') { flare(LOOT[rarity].light, OPACITY.hurtFlash); particles.burst(KIND.shard, x, y, 26, 300, 6, 0.9, LOOT[rarity].base); }
      }
    }),
    bus.on(EVENTS.COMBO, ({ x, y, combo, previous }) => {
      if (combo > previous) tags.add(`COMBO ×${combo}`, x, y - 62, 'combo', combo >= 4);
    }),
    bus.on(EVENTS.NEAR_MISS, ({ x, y }) => {
      tags.add('ESQUIVE !', x, y - 44, 'dodge');
      particles.burst(KIND.dash, x, y, 8, 260, 3, 0.35, PROPS.bubble.light);
    }),
    bus.on(EVENTS.NET_FULL, ({ x, y }) => tags.add('FILET PLEIN', x, y - 44, 'warn')),
    bus.on(EVENTS.BALLAST, ({ x, y }) => { tags.add('LEST LARGUÉ', x, y + 44, 'gain'); particles.burst(KIND.bubble, x, y, 9, 90, 4, 0.8); }),
    bus.on(EVENTS.CHALLENGE_END, ({ x, y, success }) => { if (!success) tags.add('COFFRE BLOQUÉ', x, y - 70, 'warn'); }),
    bus.on(EVENTS.HURT, ({ x, y, air }) => {
      if (air >= 0.5) tags.add(`−${Math.round(air)} S D’AIR`, x, y - 48, 'warn');
      jolt(SHAKE_MAX); flare(UI.danger, OPACITY.hurtFlash); burst = 0.22;
      particles.burst(KIND.shard, x, y, 9, 240, 6, 0.5, UI.hp);
      // L'air perdu s'échappe : d'autant plus de bulles que la fuite est forte.
      particles.burst(KIND.bubble, x, y, clamp(10 + Math.round(air * 2), 10, 30), 180, 6, 1.1);
    }),
    bus.on(EVENTS.DASH, ({ x, y, dx, dy }) => {
      const a = Math.atan2(-dy, -dx);
      particles.burst(KIND.dash, x, y, 7, 300, 4, 0.32, PROPS.bubble.light, a, 0.7);
      particles.burst(KIND.bubble, x - dx * 26, y - dy * 26, 9, 170, 5, 0.7, undefined, a, 0.9);
    }),
    bus.on(EVENTS.WALL, ({ x, y, speed }) => particles.burst(KIND.sand, x, y, clamp(Math.round(speed / 45), 4, 11), 90, 3.4, 0.6, BIOMES[env.biome].rockLight)),
    bus.on(EVENTS.AIR, ({ x, y }) => { tags.add('AIR', x, y - 40, 'dodge'); particles.burst(KIND.bubble, x, y, 10, 70, 5, 0.9); }),
    bus.on(EVENTS.CLAM_SHUT, ({ x, y, caught }) => {
      particles.burst(KIND.sand, x, y, caught ? 14 : 8, 110, 3.4, 0.6, BIOMES[env.biome].rockLight);
      if (caught) jolt(4);
    }),
    bus.on(EVENTS.CHEST_OPEN, ({ x, y, golden }) => {
      particles.burst(KIND.spark, x, y - 30, golden ? 22 : 14, 230, 9, 0.75, LOOT.gold.light, -Math.PI / 2, 2.4);
      particles.burst(KIND.shard, x, y - 20, 7, 160, 5, 0.6, PROPS.chest.base, -Math.PI / 2, 2.6);
      jolt(3);
    }),
    bus.on(EVENTS.RELIC, ({ x, y }) => {
      tags.add('RELIQUE !', x, y - 70, 'gold', true);
      particles.burst(KIND.spark, x, y, 24, 260, 11, 0.9, LOOT.relic.light);
      flare(LOOT.relic.light, 0.18);
    }),
    bus.on(EVENTS.MINE_EXPLODE, ({ x, y, r }) => {
      jolt(SHAKE_MAX); flare(LOOT.white.light, 0.24);
      blast.x = x; blast.y = y; blast.r = r; blast.t = 0.42;
      particles.burst(KIND.shard, x, y, 18, 420, 9, 0.7, PROPS.mine.base);
      particles.burst(KIND.ember, x, y, 14, 300, 5, 0.7);
      particles.burst(KIND.ink, x, y, 12, 150, 15, 0.9, PROPS.mine.shade);
      particles.burst(KIND.bubble, x, y, 16, 260, 7, 1.1);
    }),
    bus.on(EVENTS.VENT, ({ x, y, phase }) => {
      if (phase === 'warn') particles.burst(KIND.ember, x, y - 6, 6, 90, 3.6, 0.8, undefined, -Math.PI / 2, 1.2);
      if (phase === 'active') particles.burst(KIND.bubble, x, y - 10, 12, 260, 6, 0.8, undefined, -Math.PI / 2, 0.9);
    }),
    bus.on(EVENTS.CREATURE_STUN, ({ x, y }) => particles.burst(KIND.spark, x, y, 9, 180, 8, 0.5, LOOT.gold.light)),
    bus.on(EVENTS.CREATURE_ALERT, ({ kind }) => { if (kind === 'leviathan') jolt(3); }),
    bus.on(EVENTS.GEAR_FIRE, ({ x, y, dx, dy, gear }) => {
      particles.burst(KIND.bubble, x + dx * 24, y + dy * 24, gear === 'harpoon' ? 10 : 5, 240, 4.4, 0.5, undefined, Math.atan2(dy, dx), 1.4);
      if (gear === 'harpoon') jolt(2);
    }),
    bus.on(EVENTS.DEPOSIT, ({ x, y, value, count }) => {
      if (!count) return;
      tags.add(`+${money(value)}`, x, y - 70, 'gold', true);
      particles.burst(KIND.spark, x, y - 30, 26, 300, 10, 1, LOOT.gold.light, -Math.PI / 2, 2.2);
    }),
    bus.on(EVENTS.WORLD_EVENT, ({ x, y, kind }) => {
      const text = { goldfish: 'BANC DORÉ', updraft: 'COURANT ASCENDANT', goldenChest: 'COFFRE DORÉ' }[kind];
      if (text) tags.add(text, x, y - 60, 'gold');
    }),
    bus.on(EVENTS.DIVE_START, () => { resetEffects(); clearance.invalidate(); }),
    bus.on(EVENTS.SETTINGS, () => signs.clear())
  ];

  function resetEffects() {
    particles.clear(); tags.clear();
    shake = shakeForce = flash = burst = blast.t = 0;
    breath = 0.8; sway = 0;
  }

  // Premier doigt posé sur l'écran : les ardoises passent aux noms des boutons tactiles.
  let touch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  function onPointer(event) {
    if (event.pointerType !== 'touch') return;
    window.removeEventListener('pointerdown', onPointer, true);
    if (!touch) { touch = true; signs.clear(); }
  }
  if (!touch) window.addEventListener('pointerdown', onPointer, true);

  // Une police arrivée après coup : les ardoises déjà cuites sont refaites.
  let alive = true;
  document.fonts?.load?.(SIGN_FONT, 'é').then(() => { if (alive) signs.clear(); }, () => {});
  document.fonts?.load?.(`400 24px ${FONTS.title}`, 'É').catch(() => {});

  /* ---------------------------------------------------------------- Taille et niveau */

  /** Taille réelle de l'écran ; la densité ne repart à neuf que si la largeur a changé (la barre d'adresse mobile, non). */
  function resize() {
    const cssW = canvas.clientWidth || window.innerWidth;
    if (Math.abs(cssW - measuredW) > 2) pace.restart(performance.now()); else pace.rest(performance.now());
    measuredW = cssW;
    clearance.invalidate();
    applySize();
  }

  const screenDpr = () => clamp(window.devicePixelRatio || 1, 1, VIEW.maxDpr);

  function applySize() {
    const cssW = Math.max(1, canvas.clientWidth || window.innerWidth), cssH = Math.max(1, canvas.clientHeight || window.innerHeight);
    const dpr = pace.dpr(screenDpr());
    const ratio = cssW / cssH;
    view.w = clamp((cssH < VIEW.shortScreen ? VIEW.shortHeight : VIEW.height) * ratio, VIEW.minWidth, VIEW.maxWidth);
    view.h = view.w / ratio;
    const pw = Math.round(cssW * dpr), ph = Math.round(cssH * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    scale = canvas.width / view.w;
    sprites.setResolution(scale);
    backdrop.setResolution(scale);
    terrain.setResolution(scale);
    lighting.resize(view.w, view.h, scale);
    title.resize(view.w, view.h, scale);
    finish = bakeFinish(canvas.width, canvas.height, GRAIN.opacity, GRAIN.scale * scale);
    gaspBlue = bakeGasp(view.w, view.h, INK.sea);
    gaspRed = bakeGasp(view.w, view.h, UI.danger);
    signs.clear();
    if (level) bakeLevel();
  }

  /** Mesure du rythme, au tout début de l'image : la toile redimensionnée est repeinte aussitôt, donc sans clignoter. */
  function keepPace(frozen) {
    if (pace.tick(performance.now(), frozen, screenDpr())) applySize();
  }

  function setLevel(next) {
    pace.rest(performance.now());
    signFade.clear();
    clearance.invalidate();
    level = next;
    env.biome = next.id;
    backdrop.setLevel(next);
    terrain.setLevel(next);
    lighting.setLevel(next);
    signs.clear();
    bakeLevel();
    resetEffects();
    lastDive = null;
    const [sx, sy] = next.spawn;
    terrain.warm(sx - view.w / 2 - 200, -200, view.w + 400, sy + view.h);
  }

  function bakeLevel() {
    sprites.warm(level);
    const res = clamp(scale, 0.6, 2.5);
    const images = new Map();
    decor = level.decor.map((d, i) => {
      const s = Math.max(0.4, Math.round(d.scale * 5) / 5), key = `${d.kind}:${s}`;
      let img = images.get(key);
      if (!img) images.set(key, (img = bakeDecor(d.kind, level.id, s, res)));
      const info = decorInfo(d.kind);
      return {
        img, x: d.x, y: d.y, tilt: slopeAt(d.x, d.y) * (info.box[1] > info.box[0] * 1.7 ? 0.35 : 0.95), flip: d.flip ? -1 : 1, sway: info.sway, seed: i * 1.7, front: d.layer === 'front' && info.box[1] < 40,
        hw: info.box[0] * s + 10, h: info.box[1] * s + 10, light: info.light ?? null, scale: s
      };
    });
    kelpParts = level.kelp.length ? packKelp(bakeKelp(level.id, res), res) : null;
    kelpDim = kelpParts && packKelp(bakeKelp(level.id, res, true), res);
  }

  /** Pente de la surface sous un décor, pour l'y coucher ; 0 s'il ne repose sur rien. */
  function slopeAt(x, y) {
    let best = 26, slope = 0;
    for (const { points } of level.solids) {
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[j], [bx, by] = points[i];
        if ((x < ax) === (x < bx)) continue;
        const k = (by - ay) / (bx - ax), d = Math.abs(ay + (x - ax) * k - y);
        if (d < best) { best = d; slope = Math.atan(k); }
      }
    }
    return clamp(slope, -0.6, 0.6);
  }

  /* ---------------------------------------------------------------- Couches du monde */

  const seen = (x, y, m) => x > camX - m && x < camX + view.w + m && y > camY - m && y < camY + view.h + m;

  function drawDecor(front) {
    for (const d of decor) {
      if (d.front !== front || d.x + d.hw < camX || d.x - d.hw > camX + view.w || d.y + 20 < camY || d.y - d.h > camY + view.h) continue;
      g.save();
      g.translate(d.x, d.y);
      if (d.sway && !env.calm) g.transform(1, 0, d.sway * Math.sin((env.t * TAU) / MOTION.sway + d.seed), 1, 0, 0);
      g.rotate(d.tilt);
      g.scale(d.flip, 1);
      put(g, d.img);
      g.restore();
      if (d.light) lighting.add(d.x, d.y + d.light[0] * d.scale, d.light[1] * d.scale, 0.55);
    }
  }

  /** Tiges de kelp, par rang : 0 au fond, 1 au milieu, 2 devant le plongeur. Toutes s'écartent sur son passage. */
  function drawKelp(rank, px, py) {
    if (!kelpParts) return;
    const list = level.kelp;
    for (let k = 0; k < list.length; k++) {
      const s = list[k];
      const r = hash(k * 7), own = r < 0.2 ? 2 : r < 0.62 ? 0 : 1;
      if (own !== rank || s.x < camX - 110 || s.x > camX + view.w + 110 || s.y < camY || s.y - s.h - 50 > camY + view.h) continue;
      const n = Math.max(2, Math.round(s.h / KELP_STEP));
      const step = s.h / n, phase = (env.t * TAU) / MOTION.sway + s.x * 0.011, bend = env.calm ? s.sway * 0.3 : s.sway;
      const set = rank ? kelpParts : kelpDim, close = Math.abs(s.x - px) < 90;
      let prev = 0;
      for (let i = 0; i < n;) {
        const y = s.y - i * step;
        // Deux segments d'un coup, sauf la pointe et l'endroit où le plongeur écarte la tige.
        const two = i % 2 === 0 && i + 2 < n && !(close && y > py - 90 && y - 2 * step < py + 90);
        const j = i + (two ? 1 : 0), size = two ? 2 * step : step;
        let next = bend * ((j + 1) / n) * (1.3 * Math.sin(phase - j * 0.42) + 0.5 * Math.sin(phase * 1.7 - j * 0.7));
        if (close) {
          const dx = s.x + next - px, dy = y - size - py;
          if (dx > -54 && dx < 54 && dy > -70 && dy < 70) next += (dx < 0 ? -1 : 1) * (54 - Math.abs(dx)) * 0.42 * (1 - Math.abs(dy) / 70);
        }
        if (y > camY - 60 && y - size - 40 < camY + view.h) {
          const part = i === n - 1 ? set.single[4] : (two ? set.pairs : set.single)[(i + k) % 4];
          g.save();
          g.translate(s.x + prev, y);
          g.transform((k + (i >> 2)) % 2 ? 1 : -1, 0, -(next - prev) / size, step / KELP_STEP, 0, 0);
          put(g, part);
          g.restore();
        }
        prev = next;
        i = j + 1;
      }
    }
  }

  function drawCaustics() {
    const c = BIOMES[env.biome].causticAlpha;
    if (c <= 0) return;
    setLine(g, BIOMES[env.biome].sky[1], LINE.thin);
    g.setLineDash(CAUSTIC_DASH);
    for (const r of terrain.runs) {
      if (r.x1 < camX || r.x0 > camX + view.w || r.y1 < camY || r.y0 > camY + view.h) continue;
      const fade = clamp(1.25 - r.y0 / (level.world.depth / 3), 0, 1);
      if (fade <= 0) continue;
      g.globalAlpha = Math.min(1, c * 3.4 * fade);
      g.lineDashOffset = env.calm ? 0 : env.t * 13 + r.x0;
      g.stroke(r.path);
      g.save(); g.translate(5, 7);
      g.lineDashOffset = env.calm ? 30 : -env.t * 9 + r.x0 + 40;
      g.stroke(r.path);
      g.restore();
    }
    g.setLineDash(SOLID); g.lineDashOffset = 0; g.globalAlpha = 1;
  }

  /** Commandes nommées selon l'appareil : boutons tactiles de index.html, ou touches du clavier. */
  function keysOf(text) {
    const keys = touch ? KEYS.touch : getSettings()?.layout === 'qwerty' ? KEYS.qwerty : KEYS.azerty;
    return text.replace(/\{(move|dash|act|drop)\}/g, (_, name) => keys[name]);
  }

  /** Une ardoise qui passe sous un instrument ou la boussole s'efface en fondu ; ailleurs, elle est entière. */
  function drawSigns(frameDt) {
    for (const s of level.signs) {
      if (!seen(s.x, s.y, 170)) { signFade.delete(s); continue; }
      let img = signs.get(s);
      if (!img) signs.set(s, (img = bakeSign(keysOf(s.text), clamp(scale, 0.6, 3), SIGN_FONT)));
      const x = s.x - camX, y = s.y - camY, hw = img.worldWidth / 2 - 8, hh = ((img.worldWidth * img.h) / img.w - 80) / 2;
      const q = dial.size;
      const hidden = clearance.covers(x - hw, y - hh, x + hw, y + hh)
        || (dial.on && dial.show > 0 && Math.abs(x - dial.x) < hw + 30 * q && y - hh < dial.y + 52 * q && y + hh > dial.y - 36 * q);
      const before = signFade.get(s) ?? (hidden ? 0 : 1);
      const fade = clamp(before + (hidden ? -frameDt : frameDt) / SIGN_FADE, 0, 1);
      if (fade !== before || !signFade.has(s)) signFade.set(s, fade);
      if (fade <= 0) continue;
      g.save();
      g.globalAlpha = fade;
      g.translate(s.x, s.y + (env.calm ? 0 : 3 * Math.sin(env.t * 1.1 + s.x)));
      g.rotate(env.calm ? 0 : 0.018 * Math.sin(env.t * 0.8 + s.x));
      put(g, img);
      g.restore();
    }
  }

  function drawBoat(dive) {
    const x = level.boat.x;
    if (camY > 60 || x < camX - 160 || x > camX + view.w + 160) return;
    const t = env.calm ? 0 : env.t;
    g.save();
    g.translate(x, swell(x, t) + 2);
    g.rotate((swell(x + 60, t) - swell(x - 60, t)) / 190);
    sprites.boat(g, BIOMES[env.biome].water[0]);
    g.restore();
    if (dive.boatHold > 0) sprites.ring(g, x + 60, -112, 18, dive.boatHold);
  }

  function each(list, margin, fn) {
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.dead) continue;
      const x = lerp(e.px, e.x, env.a), y = lerp(e.py, e.y, env.a);
      if (!seen(x, y, margin)) continue;
      g.save();
      g.translate(x, y);
      fn(e, x, y);
      g.restore();
    }
  }
  env.a = 1;

  /* Routines fixes : pas de fermeture recréée par image. */
  const paintVentBody = (e) => sprites.ventBody(g, e);
  const paintVentJet = (e, x, y) => {
    sprites.ventJet(g, e, env);
    if (e.phase === 'active') { lighting.add(x, y - e.h * 0.3, 74, 0.6); lighting.add(x, y - e.h * 0.7, 60, 0.6); } else lighting.add(x, y - 6, 40, 0.5);
  };
  const paintPocket = (e, x, y) => { sprites.airPocket(g, e, env); lighting.add(x, y, e.r + 26, 0.5); };
  const paintClam = (e) => sprites.clam(g, e, env);
  const paintChest = (e, x, y) => { sprites.chest(g, e, env); if (e.golden) lighting.add(x, y - 24, 70, 0.6); };
  const paintLoot = (e, x, y) => { sprites.loot(g, e, env); if (e.rarity === 'relic' || e.rarity === 'mythic' || e.rarity in FIND_CALL) lighting.add(x, y, 52, 0.6); };
  const paintMine = (e, x, y) => { sprites.mine(g, e, env); if (e.armed) lighting.add(x, y, 60, 0.6); };
  const paintCreature = (e, x, y) => {
    sprites.creature(g, e, env);
    if (e.kind === 'anglerfish') {
      const l = sprites.lureAt(e, env);
      lighting.add(x + (e.facing < 0 ? -l[0] : l[0]), y + l[1], 44, 0.6);
    } else if (e.kind === 'leviathan') lighting.add(x + e.facing * 80, y, 92, 0.45);
    else if (e.kind === 'jellyfish') lighting.add(x, y - 14, 44, 0.45);
  };
  const paintFish = (e, x, y) => { sprites.fish(g, e, env); lighting.add(x, y, 34, 0.6); };
  const paintShot = (e, x, y) => { sprites.shot(g, e, env); if (e.gear === 'decoy') lighting.add(x, y - 10, 60, 0.7); };

  /** Signal redessiné au-dessus du calque : plus il fait noir, plus il compte. */
  const pierce = (y) => CONTRAST[env.biome].pierce * clamp((lighting.at(y) - 0.08) * 2.2, 0, 1);
  const signal = (paint) => (e, x, y) => {
    const a = pierce(y);
    if (a < 0.05) return;
    g.globalAlpha = a;
    paint(e);
    g.globalAlpha = 1;
  };
  const signalLoot = signal((e) => sprites.lootSignal(g, e, env));
  const signalClam = signal((e) => sprites.clamSignal(g, e, env));
  const signalChest = signal((e) => sprites.chestSignal(g, e));
  const signalMine = signal((e) => sprites.mineSignal(g, e, env));
  const signalCreature = signal((e) => sprites.creatureSignal(g, e, env));
  const signalVent = signal((e) => { if (e.phase !== 'idle') sprites.ventJet(g, e, env); });

  function drawPlayer(dive, x, y) {
    const { player, stats } = dive;
    const speed = Math.hypot(player.vx, player.vy) / stats.speed;
    pose.facing = player.facing; pose.angle = player.angle; pose.kick = player.kick;
    pose.speed = clamp(speed, 0, 1);
    pose.dash = env.calm ? 0 : clamp(player.dashTime / 0.12, 0, 1);
    pose.load = clamp(player.weight / stats.capacity, 0, 1);
    pose.t = env.t; pose.sway = sway;
    pose.lamp = lighting.at(y) > 0.06;
    pose.rim = env.biome === 'fosse' || env.biome === 'faille';
    pose.scared = player.invuln > 0.2 || player.o2 < stats.o2Max * O2_LOW;
    g.save();
    g.translate(x, y + (env.calm ? 0 : (1 - pose.speed) * 2 * Math.sin(env.t * 1.6)));
    if (burst > 0) drawDiverBurst(g, 62 * MOTION.ease.out(clamp(1 - burst / 0.3, 0.4, 1)), 11, 0.3, BIOMES[env.biome].danger, CONTRAST[env.biome].contour);
    // Clignotement net, trois fois par seconde.
    if (player.invuln > 0 && player.dashTime <= 0 && !env.calm && (player.invuln * 3) % 1 > 0.5) g.globalAlpha = 0.35;
    drawDiver(g, pose);
    g.restore();
    g.globalAlpha = 1;
  }

  function breathe(dive, dt, x, y) {
    const { player, stats } = dive;
    const low = player.o2 < stats.o2Max * O2_LOW;
    breath -= dt;
    if (breath > 0 || y < 24) return;
    breath = low ? 0.34 + Math.random() * 0.2 : 1.5 + Math.random() * 0.5;
    const hx = x + player.facing * 24 * Math.max(0.3, Math.cos(player.angle) * player.facing), hy = y + Math.sin(player.angle) * 22;
    const n = low ? 2 : 4;
    for (let i = 0; i < n; i++) particles.spawn(KIND.bubble, hx + (Math.random() - 0.5) * 8, hy - 4 - i * 6, (Math.random() - 0.5) * 24, -20 - Math.random() * 30, low ? 3 : 2.6 + Math.random() * 3.4, 1.3 + Math.random() * 0.9);
  }

  /** Explosion : étoile de BD en trois aplats, 0,42 s. */
  function drawBlast(dt) {
    if (blast.t <= 0) return;
    blast.t -= dt;
    const u = clamp(1 - blast.t / 0.42, 0, 1), k = MOTION.ease.out(u), r = blast.r * (0.45 + 0.65 * k) * (u > 0.75 ? 1 - (u - 0.75) * 2 : 1);
    g.save(); g.translate(blast.x, blast.y);
    drawDiverBurst(g, r, 13, 0.2, BIOMES[env.biome].danger, CONTRAST[env.biome].contour);
    drawDiverBurst(g, r * 0.72, 11, 0.5, PROPS.vent.jet, PROPS.vent.warn);
    if (u < 0.6) drawDiverBurst(g, r * 0.4, 9, 0.1, PROPS.vent.jetCore, PROPS.vent.jetCore);
    g.restore();
  }

  /* ---------------------------------------------------------------- Boussole */

  /** Position tenue d'une image à l'autre ; `show` rétrécit le cadran le temps d'un saut au-dessus d'un instrument. */
  const dial = { x: 0, y: 0, show: 0, size: 1, on: false };

  /** Choisit la place du cadran, hors du HUD et des boutons tactiles, avant que les ardoises ne soient peintes. */
  function aimCompass(dive, px, py, frameDt) {
    const bx = level.boat.x;
    dial.on = !dive.over && !(camY < 40 && bx > camX + 40 && bx < camX + view.w - 40);
    if (!dial.on) { dial.show = 0; return; }
    // Sur un petit écran, la vue est réduite : le cadran grossit pour rester lisible.
    const css = (canvas.clientWidth || view.w) / view.w, k = clamp(20 / (24 * css), 1, 1.7);
    const rx = 38 * k, up = 37 * k, down = 52 * k, want = clamp(bx - camX, 0, view.w);
    const spot = clearance.place(view, want, rx, up, down, px - camX, py - camY, 46);
    if (!spot.found) { dial.show = 0; return; }
    dial.size = k;
    if (dial.show <= 0) { dial.x = spot.x; dial.y = spot.y; }
    // Petite dérive : on suit. Saut : on efface, puis on réapparaît à la nouvelle place, sans traverser le HUD.
    const near = Math.abs(spot.x - dial.x) < 40 && Math.abs(spot.y - dial.y) < 30;
    const better = !clearance.free(dial.x, dial.y, rx, up, down) || Math.abs(dial.x - want) + dial.y * 1.4 > Math.abs(spot.x - want) + spot.y * 1.4 + 60;
    if (near) { dial.x = spot.x; dial.y = spot.y; }
    if (near || !better) dial.show = Math.min(1, dial.show + frameDt * 8);
    else if (!clearance.free(dial.x, dial.y, rx, up, down)) dial.show = 0;
    else dial.show = Math.max(0, dial.show - frameDt * 10);
  }

  function drawCompass(px, py) {
    if (!dial.on) return;
    const dx = level.boat.x - px, dy = -py, d = Math.hypot(dx, dy) || 1;
    // Fil en pointillé, seulement près du plongeur.
    const l = Math.min(150, d - 60);
    if (l > 50) {
      setLine(g, UI.paper, 2);
      g.globalAlpha = 0.7; g.setLineDash(THREAD_DASH); g.lineDashOffset = env.calm ? 0 : -env.t * 14;
      g.beginPath(); g.moveTo(px + (dx / d) * 52, py + (dy / d) * 52); g.lineTo(px + (dx / d) * l, py + (dy / d) * l); g.stroke();
      g.setLineDash(SOLID); g.lineDashOffset = 0; g.globalAlpha = 1;
    }
    if (dial.show <= 0.02) return;
    g.save();
    g.translate(camX + dial.x, camY + dial.y);
    g.scale(dial.size * dial.show, dial.size * dial.show);
    if (py > PX_PER_M * 4) {
      g.font = `700 15px ${FONTS.numeric}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const text = distanceLabel(d);
      setLine(g, UI.ink, 4); g.strokeText(text, 0, 40);
      g.fillStyle = UI.paper; g.fillText(text, 0, 40);
    }
    disc(g, 0, 0, 24, UI.brass, UI.ink, 3);
    disc(g, 0, 0, 18, UI.paper, UI.ink, 1.75);
    g.fillStyle = PROPS.boat.base; g.fill(P('M-9,2 L9,2 C8,7 5,8 3,8 L-5,8 C-8,8 -9,5 -9,2 Z'));
    g.fillStyle = UI.ink; g.fill(P('M-5,0 h7 v-6 h-6 Z'));
    g.rotate(Math.atan2(dy, dx));
    flat(g, P('M35,0 L23,-8 L26,0 L23,8 Z'), UI.dangerLight, UI.ink, 2.4);
    g.restore();
  }
  let labelValue = -1, labelText = '';
  function distanceLabel(d) {
    const m = Math.round(d / PX_PER_M);
    if (m !== labelValue) { labelValue = m; labelText = `${m}${NBSP}m`; }
    return labelText;
  }

  /* ---------------------------------------------------------------- Image */

  function render(dive, alpha, frameDt) {
    if (dive.level !== level) setLevel(dive.level);
    // Le temps dessiné suit la simulation ; après la fin, il continue pour laisser retomber les bulles.
    if (lastDive !== dive) { lastDive = dive; clock = dive.time; }
    const now = dive.over ? clock + frameDt : Math.max(clock, dive.time + (alpha - 1) * LOOP.step);
    const dt = clamp(now - clock, 0, LOOP.maxFrame);
    clock = now;
    still = dt > 0 ? 0 : still + frameDt;
    keepPace(still > PAUSED_AFTER);
    clearance.refresh(view);
    env.t = clock; env.a = alpha; env.calm = calm();

    const { camera, player, stats } = dive;
    const px = lerp(player.px, player.x, alpha), py = lerp(player.py, player.y, alpha);
    let cx = lerp(camera.px, camera.x, alpha), cy = lerp(camera.py, camera.y, alpha);
    if (shake > 0) {
      shake = Math.max(0, shake - frameDt);
      const k = shakeForce * (shake / SHAKE_TIME) ** 1.5;
      cx += Math.sin(shake * 92) * k; cy += Math.cos(shake * 71) * k * 0.8;
    }
    // Caméra posée sur le pixel : traits nets, tuiles sans couture.
    cx = Math.round(cx * scale) / scale; cy = Math.round(cy * scale) / scale;
    camX = cx; camY = cy;
    const { w, h } = view;
    sway += (clamp((-player.vx * player.facing) / 420, -0.7, 0.7) * -player.facing - sway) * Math.min(1, dt * 5);

    if (dt > 0) { particles.update(dt); breathe(dive, dt, px, py); }
    tags.update(dt || (dive.over ? frameDt : 0));
    flash = Math.max(0, flash - frameDt * 2.2);
    burst = Math.max(0, burst - frameDt);
    lighting.reset();
    aimCompass(dive, px, py, frameDt);

    // Repère écran : fond
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.globalAlpha = 1;
    terrain.settle(g);
    backdrop.draw(g, cx, cy, w, h, clock, env.calm);

    // Repère monde
    const toWorld = () => g.setTransform(scale, 0, 0, scale, -cx * scale, -cy * scale);
    toWorld();
    drawBoat(dive);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    backdrop.surface(g, cx, cy, w, env.calm ? 0 : clock);
    toWorld();

    for (const e of dive.currents) if (!e.dead && e.x < cx + w && e.x + e.w > cx && e.y < cy + h && e.y + e.h > cy) sprites.current(g, e, env);
    drawDecor(false);
    terrain.draw(g, cx, cy, w, h, player.vx, player.vy);
    each(dive.vents, 120, paintVentBody);
    drawCaustics();
    drawKelp(0, px, py);
    drawKelp(1, px, py);
    drawDecor(true);
    drawSigns(frameDt);
    each(dive.airPockets, 90, paintPocket);
    each(dive.vents, 900, paintVentJet);
    each(dive.clams, 80, paintClam);
    each(dive.chests, 100, paintChest);
    each(dive.mines, 420, paintMine);
    each(dive.loot, 50, paintLoot);
    each(dive.fish, 50, paintFish);
    for (const e of dive.creatures) if (!e.dead) paintOne(e, e.kind === 'leviathan' ? 420 : 260);
    each(dive.shots, 260, paintShot);

    // Plongeur, puis tiges de devant
    const angle = player.angle, reach = 30;
    const lampX = px + Math.cos(angle) * reach, lampY = py + Math.sin(angle) * reach;
    const dark = lighting.at(py);
    lighting.tint(g, lampX, lampY, angle, stats.lampRange, stats.lampAngle, dark);
    drawPlayer(dive, px, py);
    drawKelp(2, px, py);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    backdrop.motes(g, cx, cy, w, h, clock);
    toWorld();

    lighting.draw(g, cx, cy, lampX, lampY, px, py, angle, stats.lampRange, stats.lampAngle);
    if (CONTRAST[env.biome].pierce > 0 && lighting.at(cy + h) > 0.1) {
      each(dive.clams, 80, signalClam);
      each(dive.chests, 100, signalChest);
      each(dive.loot, 50, signalLoot);
      each(dive.mines, 60, signalMine);
      each(dive.vents, 900, signalVent);
      each(dive.creatures, 300, signalCreature);
    }
    drawBlast(frameDt);
    particles.draw(g, cx - 20, cy - 20, cx + w + 20, cy + h + 20);
    g.setTransform(scale, 0, 0, scale, 0, 0);
    backdrop.foreground(g, cx, cy, w, h);
    toWorld();
    drawCompass(px, py);
    tags.draw(g, cx, cx + w, cy);
    drawOverlays(dive);
  }

  function paintOne(e, margin) {
    const x = lerp(e.px, e.x, env.a), y = lerp(e.py, e.y, env.a);
    if (!seen(x, y, margin)) return;
    g.save(); g.translate(x, y); paintCreature(e, x, y); g.restore();
  }

  function drawOverlays(dive) {
    const { w, h } = view;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    const air = dive.player.o2 / dive.stats.o2Max;
    if (air < O2_LOW && !(dive.over && dive.result?.outcome === 'banked')) {
      // Bleu nuit d'abord, puis rouge sous 12 %.
      const need = clamp(1 - air / O2_LOW, 0, 1), red = clamp((0.13 - air) / 0.05, 0, 1);
      const beat = env.calm ? 0.8 : 0.72 + 0.28 * Math.sin((clock * TAU) / lerp(MOTION.pulse, MOTION.pulse * 0.5, red));
      g.globalAlpha = clamp((0.45 + 0.55 * need) * beat * (1 - red * 0.5), 0, 1);
      g.drawImage(gaspBlue, 0, 0, w, h);
      if (red > 0) { g.globalAlpha = red * beat * 0.75; g.drawImage(gaspRed, 0, 0, w, h); }
      g.globalAlpha = 1;
    }
    if (flash > 0) { g.globalAlpha = flash; g.fillStyle = flashTone; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    finishFrame();
  }

  function finishFrame() {
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (finish) g.drawImage(finish, 0, 0);
  }

  resize();

  return {
    view, resize, setLevel, render,
    renderTitle(time, frameDt) {
      keepPace(false);
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.globalAlpha = 1;
      title.draw(g, time, frameDt, calm());
      finishFrame();
    },
    destroy() {
      alive = false;
      window.removeEventListener('pointerdown', onPointer, true);
      for (const stop of off) stop();
      lighting.destroy(); terrain.destroy(); backdrop.destroy(); title.destroy(); sprites.flush();
      signs.clear(); decor = []; kelpParts = kelpDim = null; finish = gaspBlue = gaspRed = null;
    }
  };
}
