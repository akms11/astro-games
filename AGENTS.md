# AGENTS.md — راهنمای عامل‌های کدنویسی برای رصدخانه بازی‌ها

این فایل قواعد کار روی مخزن «رصدخانه بازی‌ها» (بازی‌های آموزشی نجوم) را خلاصه می‌کند. `CLAUDE.md` پیوند نمادین به همین فایل است.

## چیست؟

سایت ایستای دوازده بازی تعاملی نجوم با React 19، Vite 8، Three.js r187 و Canvas 2D. خروجی در `dist/` ساخته و با GitHub Actions روی GitHub Pages منتشر می‌شود. همه‌چیز سمت مرورگر اجرا می‌شود؛ هیچ سرور، تحلیل‌گر یا درخواست شبکه‌ای در زمان اجرا وجود ندارد.

## دستورها

```bash
npm install       # نصب وابستگی‌ها
npm run dev       # توسعه روی پورت 3000
npm run build     # ساخت خروجی تولید در dist/
npm run preview   # نمایش خروجی تولید روی پورت 4173
npm run check     # همان build (بررسی سریع سلامت)
npm test          # آزمون‌های واحد Node برای داده‌ها، جلالی و منطق بازی‌ها (tests/*.test.js)
```

## نقشهٔ کد

- `src/App.jsx` — مسیرهای هش دوازده بازی (`#/zodiac`، `#/meteor`، `#/solar`، `#/moon`، `#/constellation`، `#/rover`، `#/saturn`، `#/aliens`، `#/blackhole`، `#/skydome`، `#/navigation`، `#/geocentric`) با بارگذاری تنبل.
- `src/landing/` — صفحهٔ اصلی، `SkyBackdrop.jsx` (آسمان پویا) و `previews.jsx` (پیش‌نمایش‌ها و اوریِری).
- `src/engine/` — `three.js` (رندرر، بلوم، پاس افکت پایانی وینیت/دانه/انحراف رنگی، شیدرها، ستاره‌ها)، `textures.js` (بافت‌های رویه‌ای)، `particles.js` (سیستم ذرات و محیط بازتابی)، `orbit.js` (دوربین مداری)، `audio.js` (سنتز صدا و موتور پیوسته).
- `src/games/<game>/` — هر بازی: کامپوننت اصلی، صحنه، داده و اجزای همان بازی.
- `src/components/ui.jsx` — اجزای مشترک (TopBar، IconButton، Modal، Toast، StarRating، ScoreRing، Confetti، GameLoader، ErrorBoundary).
- `src/styles/` — `tokens.css`، `base.css`، `ui.css` و یک فایل برای هر بازی.
- `src/utils/` — `format.js`، `math.js`، `storage.js`، `noise.js`، `jalali.js` (تبدیل و قالب‌بندی تاریخ هجری شمسی).
- `tests/` — آزمون‌های واحد Node (`npm test`) برای داده‌ها و منطق بازی‌ها.
- `public/` — `favicon.svg`، `404.html`، `og-image.png`، `robots.txt`، `sitemap.xml`.
- `docs/` — `VERSION`، `CHANGELOG.md`، `DESIGN.md`، `CONTRIBUTING.md`، `TESTING.md`، `SEO.md`، `deployment.md`، `operations.md`، `agent-memory/`.

## قواعد کلیدی

