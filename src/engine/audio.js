// موتور صوتی بازی‌ها — همهٔ افکت‌ها و موسیقی‌های محیطی به‌صورت زنده با Web Audio API سنتز می‌شوند (بدون فایل صوتی)
// زنجیرهٔ صدا: صداها → مستر → فشرده‌ساز → خروجی، به‌همراه یک واحد ریورب تمرکززده (Convolver) با پاسخ ضربهٔ رویه‌ای

let ctx = null;
let master = null;
let compressor = null;
let reverbInput = null;
let reverbWet = null;
let noiseBuffer = null;
let muted = false;

function makeImpulseResponse(ac, seconds = 2.6, decay = 2.6) {
  const len = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, decay);
      // نویز با کمی افت فرکانس بالا (میانگین متحرک) تا دنباله نرم‌تر باشد
      const white = Math.random() * 2 - 1;
      prev = prev * 0.42 + white * 0.58;
      const early = i < ac.sampleRate * 0.06 ? 1.7 : 1;
      data[i] = prev * env * early * 0.55;
    }
  }
  return buf;
}

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 20;
      compressor.ratio.value = 3.2;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.24;
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(compressor);
      compressor.connect(ctx.destination);
      // ریورب محیطی
      const conv = ctx.createConvolver();
      conv.buffer = makeImpulseResponse(ctx, 2.6, 2.7);
      reverbInput = ctx.createGain();
      reverbInput.gain.value = 1;
      reverbWet = ctx.createGain();
      reverbWet.gain.value = 0.42;
      reverbInput.connect(conv);
      conv.connect(reverbWet);
      reverbWet.connect(master);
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
    master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.03);
  }
}

export function isMuted() {
  return muted;
}

function connectOut(ac, node, send = 0) {
  node.connect(master);
  if (send > 0 && reverbInput) {
    const s = ac.createGain();
    s.gain.value = Math.max(0, Math.min(1.4, send));
    node.connect(s);
    s.connect(reverbInput);
  }
}

function route(ac, source, gain, pan = 0, send = 0) {
  if (pan && typeof ac.createStereoPanner === 'function') {
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    source.connect(gain).connect(p);
    connectOut(ac, p, send);
  } else {
    source.connect(gain);
    connectOut(ac, gain, send);
  }
}

/**
 * یک نُت با پوش حجم (envelope) و فیلتر اختیاری.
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
  filterType = 'lowpass',
  send = 0,
  vibrato = 0,
  vibratoRate = 5.5,
  detune = 0,
} = {}) {
  const t0 = ac.currentTime + Math.max(0, when);
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.detune.value = detune;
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
  g.gain.setValueAtTime(peak, t0 + Math.max(attack + 0.002, dur * 0.55));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + release);
  let tail = osc;
  if (lowpass > 0) {
    const f = ac.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(lowpass, t0);
    f.Q.value = 0.8;
    tail.connect(f);
    tail = f;
  }
  let mod = null;
  let modGain = null;
  if (vibrato > 0) {
    mod = ac.createOscillator();
    modGain = ac.createGain();
    mod.frequency.value = vibratoRate;
    modGain.gain.value = vibrato;
    mod.connect(modGain);
    modGain.connect(osc.frequency);
    mod.start(t0);
    mod.stop(t0 + dur + release + 0.1);
  }
  route(ac, tail, g, pan, send);
  osc.start(t0);
  osc.stop(t0 + dur + release + 0.08);
}

function chord(ac, freqs, { step = 0.055, when = 0, ...opts } = {}) {
  freqs.forEach((f, i) => tone(ac, { ...opts, freq: f, when: when + i * step }));
}

/** زنگ نرم با هارمونیک‌های زنگ و دنبالهٔ ریورب */
function bell(ac, freq, { gain = 0.05, when = 0, dur = 1.6, pan = 0, send = 0.55 } = {}) {
  tone(ac, { freq, type: 'sine', dur: dur * 0.35, gain, when, attack: 0.004, release: dur, pan, send });
  tone(ac, { freq: freq * 2.01, type: 'sine', dur: dur * 0.18, gain: gain * 0.42, when: when + 0.004, pan, send });
  tone(ac, { freq: freq * 3.02, type: 'sine', dur: dur * 0.1, gain: gain * 0.2, when: when + 0.008, pan, send });
  tone(ac, { freq: freq * 4.98, type: 'sine', dur: dur * 0.06, gain: gain * 0.09, when: when + 0.012, pan, send });
}

/** ضربهٔ بم (کیک/انفجار) */
function thump(ac, { freq = 68, gain = 0.16, when = 0, dur = 0.34, pan = 0, send = 0.2 } = {}) {
  tone(ac, { freq, type: 'sine', dur: dur * 0.7, gain, when, slideTo: Math.max(20, freq * 0.42), attack: 0.004, release: dur * 0.8, pan, send });
  tone(ac, { freq: freq * 1.6, type: 'triangle', dur: dur * 0.3, gain: gain * 0.4, when, slideTo: freq * 0.7, attack: 0.003, release: dur * 0.5, pan, send });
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
  send = 0,
  release = 0.04,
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
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + release);
  src.connect(filter).connect(g);
  if (pan && typeof ac.createStereoPanner === 'function') {
    const p = ac.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p);
    connectOut(ac, p, send);
  } else {
    connectOut(ac, g, send);
  }
  src.start(t0, Math.random() * 1.5);
  src.stop(t0 + dur + release + 0.05);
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

/* محدودکنندهٔ نرخ برای صداهای پرتکرار (مثل شلیک لیزر) */
const _lastAt = {};
function allow(name, ms) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (_lastAt[name] && now - _lastAt[name] < ms) return false;
  _lastAt[name] = now;
  return true;
}

function rnd(a, b) {
  return a + Math.random() * (b - a);
}

