// موتور صوتی بازی‌ها — همه افکت‌ها به‌صورت زنده با Web Audio API سنتز می‌شوند (بدون فایل صوتی)

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function getNoiseBuffer(ac) {
  if (noiseBuffer && noiseBuffer.sampleRate === ac.sampleRate) return noiseBuffer;
  const len = Math.floor(ac.sampleRate * 2);
  noiseBuffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

/** بازکردن قفل صدا با نخستین لمس/کلیک کاربر */
export function unlockAudio() {
  getCtx();
}

export function setMuted(m) {
  muted = !!m;
  if (master && ctx) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02);
  }
}

export function isMuted() {
  return muted;
}

function route(ac, source, gain, pan = 0) {
  if (pan && typeof ac.createStereoPanner === 'function') {
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(gain).connect(p).connect(master);
  } else {
    source.connect(gain).connect(master);
  }
}

/**
 * یک نُت ساده با پوش حجم (envelope).
 */
function tone(ac, {
  freq = 440,
  type = 'sine',
  dur = 0.15,
  gain = 0.1,
  attack = 0.008,
  release = 0.1,
  when = 0,
  slideTo = null,
  slideFrom = null,
  pan = 0,
  lowpass = 0,
} = {}) {
  const t0 = ac.currentTime + Math.max(0, when);
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  if (slideFrom) {
    osc.frequency.setValueAtTime(Math.max(20, slideFrom), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq), t0 + dur);
  } else {
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  }
  const peak = Math.max(0.0003, gain);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + Math.max(0.003, attack));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + release);
  if (lowpass > 0) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(lowpass, t0);
    osc.connect(f);
    route(ac, f, g, pan);
  } else {
    route(ac, osc, g, pan);
  }
  osc.start(t0);
  osc.stop(t0 + dur + release + 0.08);
}

function chord(ac, freqs, { step = 0.055, when = 0, ...opts } = {}) {
  freqs.forEach((f, i) => tone(ac, { ...opts, freq: f, when: when + i * step }));
}

function noise(ac, {
  dur = 0.12,
  gain = 0.05,
  freq = 1200,
  sweepTo = null,
  q = 0.9,
  type = 'bandpass',
  when = 0,
  attack = 0.008,
  pan = 0,
} = {}) {
  const t0 = ac.currentTime + Math.max(0, when);
  const src = ac.createBufferSource();
  src.buffer = getNoiseBuffer(ac);
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(Math.max(40, freq), t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g);
  if (pan && typeof ac.createStereoPanner === 'function') {
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p).connect(master);
  } else {
    g.connect(master);
  }
  src.start(t0, Math.random() * 1.5);
  src.stop(t0 + dur + 0.05);
}

/** اجرای امن یک افکت (اگر صدا در دسترس نبود یا قطع بود، بی‌صدا رد می‌شود) */
function play(fn, { force = false } = {}) {
  const ac = force ? (typeof window !== 'undefined' ? getCtx() : null) : getCtx();
  if (!ac || (muted && !force)) return;
  try {
    fn(ac);
  } catch {
    /* بی‌صدا */
  }
}

