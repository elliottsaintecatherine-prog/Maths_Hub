/**
 * Écran titre : la mer en coupe. Cinq strates découpées, une par biome, du lagon à la faille ;
 * le caseyeur en haut, le plongeur qui descend, et quelque chose de très grand tout en bas.
 * La composition porte à droite : le tiers gauche reste calme sous le menu.
 */
import { BIOMES, DIVER, OPACITY, alpha, mix } from '../theme.js';
import { TAU, clamp, hash, lerp, makeCanvas, put, setLine, smooth } from './shapes.js';
import { bakePlane, bakeCloud, bakeSkyline, SKYLINE_W, PLANE_W, PLANE_H } from './scenery.js';
import { paintSolid } from './terrain.js';
import { bakeDecor, bakeKelp, KELP_STEP } from './decor.js';
import { createPose, drawDiver } from './diver.js';
import { swell } from './backdrop.js';

const ORDER = ['lagon', 'kelp', 'epaves', 'fosse', 'faille'];
/** Eau de chaque strate : la teinte la plus reconnaissable du biome. */
const TONE = { lagon: 1, kelp: 1, epaves: 1, fosse: 1, faille: 2 };
const SEA = 0.27;
const LOOP_TIME = 64;

export function createTitle({ sprites }) {
  let w = 1280, h = 720, scale = 1;
  let lit = null, back = null, front = null, cloud = null, skyline = null, kelp = null;
  const pose = createPose();
  const env = { t: 0, biome: 'fosse', calm: false };
  const bubbles = Array.from({ length: 26 }, () => ({ x: 0, y: 0, r: 0, life: 0 }));
  let nextBubble = 0, breath = 0, dirty = true;
  const shark = { id: 3, kind: 'shark', state: 'patrol', stateTime: 0, facing: 1, angle: 0, anim: 0 };
  const jelly = { id: 5, kind: 'jellyfish', state: 'patrol', stateTime: 0, facing: 1, angle: 0, anim: 0 };
  const beast = { id: 7, kind: 'leviathan', state: 'patrol', stateTime: 0, facing: -1, angle: Math.PI, anim: 0 };

  const seaY = () => h * SEA;
  const layerY = (i) => seaY() + ((h - seaY()) * [0, 0.2, 0.4, 0.6, 0.79, 1][i]);
  const edge = (i, x) => layerY(i) + 9 * Math.sin(x * 0.0062 + i * 2.1) + 5 * Math.sin(x * 0.017 + i * 4.3);

  /** Paroi droite et amorce gauche : chaque strate a sa roche et sa corniche. */
  function cliffs(g) {
    ORDER.forEach((id, i) => {
      const y0 = layerY(i) + (i ? 6 : 26), y1 = layerY(i + 1) + 40, d = y1 - y0;
      const lip = w * [0.86, 0.9, 0.82, 0.885, 0.8][i], back0 = w * [0.95, 0.955, 0.93, 0.95, 0.9][i];
      paintSolid(g, [[w + 80, y0 - 30], [back0 + 26, y0 - 12], [back0, y0 + d * 0.3], [back0 - 14, y0 + d * 0.5], [lip + 24, y0 + d * 0.54], [lip, y0 + d * 0.62], [lip + 18, y0 + d * 0.84], [lip + 46, y1 + 40], [w + 80, y1 + 60]], id, 31 + i, id === 'faille' ? 'basalt' : 'rock');
      const l = w * [0.05, 0.03, 0.07, 0.04, 0.09][i];
      paintSolid(g, [[-80, y0 - 20], [l * 0.3, y0], [l * 0.4, y0 + d * 0.48], [l, y0 + d * 0.56], [l + 12, y0 + d * 0.7], [l * 0.6, y1 + 40], [-80, y1 + 50]], id, 57 + i, id === 'faille' ? 'basalt' : 'rock');
      const put1 = (kind, u, s) => {
        const img = bakeDecor(kind, id, s, scale);
        g.save(); g.translate(lerp(lip + 20, back0 - 8, u), y0 + d * 0.55 + (1 - u) * 6 + 9); put(g, img); g.restore();
      };
      if (id === 'lagon') { put1('coral_tube', 0.85, 0.8); put1('coral_fan', 0.2, 0.8); }
      if (id === 'epaves') { put1('wreck_rib', 0.75, 0.75); put1('wreck_barrel', 0.12, 0.7); }
      if (id === 'fosse') { put1('glow_plant', 0.7, 0.9); put1('glow_shroom', 0.1, 0.8); }
      if (id === 'faille') { put1('chimney', 0.75, 0.6); }
    });
  }

  function bake() {
    dirty = false;
    back = makeCanvas(w * scale, h * scale);
    const g = back.getContext('2d');
    g.scale(scale, scale);
    const sky = g.createLinearGradient(0, 0, 0, seaY());
    sky.addColorStop(0, BIOMES.lagon.sky[0]); sky.addColorStop(1, BIOMES.lagon.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, w, seaY() + 10);
    // Soleil plein, sans halo : deux disques francs.
    const sx = w * 0.4, sy = seaY() - 66;
    g.fillStyle = mix(BIOMES.lagon.sky[1], DIVER.suitLight, 0.45); g.beginPath(); g.arc(sx, sy, 58, 0, TAU); g.fill();
    g.fillStyle = mix(BIOMES.lagon.sky[1], DIVER.suitLight, 0.9); g.beginPath(); g.arc(sx, sy, 40, 0, TAU); g.fill();
    skyline = bakeSkyline('lagon', scale);
    g.drawImage(skyline.img, w * 0.5 - 1000, seaY() - 180, SKYLINE_W, 190);
    g.fillStyle = mix(BIOMES.lagon.water[0], BIOMES.lagon.water[1], 0.5); g.fillRect(0, seaY() - 8, w, 30);

    // Strates : du haut vers le bas, chaque feuille recouvre la précédente.
    lit = new Path2D();
    lit.moveTo(0, seaY() + 4); lit.lineTo(w, seaY() + 4);
    for (let x = w + 20; x >= -20; x -= 20) lit.lineTo(x, edge(2, x) - 3);
    lit.closePath();
    ORDER.forEach((id, i) => {
      const b = BIOMES[id];
      const shape = new Path2D();
      shape.moveTo(-10, h + 20);
      for (let x = -10; x <= w + 20; x += 20) shape.lineTo(x, i ? edge(i, x) : seaY());
      shape.lineTo(w + 20, h + 20); shape.closePath();
      if (i) { g.save(); g.translate(0, -7); g.fillStyle = alpha(b.rockInk, 0.3); g.fill(shape); g.restore(); }
      g.save(); g.clip(shape);
      g.fillStyle = b.water[TONE[id]]; g.fillRect(0, layerY(i) - 30, w, h);
      if (id === 'faille') {
        const glow = g.createLinearGradient(0, layerY(4), 0, h);
        glow.addColorStop(0, b.water[1]); glow.addColorStop(1, b.water[2]);
        g.fillStyle = glow; g.fillRect(0, layerY(4) - 30, w, h);
      }
      // Silhouettes du biome, à deux distances.
      const far = bakePlane(id, 0, 0.8), mid = bakePlane(id, 1, 0.8);
      const lay = (img, zoom, dx, dy, a) => {
        g.globalAlpha = a;
        for (let x = -dx * zoom; x < w; x += PLANE_W * zoom) g.drawImage(img, x, layerY(i) - dy * zoom, PLANE_W * zoom, PLANE_H * zoom);
      };
      lay(far, 0.5, 260 + i * 190, 120, OPACITY.far);
      lay(mid, 0.46, 90 + i * 230, id === 'kelp' ? 60 : 350, OPACITY.mid * 0.7);
      g.globalAlpha = 1;
      if (i) { setLine(g, mix(b.water[TONE[id]], b.particle, 0.45), 5); g.stroke(shape); }
      g.restore();
    });
    cliffs(g);
    // Voile du menu : le tiers gauche s'assombrit d'un ton, sans texture en plus.
    const veil = g.createLinearGradient(0, 0, w * 0.5, 0);
    veil.addColorStop(0, alpha(BIOMES.epaves.dark, 0.34)); veil.addColorStop(1, alpha(BIOMES.epaves.dark, 0));
    g.fillStyle = veil; g.fillRect(0, seaY(), w * 0.5, h);
    cloud = bakeCloud('lagon', scale);
    kelp = bakeKelp('kelp', scale);
    front = true;
  }

  function strand(g, x, y, n, t, seed) {
    let prev = 0;
    const s = 0.72;
    for (let i = 0; i < n; i++) {
      const next = 9 * ((i + 1) / n) * Math.sin(t * 1.1 + seed - i * 0.5);
      g.save(); g.translate(x + prev, y - i * KELP_STEP * s); g.transform(i % 2 ? s : -s, 0, -(next - prev) / KELP_STEP, s, 0, 0);
      put(g, kelp[i === n - 1 ? 4 : i % 4]);
      g.restore();
      prev = next;
    }
  }

  /** Rayons, coupés net par la troisième strate. */
  function rays(g, t) {
    const b = BIOMES.lagon;
    g.save(); g.clip(lit);
    g.fillStyle = b.sky[1];
    for (let i = 0; i < 6; i++) {
      const x = w * (0.02 + i * 0.19) + 14 * Math.sin(t * 0.25 + i * 2), top = 40 + 60 * hash(i), l = h * (0.5 + 0.12 * hash(i * 3));
      for (let k = 0; k < 2; k++) {
        const q = l * (1 - 0.35 * k);
        g.globalAlpha = 0.085 * (1 + 0.4 * Math.sin(t * 0.5 + i));
        g.beginPath(); g.moveTo(x, seaY()); g.lineTo(x + top, seaY()); g.lineTo(x + top * 1.5 + q * 0.4, seaY() + q); g.lineTo(x + q * 0.4, seaY() + q); g.closePath(); g.fill();
      }
    }
    g.globalAlpha = 1;
    g.restore();
  }

  function creature(g, e, x, y, s, biome) {
    env.biome = biome;
    g.save(); g.translate(x, y); g.scale(s, s); sprites.creature(g, e, env); g.restore();
  }

  return {
    resize(vw, vh, pixelScale) { w = vw; h = vh; scale = pixelScale; dirty = true; },
    draw(g, time, frameDt, calm) {
      if (dirty || !front) bake();
      const t = calm ? 6 : time;
      env.t = t; env.calm = calm;
      g.drawImage(back, 0, 0, w, h);
      for (let i = 0; i < 4; i++) {
        const span = w + 340, x = ((i * 390 + 120 + t * (5 + i * 1.6)) % span) - 170, s = 0.7 + 0.35 * hash(i * 3);
        g.save(); g.translate(x, seaY() * (0.2 + 0.17 * i) + 16); g.scale(s, s); put(g, cloud); g.restore();
      }
      rays(g, t);

      // Vie de chaque strate
      const line = w < 700 ? 0.56 : 0.66;
      strand(g, w * 0.925, layerY(2) + 6, 5, t, 1); strand(g, w * 0.965, layerY(2) - 4, 4, t, 2.4);
      jelly.anim = t * 2.2;
      creature(g, jelly, w * 0.8, layerY(1) + (layerY(2) - layerY(1)) * 0.5 + 9 * Math.sin(t * 0.7), 0.66, 'kelp');
      const run = (t * 0.028) % 2, dir = run < 1 ? 1 : -1;
      shark.facing = dir; shark.angle = dir > 0 ? 0 : Math.PI; shark.anim = t * 4;
      creature(g, shark, w * 0.56 - w * 0.2 * Math.cos(((run % 2) * TAU) / 2), layerY(2) + (layerY(3) - layerY(2)) * 0.5 + 6 * Math.sin(t * 0.5), 0.62, 'epaves');

      // La bête : elle glisse dans la strate du bas, l'œil ouvert.
      const pass = w * 0.68 + w * 0.1 * Math.sin(t * 0.09);
      beast.anim = t * 2.4;
      beast.state = Math.sin(t * 0.21) > 0.86 ? 'chase' : 'patrol';
      creature(g, beast, pass, lerp(layerY(4), h, 0.56) + 6 * Math.sin(t * 0.4), clamp(w / 1280, 0.55, 1) * 0.86, 'faille');

      // Bateau et surface
      const bx = w * line - (w < 700 ? 0 : 60), sea = seaY();
      const wave = calm ? 0 : t;
      g.save();
      g.translate(bx, sea + swell(bx, wave) + 2);
      g.rotate((swell(bx + 60, wave) - swell(bx - 60, wave)) / 170);
      const bs = clamp(w / 1100, 0.7, 1.12); g.scale(bs, bs);
      sprites.boat(g, BIOMES.lagon.water[0]);
      g.restore();
      for (let k = 0; k < 2; k++) {
        g.beginPath();
        for (let x = -20; x <= w + 20; x += 20) g.lineTo(x, sea + swell(x, wave));
        setLine(g, k ? DIVER.glassLight : BIOMES.lagon.rockInk, k ? 3.4 : 6.6); g.stroke();
      }

      // Plongeur : descente en deux tiers du cycle, remontée filet plein.
      const u = calm ? 0.32 : (t % LOOP_TIME) / LOOP_TIME;
      const down = u < 0.66, k = down ? smooth(u / 0.66) : 1 - smooth((u - 0.66) / 0.34);
      const y0 = sea + 62, y1 = lerp(layerY(3), layerY(4), 0.62);
      const dx = w * line + (w < 700 ? 30 : 40) + 46 * Math.sin(k * 9), dy = lerp(y0, y1, k) + 5 * Math.sin(t * 1.3);
      const side = Math.cos(k * 9) * (down ? 1 : -1) >= 0 ? 1 : -1;
      pose.facing = side;
      const pitch = (down ? 0.62 : -0.8) * Math.min(1, Math.sin(u * TAU * 1.5) ** 2 * 3 + 0.35);
      pose.angle = side > 0 ? pitch : Math.PI - pitch;
      pose.kick = t * 6; pose.speed = 0.7; pose.t = t; pose.load = down ? 0.08 : 0.85;
      const deep = smooth((dy - layerY(2)) / (layerY(4) - layerY(2)));
      pose.lamp = deep > 0.1; pose.rim = deep > 0.5;
      // Filin jusqu'au bateau
      setLine(g, alpha(DIVER.stripe, 0.75), 1.75);
      g.beginPath(); g.moveTo(bx + 40, sea + 4);
      g.bezierCurveTo(bx + 60, lerp(sea, dy, 0.4), dx - 40 + 14 * Math.sin(t * 0.6), lerp(sea, dy, 0.7), dx, dy - 4); g.stroke();
      if (deep > 0.1) {
        g.fillStyle = DIVER.lamp;
        for (let q = 0; q < 2; q++) {
          const range = q ? 150 : 190, half = q ? 0.3 : 0.44;
          g.globalAlpha = 0.17 * deep;
          g.beginPath(); g.moveTo(dx + Math.cos(pose.angle) * 34, dy + Math.sin(pose.angle) * 34);
          for (let i = 0; i <= 16; i++) { const a = pose.angle - half + (half * i) / 8, r = range * (1 - 0.07 * Math.abs(i / 8 - 1) ** 5); g.lineTo(dx + Math.cos(a) * r, dy + Math.sin(a) * r); }
          g.closePath(); g.fill();
        }
        g.globalAlpha = 1;
      }
      g.save(); g.translate(dx, dy); const ds = 1.12; g.scale(ds, ds); drawDiver(g, pose); g.restore();

      // Bulles
      breath -= calm ? 0 : frameDt;
      if (breath < 0) {
        breath = 1.5;
        for (let i = 0; i < 4; i++) { const b = bubbles[nextBubble++ % bubbles.length]; b.x = dx + side * 22 + i * 3; b.y = dy - 8 - i * 9; b.r = 2.4 + 3.4 * hash(nextBubble); b.life = 1; }
      }
      for (const b of bubbles) {
        if (b.life <= 0) continue;
        b.y -= (46 + b.r * 5) * frameDt; b.x += Math.sin(t * 5 + b.r * 9) * 14 * frameDt;
        if (b.y < sea + 6) { b.life = 0; continue; }
        g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU);
        setLine(g, alpha(DIVER.ink, 0.6), 3); g.stroke(); setLine(g, DIVER.glass, 1.75); g.stroke();
      }
    },
    destroy() { back = cloud = skyline = kelp = null; front = null; }
  };
}
