/**
 * Dessin des entités : sprite Blender s'il est chargé, sinon version procédurale cuite au même format.
 * Les deux passent par les mêmes animations. Chaque routine dessine autour de l'origine courante.
 * `env` est un objet réutilisé par le renderer : { t, biome, calm }.
 */
import { BIOMES, CONTRAST, CREATURES, LOOT, PROPS, UI } from './theme.js';
import { TAU, P, bakeImage, makeCanvas, put, putWavy, clamp, disc, setLine, sparkle, hash } from './draw/shapes.js';
import * as props from './draw/props.js';
import * as beasts from './draw/creatures.js';
import { drawItem, drawPearl, drawPearlRays } from './draw/loot.js';
import { drawIconArt } from './draw/icons.js';
import { drawCard } from './draw/cards.js';

/** Cadres des versions procédurales : [largeur, hauteur, ancre x, ancre y, dessin]. */
const FALLBACK = {
  boat: [260, 170, 130, 134, (g) => props.drawBoat(g)],
  clam_closed: [84, 84, 42, 74, (g) => props.drawClam(g, 0)],
  clam_half: [84, 84, 42, 74, (g) => props.drawClam(g, 0.4)],
  clam_open: [84, 84, 42, 74, (g) => props.drawClam(g, 1)],
  chest_closed: [104, 88, 52, 78, (g) => props.drawChest(g, false, false)],
  chest_open: [104, 88, 52, 78, (g) => props.drawChest(g, true, false)],
  gold_closed: [104, 88, 52, 78, (g) => props.drawChest(g, false, true)],
  gold_open: [104, 88, 52, 78, (g) => props.drawChest(g, true, true)],
  mine: [80, 80, 40, 40, (g) => props.drawMine(g)],
  shark: [196, 100, 100, 50, (g) => beasts.drawShark(g, false)],
  shark_open: [196, 100, 100, 50, (g) => beasts.drawShark(g, true)],
  anglerfish: [136, 108, 70, 56, (g) => beasts.drawAngler(g)],
  jellyfish: [64, 96, 32, 46, (g) => beasts.drawJelly(g)],
  goldfish: [46, 32, 24, 16, (g) => beasts.drawGoldfish(g)],
  levi_head: [230, 190, 90, 100, (g) => beasts.drawLeviHead(g, 0)],
  levi_head_open: [230, 220, 90, 100, (g) => beasts.drawLeviHead(g, 1)],
  levi_tail: [64, 84, 50, 42, (g) => beasts.drawLeviTail(g)],
  chain_weight: [40, 28, 20, 16, (g) => props.drawChainWeight(g)]
};
for (const rarity of ['white', 'blue', 'gold', 'black', 'mythic']) {
  FALLBACK[`pearl_${rarity}`] = [48, 48, 24, 24, (g) => drawPearl(g, rarity, 0, false)];
}

/** Ce qui reste visible dans le noir : seuils (rouge, vert, bleu) des pixels gardés. */
const GLINT = {
  anglerfish: [225, 205, 160], shark: [225, 215, 170], jellyfish: [225, 190, 170],
  mine: [150, 135, 100], chest: [185, 135, 30], clam: [215, 195, 175]
};
/** Liseré clair des dangers sur eau claire, en px logiques. */
const RIM = 2.2;

/** Paliers d'ouverture de la palourde procédurale. */
const CLAM_STEPS = 6;
/** Repère de la perle dans la palourde des sprites Blender. */
const CLAM_PNG_PEARL = -24;
/** Demi-ouverture de l'onde du harpon (moteur : SONIC.halfAngle). */
const WAVE_HALF = 0.8;
const MINE_FUSE = 0.9;

// Paramètres de nage, lus par des fonctions fixes : aucune fermeture créée par image.
let swimPhase = 0;
let swimAmp = 0;
const tailWave = (u) => { const k = 1 - u; return swimAmp * k * k * Math.sin(swimPhase - k * 2.4); };

/** Angle ramené dans le demi-plan de `facing`, pour ne jamais nager sur le dos. */
export function uprightAngle(angle, facing, limit = 1.2) {
  const a = facing < 0 ? Math.PI - angle : angle;
  return clamp(Math.atan2(Math.sin(a), Math.cos(a)), -limit, limit);
}

