// تصویرهای اساطیری صورت‌های فلکی — نقاشی‌های «فرهنگ آسمان مدرن» پروژهٔ متن‌باز استلاریوم
// (مجوز Free Art License) که با تبدیل تشابهی به ستارگان همان صورت فلکی روی بوم نگاشت می‌شوند.
// پس‌زمینهٔ سیاه تصویرها به کانال شفافیت تبدیل و پیکر با گرادیان نیلی→بنفش→طلایی رنگ‌آمیزی می‌شود؛
// هالهٔ نور، حلقهٔ اطلس و غبار ستاره‌ای هم در زمان اجرا روی بوم خارج‌صفحه کشیده می‌شوند.
// جزئیات منبع و مجوز: ./art/README.md

import { ART_META, artLocalBounds } from './constellationArtData.js';
import perseusUrl from './art/perseus.png';
import geminiUrl from './art/gemini.png';
import leoUrl from './art/leo.png';
import orionUrl from './art/orion.png';
import lyraUrl from './art/lyra.png';
import aquariusUrl from './art/aquarius.png';
import ursaMajorUrl from './art/ursa-major.png';
import ursaMinorUrl from './art/ursa-minor.png';
import bootesUrl from './art/bootes.png';
import pegasusUrl from './art/pegasus.png';
import aurigaUrl from './art/auriga.png';
import dracoUrl from './art/draco.png';
import cygnusUrl from './art/cygnus.png';

const ART_URLS = {
  Per: perseusUrl,
  Gem: geminiUrl,
  Leo: leoUrl,
  Ori: orionUrl,
  Lyr: lyraUrl,
  Aqr: aquariusUrl,
  UMa: ursaMajorUrl,
  UMi: ursaMinorUrl,
  Boo: bootesUrl,
  Peg: pegasusUrl,
  Aur: aurigaUrl,
  Dra: dracoUrl,
  Cyg: cygnusUrl,
};

const MAX_ART_PX = 1280;
const artCache = new Map();
const coloredCache = new Map();
const artImages = {};
const artLoaded = new Set();

if (typeof Image !== 'undefined') {
  for (const id of Object.keys(ART_META)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      artLoaded.add(id);
      artCache.clear();
    };
    img.src = ART_URLS[id];
    artImages[id] = img;
  }
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ایستگاه‌های رنگی گرادیان: آبی نیلی → بنفش → گرمای طلایی
const PALETTE = [
  [0.0, 92, 176, 255],
  [0.3, 132, 146, 255],
  [0.58, 180, 139, 255],
  [0.82, 241, 175, 128],
  [1.0, 255, 228, 166],
];

function paletteAt(t) {
  const x = clamp01(t);
  for (let i = 1; i < PALETTE.length; i++) {
    if (x <= PALETTE[i][0]) {
      const a = PALETTE[i - 1];
      const b = PALETTE[i];
      const k = (x - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
  }
  const last = PALETTE[PALETTE.length - 1];
  return [last[1], last[2], last[3]];
}

/**
 * تصویر خام (سیاه‌وسفید روی زمینهٔ سیاه) را یک‌بار به تصویر رنگی با زمینهٔ شفاف تبدیل می‌کند:
 * روشنایی هر پیکسل هم شفافیت (حذف زمینهٔ سیاه) و هم سایه‌روشن پیکر را می‌سازد.
 */
function getColoredArt(id) {
  const cached = coloredCache.get(id);
  if (cached) return cached;
  const meta = ART_META[id];
  const img = artImages[id];
  if (!meta || !img || !artLoaded.has(id)) return null;

  const W = meta.W;
  const H = meta.H;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  if (!cx) return null;
  cx.drawImage(img, 0, 0, W, H);
  let data;
  try {
    data = cx.getImageData(0, 0, W, H);
  } catch {
    // در محیط‌های محدود (بدون اجازهٔ خواندن پیکسل) همان تصویر خام با ترکیب screen استفاده می‌شود
    coloredCache.set(id, img);
    return img;
  }

  const d = data.data;
  const b = artLocalBounds(meta);
  const spanX = Math.max(1e-6, b.maxX - b.minX);
  const spanY = Math.max(1e-6, b.maxY - b.minY);
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const i = (py * W + px) * 4;
      const lum = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      if (lum < 0.03) {
        d[i + 3] = 0;
        continue;
      }
      // جهت گرادیان در دستگاه محلی بوم: پایین-چپ سرد → بالا-راست گرم
      const lx = meta.A[0] * px - meta.A[1] * py + meta.B[0];
      const ly = meta.A[1] * px + meta.A[0] * py + meta.B[1];
      const t = 0.5 * ((lx - b.minX) / spanX + (b.maxY - ly) / spanY);
      const [r, g, bl] = paletteAt(t);
      const shade = 0.56 + 0.64 * lum;
      const hi = Math.max(0, lum - 0.7) * 1.25;
      d[i] = Math.min(255, r * shade + 255 * hi * 0.55);
      d[i + 1] = Math.min(255, g * shade + 246 * hi * 0.55);
      d[i + 2] = Math.min(255, bl * shade + 228 * hi * 0.55);
      d[i + 3] = Math.round(Math.min(1, Math.pow(lum, 0.82) * 1.16) * 255);
    }
  }
  cx.putImageData(data, 0, 0);
  coloredCache.set(id, cv);
  return cv;
}