export const sounds = {
  /* ---------- رابط کاربری ---------- */
  click: () => play((ac) => {
    if (!allow('click', 28)) return;
    noise(ac, { dur: 0.022, gain: 0.022, freq: 2900, q: 1.4, send: 0.08 });
    tone(ac, { freq: 700, type: 'triangle', dur: 0.03, gain: 0.045, slideFrom: 900, release: 0.05, send: 0.12 });
    tone(ac, { freq: 1560, type: 'sine', dur: 0.02, gain: 0.02, when: 0.012, release: 0.05, send: 0.1 });
  }),
  hover: () => play((ac) => {
    if (!allow('hover', 45)) return;
    tone(ac, { freq: 1320, type: 'sine', dur: 0.022, gain: 0.014, release: 0.04, send: 0.08 });
  }),
  pop: () => play((ac) => {
    tone(ac, { freq: 640, type: 'sine', dur: 0.06, gain: 0.055, slideFrom: 300, release: 0.1, send: 0.15 });
    noise(ac, { dur: 0.04, gain: 0.018, freq: 2200, q: 1.2, send: 0.08 });
  }),
  select: () => play((ac) => {
    bell(ac, 740, { gain: 0.045, dur: 0.5, send: 0.3 });
    tone(ac, { freq: 990, type: 'sine', dur: 0.07, gain: 0.03, when: 0.05, send: 0.28 });
  }),
  pickup: () => play((ac) => {
    tone(ac, { freq: 820, type: 'triangle', dur: 0.09, gain: 0.06, slideFrom: 420, release: 0.12, send: 0.2 });
    tone(ac, { freq: 1240, type: 'sine', dur: 0.06, gain: 0.025, when: 0.05, send: 0.2 });
  }),
  drop: () => play((ac) => {
    tone(ac, { freq: 480, type: 'sine', dur: 0.08, gain: 0.055, slideTo: 340, release: 0.1, send: 0.14 });
    noise(ac, { dur: 0.05, gain: 0.025, freq: 2000, q: 0.8, send: 0.1 });
  }),
  whoosh: () => play((ac) => {
    noise(ac, { dur: 0.34, gain: 0.05, freq: 320, sweepTo: 2200, q: 0.7, send: 0.3, attack: 0.06 });
    tone(ac, { freq: 180, type: 'sine', dur: 0.26, gain: 0.03, slideTo: 90, lowpass: 500, attack: 0.05, send: 0.2 });
  }),
  snap: () => play((ac) => {
    tone(ac, { freq: 1320, type: 'sine', dur: 0.05, gain: 0.06, slideFrom: 900, release: 0.12, send: 0.25 });
    tone(ac, { freq: 1760, type: 'sine', dur: 0.06, gain: 0.03, when: 0.03, send: 0.25 });
    noise(ac, { dur: 0.03, gain: 0.02, freq: 3600, q: 1.5, send: 0.1 });
  }),
  correct: () => play((ac) => {
    chord(ac, [523.25, 659.25, 783.99, 1046.5], { type: 'triangle', dur: 0.2, gain: 0.065, step: 0.055, send: 0.4 });
    chord(ac, [1318.5, 1567.98, 2093], { type: 'sine', dur: 0.18, gain: 0.028, step: 0.05, when: 0.24, send: 0.5 });
    noise(ac, { dur: 0.4, gain: 0.014, freq: 4200, sweepTo: 7600, q: 1.2, when: 0.12, send: 0.3 });
    thump(ac, { freq: 96, gain: 0.035, when: 0, dur: 0.22, send: 0.1 });
  }),
  wrong: () => play((ac) => {
    tone(ac, { freq: 196, type: 'sawtooth', dur: 0.16, gain: 0.05, slideTo: 148, lowpass: 780, release: 0.1, send: 0.2 });
    tone(ac, { freq: 155, type: 'sawtooth', dur: 0.2, gain: 0.045, slideTo: 108, lowpass: 640, when: 0.1, release: 0.12, send: 0.2 });
    noise(ac, { dur: 0.1, gain: 0.03, freq: 220, q: 1, type: 'lowpass', send: 0.1 });
  }),
  errorSoft: () => play((ac) => {
    tone(ac, { freq: 250, type: 'triangle', dur: 0.12, gain: 0.05, slideTo: 190, release: 0.12, send: 0.2 });
    noise(ac, { dur: 0.06, gain: 0.02, freq: 600, q: 0.8, send: 0.1 });
  }),
  starSparkle: () => play((ac) => {
    [1567.98, 2093, 2637, 1975.5, 2349.3, 3135.96].forEach((f, i) =>
      bell(ac, f, { gain: 0.022, dur: 0.9, when: i * 0.05, pan: (i % 2 ? 1 : -1) * 0.3, send: 0.6 })
    );
    noise(ac, { dur: 0.5, gain: 0.01, freq: 5200, sweepTo: 9000, q: 1.4, send: 0.4 });
  }),
  hint: () => play((ac) => chord(ac, [659.25, 830.6, 987.77], { type: 'sine', dur: 0.16, gain: 0.035, step: 0.07, send: 0.4 })),
  infoOpen: () => play((ac) => {
    tone(ac, { freq: 780, type: 'sine', dur: 0.07, gain: 0.04, slideFrom: 540, release: 0.1, send: 0.25 });
    bell(ac, 1174.66, { gain: 0.02, dur: 0.5, when: 0.04, send: 0.45 });
  }),
  panelClose: () => play((ac) => tone(ac, { freq: 420, type: 'sine', dur: 0.07, gain: 0.035, slideFrom: 720, release: 0.08, send: 0.2 })),
  timeTick: () => play((ac) => {
    if (!allow('tick', 40)) return;
    tone(ac, { freq: 980, type: 'sine', dur: 0.022, gain: 0.016, release: 0.03, send: 0.08 });
  }),
  tickGood: () => play((ac) => tone(ac, { freq: 880, type: 'sine', dur: 0.05, gain: 0.03, send: 0.25 })),
  reveal: () => play((ac) => chord(ac, [392, 523.25, 659.25, 783.99], { type: 'sine', dur: 0.32, gain: 0.05, step: 0.05, send: 0.5 })),
  unlock: () => play((ac) => {
    chord(ac, [392, 493.88, 587.33, 783.99], { type: 'triangle', dur: 0.2, gain: 0.055, step: 0.06, send: 0.4 });
    noise(ac, { dur: 0.5, gain: 0.014, freq: 3600, sweepTo: 7800, q: 1.2, when: 0.1, send: 0.3 });
    bell(ac, 1567.98, { gain: 0.022, dur: 1.4, when: 0.3, send: 0.6 });
  }),

  /* ---------- پایان مرحله و برد ---------- */
  stageClear: () => play((ac) => {
    thump(ac, { freq: 110, gain: 0.05, dur: 0.3, send: 0.2 });
    chord(ac, [523.25, 659.25, 783.99, 1046.5], { type: 'triangle', dur: 0.2, gain: 0.065, step: 0.07, send: 0.45 });
    chord(ac, [783.99, 987.77, 1174.66, 1567.98], { type: 'sine', dur: 0.34, gain: 0.05, step: 0.06, when: 0.3, send: 0.55 });
    noise(ac, { dur: 0.6, gain: 0.016, freq: 4200, sweepTo: 9000, q: 1.4, when: 0.22, send: 0.4 });
    bell(ac, 2093, { gain: 0.02, dur: 1.6, when: 0.5, pan: 0.25, send: 0.65 });
  }),
  gameComplete: () => play((ac) => {
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
    thump(ac, { freq: 104, gain: 0.06, dur: 0.4, send: 0.25 });
    seq.forEach((f, i) => {
      tone(ac, { freq: f, type: 'triangle', dur: 0.22, gain: 0.065, when: i * 0.1, send: 0.45 });
      bell(ac, f * 2, { gain: 0.014, dur: 1.2, when: i * 0.1 + 0.01, pan: i % 2 ? 0.25 : -0.25, send: 0.55 });
    });
    chord(ac, [523.25, 783.99, 1046.5, 1567.98, 2093], { type: 'sine', dur: 0.8, gain: 0.05, step: 0.02, when: seq.length * 0.1 + 0.08, send: 0.6 });
    thump(ac, { freq: 130, gain: 0.055, dur: 0.5, when: seq.length * 0.1 + 0.08, send: 0.3 });
    noise(ac, { dur: 1.0, gain: 0.014, freq: 5200, sweepTo: 9800, q: 1.3, when: 0.45, send: 0.5 });
  }),
  record: () => play((ac) => {
    chord(ac, [783.99, 1046.5, 1318.5, 1567.98, 2093], { type: 'triangle', dur: 0.22, gain: 0.06, step: 0.06, send: 0.5 });
    chord(ac, [1567.98, 2093, 2637, 3135.96], { type: 'sine', dur: 0.42, gain: 0.032, step: 0.05, when: 0.36, send: 0.65 });
    noise(ac, { dur: 0.8, gain: 0.016, freq: 6000, sweepTo: 11000, q: 1.5, when: 0.1, send: 0.5 });
    bell(ac, 3135.96, { gain: 0.02, dur: 2.0, when: 0.55, pan: -0.3, send: 0.7 });
    bell(ac, 2349.32, { gain: 0.018, dur: 1.8, when: 0.68, pan: 0.3, send: 0.7 });
  }),
  missionWin: () => play((ac) => {
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
    thump(ac, { freq: 104, gain: 0.055, dur: 0.4, send: 0.25 });
    seq.forEach((f, i) => tone(ac, { freq: f, type: 'triangle', dur: 0.2, gain: 0.062, when: i * 0.095, send: 0.45 }));
    chord(ac, [523.25, 783.99, 1046.5, 1567.98, 2093], { type: 'sine', dur: 0.8, gain: 0.048, step: 0.02, when: seq.length * 0.095 + 0.06, send: 0.6 });
    noise(ac, { dur: 0.8, gain: 0.02, freq: 4600, sweepTo: 10000, q: 1.3, when: 0.35, send: 0.45 });
  }),

  /* ---------- بارش شهابی ---------- */
  meteor: () => play((ac) => {
    noise(ac, { dur: 0.4, gain: 0.04, freq: 2600, sweepTo: 360, q: 0.8, send: 0.3, attack: 0.02 });
    tone(ac, { freq: 680, type: 'sine', dur: 0.3, gain: 0.016, slideFrom: 1800, release: 0.15, send: 0.35 });
  }),
  meteorBurst: () => play((ac) => {
    thump(ac, { freq: 120, gain: 0.07, dur: 0.4, send: 0.3 });
    noise(ac, { dur: 0.75, gain: 0.055, freq: 3600, sweepTo: 260, q: 0.7, send: 0.45 });
    chord(ac, [1318.5, 1567.98, 2093, 2637], { type: 'sine', dur: 0.22, gain: 0.028, step: 0.05, when: 0.12, send: 0.6 });
  }),

  /* ---------- بازی‌های سوم‌شخص ---------- */
  crystal: (chain = 1) => {
    const base = 660;
    play((ac) => {
      const steps = [0, 4, 7, 12, 16, 19];
      for (let i = 0; i < 3; i++) {
        const semi = steps[Math.min(steps.length - 1, (chain - 1 + i) % steps.length)];
        const f = base * Math.pow(2, semi / 12);
        bell(ac, f, { gain: 0.04, dur: 0.7, when: i * 0.045, pan: (i - 1) * 0.25, send: 0.5 });
        tone(ac, { freq: f * 2, type: 'sine', dur: 0.07, gain: 0.014, when: i * 0.045 + 0.02, send: 0.4 });
      }
    });
  },
  jump: () => play((ac) => {
    tone(ac, { freq: 420, type: 'triangle', dur: 0.14, gain: 0.055, slideFrom: 280, slideTo: 720, release: 0.08, send: 0.15 });
    noise(ac, { dur: 0.14, gain: 0.024, freq: 800, sweepTo: 2400, q: 0.8, send: 0.12 });
  }),
  land: () => play((ac) => {
    thump(ac, { freq: 120, gain: 0.075, dur: 0.18, send: 0.12 });
    noise(ac, { dur: 0.16, gain: 0.035, freq: 280, q: 0.8, type: 'lowpass', send: 0.1 });
  }),
  boost: () => play((ac) => {
    noise(ac, { dur: 0.65, gain: 0.048, freq: 480, sweepTo: 3400, q: 0.7, send: 0.3, attack: 0.05 });
    tone(ac, { freq: 150, type: 'sawtooth', dur: 0.45, gain: 0.032, slideTo: 540, lowpass: 900, release: 0.15, send: 0.2 });
  }),
  gate: (chain = 1) => play((ac) => {
    const f = 523.25 * Math.pow(2, Math.min(chain - 1, 8) / 12);
    bell(ac, f, { gain: 0.05, dur: 1.2, send: 0.55 });
    tone(ac, { freq: f * 1.5, type: 'sine', dur: 0.16, gain: 0.04, when: 0.055, send: 0.5 });
    tone(ac, { freq: f * 2, type: 'sine', dur: 0.2, gain: 0.026, when: 0.11, send: 0.5 });
  }),
  orb: (chain = 1) => play((ac) => {
    const f = 987.77 * Math.pow(2, Math.min(chain - 1, 8) / 12);
    tone(ac, { freq: f, type: 'sine', dur: 0.09, gain: 0.035, release: 0.14, send: 0.35 });
    tone(ac, { freq: f * 1.335, type: 'sine', dur: 0.1, gain: 0.026, when: 0.035, send: 0.35 });
  }),
  hit: () => play((ac) => {
    thump(ac, { freq: 130, gain: 0.1, dur: 0.3, send: 0.22 });
    noise(ac, { dur: 0.38, gain: 0.085, freq: 760, sweepTo: 110, q: 0.7, type: 'lowpass', send: 0.25 });
    tone(ac, { freq: 150, type: 'sawtooth', dur: 0.24, gain: 0.06, slideTo: 55, lowpass: 600, release: 0.15, send: 0.2 });
  }),
  missGate: () => play((ac) => tone(ac, { freq: 330, type: 'triangle', dur: 0.16, gain: 0.05, slideTo: 196, release: 0.12, send: 0.25 })),
  shieldDown: () => play((ac) => {
    tone(ac, { freq: 440, type: 'sawtooth', dur: 0.32, gain: 0.055, slideTo: 110, lowpass: 800, release: 0.2, send: 0.3 });
    noise(ac, { dur: 0.5, gain: 0.06, freq: 1000, sweepTo: 160, q: 0.8, send: 0.35 });
  }),
  sample: () => play((ac) => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      tone(ac, { freq: f, type: 'triangle', dur: 0.16, gain: 0.055, when: i * 0.055, release: 0.16, send: 0.35 });
      bell(ac, f * 2, { gain: 0.016, dur: 0.7, when: i * 0.055 + 0.015, send: 0.5 });
    });
    noise(ac, { dur: 0.4, gain: 0.018, freq: 3200, sweepTo: 7000, q: 1.1, when: 0.16, send: 0.3 });
  }),
  discover: () => play((ac) => {
    chord(ac, [659.25, 880, 1108.73], { type: 'sine', dur: 0.22, gain: 0.036, step: 0.07, send: 0.45 });
    bell(ac, 1760, { gain: 0.02, dur: 1.2, when: 0.14, send: 0.55 });
  }),
  laser: () => play((ac) => {
    if (!allow('laser', 55)) return;
    laserVoice(ac, 1);
  }),
  enemyHit: () => play((ac) => {
    if (!allow('enemyHit', 45)) return;
    noise(ac, { dur: 0.08, gain: 0.032, freq: 1900, sweepTo: 620, q: 0.9, send: 0.08 });
    tone(ac, { freq: 520, type: 'triangle', dur: 0.06, gain: 0.022, slideTo: 250, send: 0.08 });
  }),
  enemyDie: () => play((ac) => {
    explosionVoice(ac, 0.8, 0);
    tone(ac, { freq: 880, type: 'sine', dur: 0.12, gain: 0.018, slideTo: 1320, when: 0.05, send: 0.3 });
  }),
  alienShoot: () => play((ac) => {
    tone(ac, { freq: 620, type: 'square', dur: 0.14, gain: 0.026, slideTo: 210, lowpass: 1400, release: 0.06, send: 0.15 });
    noise(ac, { dur: 0.08, gain: 0.02, freq: 1400, sweepTo: 500, q: 1.1, send: 0.1 });
  }),
  hurt: () => play((ac) => {
    thump(ac, { freq: 110, gain: 0.09, dur: 0.3, send: 0.25 });
    tone(ac, { freq: 190, type: 'sawtooth', dur: 0.22, gain: 0.07, slideTo: 66, lowpass: 720, release: 0.12, send: 0.2 });
    noise(ac, { dur: 0.22, gain: 0.055, freq: 760, sweepTo: 170, q: 0.8, send: 0.25 });
  }),
  dash: () => play((ac) => {
    noise(ac, { dur: 0.24, gain: 0.05, freq: 620, sweepTo: 3600, q: 0.7, send: 0.2 });
    tone(ac, { freq: 320, type: 'triangle', dur: 0.16, gain: 0.032, slideTo: 920, send: 0.15 });
  }),
  waveStart: () => play((ac) => {
    // شیپور جنگی: آکوردهای باز با ریورب
    [146.83, 220, 293.66].forEach((f, i) => {
      tone(ac, { freq: f, type: 'sawtooth', dur: 0.55, gain: 0.055, lowpass: 760 + i * 200, when: i * 0.13, release: 0.35, send: 0.45, attack: 0.03 });
      tone(ac, { freq: f * 2.005, type: 'triangle', dur: 0.5, gain: 0.03, when: i * 0.13, release: 0.3, send: 0.4, attack: 0.04 });
    });
    thump(ac, { freq: 78, gain: 0.06, dur: 0.5, when: 0.28, send: 0.3 });
    noise(ac, { dur: 0.7, gain: 0.02, freq: 320, sweepTo: 1400, q: 0.8, when: 0.05, send: 0.4, attack: 0.2 });
  }),
  bossRoar: () => play((ac) => {
    tone(ac, { freq: 72, type: 'sawtooth', dur: 1.05, gain: 0.09, slideFrom: 132, slideTo: 46, lowpass: 480, release: 0.35, send: 0.35 });
    tone(ac, { freq: 108, type: 'square', dur: 0.95, gain: 0.045, slideFrom: 192, slideTo: 58, lowpass: 580, release: 0.35, send: 0.3 });
    noise(ac, { dur: 1.0, gain: 0.06, freq: 300, sweepTo: 100, q: 0.8, send: 0.35, attack: 0.06 });
    thump(ac, { freq: 58, gain: 0.1, dur: 0.9, when: 0.05, send: 0.3 });
  }),
  bossDie: () => play((ac) => {
    explosionVoice(ac, 1.7, 0.02);
    tone(ac, { freq: 90, type: 'sawtooth', dur: 1.1, gain: 0.08, slideTo: 32, lowpass: 480, release: 0.45, send: 0.35 });
    chord(ac, [523.25, 659.25, 783.99, 1046.5, 1318.5], { type: 'triangle', dur: 0.28, gain: 0.055, step: 0.08, when: 0.55, send: 0.55 });
  }),
  heal: () => play((ac) => {
    bell(ac, 587.33, { gain: 0.04, dur: 0.9, send: 0.5 });
    tone(ac, { freq: 880, type: 'sine', dur: 0.2, gain: 0.035, slideTo: 1174.66, when: 0.09, send: 0.45 });
  }),
};

