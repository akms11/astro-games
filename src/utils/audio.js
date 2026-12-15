// سنتز افکت‌های صوتی با Web Audio API - بدون نیاز به فایل صوتی

let ctx = null;
let muted = false;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m) { muted = !!m; }
export function isMuted() { return muted; }

// صدای ساده با oscillator و envelope
function tone({ freq = 440, type = 'sine', dur = 0.15, gain = 0.12, attack = 0.005, release = 0.08, slideTo = null }) {
  const ac = getCtx();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(0, ac.currentTime);
  g.gain.linearRampToValueAtTime(gain, ac.currentTime + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur + release);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur + release + 0.02);
}

// صدای شونده با چند فرکانس
function chord(freqs, { type = 'sine', dur = 0.25, gain = 0.08 } = {}) {
  freqs.forEach((f, i) => {
    setTimeout(() => tone({ freq: f, type, dur, gain }), i * 40);
  });
}

// نویز برای افکت‌های خاص
function noise({ dur = 0.1, gain = 0.06, freq = 1500, q = 1 } = {}) {
  const ac = getCtx();
  if (!ac || muted) return;
  const bufferSize = ac.sampleRate * dur;
  const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
  src.stop(ac.currentTime + dur);
}

export const sounds = {
  pickup: () => tone({ freq: 520, type: 'triangle', dur: 0.08, gain: 0.1, slideTo: 720 }),
  drop: () => tone({ freq: 660, type: 'sine', dur: 0.1, gain: 0.1 }),
  correct: () => chord([523.25, 659.25, 783.99], { type: 'sine', dur: 0.4, gain: 0.07 }),
  wrong: () => {
    tone({ freq: 220, type: 'sawtooth', dur: 0.15, gain: 0.07, slideTo: 110 });
    setTimeout(() => tone({ freq: 180, type: 'sawtooth', dur: 0.18, gain: 0.06, slideTo: 90 }), 80);
  },
  snap: () => tone({ freq: 880, type: 'sine', dur: 0.06, gain: 0.08, slideTo: 1320 }),
  click: () => tone({ freq: 700, type: 'square', dur: 0.04, gain: 0.05 }),
  whoosh: () => noise({ dur: 0.18, gain: 0.04, freq: 800, q: 0.7 }),
  starSparkle: () => chord([1046.5, 1318.5, 1568], { type: 'sine', dur: 0.3, gain: 0.05 }),
  stageClear: () => {
    chord([523.25, 659.25, 783.99, 1046.5], { type: 'triangle', dur: 0.5, gain: 0.08 });
    setTimeout(() => chord([783.99, 987.77, 1174.66, 1567.98], { type: 'sine', dur: 0.5, gain: 0.07 }), 220);
  },
  gameComplete: () => {
    const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    seq.forEach((f, i) => setTimeout(() => tone({ freq: f, type: 'triangle', dur: 0.3, gain: 0.08 }), i * 120));
    setTimeout(() => chord([523.25, 783.99, 1046.5, 1568], { type: 'sine', dur: 0.8, gain: 0.06 }), seq.length * 120);
  },
  infoOpen: () => tone({ freq: 440, type: 'sine', dur: 0.08, gain: 0.05, slideTo: 660 }),
  hover: () => tone({ freq: 1200, type: 'sine', dur: 0.03, gain: 0.03 })
};
