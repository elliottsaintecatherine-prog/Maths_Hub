/** Le plongeur : figurine articulée en ciré jaune. Repère local : tête vers +x, dos vers -y. */
import { DIVER, LOOT, LINE, alpha, mix } from '../theme.js';
import { TAU, P, cel, flat, disc, strokeP, setLine, clamp } from './shapes.js';

const D = DIVER;
const SLEEVE = [3.4, 3.4];
const NONE = [];

/** Pose réutilisable, à remplir par l'appelant. */
export const createPose = () => ({
  facing: 1, angle: 0, kick: 0, speed: 0, dash: 0, load: 0, t: 0, rim: false, lamp: false, hurt: false, sway: 0, scared: false
});

function leg(g, x, y, swing, lag, far) {
  const suit = far ? D.suitShade : D.suit;
  g.save();
  g.translate(x, y);
  g.rotate(swing);
  setLine(g, D.ink, 12.4);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(-9, 0); g.stroke();
  setLine(g, suit, 7); g.stroke();
  g.translate(-10, 0);
  g.rotate(lag);
  // Palme : longue pale évasée, deux nervures.
  flat(g, P('M4,-4 L-4,-5 C-12,-8 -20,-9.5 -26,-8 C-24.5,-3 -24.5,3 -26,8 C-19,8.5 -11,7 -4,5 L4,4 Z'), far ? D.finsShade : D.fins, D.ink, LINE.body);
  strokeP(g, 'M-5,-1.6 L-22,-4 M-5,1.8 L-22,3.6', far ? mix(D.finsShade, D.ink, 0.35) : D.finsShade, 1.75);
  g.restore();
}

/** Filet à la ceinture : pend selon la pesanteur, gonfle avec le poids. */
export function drawNet(g, load, sway) {
  const r = 5.5 + 11.5 * clamp(load, 0, 1);
  g.save();
  g.rotate(sway);
  setLine(g, D.ink, 2.4);
  g.beginPath(); g.moveTo(0, -3); g.lineTo(0, 3); g.stroke();
  g.translate(0, 3);
  const bag = P('M-2,0 C-9,3 -11,9 -9,14 C-6,20 6,20 9,14 C11,9 9,3 2,0 Z');
  const k = r / 9.5;
  g.scale(k, k);
  g.fillStyle = alpha(D.stripeDark, 0.55); g.fill(bag);
  if (load > 0.02) {
    const n = load > 0.66 ? 5 : load > 0.33 ? 3 : 1;
    if (n > 3) { disc(g, -5, 8, 3.2, LOOT.blue.base, D.ink, 1.4 / k); disc(g, 5, 7, 3, LOOT.treasure.base, D.ink, 1.4 / k); }
    if (n > 1) { disc(g, -3.4, 13, 3.6, LOOT.gold.base, D.ink, 1.4 / k); disc(g, 4, 12.6, 3.4, LOOT.white.base, D.ink, 1.4 / k); }
    disc(g, 0, 10, 3.4, LOOT.white.base, D.ink, 1.4 / k);
  }
  setLine(g, D.stripe, 1.1 / k);
  g.stroke(P('M-8,5 L6,18 M-10,10 L0,19 M-3,1 L10,12 M8,5 L-6,18 M10,10 L0,19 M3,1 L-10,12'));
  setLine(g, D.ink, 2.6 / k);
  g.stroke(bag);
  g.restore();
}

