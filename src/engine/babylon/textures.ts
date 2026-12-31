// بافت‌های رویه‌ای اختصاصی Babylon.js (بدون وابستگی به Three.js)
// خروجی‌ها بوم‌های HTMLCanvasElement هستند و سپس با canvasTexture به DynamicTexture تبدیل می‌شوند.
// تولید هر بافت فقط در اولین نیاز انجام و در حافظه کش می‌شود تا زمان بارگذاری و مصرف حافظه کم بماند.

import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';

const TAU = Math.PI * 2;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixRgb = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

/* ---------- نویز ارزشی با تکرار افقی (بخیهٔ نامرئی روی کره) ---------- */
function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function vnoise(x: number, y: number, seed: number, wrapX = 0): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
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
  const a = v00 + (v10 - v00) * sx;
  const b = v01 + (v11 - v01) * sx;
  return a + (b - a) * sy;
}
function fbm(x: number, y: number, seed: number, octaves = 4, wrapX = 0): number {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(x * freq, y * freq, seed + o * 101, wrapX > 0 ? wrapX * freq : 0);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** تبدیل بوم به DynamicTexture بابیلون (همگام، بدون کدگذاری تصویر) */
export function canvasTexture(
  scene: Scene,
  name: string,
  canvas: HTMLCanvasElement,
  opts: { gammaSpace?: boolean; hasAlpha?: boolean; wrap?: boolean; anisotropy?: number } = {}
): DynamicTexture {
  const tex = new DynamicTexture(name, { width: canvas.width, height: canvas.height }, scene, true);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(canvas, 0, 0);
  tex.update(true);
  tex.gammaSpace = opts.gammaSpace ?? true;
  if (opts.hasAlpha) tex.hasAlpha = true;
  if (opts.wrap !== false) {
    tex.wrapU = Texture.WRAP_ADDRESSMODE;
    tex.wrapV = Texture.WRAP_ADDRESSMODE;
  }
  tex.anisotropicFilteringLevel = opts.anisotropy ?? 4;
  return tex;
}

function heightToNormalCanvas(height: Float32Array, W: number, H: number, strength: number, wrapX = true): HTMLCanvasElement {
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const at = (x: number, y: number) => {
    const xx = wrapX ? ((x % W) + W) % W : Math.max(0, Math.min(W - 1, x));
    const yy = Math.max(0, Math.min(H - 1, y));
    return height[yy * W + xx];
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      let nx = -dx;
      let ny = dy;
      const inv = 1 / Math.hypot(nx, ny, 1);
      nx *= inv;
      ny *= inv;
      const i = (y * W + x) * 4;
      d[i] = Math.round((nx * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* ============================================================
   زمین: آلبدوی روز، ابر، نقشهٔ نرمال
============================================================ */
export interface SurfaceMaps {
  albedo: HTMLCanvasElement;
  normal?: HTMLCanvasElement;
  clouds?: HTMLCanvasElement;
}

let _earthCache: SurfaceMaps | null = null;
export function getEarthMaps(): SurfaceMaps {
  if (_earthCache) return _earthCache;
  const W = 1024;
  const H = 512;
  const height = new Float32Array(W * H);
  const albedo = makeCanvas(W, H);
  const actx = albedo.getContext('2d')!;
  const img = actx.createImageData(W, H);
  const d = img.data;
  const oceanDeep: [number, number, number] = [5, 20, 52];
  const oceanMid: [number, number, number] = [10, 44, 86];
  const oceanShallow: [number, number, number] = [26, 86, 128];
  const greenLow: [number, number, number] = [36, 78, 44];
  const greenHigh: [number, number, number] = [104, 118, 64];
  const desert: [number, number, number] = [176, 140, 88];
  const rock: [number, number, number] = [118, 104, 90];
  const snow: [number, number, number] = [236, 240, 246];

  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const lat = Math.PI * (0.5 - v);
    const latAbs = Math.abs(lat);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const wx = fbm(u * 4, v * 4, 11, 3, 4);
      const wy = fbm(u * 4 + 2.3, v * 4 + 1.1, 23, 3, 4);
      const cont = fbm(u * 3 + (wx - 0.5) * 0.55, v * 3 + (wy - 0.5) * 0.55, 37, 5, 3);
      const detail = fbm(u * 16, v * 16, 53, 3, 16);
      const land = cont - 0.535 + (detail - 0.5) * 0.06;
      const idx = y * W + x;
      let r: number, g: number, b: number;
      if (land > 0) {
        const e = clamp01(land * 4.4);
        height[idx] = 0.04 + e * 0.96 + (detail - 0.5) * 0.12;
        const dryBelt = Math.exp(-Math.pow((latAbs - 0.44) / 0.17, 2));
        const dry = clamp01(fbm(u * 6 + 1.7, v * 6, 61, 3, 6) * 0.75 + dryBelt * 0.42 - 0.18 + e * 0.15);
        let col = mixRgb(greenLow, greenHigh, clamp01(detail * 1.15 + e * 0.25));
        col = mixRgb(col, desert, smoothstep(0.42, 0.72, dry) * 0.92);
        col = mixRgb(col, rock, smoothstep(0.52, 0.86, e) * 0.85);
        const snowK = smoothstep(0.78, 0.97, e + detail * 0.16) + smoothstep(1.16, 1.34, latAbs + (detail - 0.5) * 0.16);
        col = mixRgb(col, snow, clamp01(snowK));
        [r, g, b] = col;
      } else {
        const depth = clamp01(-land * 5.2);
        height[idx] = -depth * 0.12;
        [r, g, b] = mixRgb(oceanShallow, oceanMid, smoothstep(0.0, 0.36, depth));
        [r, g, b] = mixRgb([r, g, b], oceanDeep, smoothstep(0.34, 0.92, depth));
        const ice = smoothstep(1.18, 1.36, latAbs + (detail - 0.5) * 0.14);
        if (ice > 0) [r, g, b] = mixRgb([r, g, b], [224, 234, 244], ice);
      }
      // روشنایی ریز بافت
      const tx = 0.92 + detail * 0.16;
      const i = idx * 4;
      d[i] = Math.min(255, Math.round(r * tx));
      d[i + 1] = Math.min(255, Math.round(g * tx));
      d[i + 2] = Math.min(255, Math.round(b * tx));
      d[i + 3] = 255;
    }
  }
  actx.putImageData(img, 0, 0);
  const normal = heightToNormalCanvas(height, W, H, 3.6);

  // ابرهای چرخان
  const CW = 768;
  const CH = 384;
  const clouds = makeCanvas(CW, CH);
  const cctx = clouds.getContext('2d')!;
  const cimg = cctx.createImageData(CW, CH);
  const cd = cimg.data;
  for (let y = 0; y < CH; y++) {
    const v = y / (CH - 1);
    const lat = Math.PI * (0.5 - v);
    for (let x = 0; x < CW; x++) {
      const u = x / (CW - 1);
      const warp = fbm(u * 5, v * 5, 71, 3, 5);
      const swirl = fbm(u * 6 + (warp - 0.5) * 1.1, v * 8 + (warp - 0.5) * 0.7, 83, 5, 6);
      const bands = 0.5 + 0.5 * Math.cos(lat * 6.0 + swirl * 2.6);
      const cover = smoothstep(0.46, 0.7, swirl * 0.82 + bands * 0.2);
      const i = (y * CW + x) * 4;
      cd[i] = 248;
      cd[i + 1] = 250;
      cd[i + 2] = 255;
      cd[i + 3] = Math.round(clamp01(cover * 0.95) * 255);
    }
  }
  cctx.putImageData(cimg, 0, 0);
  _earthCache = { albedo, normal, clouds };
  return _earthCache;
}

/* ============================================================
   اجرام سنگی: ماه، عطارد، مریخ (آلبدو + نرمال با دهانه‌ها)
============================================================ */
type RockyKind = 'moon' | 'mercury' | 'mars';
const _rockyCache: Partial<Record<RockyKind, SurfaceMaps>> = {};

export function getRockyMaps(kind: RockyKind): SurfaceMaps {
  const cached = _rockyCache[kind];
  if (cached) return cached;
  const W = 768;
  const H = 384;
  const height = new Float32Array(W * H);
  const albedo = makeCanvas(W, H);
  const actx = albedo.getContext('2d')!;
  const img = actx.createImageData(W, H);
  const d = img.data;
  const seed = kind === 'moon' ? 101 : kind === 'mercury' ? 211 : 307;
  // دهانه‌ها
  const craters: { cx: number; cy: number; r: number; depth: number }[] = [];
  let cs = seed * 9301 + 49297;
  const rnd = () => {
    cs = (cs * 1664525 + 1013904223) >>> 0;
    return cs / 4294967296;
  };
  const nCraters = kind === 'mars' ? 70 : kind === 'moon' ? 110 : 130;
  for (let i = 0; i < nCraters; i++) {
    craters.push({ cx: rnd(), cy: 0.06 + rnd() * 0.88, r: 0.012 + Math.pow(rnd(), 2.4) * 0.085, depth: 0.35 + rnd() * 0.65 });
  }
  const palettes: Record<RockyKind, { base: [number, number, number]; dark: [number, number, number]; light: [number, number, number] }> = {
    moon: { base: [150, 150, 154], dark: [92, 94, 102], light: [205, 205, 208] },
    mercury: { base: [150, 138, 124], dark: [92, 82, 72], light: [204, 192, 176] },
    mars: { base: [184, 96, 56], dark: [116, 58, 38], light: [222, 148, 96] },
  };
  const pal = palettes[kind];
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const latAbs = Math.abs(Math.PI * (0.5 - v));
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const idx = y * W + x;
      const n = fbm(u * 5, v * 5, seed, 4, 5);
      const n2 = fbm(u * 18, v * 18, seed + 7, 3, 18);
      let h = 0.5 + (n - 0.5) * 0.55 + (n2 - 0.5) * 0.22;
      let dark = 0;
      let bright = 0;
      for (let k = 0; k < craters.length; k++) {
        const c = craters[k];
        let dx = u - c.cx;
        if (dx > 0.5) dx -= 1;
        if (dx < -0.5) dx += 1;
        const dy = (v - c.cy) * 2; // نسبت ابعاد
        const rr = Math.hypot(dx, dy) / c.r;
        if (rr < 1.45) {
          const bowl = rr < 1 ? -c.depth * 0.16 * Math.pow(1 - rr * rr, 1.4) : 0;
          const rim = c.depth * 0.075 * Math.exp(-Math.pow((rr - 1) / 0.2, 2));
          h += bowl + rim;
          dark += (rr < 1 ? (1 - rr * rr) * 0.34 : 0) * c.depth;
          bright += Math.exp(-Math.pow((rr - 1) / 0.22, 2)) * 0.26 * c.depth;
        }
      }
      height[idx] = h;
      let col: [number, number, number] = mixRgb(pal.base, pal.dark, clamp01((0.52 - n) * 1.6 + dark * 0.5));
      col = mixRgb(col, pal.light, clamp01(bright * 0.8 + (n2 - 0.45) * 0.5));
      if (kind === 'moon' || kind === 'mercury') {
        const maria = smoothstep(0.46, 0.34, fbm(u * 3 + 1.2, v * 3, seed + 31, 3, 3));
        const mareK = kind === 'moon' ? maria * 0.5 : maria * 0.22;
        col = mixRgb(col, pal.dark, mareK);
      }
      if (kind === 'mars') {
        // کلاهک‌های یخی قطبی و رگه‌های تیره
        const cap = smoothstep(1.24, 1.4, latAbs + (n2 - 0.5) * 0.12);
        col = mixRgb(col, [236, 232, 224], cap * 0.9);
        const canyon = Math.exp(-Math.pow((v - 0.56) / 0.03, 2)) * smoothstep(0.35, 0.6, fbm(u * 7, v * 9, seed + 51, 3, 7));
        col = mixRgb(col, pal.dark, canyon * 0.7);
      }
      const i = idx * 4;
      const tex = 0.9 + n2 * 0.2;
      d[i] = Math.min(255, Math.round(col[0] * tex));
      d[i + 1] = Math.min(255, Math.round(col[1] * tex));
      d[i + 2] = Math.min(255, Math.round(col[2] * tex));
      d[i + 3] = 255;
    }
  }
  actx.putImageData(img, 0, 0);
  const normal = heightToNormalCanvas(height, W, H, kind === 'mars' ? 4.2 : 5.0);
  const out = { albedo, normal };
  _rockyCache[kind] = out;
  return out;
}

/* ============================================================
   سیارات گازی و ناهید
============================================================ */
const _planetCache: Record<string, HTMLCanvasElement> = {};

function bandedPlanet(
  W: number,
  H: number,
  stops: [number, string][],
  opts: { bands?: number; warp?: number; seed?: number; spot?: { u: number; v: number; rx: number; ry: number; color: string }; streak?: number } = {}
): HTMLCanvasElement {
  const { bands = 9, warp = 0.05, seed = 401, spot, streak = 0 } = opts;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  // جدول رنگ ایستگاه‌ها
  const grad = ctx.createLinearGradient(0, 0, 0, 1);
  for (const [p, col] of stops) grad.addColorStop(p, col);
  // رندر جدول رنگ به یک نوار ۱×H برای نمونه‌گیری سریع
  const lut = makeCanvas(1, 512);
  const lctx = lut.getContext('2d')!;
  lctx.fillStyle = grad as unknown as string;
  lctx.fillRect(0, 0, 1, 512);
  const lutData = lctx.getImageData(0, 0, 1, 512).data;
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const w1 = (fbm(u * 4, v * 4, seed, 3, 4) - 0.5) * warp * 4;
      const w2 = (fbm(u * 9, v * 5, seed + 13, 3, 9) - 0.5) * warp * 2.2;
      const vb = clamp01(v + w1 + w2 * Math.cos(v * Math.PI));
      // نوارهای افقی با تلاطم
      const turb = fbm(u * 6 + w1 * 4, v * 22 + w2 * 10, seed + 29, 4, 6) - 0.5;
      const bandT = clamp01(vb + Math.sin(vb * Math.PI * bands + turb * 3.4) * 0.035 + turb * 0.08);
      const li = Math.min(511, Math.max(0, Math.round(bandT * 511))) * 4;
      let r = lutData[li];
      let g = lutData[li + 1];
      let b = lutData[li + 2];
      const tex = 0.9 + fbm(u * 24, v * 24, seed + 41, 2, 24) * 0.2;
      r *= tex;
      g *= tex;
      b *= tex;
      if (streak > 0) {
        const st = smoothstep(0.62, 0.82, fbm(u * 10 + v * 3, v * 26, seed + 71, 3, 10));
        r = mix(r, 245, st * streak);
        g = mix(g, 248, st * streak);
        b = mix(b, 252, st * streak);
      }
      if (spot) {
        let dx = u - spot.u;
        if (dx > 0.5) dx -= 1;
        if (dx < -0.5) dx += 1;
        const dspot = Math.hypot(dx / spot.rx, (v - spot.v) / spot.ry);
        if (dspot < 1.5) {
          const k = smoothstep(1.3, 0.55, dspot);
          const swirl = 0.75 + 0.25 * Math.sin(Math.atan2(v - spot.v, dx) * 3 + dspot * 8);
          const sc = spot.color;
          // رنگ لکه از پیش به‌صورت hex ساده
          const sr = parseInt(sc.slice(1, 3), 16);
          const sg = parseInt(sc.slice(3, 5), 16);
          const sb = parseInt(sc.slice(5, 7), 16);
          r = mix(r, sr * swirl, k);
          g = mix(g, sg * swirl, k);
          b = mix(b, sb * swirl, k);
        }
      }
      const i = (y * W + x) * 4;
      d[i] = Math.min(255, Math.round(r));
      d[i + 1] = Math.min(255, Math.round(g));
      d[i + 2] = Math.min(255, Math.round(b));
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function getPlanetCanvas(kind: string): HTMLCanvasElement {
  const key = kind;
  if (_planetCache[key]) return _planetCache[key];
  const W = 768;
  const H = 384;
  let c: HTMLCanvasElement;
  if (kind === 'venus') {
    c = bandedPlanet(
      W,
      H,
      [
        [0, '#d9b77a'],
        [0.22, '#f0d79c'],
        [0.42, '#fff0c4'],
        [0.58, '#e8c98a'],
        [0.8, '#f5e0aa'],
        [1, '#cfa769'],
      ],
      { bands: 5, warp: 0.12, seed: 511, streak: 0.25 }
    );
  } else if (kind === 'jupiter') {
    c = bandedPlanet(
      W,
      H,
      [
        [0, '#b79878'],
        [0.12, '#e2c9a4'],
        [0.26, '#b77a4e'],
        [0.38, '#f0dcb8'],
        [0.5, '#c98f5e'],
        [0.6, '#f3e2c0'],
        [0.72, '#b0703f'],
        [0.86, '#dfc39c'],
        [1, '#a98f76'],
      ],
      { bands: 11, warp: 0.05, seed: 601, spot: { u: 0.64, v: 0.63, rx: 0.085, ry: 0.055, color: '#c65f3a' } }
    );
  } else if (kind === 'saturn') {
    c = bandedPlanet(
      W,
      H,
      [
        [0, '#c7ae82'],
        [0.16, '#ead7ac'],
        [0.3, '#d3b680'],
        [0.46, '#f4e6c2'],
        [0.58, '#dcc08a'],
        [0.74, '#f1dfb4'],
        [0.88, '#c8a872'],
        [1, '#b59664'],
      ],
      { bands: 8, warp: 0.035, seed: 701 }
    );
  } else if (kind === 'uranus') {
    c = bandedPlanet(
      W,
      H,
      [
        [0, '#8fd3d8'],
        [0.3, '#b6ecf0'],
        [0.55, '#9adfe4'],
        [0.8, '#c4f2f4'],
        [1, '#7cc4cc'],
      ],
      { bands: 4, warp: 0.025, seed: 801 }
    );
  } else if (kind === 'neptune') {
    c = bandedPlanet(
      W,
      H,
      [
        [0, '#2546a8'],
        [0.22, '#3d6ad0'],
        [0.45, '#2a50b6'],
        [0.62, '#4f82e2'],
        [0.8, '#345fca'],
        [1, '#1e3a94'],
      ],
      { bands: 6, warp: 0.035, seed: 901, spot: { u: 0.34, v: 0.6, rx: 0.06, ry: 0.04, color: '#152a6e' } }
    );
  } else {
    // پیش‌فرض: سیارهٔ خاکستری
    c = getRockyMaps('mercury').albedo;
  }
  _planetCache[key] = c;
  return c;
}

/* ============================================================
   خورشید: دانه‌های همرفتی، لکه‌ها و شراره‌ها
============================================================ */
let _sunCache: HTMLCanvasElement | null = null;
/** بافت شیدسپهر خورشید: دانه‌های همرفتی ریز، شبکهٔ روشن، لکه‌های خورشیدی با نیم‌سایه و رگه‌های شعاعی */
const _albedoNormalCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** ساخت نقشهٔ نرمال (برجستگی) از روشنایی یک عکس واقعی برای اجسام سنگی مانند ماه، عطارد و مریخ */
export function normalCanvasFromAlbedo(canvas: HTMLCanvasElement, strength = 3.2): HTMLCanvasElement {
  const hit = _albedoNormalCache.get(canvas);
  if (hit) return hit;
  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || !W || !H) return canvas;
  const src = ctx.getImageData(0, 0, W, H).data;
  const height = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    height[i] = (src[i * 4] * 0.299 + src[i * 4 + 1] * 0.587 + src[i * 4 + 2] * 0.114) / 255;
  }
  const out = heightToNormalCanvas(height, W, H, strength, true);
  _albedoNormalCache.set(canvas, out);
  return out;
}