/* ============================================================
   صداهای واقع‌گرایانه‌تر نبرد فضایی و صحنه‌های علمی
============================================================ */

function laserVoice(ac, variant = 1) {
  const p = rnd(0.92, 1.1) * variant;
  tone(ac, { freq: 1900 * p, type: 'sawtooth', dur: 0.075, gain: 0.04, slideTo: 340 * p, lowpass: 2800, release: 0.05, send: 0.22 });
  tone(ac, { freq: 2650 * p, type: 'square', dur: 0.04, gain: 0.014, slideTo: 720 * p, lowpass: 3400, release: 0.04, send: 0.2 });
  noise(ac, { dur: 0.07, gain: 0.018, freq: 4200, sweepTo: 1500, q: 1.2, send: 0.15 });
}

function explosionVoice(ac, size = 1, when = 0) {
  const dur = 0.5 + size * 0.55;
  noise(ac, { dur, gain: 0.075 + size * 0.035, freq: 1400 - size * 300, sweepTo: 70, q: 0.6, type: 'lowpass', when, attack: 0.005, send: 0.4 + size * 0.15 });
  thump(ac, { freq: 86 - size * 16, gain: 0.08 + size * 0.05, dur: 0.35 + size * 0.3, when, send: 0.35 });
  noise(ac, { dur: 0.13, gain: 0.04 + size * 0.02, freq: 3200, sweepTo: 1500, q: 0.9, when, send: 0.2 });
  if (size > 1.1) {
    // غرش دنباله‌دار بزرگ
    tone(ac, { freq: 58, type: 'sawtooth', dur: 0.9, gain: 0.07, slideTo: 28, lowpass: 320, when: when + 0.05, release: 0.5, send: 0.4 });
  }
}

