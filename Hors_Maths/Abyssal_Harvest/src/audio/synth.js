/**
 * Son procédural d'Abyssal Harvest : Web Audio pur, aucun fichier.
 *
 * Trajet : bruitages (à travers un filtre « eau » selon la profondeur) + musique
 *          → compresseur → volume général → écrêteur doux → sortie.
 * Chaque bruitage est une « voix » : ses nœuds sont débranchés dès que sa dernière source s'arrête.
 */
import { EVENTS } from '../core/eventBus.js';

/** Voix simultanées : au-delà de SOFT, les bruits secondaires (bulles) se taisent. */
const MAX_VOICES = 26;
const SOFT_VOICES = 14;
const SILENCE = 0.0001;
/** Marge avant l'écrêteur, compte tenu du gain de rattrapage du compresseur. */
const HEADROOM = 1.05;

/** Ambiance par lieu : gamme en demi-tons depuis `root` (Hz), timbre, rareté des notes (s), grave et bruit d'eau. */
const PLACES = {
  title: { root: 293.7, scale: [0, 2, 4, 7, 9, 12, 14], timbre: 'reed', gap: [5, 11], drone: 73.4, droneGain: 0.017, bed: [1100, 700], waves: 0.05, detail: 'gulls' },
  lagon: { root: 349.2, scale: [0, 2, 4, 7, 9, 12, 16], timbre: 'kalimba', gap: [4, 9], drone: 87.3, droneGain: 0.015, bed: [1000, 480], waves: 0.035, detail: 'shrimps' },
  kelp: { root: 293.7, scale: [0, 2, 3, 7, 9, 10, 14], timbre: 'reed', gap: [5, 11], drone: 73.4, droneGain: 0.02, bed: [760, 340], waves: 0.024, detail: 'stems' },
  epaves: { root: 220, scale: [0, 3, 5, 7, 10, 12, 15], timbre: 'bell', gap: [7, 14], drone: 55, droneGain: 0.023, bed: [620, 260], waves: 0.012, detail: 'hull' },
  fosse: { root: 415.3, scale: [0, 2, 6, 8, 12, 14, 18], timbre: 'glass', gap: [8, 16], drone: 51.9, droneGain: 0.026, bed: [420, 170], waves: 0.012, detail: 'song' },
  faille: { root: 146.8, scale: [0, 1, 5, 7, 8, 12, 13], timbre: 'horn', gap: [7, 14], drone: 49, droneGain: 0.03, bed: [380, 200], waves: 0.012, detail: 'rumble' }
};

/** Hauteur de base par rareté, en Hz ; le combo monte ensuite dans la gamme. */
const PEARL_NOTE = { common: 587.3, uncommon: 659.3, rare: 784, epic: 880, white: 587.3, blue: 659.3, gold: 784, black: 523.3, mythic: 880 };
const COMBO_STEPS = [0, 2, 4, 7, 9];
const FANFARES = {
  relic: { root: 392, steps: [0, 4, 7, 12, 16], pace: 0.13, tail: 1.6 },
  legendary: { root: 440, steps: [0, 4, 7, 11, 14, 19], pace: 0.12, tail: 1.9 },
  ultra: { root: 392, steps: [0, 7, 12, 16, 19, 24, 28, 31], pace: 0.16, tail: 3 },
  star: { root: 523.3, steps: [0, 7, 12], pace: 0.11, tail: 0.9 },
  achievement: { root: 440, steps: [0, 5, 9, 12], pace: 0.1, tail: 1.1 },
  unlock: { root: 349.2, steps: [0, 7, 9, 12], pace: 0.12, tail: 1.2 }
};

const semitone = (hz, n) => hz * 2 ** (n / 12);
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function defaultContext() {
  const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return Context ? new Context({ latencyHint: 'interactive' }) : null;
}