export function createSprites({ assets }) {
  let res = 2;
  const baked = new Map();
  const ventBodies = new Map();
  const clamSteps = [];
  const leviSegments = [];

  function fallback(id) {
    let s = baked.get(id);
    if (!s) {
      const [w, h, ox, oy, draw] = FALLBACK[id];
      baked.set(id, (s = bakeImage(w, h, ox, oy, res, draw)));
    }
    return s;
  }
  const image = (id) => assets?.get(id) ?? fallback(id);

  /** Sprite cerné d'un liseré : la silhouette reteintée est décalée dans huit directions. */
  function rimmed(id, color) {
    const key = `rim:${id}:${color}:${image(id).w}`;
    let s = baked.get(key);
    if (s) return s;
    const src = image(id), k = src.w / src.worldWidth, pad = Math.ceil(RIM * k) + 1;
    const flatCopy = makeCanvas(src.w, src.h), f = flatCopy.getContext('2d');
    f.drawImage(src.img, 0, 0, src.w, src.h);
    f.globalCompositeOperation = 'source-in';
    f.fillStyle = color; f.fillRect(0, 0, src.w, src.h);
    const img = makeCanvas(src.w + pad * 2, src.h + pad * 2), g = img.getContext('2d');
    for (let i = 0; i < 12; i++) g.drawImage(flatCopy, pad + Math.cos((i * TAU) / 12) * RIM * k, pad + Math.sin((i * TAU) / 12) * RIM * k);
    g.drawImage(src.img, pad, pad, src.w, src.h);
    s = {
      id: key, img, w: img.width, h: img.height, worldWidth: img.width / k,
      pivot: [(src.pivot[0] * src.w + pad) / img.width, (src.pivot[1] * src.h + pad) / img.height]
    };
    baked.set(key, s);
    return s;
  }

  /** Bateau dont la quille est voilée par l'eau, sous la ligne d'ancrage. */
  function wetBoat(water) {
    const src = image('boat'), key = `wet:${water}:${src.w}`;
    let s = baked.get(key);
    if (s) return s;
    const img = makeCanvas(src.w, src.h), g = img.getContext('2d');
    g.drawImage(src.img, 0, 0, src.w, src.h);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.6; g.fillStyle = water;
    g.fillRect(0, src.pivot[1] * src.h, src.w, src.h);
    s = { ...src, id: key, img };
    baked.set(key, s);
    return s;
  }

  /** Yeux, dents, laiton : seuls les pixels clairs du sprite, à reposer au-dessus de l'obscurité. */
  function glint(src, id) {
    const key = `glint:${id}:${src.w}`;
    let s = baked.get(key);
    if (s) return s;
    const [r, v, b] = GLINT[id.split('_')[0]];
    const img = makeCanvas(src.w, src.h), g = img.getContext('2d', { willReadFrequently: true });
    g.drawImage(src.img, 0, 0, src.w, src.h);
    try {
      const data = g.getImageData(0, 0, src.w, src.h), p = data.data;
      for (let i = 0; i < p.length; i += 4) if (p[i] < r || p[i + 1] < v || p[i + 2] < b) p[i + 3] = 0;
      g.putImageData(data, 0, 0);
    } catch { g.clearRect(0, 0, src.w, src.h); }
    s = { ...src, id: key, img };
    baked.set(key, s);
    return s;
  }

  function clamStep(open) {
    const i = Math.round(clamp(open, 0, 1) * CLAM_STEPS);
    return (clamSteps[i] ??= bakeImage(84, 84, 42, 74, res, (g) => props.drawClam(g, i / CLAM_STEPS)));
  }

  const hasClams = () => Boolean(assets?.get('clam_open') && assets.get('clam_half') && assets.get('clam_closed'));
  const clamImage = (o) => (hasClams() ? assets.get(o < 0.22 ? 'clam_closed' : o < 0.72 ? 'clam_half' : 'clam_open') : clamStep(o));
  const pearlY = (o) => (hasClams() ? CLAM_PNG_PEARL : props.clamPearlY(o));

  function item(g, id, env, seed = 0) {
    if (id.startsWith('pearl_')) {
      if (id === 'pearl_mythic') drawPearlRays(g, 'mythic', env.calm ? 0 : env.t * 0.5);
      else if (id === 'pearl_gold') drawPearlRays(g, 'gold', 0);
      put(g, image(id));
      // Éclat bref, décalé d'une perle à l'autre.
      const k = (env.t * 0.45 + hash(seed)) % 1;
      if (k < 0.16) sparkle(g, -5, -6, 9 * Math.sin((k / 0.16) * Math.PI), LOOT.white.light);
      return;
    }
    put(g, itemImage(id));
  }
  function itemImage(id) {
    if (id.startsWith('pearl_')) return image(id);
    let s = baked.get(id);
    if (!s) baked.set(id, (s = bakeImage(68, 68, 34, 34, res, (k) => drawItem(k, id))));
    return s;
  }
  function ventBody(w) {
    const key = Math.round(w);
    let s = ventBodies.get(key);
    if (!s) ventBodies.set(key, (s = bakeImage(key + 60, 80, key / 2 + 30, 18, res, (k) => props.drawVentBody(k, key))));
    return s;
  }

  const api = {
    /** Densité de cuisson, fixée par le renderer. */
    setResolution(scale) {
      const next = clamp(scale, 0.6, 3);
      if (Math.abs(next - res) < 0.05) return;
      res = next;
      api.flush();
    },
    /** Prépare tout ce qu'un niveau affichera : aucune cuisson pendant la nage. */
    warm(level) {
      const { rim, pierce } = CONTRAST[level.id];
      const ids = new Set(['chest_closed', 'chest_open', 'gold_closed', 'gold_open', 'goldfish', 'boat']);
      const dark = new Set(['chest_closed', 'chest_open']);
      if (level.mines.length) { ids.add('mine'); dark.add('mine'); ids.add('chain_weight'); if (rim) rimmed('mine', rim); }
      for (const { kind } of level.creatures) {
        if (kind === 'jellyfish' || kind === 'shark' || kind === 'anglerfish') { ids.add(kind); dark.add(kind); }
        if (kind === 'jellyfish' && rim) rimmed(kind, rim);
        if (kind === 'shark') {
          const wild = assets?.get('shark') ? 'shark' : 'shark_open';
          ids.add(wild); dark.add(wild);
          if (rim) rimmed(wild, rim);
        }
        if (kind === 'leviathan') {
          for (const id of ['levi_head', 'levi_head_open', 'levi_tail']) ids.add(id);
          for (let i = 0; i < beasts.LEVI_SEGMENTS; i++) leviSegments[i] ??= bakeSegment(i);
        }
      }
      for (const id of ids) image(id);
      for (let i = 0; i <= CLAM_STEPS; i++) {
        const s = clamImage(i / CLAM_STEPS);
        if (pierce) glint(s, hasClams() ? s.id : `clam_step${i}`);
      }
      if (pierce) for (const id of dark) glint(image(id), id);
      const loot = new Set([...level.pearls.map((p) => p.itemId), ...level.clams.map((c) => c.itemId), ...level.chests.flatMap((c) => c.loot), level.relic?.itemId]);
      for (const id of loot) if (id) itemImage(id);
      for (const v of level.vents) ventBody(v.w);
    },
    flush() { baked.clear(); ventBodies.clear(); clamSteps.length = 0; leviSegments.length = 0; },
    image,
    item,

    /** water = couleur de l'eau de surface, qui voile la quille. */
    boat(g, water) {
      put(g, water ? wetBoat(water) : image('boat'));
    },

    clam(g, e, env) {
      const warn = e.phase === 'warn';
      const shake = warn && !env.calm ? Math.sin(env.t * 52) * 2 : 0;
      const breathe = e.phase === 'open' && !env.calm ? 1 + 0.018 * Math.sin(env.t * 3 + e.id) : 1;
      g.save();
      g.translate(shake, 0);
      g.scale(1 / breathe, breathe);
      const o = e.openness, png = hasClams();
      if (png) {
        // Entre deux poses : un léger étirement fait le lien.
        g.scale(1, 1 + 0.06 * (o < 0.22 ? o / 0.22 : o < 0.72 ? (o - 0.47) / 0.5 : (o - 1) / 0.5));
      }
      put(g, clamImage(o));
      if (!e.taken && o > 0.45) {
        g.save();
        g.translate(0, pearlY(o));
        const s = 0.82 + 0.18 * o;
        g.scale(s, s);
        item(g, e.itemId, env, e.id);
        g.restore();
      }
      g.restore();
      if (warn) props.shockMarks(g, 0, -34, 36, BIOMES[env.biome].danger, CONTRAST[env.biome].contour);
    },

    chest(g, e, env) {
      const busy = e.progress > 0 && !e.opened;
      const wob = busy && !env.calm ? Math.sin(env.t * 34) * 0.03 * (0.4 + e.progress) : 0;
      if (e.golden && e.ttl < 6 && !e.opened && Math.sin(env.t * 9) > 0.4) g.globalAlpha = 0.45;
      g.save();
      g.rotate(wob);
      put(g, e.golden ? fallback(e.opened ? 'gold_open' : 'gold_closed') : image(e.opened ? 'chest_open' : 'chest_closed'));
      g.restore();
      g.globalAlpha = 1;
      if (busy) api.ring(g, 0, -74, 15, e.progress);
      else if (!e.opened) {
        const k = (env.t * 0.35 + hash(e.id)) % 1;
        if (k < 0.12) sparkle(g, -18, -42, 11 * Math.sin((k / 0.12) * Math.PI), PROPS.chest.goldLight);
      }
    },
    /** Anneau de progression : cadran de laiton. */
    ring(g, x, y, r, ratio) {
      disc(g, x, y, r + 3, UI.ink);
      disc(g, x, y, r, UI.wood);
      g.beginPath(); g.moveTo(x, y); g.arc(x, y, r - 2, -Math.PI / 2, -Math.PI / 2 + TAU * ratio); g.closePath();
      g.fillStyle = UI.gold; g.fill();
      disc(g, x, y, r * 0.42, UI.paper, UI.ink, 2);
      setLine(g, UI.brassLight, 1.75); g.beginPath(); g.arc(x, y, r + 0.6, 3.4, 5); g.stroke();
    },

    loot(g, e, env) {
      const bob = env.calm ? 0 : Math.sin(env.t * 2.1 + e.id * 1.7) * 2.6;
      const pop = e.age < 0.3 ? 0.5 + 0.5 * Math.min(1, (e.age / 0.3) * 1.25) : 1;
      g.save();
      g.translate(0, bob);
      g.scale(pop, pop);
      g.rotate(env.calm ? 0 : Math.sin(env.t * 1.3 + e.id) * 0.08);
      item(g, e.itemId, env, e.id);
      g.restore();
    },

    mine(g, e, env, chained = true) {
      if (chained && e.chain > 0) {
        const dx = e.anchorX - e.x, dy = e.anchorY - e.y;
        props.drawChain(g, 0, 30, dx, dy - 4, env.calm ? 0 : Math.sin(env.t * 0.9 + e.id) * 9);
        g.save(); g.translate(dx, dy); put(g, fallback('chain_weight')); g.restore();
      }
      g.save();
      const swell = e.armed && !env.calm ? 1 + 0.1 * (1 - clamp(e.fuse / MINE_FUSE, 0, 1)) + 0.03 * Math.sin(env.t * 40) : 1;
      g.rotate(env.calm ? 0 : Math.sin(env.t * 0.9 + e.id) * 0.1);
      g.scale(swell, swell);
      const rim = CONTRAST[env.biome].rim;
      put(g, rim ? rimmed('mine', rim) : image('mine'));
      if (api.mineLit(e, env)) props.mineLamp(g, e.armed, env.biome);
      g.restore();
    },
    /** Veille : un éclat bref par seconde et demie. Armée : 3 battements par seconde au plus. */
    mineLit: (e, env) => (e.armed ? env.calm || Math.sin(env.t * 18) > -0.3 : (env.t * 0.65 + hash(e.id)) % 1 < 0.14),

    ventBody(g, e) { put(g, ventBody(e.w)); },
    ventJet(g, e, env) { props.drawVentJet(g, e.w, e.h, e.phase, e.ratio, env.t, env.biome, env.calm); },

    airPocket(g, e, env) {
      props.drawAirPocket(g, e.r, e.airMax > 0 ? clamp(e.air / e.airMax, 0, 1) : 0, env.t, e.id, env.calm);
    },
    current(g, e, env) { props.drawCurrent(g, e, env.t, env.biome, env.calm); },

    fish(g, e, env) {
      g.save();
      g.scale(e.facing < 0 ? -1 : 1, 1);
      g.rotate(uprightAngle(Math.atan2(e.vy, e.vx || 1), e.facing, 0.6));
      swimPhase = env.t * 15 + e.id; swimAmp = 5;
      putWavy(g, fallback('goldfish'), 6, tailWave);
      g.restore();
    },

    shot(g, e, env) {
      const a = Math.atan2(e.dirY, e.dirX);
      g.save();
      if (e.gear === 'harpoon') {
        g.rotate(a);
        props.drawHarpoonWave(g, e.r, WAVE_HALF);
      } else {
        const f = Math.abs(e.vx) > 4 ? Math.sign(e.vx) : e.dirX < 0 ? -1 : 1;
        g.translate(0, Math.sin(env.t * 6) * 3);
        g.scale(f, 1);
        props.drawDecoy(g, env.t);
      }
      g.restore();
    },

    /* ---------------------------------------------------------------- Créatures */

    creature(g, e, env) {
      const stunned = e.state === 'stunned';
      const alert = e.state === 'alert';
      const wild = alert || e.state === 'chase';
      const jolt = alert && !env.calm ? Math.sin(env.t * 46) * 1.8 : 0;
      g.save();
      g.translate(jolt, 0);
      switch (e.kind) {
        case 'jellyfish': api.jelly(g, e, env, false); break;
        case 'shark': api.shark(g, e, env, false); break;
        case 'anglerfish': api.angler(g, e, env, false); break;
        case 'moray': api.moray(g, e, env, wild, stunned); break;
        default: api.leviathan(g, e, env, wild, stunned);
      }
      g.restore();
      const top = e.kind === 'leviathan' ? -120 : e.kind === 'moray' ? -40 : e.kind === 'jellyfish' ? -54 : -66;
      if (alert) { g.save(); g.translate(0, top); beasts.drawAlert(g, 0.4 + e.stateTime * 6, env.biome); g.restore(); }
      if (stunned) { g.save(); g.translate(0, top + 12); beasts.drawStun(g, env.t, e.kind === 'leviathan' ? 60 : 28, env.biome); g.restore(); }
    },

    /** lit = ne poser que les détails clairs, au-dessus de l'obscurité. */
    jelly(g, e, env, lit) {
      const stunned = e.state === 'stunned', rim = CONTRAST[env.biome].rim;
      const push = Math.max(0, Math.sin(e.anim));
      const s = lit ? glint(image('jellyfish'), 'jellyfish') : rim ? rimmed('jellyfish', rim) : image('jellyfish');
      g.rotate(clamp(e.angle, -0.4, 0.4));
      const sx = stunned ? 0.94 : 1 + 0.09 * (1 - push) - 0.05 * push, sy = stunned ? 0.9 : 1 - 0.07 * (1 - push) + 0.07 * push;
      g.scale(sx, sy);
      // Tranches horizontales : la cloche reste ferme, les filaments ondulent.
      const h = (s.worldWidth * s.h) / s.w, n = 9;
      const x0 = -s.pivot[0] * s.worldWidth, y0 = -s.pivot[1] * h;
      // Cloche d'un seul tenant : découpée, elle laisserait voir les jointures.
      const bell = 4;
      g.drawImage(s.img, 0, 0, s.w, (bell * s.h) / n + 1, x0, y0, s.worldWidth, (bell * h) / n + h / s.h);
      for (let i = bell; i < n; i++) {
        const k = clamp((i / n - 0.45) / 0.55, 0, 1), k2 = clamp(((i + 1) / n - 0.45) / 0.55, 0, 1);
        const a = stunned || env.calm ? 0 : k * 6 * Math.sin(e.anim * 1.2 - k * 3), b = stunned || env.calm ? 0 : k2 * 6 * Math.sin(e.anim * 1.2 - k2 * 3);
        g.save();
        g.transform(1, 0, (b - a) / (h / n), 1, x0 + a, y0 + (i * h) / n);
        const extra = i < n - 1 ? 1 : 0;
        g.drawImage(s.img, 0, (i * s.h) / n, s.w, s.h / n + extra, 0, 0, s.worldWidth, h / n + (extra * h) / s.h);
        g.restore();
      }
    },

    shark(g, e, env, lit) {
      const stunned = e.state === 'stunned', alert = e.state === 'alert', wild = alert || e.state === 'chase';
      const rim = CONTRAST[env.biome].rim;
      g.scale(e.facing < 0 ? -1 : 1, 1);
      g.rotate(stunned ? 0.5 : uprightAngle(e.angle, e.facing));
      if (alert) g.scale(0.95, 1.06);
      swimPhase = -e.anim; swimAmp = stunned ? 2 : wild ? 17 : 11;
      const png = assets?.get('shark');
      const id = png || !wild ? 'shark' : 'shark_open';
      putWavy(g, lit ? glint(image(id), id) : wild && rim ? rimmed(id, rim) : image(id), 12, tailWave);
      if (!wild) return;
      if (lit) beasts.drawSharkTeeth(g); else if (png) beasts.drawSharkMaw(g);
    },

    angler(g, e, env, lit) {
      const stunned = e.state === 'stunned', alert = e.state === 'alert', wild = alert || e.state === 'chase';
      g.scale(e.facing < 0 ? -1 : 1, 1);
      g.rotate(stunned ? 0.4 : uprightAngle(e.angle, e.facing));
      const gulp = alert ? 1 + 0.12 * Math.min(1, e.stateTime * 4) : wild ? 1.08 : 1 + (env.calm ? 0 : 0.02 * Math.sin(env.t * 1.6 + e.id));
      g.scale(gulp, gulp);
      swimPhase = -e.anim; swimAmp = wild ? 8 : 4;
      const s = image('anglerfish');
      putWavy(g, lit ? glint(s, 'anglerfish') : s, 8, tailWave);
      const [lx, ly] = api.lureAt(e, env);
      g.save(); g.translate(lx, ly); beasts.drawLure(g, env.t, CONTRAST[env.biome].contour); g.restore();
    },
    /** Leurre dans le repère du poisson : il oscille, un butin non. */
    lureAt(e, env) {
      lure[0] = beasts.ANGLER_LURE[0] + (env.calm ? 0 : Math.sin(env.t * 2.4 + e.id) * 5);
      lure[1] = beasts.ANGLER_LURE[1] + (env.calm ? 0 : Math.cos(env.t * 1.9 + e.id) * 3.4);
      return lure;
    },

    moray(g, e, env, wild, stunned) {
      const dx = e.x - e.originX, dy = e.y - e.originY;
      g.save();
      g.translate(-dx, -dy);
      beasts.drawMorayBody(g, dx, dy, env.t, env.biome);
      g.restore();
      g.scale(e.facing < 0 ? -1 : 1, 1);
      g.rotate(uprightAngle(e.angle, e.facing));
      beasts.drawMorayHead(g, stunned ? 0.1 : wild ? 1 : 0.22 + 0.16 * Math.sin(env.t * 2.2 + e.id));
    },

    leviathan(g, e, env, wild, stunned) {
      g.scale(e.facing < 0 ? -1 : 1, 1);
      g.rotate(stunned ? 0.16 : uprightAngle(e.angle, e.facing, 1));
      const amp = stunned ? 6 : wild ? 26 : 18;
      const n = beasts.LEVI_SEGMENTS;
      // De la queue vers la tête : chaque plaque recouvre la précédente.
      let x = 34;
      for (let i = 0; i < n; i++) { leviX[i] = x; x -= beasts.leviRadius(i) * 0.86; }
      const wave = (i) => (amp * (i + 1)) / n * 1.5 * Math.sin(e.anim * 0.55 - i * 0.62);
      g.save();
      g.translate(leviX[n - 1] - 12, wave(n - 1));
      g.rotate(Math.cos(e.anim * 0.55 - n * 0.62) * 0.5);
      put(g, fallback('levi_tail'));
      g.restore();
      for (let i = n - 1; i >= 0; i--) {
        const s = (leviSegments[i] ??= bakeSegment(i));
        g.save();
        g.translate(leviX[i], wave(i));
        g.rotate((wave(i) - wave(i + 1)) / 60);
        put(g, s);
        g.restore();
      }
      g.save();
      g.translate(76, wave(0) * 0.5);
      put(g, fallback(wild ? 'levi_head_open' : 'levi_head'));
      g.restore();
    },

    /* ---------------------------------------------------------------- Signaux au-dessus de l'obscurité */

    creatureSignal(g, e, env) {
      const c = CREATURES[e.kind], ink = CONTRAST[env.biome].contour;
      g.save();
      if (e.kind === 'jellyfish') api.jelly(g, e, env, true);
      else if (e.kind === 'shark') api.shark(g, e, env, true);
      else if (e.kind === 'anglerfish') api.angler(g, e, env, true);
      else {
        g.scale(e.facing < 0 ? -1 : 1, 1);
        g.rotate(uprightAngle(e.angle, e.facing, e.kind === 'leviathan' ? 1 : 1.2));
        if (e.kind === 'moray') {
          if (e.state === 'alert' || e.state === 'chase') beasts.drawMorayMaw(g, ink);
          disc(g, 11, -8, 4.2, c.eye, ink, 2.2); disc(g, 12.6, -7.6, 1.7, ink);
        } else {
          g.translate(76, 0);
          beasts.drawLeviEye(g);
          setLine(g, c.accent, 3); g.stroke(P('M-50,-18 L-10,-25 L-4,2 L-24,20 M-2,-56 L-6,-28 L40,-20 L68,8 M46,-40 L38,-20'));
        }
      }
      g.restore();
      if (e.state === 'alert') {
        g.save(); g.translate(0, e.kind === 'leviathan' ? -120 : e.kind === 'moray' ? -40 : -66);
        beasts.drawAlert(g, 0.4 + e.stateTime * 6, env.biome); g.restore();
      }
    },
    lootSignal(g, e, env) {
      const bob = env.calm ? 0 : Math.sin(env.t * 2.1 + e.id * 1.7) * 2.6;
      const c = LOOT[e.rarity] ?? LOOT.white;
      const r = e.rarity === 'relic' ? 24 : e.rarity === 'treasure' || e.itemId.startsWith('find_') ? 15 : 8;
      setLine(g, c.light, 2.4);
      g.beginPath(); g.arc(0, bob, r, 3.3, 4.9); g.stroke();
      disc(g, -r * 0.4, bob - r * 0.45, 2, LOOT.white.light);
    },
    chestSignal(g, e) {
      if (e.golden) { const id = e.opened ? 'gold_open' : 'gold_closed'; put(g, fallback(id)); } else {
        const id = e.opened ? 'chest_open' : 'chest_closed';
        put(g, glint(image(id), id));
      }
      if (e.progress > 0 && !e.opened) api.ring(g, 0, -74, 15, e.progress);
    },
    clamSignal(g, e, env) {
      const o = e.openness, s = clamImage(o);
      put(g, glint(s, hasClams() ? s.id : `clam_step${Math.round(o * CLAM_STEPS)}`));
      if (!e.taken && o > 0.45) { g.save(); g.translate(0, pearlY(o)); item(g, e.itemId, env, e.id); g.restore(); }
      if (e.phase === 'warn') props.shockMarks(g, 0, -34, 36, BIOMES[env.biome].danger, CONTRAST[env.biome].contour);
    },
    mineSignal(g, e, env) {
      g.rotate(env.calm ? 0 : Math.sin(env.t * 0.9 + e.id) * 0.1);
      put(g, glint(image('mine'), 'mine'));
      if (api.mineLit(e, env)) props.mineLamp(g, e.armed, env.biome);
    },

    /* ---------------------------------------------------------------- Hors du jeu */

    drawIcon(ctx, id, x, y, size) {
      ctx.save();
      ctx.translate(x + size / 2, y + size / 2);
      ctx.scale(size / 64, size / 64);
      drawIconArt(ctx, id);
      ctx.restore();
    },
    drawBiomeCard(ctx, biomeId, w, h) {
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
      drawCard(ctx, biomeId, w, h);
      ctx.restore();
    }
  };

  function bakeSegment(i) {
    const r = beasts.leviRadius(i);
    return bakeImage(r * 2.6 + 16, r * 3 + 16, r * 1.5 + 8, r * 1.7 + 8, res, (g) => beasts.drawLeviSegment(g, i));
  }
  return api;
}

const lure = [0, 0];
const leviX = new Float32Array(beasts.LEVI_SEGMENTS + 1);