function seededRand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/** جزئیات تزئینی هم‌سبک: حلقهٔ مدرج اطلس، غبار ستاره‌ای و پیچک‌های نور (مختصات محلی ۱۰۰×۱۰۰) */
function drawPlateFlourish(ctx, id) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 222, 160, 0.16)';
  ctx.lineWidth = 0.5;
  ctx.setLineDash([2.4, 3.4]);
  ctx.beginPath();
  ctx.arc(50, 50, 47, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.13)';
  ctx.beginPath();
  ctx.arc(50, 50, 43.8, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r1 = i % 6 === 0 ? 41.8 : 43.8;
    ctx.strokeStyle = i % 6 === 0 ? 'rgba(255, 222, 160, 0.28)' : 'rgba(170, 200, 255, 0.16)';
    ctx.lineWidth = i % 6 === 0 ? 0.7 : 0.4;
    ctx.beginPath();
    ctx.moveTo(50 + Math.cos(a) * r1, 50 + Math.sin(a) * r1);
    ctx.lineTo(50 + Math.cos(a) * 47, 50 + Math.sin(a) * 47);
    ctx.stroke();
  }
  ctx.restore();

  const rnd = seededRand(id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 7));
  ctx.save();
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 20 + rnd() * 31;
    const x = 50 + Math.cos(a) * r;
    const y = 50 + Math.sin(a) * r * 0.92;
    const s = 0.3 + rnd() * 0.8;
    const warm = rnd() > 0.45;
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 4.2);
    g.addColorStop(0, warm ? 'rgba(255, 236, 190, 0.8)' : 'rgba(170, 215, 255, 0.75)');
    g.addColorStop(0.35, warm ? 'rgba(255, 210, 130, 0.24)' : 'rgba(130, 180, 255, 0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s * 4.2, 0, Math.PI * 2);
    ctx.fill();
    if (i % 6 === 0) {
      ctx.strokeStyle = 'rgba(255, 238, 200, 0.34)';
      ctx.lineWidth = 0.38;
      ctx.beginPath();
      ctx.moveTo(x - s * 2.6, y);
      ctx.lineTo(x + s * 2.6, y);
      ctx.moveTo(x, y - s * 2.6);
      ctx.lineTo(x, y + s * 2.6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function renderArt(id, sizePx, dpr) {
  const meta = ART_META[id];
  const colored = getColoredArt(id);
  if (!meta || !colored) return null;

  const b = artLocalBounds(meta);
  const pad = 7;
  const ox = b.minX - pad;
  const oy = b.minY - pad;
  const wLocal = b.maxX - b.minX + pad * 2;
  const hLocal = b.maxY - b.minY + pad * 2;
  const cssScale = sizePx / 100; // پیکسل CSS به ازای هر واحد محلی
  const ps = Math.min(cssScale * Math.max(1, dpr), MAX_ART_PX / Math.max(wLocal, hLocal));
  const Wpx = Math.max(8, Math.round(wLocal * ps));
  const Hpx = Math.max(8, Math.round(hLocal * ps));
  const key = `${id}:${Math.round(sizePx)}:${Wpx}x${Hpx}`;
  const cached = artCache.get(key);
  if (cached) return cached;

  const putFigure = (ctx) => {
    ctx.save();
    ctx.setTransform(ps, 0, 0, ps, -ox * ps, -oy * ps);
    ctx.transform(meta.A[0], meta.A[1], -meta.A[1], meta.A[0], meta.B[0], meta.B[1]);
    ctx.drawImage(colored, 0, 0, meta.W, meta.H);
    ctx.restore();
  };

  // ۱) پیکر رنگی روی بوم هم‌اندازهٔ خروجی
  const tmp = document.createElement('canvas');
  tmp.width = Wpx;
  tmp.height = Hpx;
  const t = tmp.getContext('2d');
  if (!t) return null;
  putFigure(t);

  // ۲) بوم نهایی: هاله، حلقهٔ اطلس، تابش نرم و پیکر اصلی
  const canvas = document.createElement('canvas');
  canvas.width = Wpx;
  canvas.height = Hpx;
  const c = canvas.getContext('2d');
  if (!c) return null;

  c.save();
  c.setTransform(ps, 0, 0, ps, -ox * ps, -oy * ps);
  const halo = c.createRadialGradient(50, 50, 3, 50, 50, 64);
  halo.addColorStop(0, 'rgba(90, 120, 255, 0.2)');
  halo.addColorStop(0.45, 'rgba(255, 196, 120, 0.09)');
  halo.addColorStop(1, 'rgba(8, 12, 36, 0)');
  c.fillStyle = halo;
  c.beginPath();
  c.arc(50, 50, 64, 0, Math.PI * 2);
  c.fill();
  drawPlateFlourish(c, id);
  c.restore();

  // تابش نرم از دور پیکر
  c.save();
  if ('filter' in c) c.filter = `blur(${Math.max(2, ps * 1.7)}px)`;
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = 0.62;
  c.drawImage(tmp, 0, 0);
  c.restore();

  // پیکر اصلی
  c.save();
  c.globalAlpha = 0.96;
  c.drawImage(tmp, 0, 0);
  c.restore();

  const art = { canvas, ox, oy, wLocal, hLocal };
  if (artCache.size > 18) artCache.clear();
  artCache.set(key, art);
  return art;
}

/** رسم پیکر اساطیری با هنر نقاشی‌شدهٔ اطلس آسمان؛ alpha برای محو‌شدن نرم هنگام کامل‌شدن */
export function drawMythFigure(ctx, id, cx, cy, size, alpha = 1) {
  if (!ART_META[id] || alpha <= 0) return;
  const m = typeof ctx.getTransform === 'function' ? ctx.getTransform() : { a: 1 };
  const dpr = Math.min(3, Math.max(1, m.a || 1));
  const art = renderArt(id, size, dpr);
  if (!art) return;
  const s = size / 100;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha)) * 0.97;
  ctx.drawImage(
    art.canvas,
    cx + (art.ox - 50) * s,
    cy + (art.oy - 50) * s,
    art.wLocal * s,
    art.hLocal * s
  );
  ctx.restore();
}