export const sounds = {
  click: () => play((ac) => {
    tone(ac, { freq: 720, type: 'triangle', dur: 0.035, gain: 0.05, release: 0.04 });
    tone(ac, { freq: 1080, type: 'sine', dur: 0.03, gain: 0.025, when: 0.015 });
  }),
  hover: () => play((ac) => tone(ac, { freq: 1320, type: 'sine', dur: 0.025, gain: 0.018, release: 0.03 })),
  pop: () => play((ac) => tone(ac, { freq: 620, type: 'sine', dur: 0.07, gain: 0.06, slideFrom: 320, release: 0.06 })),
  select: () => play((ac) => {
    tone(ac, { freq: 660, type: 'sine', dur: 0.07, gain: 0.05 });
    tone(ac, { freq: 880, type: 'sine', dur: 0.08, gain: 0.04, when: 0.05 });
  }),
  pickup: () => play((ac) => tone(ac, { freq: 760, type: 'triangle', dur: 0.09, gain: 0.07, slideFrom: 420, release: 0.08 })),
  drop: () => play((ac) => {
    tone(ac, { freq: 500, type: 'sine', dur: 0.08, gain: 0.06, slideTo: 380 });
    noise(ac, { dur: 0.05, gain: 0.025, freq: 2400, q: 0.7 });
  }),
  whoosh: () => play((ac) => noise(ac, { dur: 0.26, gain: 0.045, freq: 480, sweepTo: 1700, q: 0.7 })),
  snap: () => play((ac) => {
    tone(ac, { freq: 1320, type: 'sine', dur: 0.06, gain: 0.065, slideFrom: 880, release: 0.09 });
    tone(ac, { freq: 1760, type: 'sine', dur: 0.07, gain: 0.03, when: 0.03 });
  }),
  correct: () => play((ac) => {
    chord(ac, [523.25, 659.25, 783.99, 1046.5], { type: 'sine', dur: 0.22, gain: 0.07, step: 0.055 });
    chord(ac, [1318.5, 1567.98], { type: 'sine', dur: 0.18, gain: 0.03, step: 0.05, when: 0.24 });
  }),
  wrong: () => play((ac) => {
    tone(ac, { freq: 196, type: 'sawtooth', dur: 0.14, gain: 0.05, slideTo: 150, lowpass: 900, release: 0.08 });
    tone(ac, { freq: 155, type: 'sawtooth', dur: 0.18, gain: 0.045, slideTo: 110, lowpass: 700, when: 0.1, release: 0.1 });
    noise(ac, { dur: 0.08, gain: 0.03, freq: 220, q: 1, type: 'lowpass' });
  }),
  errorSoft: () => play((ac) => tone(ac, { freq: 240, type: 'triangle', dur: 0.12, gain: 0.05, slideTo: 190, release: 0.08 })),
  starSparkle: () => play((ac) => {
    [1567.98, 2093, 2637, 1975.5, 2349.3].forEach((f, i) =>
      tone(ac, { freq: f, type: 'sine', dur: 0.16, gain: 0.03, when: i * 0.045, release: 0.18, pan: (i % 2 ? 1 : -1) * 0.25 })
    );
  }),
  hint: () => play((ac) => chord(ac, [659.25, 830.6, 987.77], { type: 'sine', dur: 0.16, gain: 0.04, step: 0.07 })),
  infoOpen: () => play((ac) => tone(ac, { freq: 780, type: 'sine', dur: 0.07, gain: 0.045, slideFrom: 520, release: 0.08 })),
  panelClose: () => play((ac) => tone(ac, { freq: 420, type: 'sine', dur: 0.07, gain: 0.04, slideFrom: 700, release: 0.06 })),
  stageClear: () => play((ac) => {
    chord(ac, [523.25, 659.25, 783.99, 1046.5], { type: 'triangle', dur: 0.2, gain: 0.075, step: 0.07 });
    chord(ac, [783.99, 987.77, 1174.66, 1567.98], { type: 'sine', dur: 0.32, gain: 0.055, step: 0.06, when: 0.3 });
    noise(ac, { dur: 0.5, gain: 0.018, freq: 5200, sweepTo: 9000, q: 1.2, when: 0.25 });
  }),
  gameComplete: () => play((ac) => {
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    seq.forEach((f, i) => tone(ac, { freq: f, type: 'triangle', dur: 0.2, gain: 0.075, when: i * 0.11 }));
    chord(ac, [523.25, 783.99, 1046.5, 1567.98], { type: 'sine', dur: 0.7, gain: 0.055, step: 0.02, when: seq.length * 0.11 + 0.05 });
    chord(ac, [2093, 2637], { type: 'sine', dur: 0.3, gain: 0.025, step: 0.06, when: seq.length * 0.11 + 0.15 });
  }),
  record: () => play((ac) => {
    chord(ac, [783.99, 1046.5, 1318.5, 1567.98, 2093], { type: 'triangle', dur: 0.22, gain: 0.065, step: 0.06 });
    chord(ac, [1567.98, 2093, 2637], { type: 'sine', dur: 0.4, gain: 0.035, step: 0.05, when: 0.36 });
  }),
  meteor: () => play((ac) => {
    noise(ac, { dur: 0.32, gain: 0.035, freq: 2200, sweepTo: 420, q: 0.8 });
    tone(ac, { freq: 620, type: 'sine', dur: 0.24, gain: 0.018, slideFrom: 1500, release: 0.1 });
  }),
  meteorBurst: () => play((ac) => {
    noise(ac, { dur: 0.65, gain: 0.05, freq: 3200, sweepTo: 300, q: 0.7 });
    tone(ac, { freq: 220, type: 'sine', dur: 0.4, gain: 0.05, slideFrom: 900, release: 0.3 });
    chord(ac, [1318.5, 1567.98, 2093, 2637], { type: 'sine', dur: 0.2, gain: 0.03, step: 0.05, when: 0.12 });
  }),
  timeTick: () => play((ac) => tone(ac, { freq: 980, type: 'sine', dur: 0.025, gain: 0.02, release: 0.02 })),
  unlock: () => play((ac) => {
    chord(ac, [392, 493.88, 587.33, 783.99], { type: 'triangle', dur: 0.18, gain: 0.06, step: 0.06 });
    noise(ac, { dur: 0.4, gain: 0.015, freq: 4200, sweepTo: 7000, q: 1.1, when: 0.1 });
  }),
  reveal: () => play((ac) => chord(ac, [392, 523.25, 659.25, 783.99], { type: 'sine', dur: 0.3, gain: 0.055, step: 0.05 })),
  tickGood: () => play((ac) => tone(ac, { freq: 880, type: 'sine', dur: 0.05, gain: 0.035 })),
};