Object.assign(sounds, {
  /* ---------- سپر زمین ---------- */
  defenseLaser: () => play((ac) => {
    if (!allow('dLaser', 42)) return;
    laserVoice(ac, 1);
  }),
  defenseRailgun: () => play((ac) => {
    if (!allow('dRail', 70)) return;
    // ترک فلزی + بوم بم و دنبالهٔ فلزی
    noise(ac, { dur: 0.09, gain: 0.075, freq: 4600, sweepTo: 800, q: 1.1, send: 0.25 });
    thump(ac, { freq: 96, gain: 0.11, dur: 0.42, send: 0.35 });
    tone(ac, { freq: 1240, type: 'square', dur: 0.13, gain: 0.022, slideTo: 280, lowpass: 2200, release: 0.16, send: 0.4 });
    noise(ac, { dur: 0.4, gain: 0.045, freq: 900, sweepTo: 120, q: 0.6, type: 'lowpass', when: 0.02, send: 0.4 });
  }),
  defenseMissile: () => play((ac) => {
    if (!allow('dMissile', 65)) return;
    noise(ac, { dur: 0.32, gain: 0.04, freq: 500, sweepTo: 2800, q: 0.7, send: 0.25, attack: 0.02 });
    tone(ac, { freq: 190, type: 'triangle', dur: 0.24, gain: 0.03, slideTo: 620, lowpass: 1100, release: 0.12, send: 0.2 });
  }),
  defenseExplosion: (size = 1) => play((ac) => {
    if (!allow('dExplosion', 55)) return;
    explosionVoice(ac, size, 0);
  }),
  defenseGravity: () => play((ac) => {
    if (!allow('dGravity', 90)) return;
    tone(ac, { freq: 120, type: 'sine', dur: 0.5, gain: 0.06, slideTo: 48, lowpass: 400, release: 0.25, send: 0.35, vibrato: 14, vibratoRate: 9 });
    noise(ac, { dur: 0.5, gain: 0.03, freq: 380, sweepTo: 120, q: 1.4, send: 0.35, attack: 0.05 });
    tone(ac, { freq: 300, type: 'sine', dur: 0.45, gain: 0.02, slideFrom: 520, slideTo: 180, send: 0.45, when: 0.04 });
  }),
  defenseBuild: () => play((ac) => {
    thump(ac, { freq: 140, gain: 0.05, dur: 0.16, send: 0.15 });
    noise(ac, { dur: 0.08, gain: 0.03, freq: 2400, q: 1.2, when: 0.02, send: 0.15 });
    chord(ac, [523.25, 783.99, 1046.5], { type: 'triangle', dur: 0.12, gain: 0.04, step: 0.055, when: 0.06, send: 0.35 });
    bell(ac, 1567.98, { gain: 0.02, dur: 0.7, when: 0.16, send: 0.5 });
  }),
  defenseUpgrade: () => play((ac) => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      bell(ac, f, { gain: 0.032, dur: 0.8, when: i * 0.05, pan: (i - 2) * 0.15, send: 0.5 });
      tone(ac, { freq: f / 2, type: 'triangle', dur: 0.1, gain: 0.03, when: i * 0.05, send: 0.3 });
    });
    noise(ac, { dur: 0.5, gain: 0.02, freq: 5200, sweepTo: 9000, q: 1.3, when: 0.12, send: 0.4 });
  }),
  defenseSell: () => play((ac) => {
    chord(ac, [1046.5, 880, 740, 587.33], { type: 'triangle', dur: 0.1, gain: 0.04, step: 0.045, send: 0.3 });
    bell(ac, 1760, { gain: 0.018, dur: 0.6, when: 0.2, send: 0.45 });
  }),
  defenseSlot: () => play((ac) => {
    tone(ac, { freq: 620, type: 'sine', dur: 0.05, gain: 0.03, slideFrom: 440, release: 0.06, send: 0.2 });
    noise(ac, { dur: 0.03, gain: 0.014, freq: 2800, q: 1.4, send: 0.1 });
  }),
  defenseWave: () => play((ac) => {
    // آژیر دو نوتی موج
    [349.23, 466.16].forEach((f, i) => {
      tone(ac, { freq: f, type: 'sawtooth', dur: 0.42, gain: 0.05, lowpass: 1100, when: i * 0.34, release: 0.3, send: 0.45, attack: 0.04 });
      tone(ac, { freq: f * 1.5, type: 'triangle', dur: 0.4, gain: 0.026, when: i * 0.34, release: 0.3, send: 0.4, attack: 0.05 });
    });
    thump(ac, { freq: 82, gain: 0.06, dur: 0.5, when: 0.02, send: 0.3 });
    noise(ac, { dur: 0.9, gain: 0.022, freq: 260, sweepTo: 1500, q: 0.8, send: 0.4, attack: 0.3 });
  }),
  defenseBoss: () => play((ac) => {
    for (let i = 0; i < 2; i++) {
      tone(ac, { freq: 92, type: 'sawtooth', dur: 0.55, gain: 0.075 - i * 0.02, slideFrom: 150, slideTo: 64, lowpass: 520, when: i * 0.62, release: 0.35, send: 0.4, attack: 0.04 });
      tone(ac, { freq: 138, type: 'square', dur: 0.5, gain: 0.04, slideFrom: 190, slideTo: 78, lowpass: 620, when: i * 0.62 + 0.05, release: 0.3, send: 0.35 });
    }
    noise(ac, { dur: 1.2, gain: 0.065, freq: 240, sweepTo: 70, q: 0.9, send: 0.35, attack: 0.1 });
    thump(ac, { freq: 48, gain: 0.09, dur: 0.8, when: 0.05, send: 0.3 });
  }),
  defenseHit: () => play((ac) => {
    if (!allow('dHit', 120)) return;
    thump(ac, { freq: 86, gain: 0.1, dur: 0.4, send: 0.3 });
    noise(ac, { dur: 0.4, gain: 0.06, freq: 700, sweepTo: 100, q: 0.7, type: 'lowpass', send: 0.3 });
    tone(ac, { freq: 440, type: 'square', dur: 0.14, gain: 0.022, slideTo: 330, lowpass: 1500, send: 0.25 });
    tone(ac, { freq: 330, type: 'square', dur: 0.16, gain: 0.022, slideTo: 250, lowpass: 1200, when: 0.17, send: 0.25 });
  }),
  defenseWaveClear: () => play((ac) => {
    thump(ac, { freq: 110, gain: 0.045, dur: 0.3, send: 0.2 });
    chord(ac, [587.33, 739.99, 880, 1174.66], { type: 'triangle', dur: 0.2, gain: 0.055, step: 0.07, send: 0.45 });
    [1567.98, 1760, 2349.32].forEach((f, i) => bell(ac, f, { gain: 0.022, dur: 1.1, when: 0.28 + i * 0.07, pan: (i - 1) * 0.3, send: 0.55 }));
    noise(ac, { dur: 0.6, gain: 0.016, freq: 5600, sweepTo: 9500, q: 1.3, when: 0.2, send: 0.4 });
  }),
  defenseVictory: () => play((ac) => {
    // پیروزی سینمایی: پیشرفت آکورد دو ماژور و طبل
    const prog = [
      [261.63, 329.63, 392.0, 523.25],
      [293.66, 369.99, 440.0, 587.33],
      [329.63, 415.3, 493.88, 659.25],
      [349.23, 440.0, 523.25, 698.46],
    ];
    thump(ac, { freq: 92, gain: 0.07, dur: 0.5, send: 0.3 });
    thump(ac, { freq: 98, gain: 0.06, dur: 0.45, when: 1.0, send: 0.3 });
    prog.forEach((ch, i) => {
      const when = i * 0.5;
      ch.forEach((f) => {
        tone(ac, { freq: f, type: 'triangle', dur: 0.42, gain: 0.045, when, release: 0.3, send: 0.45, attack: 0.02 });
        tone(ac, { freq: f * 2, type: 'sine', dur: 0.36, gain: 0.02, when: when + 0.01, release: 0.3, send: 0.5 });
      });
    });
    const fin = 2.0;
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
      tone(ac, { freq: f, type: 'triangle', dur: 1.4, gain: 0.045, when: fin + i * 0.03, release: 1.2, send: 0.6 });
      bell(ac, f * 2, { gain: 0.016, dur: 2.4, when: fin + 0.1 + i * 0.07, pan: (i - 2.5) * 0.18, send: 0.65 });
    });
    thump(ac, { freq: 86, gain: 0.085, dur: 0.9, when: fin, send: 0.35 });
    noise(ac, { dur: 1.4, gain: 0.018, freq: 4800, sweepTo: 11000, q: 1.4, when: fin, send: 0.5 });
  }),
  defenseDefeat: () => play((ac) => {
    thump(ac, { freq: 74, gain: 0.09, dur: 0.9, send: 0.35 });
    [392.0, 311.13, 261.63, 196.0, 155.56].forEach((f, i) => {
      tone(ac, { freq: f, type: 'sawtooth', dur: 0.5, gain: 0.045, when: i * 0.26, lowpass: 700, release: 0.5, send: 0.5, attack: 0.03 });
      tone(ac, { freq: f * 1.5, type: 'triangle', dur: 0.45, gain: 0.022, when: i * 0.26 + 0.02, release: 0.45, send: 0.45 });
    });
    noise(ac, { dur: 1.6, gain: 0.055, freq: 900, sweepTo: 80, q: 0.7, type: 'lowpass', when: 0.2, send: 0.45, attack: 0.1 });
  }),

  /* ---------- سپر زمین: صداهای راهبرد سیاره‌ای ---------- */
  defenseLaunch: () => play((ac) => {
    noise(ac, { dur: 0.42, gain: 0.05, freq: 320, sweepTo: 1900, q: 0.7, attack: 0.03, send: 0.28 });
    thump(ac, { freq: 96, gain: 0.07, dur: 0.35, send: 0.25 });
    tone(ac, { freq: 210, type: 'triangle', dur: 0.3, gain: 0.028, slideTo: 520, lowpass: 1200, release: 0.2, send: 0.25 });
  }),
  defenseKinetic: (size = 1) => play((ac) => {
    if (!allow('dKinetic', 55)) return;
    thump(ac, { freq: 68, gain: 0.12 + size * 0.03, dur: 0.5, send: 0.32 });
    noise(ac, { dur: 0.16, gain: 0.07, freq: 4200, sweepTo: 700, q: 0.9, send: 0.28 });
    noise(ac, { dur: 0.42, gain: 0.05, freq: 900, sweepTo: 110, q: 0.6, type: 'lowpass', when: 0.02, send: 0.36 });
    tone(ac, { freq: 1320, type: 'square', dur: 0.1, gain: 0.02, slideTo: 240, lowpass: 2000, release: 0.14, send: 0.35 });
  }),
  defenseFracture: () => play((ac) => {
    noise(ac, { dur: 0.1, gain: 0.085, freq: 2600, sweepTo: 600, q: 1.3, send: 0.3 });
    noise(ac, { dur: 0.55, gain: 0.06, freq: 520, sweepTo: 90, q: 0.6, type: 'lowpass', when: 0.03, send: 0.38 });
    thump(ac, { freq: 82, gain: 0.09, dur: 0.5, when: 0.02, send: 0.3 });
    tone(ac, { freq: 420, type: 'sawtooth', dur: 0.2, gain: 0.028, slideTo: 120, lowpass: 900, when: 0.01, release: 0.25, send: 0.35 });
  }),
  defenseTractorArrive: () => play((ac) => {
    tone(ac, { freq: 220, type: 'sine', dur: 0.45, gain: 0.04, slideFrom: 330, slideTo: 196, lowpass: 600, release: 0.35, send: 0.4, attack: 0.05 });
    noise(ac, { dur: 0.5, gain: 0.02, freq: 1400, sweepTo: 2600, q: 1.6, attack: 0.1, send: 0.35 });
  }),
  defensePdShot: () => play((ac) => {
    if (!allow('dPdShot', 45)) return;
    noise(ac, { dur: 0.16, gain: 0.04, freq: 2600, sweepTo: 5200, q: 1.1, send: 0.2 });
    tone(ac, { freq: 1200, type: 'triangle', dur: 0.14, gain: 0.03, slideTo: 480, release: 0.1, send: 0.25 });
  }),
  defensePdPop: () => play((ac) => {
    if (!allow('dPdPop', 45)) return;
    thump(ac, { freq: 120, gain: 0.06, dur: 0.22, send: 0.25 });
    noise(ac, { dur: 0.14, gain: 0.05, freq: 3200, sweepTo: 900, q: 1.0, send: 0.25 });
  }),
  defenseMeteor: () => play((ac) => {
    if (!allow('dMeteor', 90)) return;
    noise(ac, { dur: 0.7, gain: 0.026, freq: 900, sweepTo: 2600, q: 0.7, attack: 0.08, release: 0.25, send: 0.3 });
    thump(ac, { freq: 70, gain: 0.03, dur: 0.28, when: 0.45, send: 0.25 });
  }),
  defenseEarthHit: () => play((ac) => {
    thump(ac, { freq: 54, gain: 0.14, dur: 1.1, send: 0.4 });
    noise(ac, { dur: 1.1, gain: 0.075, freq: 700, sweepTo: 70, q: 0.6, type: 'lowpass', send: 0.45, attack: 0.02 });
    [392, 311.13].forEach((f, i) => tone(ac, { freq: f, type: 'square', dur: 0.22, gain: 0.026, lowpass: 1200, when: 0.18 + i * 0.24, send: 0.35 }));
  }),
  defenseLock: () => play((ac) => {
    if (!allow('dLock', 220)) return;
    bell(ac, 987.77, { gain: 0.03, dur: 1.0, send: 0.55 });
    bell(ac, 1318.51, { gain: 0.026, dur: 1.2, when: 0.09, send: 0.55 });
  }),
  defenseDetect: () => play((ac) => {
    tone(ac, { freq: 880, type: 'sine', dur: 0.22, gain: 0.04, slideFrom: 1174.66, slideTo: 880, release: 0.35, send: 0.5 });
    tone(ac, { freq: 660, type: 'sine', dur: 0.3, gain: 0.03, when: 0.18, release: 0.45, send: 0.5 });
  }),
  defenseTick: () => play((ac) => {
    if (!allow('dTick', 180)) return;
    tone(ac, { freq: 1046.5, type: 'sine', dur: 0.05, gain: 0.022, send: 0.25 });
  }),
  defenseFail: () => play((ac) => {
    tone(ac, { freq: 180, type: 'sawtooth', dur: 0.16, gain: 0.035, lowpass: 700, release: 0.15, send: 0.25 });
  }),

  /* ---------- صحنه‌های علمی ---------- */
  modeSwitch: () => play((ac) => {
    if (!allow('modeSwitch', 80)) return;
    noise(ac, { dur: 0.28, gain: 0.028, freq: 420, sweepTo: 2600, q: 0.8, send: 0.35, attack: 0.04 });
    tone(ac, { freq: 330, type: 'triangle', dur: 0.18, gain: 0.03, slideTo: 660, release: 0.14, send: 0.3 });
    bell(ac, 990, { gain: 0.016, dur: 0.8, when: 0.08, send: 0.5 });
  }),
  stageTurn: () => play((ac) => {
    if (!allow('stageTurn', 80)) return;
    noise(ac, { dur: 0.36, gain: 0.03, freq: 300, sweepTo: 1900, q: 0.7, send: 0.35, attack: 0.06 });
    bell(ac, 659.25, { gain: 0.022, dur: 1.1, when: 0.06, send: 0.55 });
    bell(ac, 987.77, { gain: 0.016, dur: 1.0, when: 0.14, send: 0.55 });
  }),
  bodySwitch: () => play((ac) => {
    if (!allow('bodySwitch', 120)) return;
    tone(ac, { freq: 280, type: 'triangle', dur: 0.2, gain: 0.035, slideTo: 520, release: 0.16, send: 0.3 });
    noise(ac, { dur: 0.24, gain: 0.022, freq: 600, sweepTo: 2200, q: 0.9, send: 0.3, attack: 0.04 });
  }),
  layerPick: () => play((ac) => {
    if (!allow('layerPick', 70)) return;
    bell(ac, 880, { gain: 0.026, dur: 0.8, send: 0.5 });
    tone(ac, { freq: 1320, type: 'sine', dur: 0.06, gain: 0.014, when: 0.035, send: 0.4 });
  }),
  sweep: () => play((ac) => {
    noise(ac, { dur: 0.5, gain: 0.03, freq: 240, sweepTo: 2400, q: 0.7, send: 0.4, attack: 0.12 });
    tone(ac, { freq: 220, type: 'sine', dur: 0.4, gain: 0.025, slideTo: 660, send: 0.35, attack: 0.1 });
  }),
  flare: () => play((ac) => {
    noise(ac, { dur: 0.6, gain: 0.045, freq: 2800, sweepTo: 600, q: 0.8, send: 0.45, attack: 0.02 });
    thump(ac, { freq: 90, gain: 0.05, dur: 0.5, send: 0.3 });
  }),
  warp: () => play((ac) => {
    tone(ac, { freq: 120, type: 'sawtooth', dur: 0.7, gain: 0.04, slideTo: 1400, lowpass: 1600, release: 0.2, send: 0.4, attack: 0.1 });
    noise(ac, { dur: 0.8, gain: 0.04, freq: 300, sweepTo: 5200, q: 0.7, send: 0.4, attack: 0.2 });
  }),
  chime: (index = 0) => play((ac) => {
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const f = scale[((index % scale.length) + scale.length) % scale.length];
    bell(ac, f, { gain: 0.024, dur: 1.3, pan: rnd(-0.35, 0.35), send: 0.6 });
  }),
  impact: () => play((ac) => {
    thump(ac, { freq: 74, gain: 0.11, dur: 0.5, send: 0.35 });
    noise(ac, { dur: 0.5, gain: 0.06, freq: 1200, sweepTo: 90, q: 0.6, type: 'lowpass', send: 0.35 });
  }),
});