export function getSunCanvas(): HTMLCanvasElement {
  if (_sunCache) return _sunCache;
  const W = 1024;
  const H = 512;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  // لکه‌های خورشیدی: [x, y, شعاع] در پیکسل بافت (شعاع نیم‌سایه حدود ۱٫۹ برابر شعاع لکه است)
  const spots: Array<[number, number, number]> = [
    [122, 188, 21],
    [142, 203, 9],
    [318, 314, 33],
    [350, 297, 12],
    [524, 178, 19],
    [548, 193, 8],
    [626, 350, 15],
    [234, 404, 12],
    [668, 232, 11],
    [430, 420, 10],
  ];
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    // نزدیک قطب‌ها دانه‌ها فشرده‌تر دیده می‌شوند
    const polar = 0.72 + 0.28 * Math.cos((v - 0.5) * Math.PI);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const wx = fbm(u * 8, v * 8, 113, 3, 8);
      const wy = fbm(u * 8 + 3.7, v * 8 + 2.1, 127, 3, 8);
      const flow = fbm(u * 9 + (wx - 0.5) * 1.5, v * 9 + (wy - 0.5) * 1.5, 139, 4, 9);
      const flow2 = fbm(u * 22 - (wy - 0.5) * 1.8, v * 22 + (wx - 0.5) * 1.8, 149, 3, 22);
      // دانه‌های همرفتی در سه مقیاس (سلول‌های روشن با مرزهای تیره)
      const g1 = vnoise(u * 176 + wx * 22, v * 176 + wy * 22, 151, 176);
      const g2 = vnoise(u * 82 + flow * 9, v * 82, 163, 82);
      const g3 = vnoise(u * 310 + flow * 26, v * 310, 167, 310);
      const cells = g1 * 0.48 + g2 * 0.34 + g3 * 0.18;
      const granules = smoothstep(0.4, 0.72, cells);
      let heat = 0.43 + (flow - 0.5) * 0.92 + (cells - 0.5) * 0.56 * polar + (granules - 0.5) * 0.16;
      // شبکهٔ روشن (فاکولا) و رگه‌های فعال
      const fac = smoothstep(0.6, 0.73, fbm(u * 17 + flow * 2.4, v * 17 + 2.3, 181, 3, 17));
      heat += fac * 0.08 + (flow2 - 0.5) * 0.1;
      // لکه‌های خورشیدی: نیم‌سایه با رشته‌های شعاعی و مرکز تیره (بیشینه)
      let darken = 1;
      let rim = 0;
      for (let k = 0; k < spots.length; k++) {
        const spot = spots[k];
        const dx = (x - spot[0]) / spot[2];
        const dy = (y - spot[1]) / spot[2];
        const d2 = dx * dx + dy * dy;
        if (d2 > 5.3) continue;
        const dist = Math.sqrt(d2);
        const ang = Math.atan2(dy, dx);
        const fil = 0.6 + 0.4 * vnoise(ang * 4.6 + 7, dist * 5.5, 311 + k * 17);
        const pen = 1 - smoothstep(0.9, 2.1, dist);
        const umb = 1 - smoothstep(0.4, 0.66, dist);
        darken *= 1 - pen * 0.5 * fil;
        darken *= 1 - umb * 0.8;
        rim += smoothstep(0.85, 1.5, dist) * (1 - smoothstep(1.5, 2.45, dist));
      }
      // لکه‌های کوچک پراکنده (منافذ) در جاهای دیگر
      const poreN = fbm(u * 34 + flow * 2.1, v * 34, 201, 2, 34);
      const pores = smoothstep(0.71, 0.79, poreN);
      heat = clamp01(heat * darken + fac * 0.09 + Math.min(0.1, rim * 0.07) - pores * 0.16);
      // نقشهٔ رنگ داغ
      let r: number, g: number, b: number;
      if (heat < 0.34) {
        const t = heat / 0.34;
        [r, g, b] = mixRgb([108, 20, 3], [226, 78, 12], t);
      } else if (heat < 0.66) {
        const t = (heat - 0.34) / 0.32;
        [r, g, b] = mixRgb([226, 78, 12], [255, 158, 42], t);
      } else if (heat < 0.89) {
        const t = (heat - 0.66) / 0.23;
        [r, g, b] = mixRgb([255, 158, 42], [255, 216, 128], t);
      } else {
        const t = (heat - 0.89) / 0.11;
        [r, g, b] = mixRgb([255, 216, 128], [255, 248, 220], t);
      }
      // رگه‌های روشن‌تر روی دانه‌ها
      const fleck = smoothstep(0.7, 0.86, g3 * 0.6 + g1 * 0.4);
      r = Math.min(255, r + fac * 20 + fleck * 14);
      g = Math.min(255, g + fac * 20 + fleck * 14);
      b = Math.min(255, b + fac * 10 + fleck * 8);
      const i = (y * W + x) * 4;
      d[i] = Math.round(r);
      d[i + 1] = Math.round(g);
      d[i + 2] = Math.round(b);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  _sunCache = c;
  return c;
}