/* ============================================================
   افکت‌های بازی‌های سوم‌شخص
============================================================ */

Object.assign(sounds, {
  crystal: (chain = 1) => {
    const base = 660;
    play((ac) => {
      const steps = [0, 4, 7, 12, 16];
      for (let i = 0; i < 3; i++) {
        const semi = steps[Math.min(steps.length - 1, (chain - 1 + i) % steps.length)] + Math.floor((chain - 1) / 4) * 0;
        const f = base * Math.pow(2, semi / 12);
        tone(ac, { freq: f, type: 'sine', dur: 0.12, gain: 0.055, when: i * 0.045, release: 0.14 });
        tone(ac, { freq: f * 2, type: 'sine', dur: 0.08, gain: 0.02, when: i * 0.045 + 0.02 });
      }
    });
  },
  jump: () => play((ac) => {
    tone(ac, { freq: 420, type: 'triangle', dur: 0.14, gain: 0.06, slideFrom: 280, slideTo: 720, release: 0.08 });
    noise(ac, { dur: 0.12, gain: 0.025, freq: 900, sweepTo: 2200, q: 0.8 });
  }),
  land: () => play((ac) => {
    tone(ac, { freq: 120, type: 'sine', dur: 0.14, gain: 0.08, slideTo: 60, release: 0.1 });
    noise(ac, { dur: 0.16, gain: 0.04, freq: 260, q: 0.8, type: 'lowpass' });
  }),
  boost: () => play((ac) => {
    noise(ac, { dur: 0.6, gain: 0.045, freq: 500, sweepTo: 3200, q: 0.7 });
    tone(ac, { freq: 160, type: 'sawtooth', dur: 0.45, gain: 0.035, slideTo: 520, lowpass: 900, release: 0.15 });
  }),
  gate: (chain = 1) => play((ac) => {
    const f = 523.25 * Math.pow(2, Math.min(chain - 1, 8) / 12);
    tone(ac, { freq: f, type: 'triangle', dur: 0.16, gain: 0.07, release: 0.12 });
    tone(ac, { freq: f * 1.5, type: 'sine', dur: 0.18, gain: 0.05, when: 0.055, release: 0.14 });
    tone(ac, { freq: f * 2, type: 'sine', dur: 0.2, gain: 0.03, when: 0.11, release: 0.16 });
  }),
  orb: (chain = 1) => play((ac) => {
    const f = 987.77 * Math.pow(2, Math.min(chain - 1, 8) / 12);
    tone(ac, { freq: f, type: 'sine', dur: 0.09, gain: 0.04, release: 0.12 });
    tone(ac, { freq: f * 1.335, type: 'sine', dur: 0.1, gain: 0.03, when: 0.035 });
  }),
  hit: () => play((ac) => {
    noise(ac, { dur: 0.35, gain: 0.09, freq: 520, sweepTo: 120, q: 0.7, type: 'lowpass' });
    tone(ac, { freq: 150, type: 'sawtooth', dur: 0.24, gain: 0.07, slideTo: 55, lowpass: 600, release: 0.15 });
  }),
  missGate: () => play((ac) => {
    tone(ac, { freq: 330, type: 'triangle', dur: 0.16, gain: 0.055, slideTo: 196, release: 0.1 });
  }),
  shieldDown: () => play((ac) => {
    tone(ac, { freq: 440, type: 'sawtooth', dur: 0.32, gain: 0.06, slideTo: 110, lowpass: 800, release: 0.2 });
    noise(ac, { dur: 0.45, gain: 0.06, freq: 900, sweepTo: 180, q: 0.8 });
  }),
  missionWin: () => play((ac) => {
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
    seq.forEach((f, i) => tone(ac, { freq: f, type: 'triangle', dur: 0.2, gain: 0.07, when: i * 0.095 }));
    chord(ac, [523.25, 783.99, 1046.5, 1567.98, 2093], { type: 'sine', dur: 0.75, gain: 0.05, step: 0.02, when: seq.length * 0.095 + 0.05 });
    noise(ac, { dur: 0.7, gain: 0.025, freq: 5000, sweepTo: 9500, q: 1.2, when: 0.35 });
  }),
});