/* ============================================================
   صدای پیوستهٔ موتور (برای بازی‌های سوم‌شخص)
============================================================ */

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
   موسیقی محیطی (Ambience) — پدهای زنده، درون و شیمر برای هر بازی
============================================================ */

const AMBIENCE_PRESETS = {
  space: {
    root: 55, notes: [0, 7, 12, 19], wave: 'triangle', cutoff: 480, pad: 0.03, sub: 0.055,
    air: 0.014, airFreq: 620, airQ: 0.7, shimmer: [0, 7, 12, 16, 19, 24, 28], shimmerEvery: 3800, pulse: 0,
  },
  earth: {
    root: 65.41, notes: [0, 7, 12, 16, 19], wave: 'sawtooth', cutoff: 360, pad: 0.022, sub: 0.045,
    air: 0.013, airFreq: 430, airQ: 0.5, shimmer: [0, 4, 7, 11, 12, 16, 19], shimmerEvery: 4300, pulse: 0,
  },
  twilight: {
    root: 58.27, notes: [0, 7, 10, 12, 15], wave: 'triangle', cutoff: 440, pad: 0.028, sub: 0.05,
    air: 0.022, airFreq: 330, airQ: 0.6, shimmer: [0, 7, 10, 12, 15, 19, 22], shimmerEvery: 4700, pulse: 0,
  },
  cosmos: {
    root: 73.42, notes: [0, 5, 7, 12, 17, 24], wave: 'sine', cutoff: 900, pad: 0.03, sub: 0.04,
    air: 0.016, airFreq: 1500, airQ: 1.2, shimmer: [0, 5, 12, 17, 19, 24, 29, 31], shimmerEvery: 2500, pulse: 0,
  },
  aurora: {
    root: 82.41, notes: [0, 7, 12, 14, 19, 24], wave: 'sine', cutoff: 780, pad: 0.027, sub: 0.036,
    air: 0.02, airFreq: 950, airQ: 0.9, shimmer: [0, 7, 12, 14, 19, 24, 26, 31], shimmerEvery: 2900, pulse: 0,
  },
  defense: {
    root: 55, notes: [0, 7, 12, 15], wave: 'sawtooth', cutoff: 340, pad: 0.018, sub: 0.07,
    air: 0.02, airFreq: 250, airQ: 0.6, shimmer: [0, 7, 12, 19, 24], shimmerEvery: 4800, pulse: 1, bpm: 92,
  },
  lunar: {
    root: 49, notes: [0, 7, 12, 15], wave: 'sine', cutoff: 300, pad: 0.026, sub: 0.065,
    air: 0.032, airFreq: 240, airQ: 0.45, shimmer: [0, 7, 12, 19, 24, 31], shimmerEvery: 5200, pulse: 0,
  },
  mars: {
    root: 51.91, notes: [0, 3, 7, 10, 14], wave: 'triangle', cutoff: 340, pad: 0.02, sub: 0.07,
    air: 0.028, airFreq: 190, airQ: 0.5, shimmer: [0, 3, 7, 10, 15, 19], shimmerEvery: 3600, pulse: 0.6, bpm: 72,
  },
  temple: {
    root: 65.41, notes: [0, 7, 12, 14, 19, 24], wave: 'triangle', cutoff: 640, pad: 0.03, sub: 0.045,
    air: 0.014, airFreq: 700, airQ: 0.8, shimmer: [0, 7, 12, 14, 16, 19, 24, 28], shimmerEvery: 2700, pulse: 0,
  },
};

