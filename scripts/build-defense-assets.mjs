// سازندهٔ دارایی‌های بازی «سپر زمین» (نسخهٔ ۲٫۱۵٫۰)
// منابع: NASA 3D Resources (مدل‌های GLB با مجوز آزاد/بدون کپی‌رایت ناسا)
//   https://github.com/nasa/NASA-3D-Resources
// خروجی در public/assets/defense/ همراه CREDITS.md.
// اجرا: node scripts/build-defense-assets.mjs  (یا npm run assets:defense)
// هیچ دانلودی در زمان اجرای بازی انجام نمی‌شود؛ این اسکریپت فقط هنگام ساخت اجرا می‌شود.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'public/assets/defense');
mkdirSync(OUT, { recursive: true });

const BASE = 'https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/';

const FILES = [
  {
    out: 'impactor.glb',
    source: 'Deep Impact (EPOXI)/Deep Impact.glb',
    url: `${BASE}Deep%20Impact%20%28EPOXI%29/Deep%20Impact.glb`,
    bytes: 1537224,
    sha256: '01a51ff2230be474772c3301ad58f0b95694cf60b0d43f4205f8825bdb654cf8',
    title: 'Deep Impact impactor',
  },
  {
    out: 'tractor.glb',
    source: 'Deep Space 1/Deep Space 1.glb',
    url: `${BASE}Deep%20Space%201/Deep%20Space%201.glb`,
    bytes: 934676,
    sha256: '86751b676520496d6508c31e3d4baeeb7aca01331fb1e1ad819bb50584c07c12',
    title: 'Deep Space 1 (ion-propulsion spacecraft)',
  },
  {
    out: 'asteroid_rubble.glb',
    source: '1999 RQ36 asteroid/1999 RQ36 asteroid.glb',
    url: `${BASE}1999%20RQ36%20asteroid/1999%20RQ36%20asteroid.glb`,
    bytes: 329596,
    sha256: '644af15678447df90c2d9e85674809c7fc70f439e0865418aa6618a8483b7958',
    title: '1999 RQ36 (Bennu) asteroid shape',
  },
];

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

async function ensure(file) {
  const dest = resolve(OUT, file.out);
  if (existsSync(dest)) {
    const cur = readFileSync(dest);
    if (sha256(cur) === file.sha256) return { path: dest, cached: true };
  }
  const res = await fetch(file.url);
  if (!res.ok) throw new Error(`دانلود ${file.out} ناموفق بود: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 100 || buf.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error(`${file.out}: فایل GLB معتبر نیست`);
  }
  if (buf.length !== file.bytes || sha256(buf) !== file.sha256) {
    throw new Error(`${file.out}: حجم یا هش فایل با نسخهٔ تأییدشده فرق دارد (${buf.length} بایت)`);
  }
  writeFileSync(dest, buf);
  return { path: dest, cached: false };
}

const credits = `# اعتبار و مجوز دارایی‌های «سپر زمین»

## مدل‌های سه‌بعدی (NASA 3D Resources)
- \`impactor.glb\` — مدل کاوشگر کوبشی Deep Impact، از مجموعهٔ NASA 3D Resources:
  https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Deep%20Impact%20(EPOXI)
- \`tractor.glb\` — مدل فضاپیمای Deep Space 1 (با موتور یونی)، از مجموعهٔ NASA 3D Resources:
  https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/Deep%20Space%201
- \`asteroid_rubble.glb\` — شکل سیارک ۱۹۹۹ RQ36 (بنو)، از مجموعهٔ NASA 3D Resources:
  https://github.com/nasa/NASA-3D-Resources/tree/master/3D%20Models/1999%20RQ36%20asteroid

مجوز: مجموعهٔ NASA 3D Resources طبق README مخزن «free and without copyright» است و استفاده از آن تابع
راهنمای رسانه‌ای ناسا است: https://www.nasa.gov/nasa-brand-center/images-and-media
این بازی از ناسا تأییدیه نگرفته و نشان یا هویت بصری ناسا را برای القای تأیید به کار نمی‌برد.

## بافت‌های زمین
\`public/assets/solar/earth_*.webp\` از Solar System Scope (CC BY 4.0) — نگاه کنید به
\`public/assets/solar/CREDITS.md\`.
`;

for (const f of FILES) {
  const r = await ensure(f);
  console.log(`${f.out}: ${statSync(r.path).size} بایت${r.cached ? ' (از قبل موجود)' : ' (دانلود شد)'}`);
}
writeFileSync(resolve(OUT, 'CREDITS.md'), credits);
console.log('CREDITS.md نوشته شد.');
