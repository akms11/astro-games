// سازندهٔ دارایی‌های بصری «ساختار اجرام منظومه شمسی» (نسخهٔ ۲٫۱۸٫۰)
// بافت‌های واقعی سیارات، ماه و خورشید از عکس‌های ناسا (NASA 3D Resources، NASA SVS Blue Marble و CGI Moon Kit)
// و برای خورشید/عطارد/اورانوس/حلقهٔ کیوان/ابر و شب و نرمال زمین از Solar System Scope (CC BY 4.0، بر پایهٔ داده‌های ناسا).
// خروجی WebP در public/assets/workshop/ همراه CREDITS.md
// اجرا: node scripts/build-workshop-assets.mjs  (یا npm run assets:workshop)
// هیچ دانلودی در زمان اجرای بازی انجام نمی‌شود؛ این اسکریپت فقط هنگام ساخت اجرا می‌شود.

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'public/assets/workshop');
const SOLAR = resolve(ROOT, 'public/assets/solar');
const TMP = join(tmpdir(), 'astro-workshop-assets');
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });

const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
const encode = (src, outName, quality = 84) => {
  const out = join(OUT, outName);
  run('cwebp', ['-quiet', '-q', String(quality), '-m', '6', '-mt', src, '-o', out]);
  return out;
};

async function download(url, file) {
  const dest = join(TMP, file);
  if (existsSync(dest) && statSync(dest).size > 4000) return dest;
  const res = await fetch(url, { headers: { 'user-agent': 'astro-games-asset-builder/1.0' } });
  if (!res.ok) throw new Error(`دانلود ${url} ناموفق بود: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 4000) throw new Error(`فایل دانلودی خیلی کوچک است: ${url}`);
  writeFileSync(dest, buf);
  return dest;
}

const NASA_3D_BASE = 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/Images%20and%20Textures/';
const NASA_SVS_MOON = 'https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_2k.jpg';
const NASA_SVS_EARTH = 'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a002900/a002915/bluemarble-2048.png';
const SSS_BASE = 'https://www.solarsystemscope.com/textures/download/';

const DOWNLOADS = [
  // [کلید خروجی، نشانی، فایل موقت، توضیح]
  ['earth_day', NASA_SVS_EARTH, 'earth_day.png', 'NASA SVS Blue Marble 2048'],
  ['moon', NASA_SVS_MOON, 'moon_lroc_2k.jpg', 'NASA SVS CGI Moon Kit (LRO)'],
  ['sun', `${SSS_BASE}2k_sun.jpg`, 'sun_sss.jpg', 'Solar System Scope sun map (CC BY 4.0, NASA SDO-based)'],
  ['venus', `${NASA_3D_BASE}Venus/Venus.jpg`, 'venus.jpg', 'NASA 3D Resources — Venus'],
  ['mars', `${NASA_3D_BASE}Mars/Mars.jpg`, 'mars.jpg', 'NASA 3D Resources — Mars'],
  ['jupiter', `${NASA_3D_BASE}Jupiter/Jupiter.jpg`, 'jupiter.jpg', 'NASA 3D Resources — Jupiter'],
  ['saturn', `${NASA_3D_BASE}Saturn/Saturn.jpg`, 'saturn.jpg', 'NASA 3D Resources — Saturn'],
  ['neptune', `${NASA_3D_BASE}Neptune/Neptune.jpg`, 'neptune.jpg', 'NASA 3D Resources — Neptune'],
];

let total = 0;
for (const [key, url, tmpName, note] of DOWNLOADS) {
  const src = await download(url, tmpName);
  const out = encode(src, `${key}.webp`, key === 'earth_day' || key === 'sun' ? 82 : 84);
  total += statSync(out).size;
  console.log(`${key}.webp: ${(statSync(out).size / 1024).toFixed(0)}KB — ${note}`);
}

// عطارد، اورانوس، حلقهٔ کیوان، ابرها/شب/نرمال زمین: همان بافت‌های واقعی خودمیزبان منظومه (SSS، CC BY 4.0)
const COPIES = [
  ['mercury_1k.webp', 'mercury.webp'],
  ['uranus_1k.webp', 'uranus.webp'],
  ['saturn_ring_1k.webp', 'saturn_ring.webp'],
  ['earth_clouds_1k.webp', 'earth_clouds.webp'],
  ['earth_night_1k.webp', 'earth_night.webp'],
  ['earth_normal_1k.webp', 'earth_normal.webp'],
];
for (const [srcName, outName] of COPIES) {
  const src = join(SOLAR, srcName);
  if (!existsSync(src)) throw new Error(`فایل پایهٔ ${srcName} در public/assets/solar پیدا نشد`);
  const out = join(OUT, outName);
  copyFileSync(src, out);
  total += statSync(out).size;
  console.log(`${outName}: ${(statSync(out).size / 1024).toFixed(0)}KB (از ${srcName})`);
}

writeFileSync(
  join(OUT, 'CREDITS.md'),
  `# اعتبار دارایی‌های «ساختار اجرام منظومه شمسی»

بافت‌های واقعی سیارات، ماه و خورشید از تصاویر و نقشه‌های عمومی ناسا و Solar System Scope گرفته شده‌اند:

## ناسا (NASA Media Usage Guidelines — بدون حق نشر، استفادهٔ آموزشی آزاد)
- **زمین (روز):** NASA Scientific Visualization Studio — Blue Marble 2048
  https://svs.gsfc.nasa.gov/2915/ (bluemarble-2048.png)
- **ماه:** NASA Scientific Visualization Studio — CGI Moon Kit (LRO/LROC color map)
  https://svs.gsfc.nasa.gov/4720/ (lroc_color_2k.jpg — NASA/GSFC/Arizona State University)
- **ناهید، مریخ، مشتری، کیوان، نپتون:** NASA 3D Resources — Images and Textures
  https://github.com/nasa/NASA-3D-Resources (Images and Textures/Venus, Mars, Jupiter, Saturn, Neptune)

## Solar System Scope (CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/)
https://www.solarsystemscope.com/textures/
- خورشید (بر پایهٔ تصاویر SDO ناسا)، عطارد، اورانوس، حلقهٔ کیوان، ابرهای زمین، چراغ‌های شب زمین، نقشهٔ نرمال زمین.

نقشه‌های برجستگی (bump/normal) ماه، عطارد و مریخ در زمان اجرا از روشنایی همان عکس‌های واقعی ساخته می‌شوند.
این فایل‌ها در زمان ساخت به WebP تبدیل شده‌اند (اسکریپت: scripts/build-workshop-assets.mjs) و در زمان اجرای بازی هیچ درخواست شبکه‌ای به سرور بیرونی ارسال نمی‌شود.
`
);
console.log(`مجموع خروجی‌ها: ${(total / 1024 / 1024).toFixed(2)} MB`);