let ambience = null;

function stopAmbience(immediate = false) {
  if (!ambience) return;
  const a = ambience;
  ambience = null;
  try {
    if (a.shimmerTimer) clearInterval(a.shimmerTimer);
    if (a.pulseTimer) clearInterval(a.pulseTimer);
    const t = a.ac.currentTime;
    const fade = immediate ? 0.05 : 0.8;
    a.bus.gain.cancelScheduledValues(t);
    a.bus.gain.setTargetAtTime(0.0001, t, fade / 3);
    const killAt = t + fade + 0.3;
    a.oscs.forEach((o) => {
      try { o.stop(killAt); } catch { /* بی‌صدا */ }
    });
    if (a.airSrc) {
      try { a.airSrc.stop(killAt); } catch { /* بی‌صدا */ }
    }
  } catch {
    /* بی‌صدا */
  }
}

/**
 * شروع موسیقی محیطی؛ preset یکی از space | earth | twilight | cosmos | aurora | defense
 */
function startAmbience(preset = 'space', { volume = 1 } = {}) {
  const ac = getCtx();
  if (!ac) return;
  const cfg = AMBIENCE_PRESETS[preset] || AMBIENCE_PRESETS.space;
  if (ambience && ambience.presetName === preset) return;
  stopAmbience(true);
  try {
    const t0 = ac.currentTime;
    const bus = ac.createGain();
    bus.gain.setValueAtTime(0.0001, t0);
    bus.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.85 * volume), t0 + 2.2);
    bus.connect(master);
    const oscs = [];

    // ۱) پد هارمونیک: هر نت با دو نوسان‌گر کمی دیتون‌شده + فیلتر پایین‌گذر با LFO
    const padFilter = ac.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = cfg.cutoff;
    padFilter.Q.value = 0.9;
    const padGain = ac.createGain();
    padGain.gain.value = cfg.pad / Math.max(1, cfg.notes.length);
    padFilter.connect(padGain);
    connectOut(ac, padGain, 0.25);
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.055;
    const lfoGain = ac.createGain();
    lfoGain.gain.value = cfg.cutoff * 0.45;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start(t0);
    oscs.push(lfo);
    cfg.notes.forEach((semi, i) => {
      const f = cfg.root * 2 * Math.pow(2, semi / 12);
      [-6, 7].forEach((det, k) => {
        const osc = ac.createOscillator();
        osc.type = cfg.wave;
        osc.frequency.value = f * (i === cfg.notes.length - 1 && k === 1 ? 1.003 : 1);
        osc.detune.value = det;
        const g = ac.createGain();
        g.gain.value = k === 0 ? 0.55 : 0.32;
        osc.connect(g);
        g.connect(padFilter);
        osc.start(t0);
        oscs.push(osc);
      });
    });

    // ۲) ساب‌بیس
    const sub = ac.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = cfg.root;
    const subG = ac.createGain();
    subG.gain.value = cfg.sub;
    sub.connect(subG);
    connectOut(ac, subG, 0.12);
    sub.start(t0);
    oscs.push(sub);

    // ۳) هوای محیط: نویز فیلترشده با LFO آرام
    const airSrc = ac.createBufferSource();
    airSrc.buffer = getNoiseBuffer(ac);
    airSrc.loop = true;
    const airFilter = ac.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.value = cfg.airFreq;
    airFilter.Q.value = cfg.airQ;
    const airG = ac.createGain();
    airG.gain.value = cfg.air;
    airSrc.connect(airFilter);
    airFilter.connect(airG);
    connectOut(ac, airG, 0.35);
    const airLfo = ac.createOscillator();
    airLfo.frequency.value = 0.09;
    const airLfoG = ac.createGain();
    airLfoG.gain.value = cfg.air * 0.5;
    airLfo.connect(airLfoG);
    airLfoG.connect(airG.gain);
    airLfo.start(t0);
    airSrc.start(t0);
    oscs.push(airLfo);

    const a = { ac, bus, oscs, airSrc, presetName: preset, shimmerTimer: 0, pulseTimer: 0 };

    // ۴) نت‌های پراکندهٔ شیمر (زنگ‌های دوردست)
    if (cfg.shimmer) {
      let idx = Math.floor(Math.random() * cfg.shimmer.length);
      a.shimmerTimer = window.setInterval(() => {
        if (muted) return;
        idx = (idx + 1 + Math.floor(Math.random() * 3)) % cfg.shimmer.length;
        const semi = cfg.shimmer[idx];
        const f = cfg.root * 4 * Math.pow(2, semi / 12);
        try {
          bell(ac, f, { gain: 0.016, dur: 2.6, pan: rnd(-0.55, 0.55), send: 0.75 });
          if (Math.random() > 0.55) bell(ac, f * 1.5, { gain: 0.009, dur: 2.2, when: 0.4, pan: rnd(-0.5, 0.5), send: 0.75 });
        } catch { /* بی‌صدا */ }
      }, cfg.shimmerEvery);
    }

    // ۵) ضربان ریتمیک نبرد (فقط حالت defense)
    if (cfg.pulse) {
      const stepDur = 60 / (cfg.bpm || 92) / 2; // نت‌های هشتم
      const pattern = [0, 0, 7, 0, 0, 12, 7, 0, 0, 0, 10, 0, 7, 5, 3, 0];
      let step = 0;
      let nextTime = ac.currentTime + 0.35;
      a.pulseTimer = window.setInterval(() => {
        if (muted) return;
        try {
          while (nextTime < ac.currentTime + 0.25) {
            const when = Math.max(0, nextTime - ac.currentTime);
            const semi = pattern[step % pattern.length];
            if (step % 2 === 0 || semi !== 0) {
              const f = cfg.root * 2 * Math.pow(2, semi / 12);
              tone(ac, { freq: f, type: 'sawtooth', dur: stepDur * 0.82, gain: 0.034, lowpass: 260 + (step % 4 === 0 ? 160 : 0), when, attack: 0.02, release: 0.12, send: 0.18 });
              tone(ac, { freq: f * 2.005, type: 'triangle', dur: stepDur * 0.6, gain: 0.013, lowpass: 900, when, attack: 0.02, release: 0.1, send: 0.2 });
            }
            if (step % 4 === 0) thump(ac, { freq: 64, gain: 0.045, dur: 0.22, when, send: 0.14 });
            if (step % 2 === 1) noise(ac, { dur: 0.03, gain: 0.008, freq: 7600, q: 1.6, when, send: 0.1 });
            // ضربان ملایم فیلتر پد برای حس حرکت
            if (step % 16 === 0) {
              padFilter.frequency.cancelScheduledValues(ac.currentTime + when);
              padFilter.frequency.setTargetAtTime(cfg.cutoff * 1.35, ac.currentTime + when, 0.05);
              padFilter.frequency.setTargetAtTime(cfg.cutoff, ac.currentTime + when + 0.4, 0.5);
            }
            nextTime += stepDur;
            step++;
          }
        } catch { /* بی‌صدا */ }
      }, 110);
    }

    ambience = a;
  } catch {
    ambience = null;
  }
}