/* ---------- صدای پیوستهٔ موتور (برای بازی‌های سوم‌شخص) ---------- */

let engineNodes = null;

export function startEngine({ base = 58, range = 60, gain = 0.028, type = 'sawtooth' } = {}) {
  const ac = getCtx();
  if (!ac) return;
  stopEngine();
  try {
    const osc = ac.createOscillator();
    const osc2 = ac.createOscillator();
    osc.type = type;
    osc2.type = 'triangle';
    osc.frequency.value = base;
    osc2.frequency.value = base * 2.01;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    filter.Q.value = 1.1;
    const g = ac.createGain();
    g.gain.value = 0.0001;
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(master);
    osc.start();
    osc2.start();
    engineNodes = { ac, osc, osc2, filter, g, base, range, gain };
  } catch {
    engineNodes = null;
  }
}

export function updateEngine(level = 0, extra = 0) {
  if (!engineNodes) return;
  const { ac, osc, osc2, filter, g, base, range, gain } = engineNodes;
  const t = ac.currentTime;
  const l = Math.max(0, Math.min(1, level));
  const e = Math.max(0, Math.min(1, extra));
  const target = muted ? 0.0001 : gain * (0.5 + l * 0.8 + e * 0.55);
  osc.frequency.setTargetAtTime(base + l * range + e * 26, t, 0.09);
  osc2.frequency.setTargetAtTime((base + l * range) * 2.01, t, 0.09);
  filter.frequency.setTargetAtTime(210 + l * 640 + e * 520, t, 0.09);
  g.gain.setTargetAtTime(Math.max(0.0001, target), t, 0.1);
}

export function stopEngine() {
  if (!engineNodes) return;
  try {
    const { ac, osc, osc2, g } = engineNodes;
    const t = ac.currentTime;
    g.gain.setTargetAtTime(0.0001, t, 0.05);
    osc.stop(t + 0.45);
    osc2.stop(t + 0.45);
  } catch {
    /* بی‌صدا */
  }
  engineNodes = null;
}

/* ============================================================
   افکت‌های تازه: نمونه‌برداری ماه، نبرد بیگانگان
============================================================ */