export function createAudio({ bus, getSettings, createContext = defaultContext }) {
  /** @type {AudioContext|null} */
  let ctx = null;
  /** Nœuds permanents, créés une fois avec le contexte. */
  let rack = null;
  let place = null;
  let wanted = 'title';
  let dead = false;
  let detach = [];
  let noteTimer = 0;
  let detailTimer = 0;
  let nextBeat = 0;
  let nextBreath = 0;
  let nextTune = 0;
  let paused = false;
  let unlockWatch = null;
  const voices = new Set();
  const lastPlayed = new Map();

  const live = () => ctx !== null && ctx.state === 'running';

  /* ---------------------------------------------------------------- Banc de mixage */

  function gainNode(value, ...targets) {
    const node = ctx.createGain();
    node.gain.value = value;
    for (const target of targets) node.connect(target);
    return node;
  }

  function filterNode(type, frequency, q, target) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    if (target) node.connect(target);
    return node;
  }

  /** Bruit blanc ou brun, raccordé en fondu pour boucler sans claquement. */
  function noiseBuffer(seconds, brown) {
    const n = Math.floor(seconds * ctx.sampleRate);
    const fade = Math.floor(0.25 * ctx.sampleRate);
    const raw = new Float32Array(n + fade);
    let last = 0;
    for (let i = 0; i < raw.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      raw[i] = brown ? last * 3.2 : white;
    }
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    out.set(raw.subarray(0, n));
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      out[i] = raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k);
    }
    return buffer;
  }

  /** Linéaire jusqu'à 0,75, puis arrondi : jamais au-dessus de 0,97. */
  function softCurve() {
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 1024) - 1;
      const a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22));
    }
    return curve;
  }

  function buildRack() {
    const clip = ctx.createWaveShaper();
    clip.curve = softCurve();
    clip.connect(ctx.destination);
    const master = gainNode(0, clip);
    const squeeze = ctx.createDynamicsCompressor();
    squeeze.threshold.value = -20;
    squeeze.knee.value = 14;
    squeeze.ratio.value = 4;
    squeeze.attack.value = 0.004;
    squeeze.release.value = 0.22;
    squeeze.connect(master);
    const sfx = gainNode(0, squeeze);
    const music = gainNode(0, squeeze);
    const water = filterNode('lowpass', 9000, 0.4, sfx);
    const veil = filterNode('lowpass', 12000, 0.3, music);
    // Écho court et mat, partagé par les notes et les fanfares.
    const echoIn = gainNode(1);
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.31;
    const damp = filterNode('lowpass', 1700, 0.3);
    const feedback = gainNode(0.34, delay);
    echoIn.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    damp.connect(squeeze);
    return {
      clip, master, squeeze, sfx, music, water, veil, echoIn, delay, damp, feedback,
      white: noiseBuffer(2, false), brown: noiseBuffer(7, true)
    };
  }

  /** Réglages vers les gains, en douceur. La courbe au carré suit l'oreille. */
  function applyVolumes(smooth = 0.06) {
    if (!rack) return;
    const { volume, music, sfx, muted } = getSettings();
    const t = ctx.currentTime;
    rack.master.gain.setTargetAtTime(muted ? 0 : HEADROOM * volume * volume, t, smooth);
    rack.sfx.gain.setTargetAtTime(sfx * sfx * 1.9, t, smooth);
    rack.music.gain.setTargetAtTime(music * music * (paused ? 0.6 : 1.6), t, smooth);
  }

  /* ---------------------------------------------------------------- Voix */

  /**
   * Ouvre une voix ; `build` y ajoute des sons (temps `at` relatifs au début).
   * @param {{minor?:boolean, clear?:boolean, music?:boolean, echo?:number}} options
   *   minor : peut être sacrifiée ; clear : sans filtre d'eau ; echo : part envoyée à l'écho
   */
  function play(options, build) {
    if (!live() || voices.size >= (options.minor ? SOFT_VOICES : MAX_VOICES)) return;
    const t0 = ctx.currentTime + 0.006;
    const target = options.music ? rack.veil : options.clear ? rack.sfx : rack.water;
    const out = gainNode(1, target);
    const nodes = [out];
    if (options.echo) {
      const send = gainNode(options.echo, rack.echoIn);
      out.connect(send);
      nodes.push(send);
    }
    const voice = { pending: 0, nodes };
    voices.add(voice);

    const close = () => {
      if (--voice.pending > 0) return;
      for (const node of nodes) node.disconnect();
      voices.delete(voice);
    };

    /** Source → filtre facultatif → enveloppe → panoramique facultatif → voix. */
    function chain(source, { at = 0, a = 0.006, h = 0, d = 0.2, g = 0.2, filter, f = 1000, to, q = 0.8, pan }) {
      const start = t0 + at;
      const end = start + a + h + d;
      const env = gainNode(0);
      env.gain.setValueAtTime(0, start);
      env.gain.linearRampToValueAtTime(g, start + a);
      env.gain.setValueAtTime(g, start + a + h);
      env.gain.exponentialRampToValueAtTime(SILENCE, end);
      env.gain.linearRampToValueAtTime(0, end + 0.012);
      let tail = env;
      if (filter) {
        const node = filterNode(filter, f, q, env);
        if (to) {
          node.frequency.setValueAtTime(f, start);
          node.frequency.exponentialRampToValueAtTime(to, end);
        }
        source.connect(node);
        nodes.push(node);
      } else {
        source.connect(env);
      }
      if (pan && ctx.createStereoPanner) {
        tail = ctx.createStereoPanner();
        tail.pan.value = pan;
        env.connect(tail);
        nodes.push(tail);
      }
      tail.connect(out);
      nodes.push(env, source);
      voice.pending += 1;
      source.onended = close;
      source.start(start);
      source.stop(end + 0.02);
      return { start, end };
    }

    build({
      /** Oscillateur : `hz` → `glide` ; `cut` = filtre { filter, f, to, q }. */
      tone({ type = 'sine', hz, glide, glideTime, wobble, cut, ...env }) {
        const source = ctx.createOscillator();
        source.type = type;
        source.frequency.value = hz;
        const { start, end } = chain(source, { ...env, ...cut });
        if (glide) {
          source.frequency.setValueAtTime(hz, start);
          source.frequency.exponentialRampToValueAtTime(glide, glideTime ? start + glideTime : end);
        }
        if (wobble) {
          const lfo = ctx.createOscillator();
          const depth = gainNode(wobble.depth, source.frequency);
          lfo.frequency.value = wobble.rate;
          lfo.connect(depth);
          lfo.start(start);
          lfo.stop(end + 0.02);
          nodes.push(lfo, depth);
        }
      },
      noise({ brown = false, filter = 'bandpass', ...env }) {
        const source = ctx.createBufferSource();
        source.buffer = brown ? rack.brown : rack.white;
        source.loop = true;
        source.loopStart = 0;
        chain(source, { filter, ...env });
      }
    });
    if (voice.pending === 0) { voice.pending = 1; close(); }
  }

  /** Vrai si `key` n'a pas sonné depuis `gap` secondes. */
  function due(key, gap) {
    if (!live()) return false;
    const t = ctx.currentTime;
    if (t - (lastPlayed.get(key) ?? -Infinity) < gap) return false;
    lastPlayed.set(key, t);
    return true;
  }

  /* ---------------------------------------------------------------- Briques sonores */

  function bubbles(s, n, { at = 0, span = 0.4, g = 0.07, low = 420, high = 1100 } = {}) {
    for (let i = 0; i < n; i++) {
      const hz = rand(low, high);
      s.tone({ hz, glide: hz * rand(1.5, 2.1), at: at + (i / n) * span + rand(0, 0.04), a: 0.004, d: rand(0.04, 0.1), g: g * rand(0.5, 1), pan: rand(-0.35, 0.35) });
    }
  }

  /** Cloche : partiels inharmoniques, les aigus s'éteignent d'abord. */
  function bell(s, hz, { at = 0, g = 0.14, d = 1.2, a = 0.004 } = {}) {
    s.tone({ hz, at, a, d, g });
    if (hz < 4000) s.tone({ hz: hz * 2.01, at, a, d: d * 0.55, g: g * 0.45 });
    if (hz < 2000) s.tone({ hz: hz * 3.93, at, a, d: d * 0.22, g: g * 0.2 });
  }

  function clink(s, at, g = 0.08) {
    const hz = rand(2300, 3200);
    s.tone({ type: 'triangle', hz, at, a: 0.002, d: 0.09, g });
    s.tone({ hz: hz * 1.51, at, a: 0.002, d: 0.05, g: g * 0.6 });
  }

  function thud(s, { at = 0, hz = 120, g = 0.4, d = 0.22 } = {}) {
    s.tone({ hz, glide: hz * 0.42, at, a: 0.004, d, g });
    s.noise({ filter: 'lowpass', f: 700, to: 160, at, a: 0.003, d: d * 0.5, g: g * 0.5 });
  }

  /** Grincement de bois ou de charnière : dents de scie lentes, à travers une résonance. */
  function creak(s, { at = 0, hz = 46, to = 70, d = 0.4, g = 0.1, f = 900 } = {}) {
    s.tone({ type: 'sawtooth', hz, glide: to, at, a: 0.03, d, g: g * 3, wobble: { rate: rand(7, 12), depth: hz * 0.14 }, cut: { filter: 'bandpass', f, to: f * 1.3, q: 5 } });
  }

  function fanfare({ root, steps, pace, tail }, at = 0) {
    play({ clear: true, echo: 0.3 }, (s) => {
      steps.forEach((step, i) => {
        const last = i === steps.length - 1;
        const hz = semitone(root, step);
        const start = at + i * pace;
        s.tone({ type: 'triangle', hz, at: start, a: 0.012, h: last ? 0.12 : 0, d: last ? tail : 0.3, g: 0.15 });
        s.tone({ hz: hz * 2, at: start, a: 0.008, d: last ? tail * 0.6 : 0.18, g: 0.05 });
      });
    });
  }

  /* ---------------------------------------------------------------- Ambiance */

  const TIMBRES = {
    kalimba(s, hz, at) {
      s.tone({ hz, at, a: 0.004, d: 1.3, g: 0.1 });
      s.tone({ hz: hz * 2.99, at, a: 0.002, d: 0.13, g: 0.03 });
    },
    reed(s, hz, at) {
      s.tone({ type: 'triangle', hz, at, a: 0.18, h: 0.2, d: 1.1, g: 0.06, wobble: { rate: 4.6, depth: hz * 0.004 }, cut: { filter: 'lowpass', f: 1300, q: 0.4 } });
    },
    bell(s, hz, at) { bell(s, hz, { at, a: 0.03, g: 0.06, d: 2.6 }); },
    glass(s, hz, at) {
      s.tone({ hz, at, a: 0.4, d: 2.8, g: 0.042 });
      s.tone({ hz: hz * 1.004, at, a: 0.5, d: 2.6, g: 0.034 });
    },
    horn(s, hz, at) {
      s.tone({ type: 'sawtooth', hz, at, a: 0.7, h: 0.3, d: 2, g: 0.055, cut: { filter: 'lowpass', f: 300, to: 200, q: 0.7 } });
      s.tone({ hz: hz / 2, at, a: 0.6, h: 0.3, d: 1.8, g: 0.06 });
    }
  };

  /** Une phrase de une à quatre notes, en marche au hasard dans la gamme, puis un long silence. */
  function phrase({ root, scale, timbre }) {
    play({ music: true, minor: true, echo: 0.22 }, (s) => {
      let degree = Math.floor(rand(0, scale.length));
      let at = 0;
      for (let left = Math.floor(rand(1, 4.99)); left > 0; left--) {
        TIMBRES[timbre](s, semitone(root, scale[degree]), at);
        degree = Math.min(scale.length - 1, Math.max(0, degree + pick([-2, -1, -1, 1, 1, 2])));
        at += rand(0.32, 0.95);
      }
    });
  }

  /** Petits signes de vie propres à chaque lieu. */
  const DETAILS = {
    gulls: () => play({ music: true, minor: true, echo: 0.4 }, (s) => {
      const pan = rand(-0.7, 0.7);
      for (let i = 0; i < Math.floor(rand(1, 3.9)); i++) {
        s.tone({ type: 'triangle', hz: 1250, glide: 820, at: i * 0.34, a: 0.05, d: 0.24, g: 0.014, pan, cut: { filter: 'bandpass', f: 1500, q: 1.5 } });
      }
    }),
    shrimps: () => play({ music: true, minor: true }, (s) => {
      for (let i = 0; i < 5; i++) s.noise({ filter: 'highpass', f: 3800, at: rand(0, 1.4), a: 0.001, d: 0.012, g: rand(0.02, 0.05), pan: rand(-0.8, 0.8) });
    }),
    stems: () => play({ music: true, minor: true }, (s) => {
      s.noise({ f: 380, to: 620, q: 1.2, a: 0.9, d: 1.4, g: 0.05, pan: rand(-0.6, 0.6) });
      bubbles(s, 4, { at: 0.6, span: 0.9, g: 0.018, low: 300, high: 700 });
    }),
    hull: () => play({ music: true, minor: true, echo: 0.35 }, (s) => {
      creak(s, { hz: rand(30, 42), to: rand(44, 60), d: rand(0.7, 1.3), g: 0.045, f: rand(380, 620) });
    }),
    song: () => play({ music: true, minor: true, echo: 0.6 }, (s) => {
      const hz = rand(150, 210);
      s.tone({ hz, glide: hz * pick([0.72, 1.36]), a: 0.7, h: 0.5, d: 1.8, g: 0.05, wobble: { rate: 3.1, depth: 3 }, pan: rand(-0.7, 0.7) });
    }),
    rumble: () => play({ music: true, minor: true }, (s) => {
      s.noise({ brown: true, filter: 'lowpass', f: 150, to: 60, a: 0.9, h: 0.4, d: 2.2, g: 0.3 });
      bubbles(s, 5, { at: 1, span: 1, g: 0.02, low: 180, high: 420 });
    })
  };

  /** Nappe continue : eau (bruit brun), ressac (bruit blanc filtré, houle lente) et grave très doux. */
  function openPlace(name) {
    const def = PLACES[name];
    const t = ctx.currentTime;
    const out = gainNode(0, rack.veil);
    out.gain.setTargetAtTime(1, t, 0.9);
    const nodes = [out];
    const sources = [];
    const loop = (buffer, target, offset) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(target);
      source.start(t, offset);
      sources.push(source);
    };
    const oscillator = (hz, target, type = 'sine') => {
      const source = ctx.createOscillator();
      source.type = type;
      source.frequency.value = hz;
      source.connect(target);
      source.start(t);
      sources.push(source);
    };
    const bed = filterNode('lowpass', def.bed[0], 0.3);
    const bedGain = gainNode(0.075, out);
    bed.connect(bedGain);
    loop(rack.brown, bed, rand(0, 6));
    const wash = filterNode('bandpass', 620, 0.5);
    const washGain = gainNode(def.waves, out);
    wash.connect(washGain);
    loop(rack.white, wash, rand(0, 1.5));
    const swell = gainNode(def.waves * 0.7, washGain.gain);
    oscillator(0.13, swell);
    const drone = gainNode(def.droneGain, out);
    oscillator(def.drone, drone);
    oscillator(def.drone * 1.503, gainFor(0.4, drone));
    oscillator(def.drone * 2.004, gainFor(0.35, drone));
    const breath = gainNode(def.droneGain * 0.45, drone.gain);
    oscillator(0.071, breath);
    nodes.push(bed, bedGain, wash, washGain, swell, drone, breath);

    function gainFor(value, target) {
      const node = gainNode(value, target);
      nodes.push(node);
      return node;
    }

    return {
      name, def,
      /** L'eau s'assourdit et le grave monte avec la profondeur. */
      tune(depth) {
        const now = ctx.currentTime;
        bed.frequency.setTargetAtTime(def.bed[0] + (def.bed[1] - def.bed[0]) * depth, now, 0.5);
        washGain.gain.setTargetAtTime(def.waves * (1 - 0.92 * depth), now, 0.5);
        swell.gain.setTargetAtTime(def.waves * 0.7 * (1 - 0.92 * depth), now, 0.5);
        drone.gain.setTargetAtTime(def.droneGain * (0.7 + 0.6 * depth), now, 0.8);
      },
      close(fade = 0.5) {
        const now = ctx.currentTime;
        const end = now + fade * 7;
        out.gain.cancelScheduledValues(now);
        out.gain.setTargetAtTime(0, now, fade);
        let left = sources.length;
        for (const source of sources) {
          source.onended = () => {
            source.disconnect();
            if (--left === 0) for (const node of nodes) node.disconnect();
          };
          source.stop(end);
        }
      }
    };
  }

  function stopTimers() {
    clearTimeout(noteTimer);
    clearTimeout(detailTimer);
    noteTimer = detailTimer = 0;
  }

  function startTimers() {
    stopTimers();
    if (!place || dead) return;
    const { def } = place;
    const later = (min, max, fn) => setTimeout(fn, rand(min, max) * 1000);
    const notes = () => { if (!paused) phrase(def); noteTimer = later(...def.gap, notes); };
    const details = () => { if (!paused) DETAILS[def.detail](); detailTimer = later(6, 15, details); };
    noteTimer = later(1.6, 3.5, notes);
    detailTimer = later(4, 9, details);
  }

  function enter(name) {
    if (!live() || place?.name === name) return;
    place?.close();
    place = openPlace(name);
    startTimers();
  }

  /* ---------------------------------------------------------------- Bruitages, un par événement */

  const heavy = { killed: true, drowned: true };
  const HANDLERS = {
    [EVENTS.DIVE_START]: () => {
      nextBreath = 0;
      play({ clear: true }, (s) => {
        s.noise({ f: 2600, to: 420, q: 0.5, a: 0.01, d: 0.75, g: 0.42 });
        thud(s, { hz: 95, g: 0.3, d: 0.3 });
        bubbles(s, 10, { at: 0.18, span: 0.9, g: 0.08 });
      });
    },
    [EVENTS.DIVE_END]: ({ result }) => {
      if (heavy[result.outcome]) {
        play({ echo: 0.35 }, (s) => {
          [0, -3, -7, -12].forEach((step, i) => s.tone({ type: 'triangle', hz: semitone(261.6, step), at: i * 0.24, a: 0.03, d: i === 3 ? 1.5 : 0.5, g: 0.17 }));
          bubbles(s, 9, { at: 0.2, span: 1.3, g: 0.07, low: 220, high: 620 });
        });
      }
    },
    [EVENTS.DEPOSIT]: ({ count = 1 }) => {
      play({ clear: true, echo: 0.12 }, (s) => {
        thud(s, { hz: 150, g: 0.28, d: 0.16 });
        const n = Math.min(9, 2 + count);
        for (let i = 0; i < n; i++) clink(s, 0.1 + i * 0.065 + rand(0, 0.02), 0.07);
        [0, 4, 7].forEach((step, i) => s.tone({ type: 'triangle', hz: semitone(523.3, step), at: 0.2 + i * 0.09, a: 0.01, d: i === 2 ? 0.8 : 0.25, g: 0.12 }));
      });
    },
    [EVENTS.DASH]: () => play({}, (s) => {
      s.noise({ f: 500, to: 1900, q: 0.9, a: 0.03, d: 0.24, g: 0.34 });
      s.tone({ hz: 170, glide: 82, a: 0.01, d: 0.2, g: 0.16 });
      bubbles(s, 5, { at: 0.08, span: 0.25, g: 0.05 });
    }),
    [EVENTS.HURT]: ({ source }) => {
      if (!due('hurt', 0.12)) return;
      play({ clear: true }, (s) => {
        thud(s, { hz: 165, g: 0.5, d: 0.26 });
        s.tone({ type: 'square', hz: 233, glide: 138, a: 0.004, d: 0.24, g: 0.09, cut: { filter: 'lowpass', f: 1100, q: 0.8 } });
        if (source === 'jellyfish') for (let i = 0; i < 4; i++) s.noise({ filter: 'highpass', f: 2600, at: i * 0.045, a: 0.001, d: 0.025, g: 0.12 });
        bubbles(s, 6, { at: 0.05, span: 0.3, g: 0.06 });
      });
    },
    [EVENTS.O2_LOW]: ({ active }) => {
      if (!active || !due('o2', 1.5)) return;
      play({ clear: true, echo: 0.12 }, (s) => {
        for (const at of [0, 0.22, 0.44]) { bell(s, 988, { at, g: 0.13, d: 0.3 }); bell(s, 740, { at: at + 0.1, g: 0.1, d: 0.24 }); }
      });
    },
    [EVENTS.AIR]: ({ kind }) => {
      if (!due('air', 0.9)) return;
      play({}, (s) => {
        s.noise({ f: 700, to: kind === 'surface' ? 2100 : 1300, q: 1.1, a: 0.22, d: 0.42, g: 0.38 });
        if (kind === 'pocket') bubbles(s, 9, { span: 0.8, g: 0.06, low: 260, high: 760 });
      });
    },
    [EVENTS.WALL]: ({ speed = 120 }) => {
      if (!due('wall', 0.25)) return;
      const force = clamp01(speed / 400);
      if (force > 0.12) play({ minor: true }, (s) => thud(s, { hz: 105, g: 0.12 + 0.2 * force, d: 0.13 }));
    },
    [EVENTS.PICKUP]: ({ rarity, combo = 1 }) => {
      if (rarity === 'legendary' || rarity === 'ultra') { fanfare(FANFARES[rarity]); return; }
      const step = COMBO_STEPS[Math.min(5, Math.max(1, combo)) - 1];
      if (rarity === 'treasure' || rarity === 'relic') {
        play({ clear: true, echo: 0.1 }, (s) => {
          for (let i = 0; i < 4; i++) clink(s, i * 0.05, 0.08);
          bell(s, semitone(392, step), { at: 0.04, g: 0.12, d: 0.5 });
        });
        return;
      }
      const hz = semitone(PEARL_NOTE[rarity] ?? PEARL_NOTE.white, step);
      play({ clear: true, echo: rarity === 'white' ? 0.08 : 0.22 }, (s) => {
        s.tone({ hz: hz * 0.5, glide: hz, glideTime: 0.045, a: 0.004, d: 0.1, g: 0.14 });
        bell(s, hz, { at: 0.035, g: 0.17, d: rarity === 'white' ? 0.35 : 0.65 });
        if (rarity === 'gold' || rarity === 'mythic') bell(s, semitone(hz, 7), { at: 0.12, g: 0.12, d: 0.7 });
        if (rarity === 'black') s.tone({ hz: hz / 2, at: 0.03, a: 0.02, d: 0.8, g: 0.14 });
        if (rarity === 'mythic') for (let i = 0; i < 4; i++) bell(s, semitone(hz, [12, 16, 19, 24][i]), { at: 0.22 + i * 0.07, g: 0.07, d: 0.9 });
      });
    },
    [EVENTS.NET_FULL]: () => {
      if (!due('full', 1.2)) return;
      play({ clear: true }, (s) => {
        creak(s, { hz: 60, to: 84, d: 0.24, g: 0.16, f: 700 });
        s.tone({ type: 'triangle', hz: 196, at: 0.04, a: 0.01, d: 0.14, g: 0.16 });
        s.tone({ type: 'triangle', hz: 165, at: 0.19, a: 0.01, d: 0.22, g: 0.16 });
      });
    },
    [EVENTS.BALLAST]: () => play({}, (s) => {
      s.tone({ hz: 420, glide: 130, a: 0.005, d: 0.2, g: 0.26 });
      bubbles(s, 5, { at: 0.06, span: 0.3, g: 0.06 });
    }),
    [EVENTS.COMBO]: ({ combo, previous }) => {
      if (combo > previous) {
        play({ clear: true, echo: 0.18 }, (s) => {
          const root = semitone(392, COMBO_STEPS[combo - 1] ?? 9);
          [0, 4, 7].forEach((step, i) => s.tone({ type: 'triangle', hz: semitone(root, step), at: 0.07 + i * 0.055, a: 0.006, d: 0.26, g: 0.11 }));
        });
      } else if (previous > 1 && due('combo-lost', 0.5)) {
        play({ minor: true }, (s) => s.tone({ type: 'triangle', hz: 311, glide: 196, a: 0.01, d: 0.3, g: 0.1 }));
      }
    },
    [EVENTS.NEAR_MISS]: () => play({ clear: true }, (s) => {
      s.noise({ f: 900, to: 3400, q: 1.6, a: 0.05, d: 0.18, g: 0.42 });
      bell(s, 1175, { at: 0.09, g: 0.13, d: 0.35 });
    }),
    [EVENTS.CLAM_WARN]: () => {
      if (due('clam-warn', 0.2)) play({ minor: true }, (s) => creak(s, { hz: 38, to: 74, d: 0.42, g: 0.13, f: 820 }));
    },
    [EVENTS.CLAM_SHUT]: ({ caught }) => {
      if (!due('clam', 0.08)) return;
      play({ minor: !caught }, (s) => {
        s.noise({ f: 1700, to: 700, q: 1.4, a: 0.001, d: 0.06, g: caught ? 0.6 : 0.34 });
        s.tone({ type: 'triangle', hz: 330, glide: 150, a: 0.002, d: 0.09, g: caught ? 0.34 : 0.2 });
        if (caught) thud(s, { hz: 130, g: 0.34, d: 0.2 });
      });
    },
    [EVENTS.CHEST_PROGRESS]: ({ ratio = 0 }) => {
      if (due('chest', 0.11)) play({ minor: true }, (s) => {
        s.noise({ f: 1300 + 900 * ratio, q: 3, a: 0.001, d: 0.03, g: 0.3 });
        s.tone({ type: 'triangle', hz: 210 + 160 * ratio, a: 0.002, d: 0.05, g: 0.13 });
      });
    },
    [EVENTS.CHALLENGE_START]: () => play({ clear: true, echo: 0.1 }, (s) => {
      clink(s, 0, 0.09);
      clink(s, 0.09, 0.07);
      bell(s, 392, { at: 0.12, g: 0.07, d: 0.4 });
    }),
    // Une erreur sonne doucement : on apprend, on n'est pas puni.
    [EVENTS.CHALLENGE_ANSWER]: ({ correct }) => play({ clear: true, echo: 0.1 }, (s) => {
      if (correct) [587.3, 880].forEach((hz, i) => bell(s, hz, { at: i * 0.09, g: 0.12, d: 0.5 }));
      else bell(s, 293.7, { g: 0.09, d: 0.5 });
    }),
    [EVENTS.CHEST_OPEN]: ({ golden }) => play({ clear: true, echo: 0.16 }, (s) => {
      creak(s, { hz: 52, to: 96, d: 0.3, g: 0.18, f: 760 });
      thud(s, { at: 0.26, hz: 140, g: 0.3, d: 0.16 });
      for (let i = 0; i < 6; i++) clink(s, 0.3 + i * 0.05, 0.07);
      [0, 4, 7, 12].slice(0, golden ? 4 : 3).forEach((step, i) => bell(s, semitone(golden ? 587.3 : 493.9, step), { at: 0.32 + i * 0.08, g: 0.1, d: 0.7 }));
    }),
    [EVENTS.RELIC]: () => fanfare(FANFARES.relic),
    [EVENTS.MINE_ARM]: () => play({}, (s) => {
      [0, 0.22, 0.38, 0.5].forEach((at) => s.tone({ type: 'square', hz: 880, at, a: 0.004, d: 0.055, g: 0.1, cut: { filter: 'lowpass', f: 2200, q: 0.6 } }));
      s.noise({ f: 2400, q: 4, a: 0.001, d: 0.04, g: 0.3 });
    }),
    [EVENTS.MINE_EXPLODE]: () => {
      if (!due('boom', 0.05)) return;
      play({}, (s) => {
        s.noise({ filter: 'lowpass', f: 2400, to: 90, a: 0.004, d: 0.95, g: 0.75 });
        s.tone({ hz: 118, glide: 30, a: 0.004, d: 0.7, g: 0.7 });
        bubbles(s, 10, { at: 0.25, span: 1, g: 0.06, low: 200, high: 620 });
      });
    },
    [EVENTS.VENT]: ({ phase }) => {
      if (phase === 'warn' && due('vent-warn', 0.3)) {
        play({ minor: true }, (s) => s.noise({ brown: true, filter: 'lowpass', f: 110, to: 420, a: 0.45, d: 0.35, g: 0.6 }));
      } else if (phase === 'active' && due('vent', 0.3)) {
        play({ minor: true }, (s) => {
          s.noise({ f: 480, to: 900, q: 0.6, a: 0.05, h: 0.25, d: 0.8, g: 0.3 });
          bubbles(s, 7, { span: 0.9, g: 0.05, low: 200, high: 560 });
        });
      }
    },
    [EVENTS.CREATURE_ALERT]: ({ kind }) => {
      if (!due('alert', 0.35)) return;
      const big = kind === 'leviathan';
      play({ clear: true, echo: big ? 0.4 : 0.1 }, (s) => {
        const hz = big ? 62 : kind === 'shark' ? 98 : 147;
        s.tone({ type: 'sawtooth', hz, glide: hz * (big ? 0.7 : 1.5), a: big ? 0.18 : 0.02, h: big ? 0.3 : 0.06, d: big ? 1.2 : 0.3, g: 0.26, wobble: { rate: big ? 13 : 21, depth: hz * 0.09 }, cut: { filter: 'lowpass', f: big ? 520 : 1000, q: 2.5 } });
        // Deux coups secs, reconnaissables entre tous les sons ronds du butin.
        for (const at of [0, 0.1]) s.tone({ type: 'square', hz: 622, at, a: 0.003, d: 0.06, g: 0.09, cut: { filter: 'lowpass', f: 2400, q: 0.6 } });
      });
    },
    [EVENTS.CREATURE_STUN]: () => play({ clear: true }, (s) => {
      s.tone({ hz: 740, glide: 260, a: 0.005, d: 0.5, g: 0.15, wobble: { rate: 15, depth: 60 } });
      bell(s, 1397, { at: 0.03, g: 0.05, d: 0.4 });
    }),
    [EVENTS.GEAR_FIRE]: ({ gear }) => play({}, (s) => {
      if (gear === 'decoy') {
        for (let i = 0; i < 5; i++) clink(s, i * 0.07, 0.06);
        s.tone({ hz: 260, glide: 520, a: 0.01, d: 0.16, g: 0.2 });
      } else {
        s.tone({ hz: 520, glide: 74, a: 0.004, d: 0.3, g: 0.4 });
        s.noise({ f: 2100, to: 350, q: 0.7, a: 0.004, d: 0.26, g: 0.34 });
      }
    }),
    [EVENTS.GEAR_READY]: () => {
      if (due('ready', 0.5)) play({ minor: true, clear: true }, (s) => {
        s.noise({ f: 2600, q: 5, a: 0.001, d: 0.025, g: 0.25 });
        s.tone({ hz: 784, at: 0.05, a: 0.004, d: 0.12, g: 0.07 });
      });
    },
    [EVENTS.WORLD_EVENT]: () => play({ clear: true, echo: 0.4 }, (s) => {
      [0, 7, 4, 12].forEach((step, i) => bell(s, semitone(659.3, step), { at: i * 0.12, g: 0.09, d: 0.7 }));
    }),
    [EVENTS.ACHIEVEMENT]: () => { if (due('achievement', 0.7)) fanfare(FANFARES.achievement, 0.12); },
    [EVENTS.STAR]: () => fanfare(FANFARES.star, 0.5),
    [EVENTS.PURCHASE]: ({ level }) => play({ clear: true, echo: 0.1 }, (s) => {
      // Tiroir-caisse, puis une note plus haute à chaque cran.
      for (let i = 0; i < 4; i++) clink(s, i * 0.045, 0.08);
      thud(s, { at: 0.12, hz: 170, g: 0.3, d: 0.14 });
      bell(s, semitone(392, COMBO_STEPS[level - 1] ?? 0), { at: 0.17, g: 0.15, d: 0.7 });
    }),
    [EVENTS.SETTINGS]: () => applyVolumes(),
    [EVENTS.UI]: ({ kind }) => {
      if (kind === 'hover' && !due('hover', 0.05)) return;
      play({ clear: true, minor: kind === 'hover' }, (s) => {
        if (kind === 'hover') s.noise({ f: 1500, q: 3, a: 0.001, d: 0.02, g: 0.07 });
        else if (kind === 'deny') {
          thud(s, { hz: 130, g: 0.2, d: 0.1 });
          thud(s, { at: 0.11, hz: 110, g: 0.2, d: 0.12 });
        } else {
          const back = kind === 'back';
          s.noise({ f: back ? 800 : 1200, q: 2, a: 0.001, d: 0.035, g: 0.28 });
          s.tone({ type: 'triangle', hz: back ? 260 : 330, glide: back ? 190 : 420, a: 0.003, d: 0.07, g: 0.12 });
        }
      });
    }
  };

  /* ---------------------------------------------------------------- Souffle et cœur, réglés par update() */

  function heartbeat(ratio) {
    const urgency = 1 - clamp01(ratio / 0.25);
    const now = ctx.currentTime;
    if (now < nextBeat) return;
    nextBeat = now + 1.05 - 0.63 * urgency;
    const g = 0.26 + 0.24 * urgency;
    play({ clear: true }, (s) => {
      for (const [at, k] of [[0, 1], [0.15, 0.7]]) {
        s.tone({ hz: 74, glide: 44, at, a: 0.008, d: 0.15, g: g * k });
        // Harmonique audible sur de petits haut-parleurs.
        s.tone({ type: 'triangle', hz: 148, glide: 88, at, a: 0.006, d: 0.09, g: g * k * 0.4 });
      }
    });
  }

  function breathe(low) {
    const now = ctx.currentTime;
    if (now < nextBreath) return;
    nextBreath = now + (low ? rand(2.6, 3.6) : rand(5, 8));
    play({ minor: true }, (s) => bubbles(s, Math.floor(rand(3, 7)), { span: 0.55, g: 0.028, low: 300, high: 820 }));
  }

  /* ---------------------------------------------------------------- Interface publique */

  function start() {
    if (dead || !live()) return;
    if (!rack) {
      rack = buildRack();
      applyVolumes(0.25);
    }
    enter(wanted);
    if (!noteTimer) startTimers();
    stopWatching();
  }

  /** Certains gestes (Échap, touches mortes) ne débloquent pas le son : on attend le bon. */
  function watch() {
    if (unlockWatch || dead || typeof window === 'undefined') return;
    unlockWatch = new AbortController();
    for (const type of ['pointerup', 'touchend', 'keydown']) {
      window.addEventListener(type, () => wake(), { signal: unlockWatch.signal, capture: true });
    }
  }
  function stopWatching() {
    unlockWatch?.abort();
    unlockWatch = null;
  }

  function wake() {
    if (dead || !ctx || ctx.state === 'closed') return;
    ctx.resume?.().then(start, () => {});
  }

  function unlock() {
    if (dead) return;
    if (!ctx) {
      try { ctx = createContext(); } catch { ctx = null; }
      if (!ctx) return;
      for (const [type, handler] of Object.entries(HANDLERS)) detach.push(bus.on(type, handler));
    }
    if (live()) start();
    else { watch(); wake(); }
  }

  return {
    unlock,
    /** @param {'title'|'dive'|'menu'} scene */
    setScene(scene, levelId) {
      wanted = scene === 'dive' && PLACES[levelId] ? levelId : 'title';
      paused = false;
      if (!rack) return;
      applyVolumes(0.3);
      rack.water.frequency.setTargetAtTime(9000, ctx.currentTime, 0.2);
      enter(wanted);
    },
    /** Appelé à chaque image pendant une plongée ; ne touche aux nœuds que dix fois par seconde. */
    update({ depthRatio, o2Low, o2Ratio, paused: nowPaused }) {
      if (!rack || !live()) return;
      if (nowPaused !== paused) {
        paused = nowPaused;
        applyVolumes(0.25);
      }
      if (paused) return;
      if (o2Low) heartbeat(o2Ratio); else nextBeat = 0;
      if (depthRatio > 0.01) breathe(o2Low);
      if (ctx.currentTime < nextTune) return;
      nextTune = ctx.currentTime + 0.1;
      const depth = clamp01(depthRatio);
      place?.tune(depth);
      rack.water.frequency.setTargetAtTime(9000 * (0.26 ** depth), ctx.currentTime, 0.2);
    },
    suspend() {
      stopTimers();
      if (live()) ctx.suspend().catch(() => {});
    },
    resume() {
      if (!ctx || dead) return;
      watch();
      wake();
    },
    destroy() {
      if (dead) return;
      dead = true;
      stopTimers();
      stopWatching();
      for (const off of detach) off();
      detach = [];
      voices.clear();
      place = rack = null;
      if (ctx && ctx.state !== 'closed') ctx.close?.().catch(() => {});
      ctx = null;
    },
    /** Pour les contrôles : nombre de voix en cours. */
    get voices() { return voices.size; }
  };
}