1. **بدون منبع خارجی:** هیچ CDN، فونت آنلاین، تصویر یا صدای دانلودی اضافه نکنید؛ بافت‌ها رویه‌ای و صداها سنتزشده‌اند.
2. **راست‌به‌چپ و فارسی:** متن‌ها فارسی‌اند و اعداد با `toFa()` نمایش داده می‌شوند. بدون ایموجی؛ فقط `lucide-react` یا SVG.
3. **توکن‌های طراحی:** رنگ/فاصله/شعاع را از `src/styles/tokens.css` بردارید و از کلاس‌های مشترک `ui.css` استفاده کنید.
4. **آزادسازی منابع:** هر صحنهٔ سه‌بعدی یا حلقهٔ انیمیشن باید در cleanup هوک کامل `dispose` شود (سازگاری با StrictMode). شنونده‌های `window` را هم بردارید.
5. **کارت‌های وسط‌چین با انیمیشن:** اگر عنصری `transform: translateX(-50%)` دارد، نباید انیمیشن `popIn` بگیرد (ترنسفورم کیفریم جای آن را می‌گیرد)؛ از `popInCenter` یا `popInCenterBoth` استفاده کنید.
6. **رکوردها:** با `submitBest(gameId, mode, score)`/`getBest` از `src/utils/storage.js` (پیشوند `astro-games:v1:`) و اتصال به `getAllBest`. ماه‌نورد برای هر مأموریت (`best:rover:m1..m12` و `roverProgress`)، بال‌های کیوان (`best:saturn:endless`)، نبرد بیگانگان (`best:aliens:default`)، لبهٔ افق (`best:blackhole:default`)، چرخ آسمان (`best:skydome:quiz`) و قطب‌نمای آسمان (`best:navigation:default`) رکورد جدا دارند؛ فلک بطلمیوس کاوش آزاد است.
7. **حریم خصوصی:** هیچ اطلاعات شخصی، مسیر محلی، ایمیل یا داده‌ای از دستگاه کاربر در کد، مستندات یا کامیت‌ها قرار ندهید. کامیت‌ها با ایمیل noreply گیت‌هاب انجام شوند.
8. **دسترس‌پذیری:** دکمه‌های آیکونی `aria-label` و `title` فارسی داشته باشند؛ `prefers-reduced-motion` رعایت شود.

## نسخه‌گذاری و انتشار

- نسخه در `package.json` و `docs/VERSION` هم‌زمان به‌روز می‌شود (SemVer). هر تغییر قابل مشاهده ورودی فارسی و کاربرمحور در `docs/CHANGELOG.md` می‌گیرد.
- شاخه‌ها: `main` (نسخهٔ منتشرشده و برچسب `vX.Y.Z`) و `dev` (یکپارچه‌سازی). تغییرات روی شاخهٔ کوتاه‌مدت `<type>-<NNN>-<slug>` از `dev` انجام و با `--no-ff` در `dev` ادغام می‌شوند؛ ثبت در `docs/agent-memory/branches.md`.
- انتشار: وقتی ۵ تغییر روی `dev` جمع شد (یا ماهانه) و روی تولید آزموده شد، `dev` با `--no-ff` در `main` ادغام، برچسب `vX.Y.Z` روی آن زده و هر دو push می‌شوند. استقرار تولید فقط با تأیید صاحب پروژه.
- پیام کامیت: Conventional Commits (`feat(zodiac): ...`، `fix(moon): ...`، `docs: ...`).

## پیش از تحویل

- `npm test` و `npm run build` بدون خطا.
- آزمون‌های داده/منطق برای هر رفتار تازه یا رفع باگ در `tests/` اضافه شوند (جزئیات در `docs/TESTING.md`).
- صفحهٔ اصلی و بازی‌های تغییریافته در دسکتاپ (۱۴۴۰×۹۰۰ و ۱۳۶۶×۷۶۸) و موبایل (۳۹۰×۸۴۴) باز و کنسول بدون خطا بررسی شوند.
- یک دور کامل از بازی تغییریافته (شروع، پاسخ درست/غلط، راهنما، پایان، ذخیرهٔ رکورد) آزموده شود.
- تاریخ‌های نمایشی فارسی با `src/utils/jalali.js` و تقویم هجری شمسی (ارقام فارسی) نمایش داده شوند؛ تاریخ میلادی فقط کنار آن یا در متن علمی/غیرتاریخی.

جزئیات بیشتر: `docs/CONTRIBUTING.md`، `docs/DESIGN.md` و `docs/agent-memory/MEMORY.md`.