/* صدای پیوستهٔ تراکتور گرانشی */
let tractorHum = null;

function startTractorHum() {
  const ac = getCtx();
  if (!ac) return;
  stopTractorHum();
  try {
    const osc = ac.createOscillator();
    const osc2 = ac.createOscillator();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.value = 148;
    osc2.frequency.value = 296.5;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const g = ac.createGain();
    g.gain.value = 0.0001;
    const hum = ac.createOscillator();
    hum.frequency.value = 0.7;
    const humGain = ac.createGain();
    humGain.gain.value = 0.00035;
    hum.connect(humGain);
    humGain.connect(g.gain);
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    connectOut(ac, g, 0.25);
    osc.start();
    osc2.start();
    hum.start();
    g.gain.setTargetAtTime(muted ? 0.0001 : 0.028, ac.currentTime, 0.25);
    tractorHum = { ac, osc, osc2, hum, g };
  } catch {
    tractorHum = null;
  }
}

function stopTractorHum() {
  if (!tractorHum) return;
  try {
    const { ac, osc, osc2, hum, g } = tractorHum;
    const t = ac.currentTime;
    g.gain.setTargetAtTime(0.0001, t, 0.18);
    osc.stop(t + 0.9);
    osc2.stop(t + 0.9);
    hum.stop(t + 0.9);
  } catch {
    /* بی‌صدا */
  }
  tractorHum = null;
}

sounds.defenseTractorOn = startTractorHum;
sounds.defenseTractorOff = stopTractorHum;
sounds.startAmbience = startAmbience;
sounds.stopAmbience = stopAmbience;
