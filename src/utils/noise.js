// نویز رویه‌ای سبک برای ساخت بافت‌های سیاره‌ای و ستاره‌ای (بدون وابستگی بیرونی)

/** مولد شبه‌تصادفی با دانه ثابت */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const smooth = (t) => t * t * (3 - 2 * t);

/**
 * نویز ارزشی دوبعدی.
 * wrapX اگر عدد صحیح باشد، نویز در محور افقی تناوبی می‌شود (برای بافت کره‌ای).
 */
export function valueNoise2D(x, y, seed = 1, wrapX = 0) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  let xa = x0;
  let xb = x0 + 1;
  if (wrapX > 0) {
    xa = ((xa % wrapX) + wrapX) % wrapX;
    xb = ((xb % wrapX) + wrapX) % wrapX;
  }
  const v00 = hash2(xa, y0, seed);
  const v10 = hash2(xb, y0, seed);
  const v01 = hash2(xa, y0 + 1, seed);
  const v11 = hash2(xb, y0 + 1, seed);
  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fy;
}

/** نویز چندلایه (fBm) در بازه تقریبی ۰ تا ۱ */
export function fbm2D(x, y, { octaves = 5, lacunarity = 2, gain = 0.5, seed = 1, wrapX = 0 } = {}) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise2D(x * freq, y * freq, seed + o * 101, wrapX > 0 ? wrapX * freq : 0);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}

/** تابع گاوسی (توزیع نرمال) برای پراکندگی */
export function gaussian(rand = Math.random) {
  let u = 0;
  let v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const rgba = (hex, a = 1) => {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
};
