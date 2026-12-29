// سازندهٔ دارایی‌های بصری بازی «کارآگاه منظومه شمسی» (نسخهٔ ۲٫۱۳٫۰)
// منابع: Solar System Scope (CC BY 4.0) — https://www.solarsystemscope.com/textures/
// خروجی WebP در دو کیفیت (2K دسکتاپ / 1K موبایل) در public/assets/solar/
// اجرا: node scripts/build-solar-assets.mjs
// نیازمندی ابزار: cwebp (libwebp) و sips (macOS) یا ImageMagick/ffmpeg برای تبدیل TIFF
// هیچ دانلودی در زمان اجرای بازی انجام نمی‌شود؛ این اسکریپت فقط زمان ساخت اجرا می‌شود.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'public/assets/solar');
const TMP = join(tmpdir(), 'astro-solar-assets');
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });

const BASE = 'https://www.solarsystemscope.com/textures/download/';

const run = (cmd, args) => {
  execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
};

async function ensureSource(name) {
  const file = join(TMP, name);
  if (existsSync(file) && statSync(file).size > 2000) return file;
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`دانلود ${name} ناموفق بود: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(file, buf);
  return file;
}

function toPngIfNeeded(file) {
  if (!/\.tiff?$/i.test(file)) return file;
  const out = file.replace(/\.tiff?$/i, '.png');
  if (!existsSync(out)) run('sips', ['-s', 'format', 'png', file, '--out', out]);
  return out;
}

function resizeCopy(src, maxDim, suffix) {
  const out = src.replace(/(\.[a-z0-9]+)$/i, `${suffix}$1`);
  run('sips', ['-Z', String(maxDim), src, '--out', out]);
  return out;
}

function webp(src, outName, quality = 82) {
  const out = join(OUT, outName);
  run('cwebp', ['-quiet', '-q', String(quality), '-m', '6', '-mt', src, '-o', out]);
  return out;
}

const PLAN = [
  // name, key, kind ('2k' | 'earth-extra' | 'ring')
  ['2k_mercury.jpg', 'mercury', '2k'],
  ['2k_venus_atmosphere.jpg', 'venus', '2k'],
  ['2k_earth_daymap.jpg', 'earth_day', '2k'],
  ['2k_earth_nightmap.jpg', 'earth_night', '2k'],
  ['2k_mars.jpg', 'mars', '2k'],
  ['2k_jupiter.jpg', 'jupiter', '2k'],
  ['2k_saturn.jpg', 'saturn', '2k'],
  ['2k_uranus.jpg', 'uranus', '2k'],
  ['2k_neptune.jpg', 'neptune', '2k'],
];

let total = 0;
for (const [srcName, key] of PLAN) {
  const srcRaw = await ensureSource(srcName);
  const src = toPngIfNeeded(srcRaw);
  const out2 = webp(src, `${key}_2k.webp`, 82);
  const small = resizeCopy(src, 1024, '_1k');
  const out1 = webp(small, `${key}_1k.webp`, 80);
  total += statSync(out2).size + statSync(out1).size;
  console.log(`${key}: ${(statSync(out2).size / 1024).toFixed(0)}KB (2k) + ${(statSync(out1).size / 1024).toFixed(0)}KB (1k)`);
}

// زمین: ابر، نرمال، اسپکولار (1K)
{
  // ابرهای SSS بدون کانال آلفا هستند (JPG سیاه‌وسفید)؛ آلفا از روشنایی ساخته می‌شود
  const cloudsSrc = await ensureSource('2k_earth_clouds.jpg');
  const cloudsRgba = join(TMP, 'clouds_rgba.png');
  run('ffmpeg', [
    '-y', '-loglevel', 'error', '-i', cloudsSrc,
    '-vf', "format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='clip((r(X,Y)+g(X,Y)+b(X,Y))*0.5,0,255)'",
    '-frames:v', '1', cloudsRgba,
  ]);
  const clouds1 = resizeCopy(cloudsRgba, 1024, '_1k');
  total += statSync(webp(clouds1, 'earth_clouds_1k.webp', 82)).size;
  const normal = toPngIfNeeded(await ensureSource('2k_earth_normal_map.tif'));
  const normal1 = resizeCopy(normal, 1024, '_1k');
  total += statSync(webp(normal1, 'earth_normal_1k.webp', 90)).size;
  const spec = toPngIfNeeded(await ensureSource('2k_earth_specular_map.tif'));
  const spec1 = resizeCopy(spec, 1024, '_1k');
  total += statSync(webp(spec1, 'earth_spec_1k.webp', 88)).size;
}

// حلقهٔ کیوان با کانال آلفا
{
  const ring = await ensureSource('2k_saturn_ring_alpha.png');
  total += statSync(webp(ring, 'saturn_ring_2k.webp', 90)).size;
  const ring1 = resizeCopy(ring, 1024, '_1k');
  total += statSync(webp(ring1, 'saturn_ring_1k.webp', 88)).size;
}

// اعتبارنامهٔ دارایی‌ها
writeFileSync(
  join(OUT, 'CREDITS.md'),
  `# اعتبار دارایی‌های بازی «کارآگاه منظومه شمسی»

بافت‌های سیارات از **Solar System Scope** گرفته شده‌اند:
https://www.solarsystemscope.com/textures/

مجوز: Creative Commons Attribution 4.0 International (CC BY 4.0)
https://creativecommons.org/licenses/by/4.0/

فهرست بافت‌ها: عطارد، ناهید (جو)، زمین (روز، شب، ابر، نرمال، اسپکولار)، مریخ، مشتری، کیوان، حلقهٔ کیوان، اورانوس، نپتون.

این فایل‌ها در زمان ساخت به WebP تبدیل شده‌اند (اسکریپت: scripts/build-solar-assets.mjs) و در زمان اجرا هیچ درخواست شبکه‌ای به سرور بیرونی ارسال نمی‌شود.
`
);
console.log(`مجموع خروجی‌ها: ${(total / 1024 / 1024).toFixed(2)} MB`);