export function drawDiver(g, pose) {
  // L'angle est ramené dans le demi-plan de `facing` : jamais la tête en bas.
  let a = pose.facing < 0 ? Math.PI - pose.angle : pose.angle;
  a = Math.atan2(Math.sin(a), Math.cos(a));
  a = clamp(a, -1.38, 1.38);
  const stroke = 0.16 + 0.42 * pose.speed;
  const swing = Math.sin(pose.kick) * stroke;
  const lag = Math.sin(pose.kick - 1.1) * stroke * 0.95;
  const breathe = Math.sin(pose.t * 1.9) * 0.012;

  g.save();
  g.scale(pose.facing < 0 ? -1 : 1, 1);
  g.rotate(a);
  g.scale(1 + 0.08 * pose.dash - breathe, 1 - 0.08 * pose.dash + breathe);

  leg(g, -9, 1, -swing + 0.1, -lag, true);
  // Bouteille et robinet
  g.save();
  g.rotate(-0.05);
  cel(g, P('M-13,-17 C-16,-17 -17,-10 -13,-9.5 L7,-9 C12,-9 12,-17 7,-17.5 Z'), { base: D.tank, shade: D.tankShade, light: D.tankLight, ink: D.ink }, { under: true, dark: 2.6, lit: 1.8 });
  flat(g, P('M9.5,-15.4 h4.4 v4.4 h-4.4 Z'), D.brass, D.ink, 2);
  g.restore();
  leg(g, -10, 5, swing + 0.05, lag, false);

  // Filet : sous le corps, vertical à l'écran.
  g.save();
  g.translate(-5, 8);
  g.rotate(-a);
  drawNet(g, pose.load, pose.sway);
  g.restore();

  // Corps en haricot
  cel(g, P('M-13,-2 C-14,-10 -4,-12 7,-11 C15,-10 17,-3 15,3 C13,10 5,12 -3,11.5 C-10,11 -12,5 -13,-2 Z'), { base: D.suit, shade: D.suitShade, light: D.suitLight, ink: D.ink }, {
    under: true, dark: 6, lit: 2, details: (k) => {
      strokeP(k, 'M-6,-13 C-3,-5 -3,5 -6,13', D.strap, 3.4);
      k.fillStyle = D.brass; k.fillRect(-6.4, 1.6, 4.4, 4.4);
    }
  });
  // Tuyau du détendeur
  strokeP(g, 'M12,-13 C20,-19 32,-13 28,5', D.ink, 3.6);

  // Capuche ronde et visage
  cel(g, P('M29.5,-3 A11.5,11.5 0 1 1 6.5,-3 A11.5,11.5 0 1 1 29.5,-3 Z'), { base: D.suit, shade: D.suitShade, light: D.suitLight, ink: D.ink }, { under: true, dark: 5, lit: 2.2 });
  flat(g, P('M21,-10.5 C28,-10 30,-5 29.6,0 C29,6 24,8.4 19.4,7 C16,5 15,-8 21,-10.5 Z'), D.skin, D.ink, 1.75);
  strokeP(g, 'M20,5.4 C23,7 26,6.4 28,4', D.skinShade, 1.75);
  // Masque : une seule vitre, un seul reflet oblique
  strokeP(g, 'M8,-5 L18,-5', D.mask, 3.6);
  flat(g, P('M17,-4 C17,-10 21,-11 25,-10.6 C30,-10 31.4,-7 31,-3.6 C30.6,0.4 27,1.4 23,1 C19,0.8 17,-0.6 17,-4 Z'), D.glass, D.mask, 3);
  if (pose.scared) {
    disc(g, 25, -4.8, 2.6, D.glassLight, D.ink, 1.2); disc(g, 25.6, -4.6, 1, D.ink);
  } else disc(g, 25.6, -4.4, 1.7, D.ink);
  strokeP(g, 'M20.4,-3.4 l3,-4.4', D.glassLight, 2.2);
  flat(g, P('M25,3 h5.6 a1.6,1.6 0 0 1 1.6,1.6 v2.4 a1.6,1.6 0 0 1 -1.6,1.6 h-5.6 Z'), D.brass, D.ink, 2);

  // Bras tendu rayé, gant et lampe
  const reach = 1 + 0.12 * pose.dash;
  g.beginPath();
  g.moveTo(6, 2); g.quadraticCurveTo(13, 14, 26 * reach, 11);
  setLine(g, D.ink, 11); g.stroke();
  setLine(g, D.stripe, 5.6); g.stroke();
  setLine(g, D.stripeDark, 5.6); g.lineCap = 'butt';
  g.setLineDash(SLEEVE); g.lineDashOffset = 1; g.stroke(); g.setLineDash(NONE); g.lineDashOffset = 0;
  g.save();
  g.translate(29 * reach, 10.4);
  g.rotate(-0.06);
  flat(g, P('M-2,-4.4 L8,-4.4 L13,-7 L13,7 L8,4.4 L-2,4.4 Z'), D.tankShade, D.ink, 2.6);
  flat(g, P('M12,-7 Q16.5,0 12,7 Z'), pose.lamp ? D.lamp : D.glass, D.ink, 2.2);
  disc(g, -1, 0.6, 4.4, D.skin, D.ink, 2.4);
  g.restore();

  if (pose.rim) strokeP(g, 'M-15,-18.6 L8,-19 M10,-14.6 C15,-17 22,-16.6 26,-13', D.rim, 1);
  g.restore();
}

/** Contour franc du corps entier : touche reçue ou élan. */
export function drawDiverBurst(g, r, spikes, turn, fill, ink) {
  g.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = turn + (i * TAU) / (spikes * 2);
    const k = i % 2 ? r * 0.62 : r * (0.86 + 0.14 * ((i * 7) % 5) / 4);
    g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  g.closePath();
  setLine(g, ink, LINE.body); g.stroke();
  g.fillStyle = fill; g.fill();
}