Object.assign(sounds, {
  sample: () => play((ac) => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(ac, { freq: f, type: 'triangle', dur: 0.16, gain: 0.06, when: i * 0.055, release: 0.16 });
      tone(ac, { freq: f * 2, type: 'sine', dur: 0.1, gain: 0.025, when: i * 0.055 + 0.02 });
    });
    noise(ac, { dur: 0.35, gain: 0.02, freq: 3200, sweepTo: 6500, q: 1.1, when: 0.16 });
  }),
  discover: () => play((ac) => {
    chord(ac, [659.25, 880, 1108.73], { type: 'sine', dur: 0.22, gain: 0.04, step: 0.07 });
  }),
  laser: () => play((ac) => {
    tone(ac, { freq: 1650, type: 'sawtooth', dur: 0.085, gain: 0.028, slideTo: 320, lowpass: 2600, release: 0.04 });
    tone(ac, { freq: 2400, type: 'square', dur: 0.045, gain: 0.012, slideTo: 800, lowpass: 3200, release: 0.03 });
  }),
  enemyHit: () => play((ac) => {
    noise(ac, { dur: 0.07, gain: 0.035, freq: 1800, sweepTo: 700, q: 0.9 });
    tone(ac, { freq: 520, type: 'triangle', dur: 0.06, gain: 0.025, slideTo: 260 });
  }),
  enemyDie: () => play((ac) => {
    noise(ac, { dur: 0.34, gain: 0.07, freq: 1400, sweepTo: 160, q: 0.7 });
    tone(ac, { freq: 260, type: 'sawtooth', dur: 0.28, gain: 0.05, slideFrom: 420, slideTo: 70, lowpass: 900, release: 0.12 });
    tone(ac, { freq: 880, type: 'sine', dur: 0.12, gain: 0.02, slideTo: 1320, when: 0.05 });
  }),
  alienShoot: () => play((ac) => {
    tone(ac, { freq: 640, type: 'square', dur: 0.14, gain: 0.03, slideTo: 220, lowpass: 1400, release: 0.06 });
  }),
  hurt: () => play((ac) => {
    tone(ac, { freq: 180, type: 'sawtooth', dur: 0.2, gain: 0.08, slideTo: 70, lowpass: 700, release: 0.12 });
    noise(ac, { dur: 0.2, gain: 0.06, freq: 700, sweepTo: 180, q: 0.8 });
  }),
  dash: () => play((ac) => {
    noise(ac, { dur: 0.22, gain: 0.05, freq: 600, sweepTo: 3400, q: 0.7 });
    tone(ac, { freq: 320, type: 'triangle', dur: 0.16, gain: 0.035, slideTo: 900 });
  }),
  waveStart: () => play((ac) => {
    tone(ac, { freq: 146.83, type: 'sawtooth', dur: 0.5, gain: 0.06, lowpass: 700, release: 0.25 });
    tone(ac, { freq: 220, type: 'sawtooth', dur: 0.55, gain: 0.05, lowpass: 900, when: 0.14, release: 0.25 });
    tone(ac, { freq: 293.66, type: 'triangle', dur: 0.6, gain: 0.05, when: 0.28, release: 0.3 });
  }),
  bossRoar: () => play((ac) => {
    tone(ac, { freq: 72, type: 'sawtooth', dur: 1.0, gain: 0.1, slideFrom: 130, slideTo: 48, lowpass: 520, release: 0.3 });
    tone(ac, { freq: 108, type: 'square', dur: 0.9, gain: 0.05, slideFrom: 190, slideTo: 60, lowpass: 600, release: 0.3 });
    noise(ac, { dur: 0.9, gain: 0.06, freq: 320, sweepTo: 110, q: 0.8 });
  }),
  bossDie: () => play((ac) => {
    noise(ac, { dur: 1.2, gain: 0.1, freq: 1800, sweepTo: 80, q: 0.6 });
    tone(ac, { freq: 90, type: 'sawtooth', dur: 1.1, gain: 0.09, slideTo: 34, lowpass: 500, release: 0.4 });
    chord(ac, [523.25, 659.25, 783.99, 1046.5, 1318.5], { type: 'triangle', dur: 0.26, gain: 0.06, step: 0.08, when: 0.5 });
  }),
  heal: () => play((ac) => {
    tone(ac, { freq: 587.33, type: 'sine', dur: 0.14, gain: 0.05, slideTo: 880 });
    tone(ac, { freq: 880, type: 'sine', dur: 0.18, gain: 0.04, slideTo: 1174.66, when: 0.09 });
  }),
});
