# 2026-12-30 — بازطراحی پلنتاریومی «کارآگاه منظومه شمسی» (۲٫۱۳٫۰)

## خواسته
Step 1 ممیزی، Step 2 نقشهٔ بصری، Step 3 پیاده‌سازی در پنج پاس (a رندرر/رنگ/نور، b متریال/بافت، c پس‌زمینه/افکت، d رابط/تایپوگرافی، e حرکت/کارایی) فقط روی بازی `#/solar`؛ Step 4 پس از تأیید.

## چه تغییر کرد
- **پاس a:** `createComposer(..., { samples })` با MSAA در `engine/three.js`؛ `pixelRatioCap: 2`؛ ambient از ۰٫۵۲ به ۰٫۰۸۵ + hemi ۰٫۵؛ `envMapIntensity` کم روی سیارات؛ سایهٔ PCFSoft و سایهٔ دوطرفهٔ کیوان؛ دوربین فوکوس به سمت روشن جسم؛ خورشید کم‌نورتر.
- **پاس b:** `scripts/build-solar-assets.mjs` (+ `npm run assets:solar`) و `public/assets/solar/` (۲۳ فایل WebP، ۱٫۴MB، Solar System Scope CC BY 4.0 + CREDITS)؛ بارگذاری با `onProgress` و ارتقای 2K هنگام فوکوس؛ زمین با `createEarthMaterial`/`createCloudMaterial`/`createAtmosphereMaterial`؛ حلقهٔ کیوان با alpha/emissiveMap؛ سیارک‌ها با هندسهٔ هموار و بافت صخره؛ سنگ‌های کمربند ریزتر.
- **پاس c:** حذف اسکای‌باکس/سحابی لکه‌ای؛ ستارگان ۲۶۰۰ + راه شیری کم‌نور؛ خورشید با `rich: true` (پارامتر تازه در `createSunMaterial`، پیش‌فرض خاموش برای بقیه)؛ لنزفلر ملایم و خاموش در فوکوس خورشید؛ خطوط مدار و نشانگرها کم‌رنگ‌تر.
- **پاس d:** پالت `#05070F/#E8ECF5/#8A94AD/#FFB454/#6CB8FF`، فونت Vazirmatn، نوار بالا ۵۰px، داک ۴۶px، کارت جمع‌شونده با شیت پایین موبایل، پنل «کنترل‌ها» برای لایه‌ها/نماها/زمان دنباله‌دارها، مودال‌های `.solar-modal`، حذف برچسب‌های شلوغ نمای کلی موبایل، لودر با درصد.
- **پاس e:** `?quality=low|mid|high`، توقف حلقه با `visibilitychange`، `damping: 45` برای `prefers-reduced-motion`، محافظ dispose برای بافت‌های 2K دیرهنگام.

## فایل‌ها
- `src/games/solar/SolarScene.js`، `src/games/solar/SolarGame.jsx`، `src/styles/solar.css`
- `src/engine/three.js` (گزینه‌های اختیاری: `pixelRatioCap`، `samples`، `rich`)
- `scripts/build-solar-assets.mjs`، `public/assets/solar/*` (WebP + `CREDITS.md`)
- `tests/engine.test.js`، `package.json`/`package-lock.json` (نسخه ۲٫۱۳٫۰، `assets:solar`)، `docs/*`، `README.md`، `AGENTS.md`

## آزمون‌ها
- `npm test` → ۱۱۰/۱۱۰؛ `npm run typecheck`؛ `npm run build` موفق.
- مرورگر واقعی (Chrome headless، سرور توسعه ۴۳۱۸): دسکتاپ ۱۴۴۰×۹۰۰ (۶۰fps)، موبایل ۳۹۰×۸۴۴ (۶۱fps، pixelRatio 2، بدون سرریز)، افقی ۸۴۴×۳۹۰ بدون سرریز، `?quality=low`، کلیک سه‌بعدی روی خورشید، کارت زمین جمع/باز، کنترل‌ها، پخش زمان دنباله‌دار، دانشنامه، کوییز/راهنما/رد کردن؛ کنسول بدون خطا.

## باقی‌مانده
- Step 4 (چک‌لیست کیفیت + استخراج ماژول مشترک برای ۱۹ بازی دیگر) پس از تأیید مالک.