let _sunGranuleCache: HTMLCanvasElement | null = null;
/** لایهٔ نازک و نیمه‌شفاف دانه‌های همرفتی برای پوستهٔ متحرک روی شیدسپهر (آلفا در کانال شفافیت) */
export function getSunGranuleCanvas(): HTMLCanvasElement {
  if (_sunGranuleCache) return _sunGranuleCache;
  const W = 512;
  const H = 256;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const flow = fbm(u * 10, v * 10, 211, 3, 10);
      const g1 = vnoise(u * 148 + flow * 18, v * 148, 223, 148);
      const g2 = vnoise(u * 68 + flow * 7, v * 68, 227, 68);
      const cell = g1 * 0.56 + g2 * 0.44;
      const heat = smoothstep(0.5, 0.8, cell);
      const [r, g, b] =
        heat < 0.58
          ? mixRgb([255, 148, 38], [255, 204, 96], heat / 0.58)
          : mixRgb([255, 204, 96], [255, 246, 206], (heat - 0.58) / 0.42);
      const alpha = clamp01(Math.pow(heat, 1.4) * 0.92);
      const i = (y * W + x) * 4;
      d[i] = Math.round(r);
      d[i + 1] = Math.round(g);
      d[i + 2] = Math.round(b);
      d[i + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  _sunGranuleCache = c;
  return c;
}

/* ============================================================
   حلقهٔ کیوان (بافت شعاعی ۱بعدی)
============================================================ */
let _ringCache: HTMLCanvasElement | null = null;
export function getRingCanvas(): HTMLCanvasElement {
  if (_ringCache) return _ringCache;
  const W = 1024;
  const H = 16;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const d = img.data;
  for (let x = 0; x < W; x++) {
    const t = x / (W - 1);
    let dens = 0.45 + 0.55 * fbm(t * 24, 0.37, 191, 4, 0);
    dens *= 0.72 + 0.28 * Math.sin(t * 60 + fbm(t * 12, 1.7, 197, 2, 0) * 8);
    // شکاف‌ها
    const cassini = Math.exp(-Math.pow((t - 0.56) / 0.028, 2));
    const encke = Math.exp(-Math.pow((t - 0.84) / 0.009, 2));
    const inner = smoothstep(0.0, 0.08, t) * (1 - smoothstep(0.93, 1.0, t));
    const alpha = clamp01(dens * (1 - cassini * 0.94) * (1 - encke * 0.88) * inner * 0.58);
    const lum = 0.62 + 0.3 * fbm(t * 40, 2.1, 199, 3, 0);
    const r = Math.round(200 * lum + 18);
    const g = Math.round(182 * lum + 15);
    const b = Math.round(152 * lum + 12);
    for (let y = 0; y < H; y++) {
      const i = (y * W + x) * 4;
      d[i] = Math.min(255, r);
      d[i + 1] = Math.min(255, g);
      d[i + 2] = Math.min(255, b);
      d[i + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  _ringCache = c;
  return c;
}

/* ============================================================
   آسمان عمیق: راه شیری، سحابی‌ها و هزاران ستاره (equirect)
============================================================ */
const _skyCache: Record<string, HTMLCanvasElement> = {};
export function getDeepSkyCanvas(quality: 'high' | 'mid' | 'low' = 'high'): HTMLCanvasElement {
  if (_skyCache[quality]) return _skyCache[quality];
  const W = quality === 'low' ? 1024 : 2048;
  const H = W / 2;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d')!;
  // پایه و نوار کهکشان با محاسبهٔ مستقیم سبک
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const bN = [0.34, 0.8, -0.5];
  const bl = Math.hypot(bN[0], bN[1], bN[2]);
  const bandN = [bN[0] / bl, bN[1] / bl, bN[2] / bl];
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const lat = Math.PI * (0.5 - v);
    const cl = Math.cos(lat);
    const sy = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      const lon = (u - 0.5) * TAU;
      const dx = cl * Math.sin(lon);
      const dz = cl * Math.cos(lon);
      const bd = dx * bandN[0] + sy * bandN[1] + dz * bandN[2];
      const band = Math.exp(-(bd * bd) / (0.19 * 0.19));
      const mott = vnoise(u * 38, v * 38, 23, 38) * 0.6 + vnoise(u * 12, v * 12, 29, 12) * 0.4;
      const lum = band * (0.05 + mott * 0.2);
      const i = (y * W + x) * 4;
      // غبار ستاره‌ای ریز و کم‌رنگ (هم‌رنگ در سه کانال تا لکهٔ رنگی ایجاد نشود)
      const dustK = vnoise(u * 96, v * 96, 31, 96) > 0.86 ? 12 : 0;
      d[i] = Math.round(3 + lum * 96 + dustK);
      d[i + 1] = Math.round(4 + lum * 104 + dustK);
      d[i + 2] = Math.round(10 + lum * 148 + dustK);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  // سحابی‌های بسیار ملایم (فقط آبی/بنفش کم‌رنگ تا آسمان طبیعی بماند)
  const nebulas: [number, number, number, string][] = [
    [0.3, 0.4, 0.34, 'rgba(52,78,200,0.075)'],
    [0.68, 0.36, 0.3, 'rgba(96,62,190,0.055)'],
    [0.84, 0.62, 0.28, 'rgba(30,84,150,0.04)'],
  ];
  for (const [u, v, rad, col] of nebulas) {
    const cx = u * W;
    const cy = v * H;
    const r = rad * W;
    for (const off of [-W, 0, W]) {
      const g = ctx.createRadialGradient(cx + off, cy, 0, cx + off, cy, r);
      g.addColorStop(0, col);
      g.addColorStop(0.55, col.replace(/0\.\d+\)$/, '0.022)'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx + off - r, cy - r, r * 2, r * 2);
    }
  }
  // ستارگان
  let s = 99173;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const starCount = quality === 'low' ? 2600 : 5600;
  const tints = ['255,255,255', '200,220,255', '255,236,210', '255,210,190', '180,210,255'];
  for (let i = 0; i < starCount; i++) {
    const z = rnd() * 2 - 1;
    const a = rnd() * TAU;
    const rr = Math.sqrt(1 - z * z);
    // چگالی بیشتر نزدیک نوار کهکشانی
    const dir = [rr * Math.sin(a), z, rr * Math.cos(a)];
    const bd = dir[0] * bandN[0] + dir[1] * bandN[1] + dir[2] * bandN[2];
    if (rnd() > 0.45 + Math.exp(-(bd * bd) / (0.25 * 0.25)) * 0.5) continue;
    const lat = Math.asin(Math.max(-1, Math.min(1, dir[1])));
    const lon = Math.atan2(dir[0], dir[2]);
    const px = ((lon / TAU + 0.5) * W + W) % W;
    const py = (0.5 - lat / Math.PI) * H;
    const b = Math.pow(rnd(), 3.2);
    const size = 0.5 + b * 1.15;
    const alpha = 0.3 + b * 0.6;
    ctx.fillStyle = `rgba(${tints[Math.floor(rnd() * tints.length)]},${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, size, 0, TAU);
    ctx.fill();
  }
  // ستارگان پرنور با پرتوهای پراش
  for (let i = 0; i < 18; i++) {
    const z = rnd() * 2 - 1;
    const a = rnd() * TAU;
    const rr = Math.sqrt(1 - z * z);
    const px = ((Math.atan2(rr * Math.sin(a), rr * Math.cos(a)) / TAU + 0.5) * W + W) % W;
    const py = (0.5 - Math.asin(z) / Math.PI) * H;
    const col = tints[Math.floor(rnd() * tints.length)];
    const rad = 2.6 + rnd() * 3;
    const g = ctx.createRadialGradient(px, py, 0, px, py, rad * 4.2);
    g.addColorStop(0, `rgba(${col},0.95)`);
    g.addColorStop(0.22, `rgba(${col},0.34)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad * 4.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(${col},0.35)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px - rad * 3.6, py);
    ctx.lineTo(px + rad * 3.6, py);
    ctx.moveTo(px, py - rad * 3.6);
    ctx.lineTo(px, py + rad * 3.6);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  _skyCache[quality] = c;
  return c;
}

/* ============================================================
   بافت‌های رابط: درخشش، ذره، برچسب
============================================================ */
let _glowCache: HTMLCanvasElement | null = null;
export function getGlowCanvas(): HTMLCanvasElement {
  if (_glowCache) return _glowCache;
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  _glowCache = c;
  return c;
}

let _softCache: HTMLCanvasElement | null = null;
export function getSoftParticleCanvas(): HTMLCanvasElement {
  if (_softCache) return _softCache;
  const S = 64;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  _softCache = c;
  return c;
}

/** برچسب شناور فارسی لایه (راست‌به‌چپ) */
export function makeLabelCanvas(text: string): { canvas: HTMLCanvasElement; aspect: number } {
  const h = 152;
  const measure = makeCanvas(8, 8).getContext('2d')!;
  const font = '600 58px "Vazirmatn Variable", "Vazirmatn", "Segoe UI", Tahoma, sans-serif';
  measure.font = font;
  measure.direction = 'rtl';
  const tw = Math.ceil(measure.measureText(text).width);
  const w = Math.min(1400, Math.max(360, tw + 190));
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  const pad = 10;
  const bw = w - pad * 2;
  const bh = 104;
  const bx = pad;
  const by = (h - bh) / 2;
  const r = 46;
  ctx.beginPath();
  ctx.moveTo(bx + r, by);
  ctx.lineTo(bx + bw - r, by);
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
  ctx.lineTo(bx + bw, by + bh - r);
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
  ctx.lineTo(bx + r, by + bh);
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
  ctx.lineTo(bx, by + r);
  ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, by, 0, by + bh);
  bg.addColorStop(0, 'rgba(14, 22, 52, 0.97)');
  bg.addColorStop(1, 'rgba(4, 8, 22, 0.97)');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.72)';
  ctx.stroke();
  ctx.font = font;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255, 190, 80, 0.55)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffe7ae';
  ctx.fillText(text, w / 2, h / 2 + 2);
  return { canvas: c, aspect: w / h };
}
