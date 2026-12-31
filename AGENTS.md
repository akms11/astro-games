# AGENTS.md — راهنمای عامل‌های کدنویسی برای رصدخانه بازی‌ها

این فایل قواعد کار روی مخزن «رصدخانه بازی‌ها» (بازی‌های آموزشی نجوم) را خلاصه می‌کند. `CLAUDE.md` پیوند نمادین به همین فایل است.

## چیست؟

سایت ایستای بیست بازی تعاملی نجوم با React 19، Vite 8، Three.js r187، Babylon.js 9 (TypeScript، بازی پایلوت کارگاه) و Canvas 2D. خروجی در `dist/` ساخته و با GitHub Actions روی GitHub Pages منتشر می‌شود. همه‌چیز سمت مرورگر اجرا می‌شود؛ هیچ سرور، تحلیل‌گر یا درخواست شبکه‌ای در زمان اجرا وجود ندارد.

## دستورها

```bash
npm install       # نصب وابستگی‌ها
npm run dev       # توسعه روی پورت 3000
npm run build     # ساخت خروجی تولید در dist/
npm run preview   # نمایش خروجی تولید روی پورت 4173
npm run check     # همان build (بررسی سریع سلامت)
npm test          # آزمون‌های واحد Node برای داده‌ها، جلالی و منطق بازی‌ها (tests/*.test.js)
npm run typecheck # بررسی نوع‌های TypeScript (tsc --noEmit) برای موتور Babylon و صحنهٔ کارگاه
npm run assets    # بازتولید assets/env/astro_space_1k.hdr و assets/models/workshop_probe.glb
npm run assets:solar # بازتولید بافت‌های WebP منظومهٔ شمسی در public/assets/solar (Solar System Scope، CC BY 4.0)
npm run assets:workshop # ساخت بافت‌های واقعی WebP کارگاه (ناسا + Solar System Scope) در public/assets/workshop همراه CREDITS.md
npm run assets:defense # دانلود و بررسی مدل‌های NASA 3D Resources در public/assets/defense (کاوشگر Deep Impact، تراکتور Deep Space 1، سیارک RQ36) همراه CREDITS.md
```

## نقشهٔ کد

- `src/App.jsx` — مسیرهای هش بیست بازی (`#/solar`، `#/earthmotion`، `#/workshop`، `#/eclipse`، `#/moon`، `#/skydome`، `#/navigation`، `#/constellation`، `#/meteor`، `#/rover`، `#/crescent`، `#/aurora`، `#/transit`، `#/geocentric`، `#/zodiac`، `#/starlife`، `#/saturn`، `#/blackhole`، `#/aliens`، `#/defense`) با بارگذاری تنبل.
- `src/landing/` — صفحهٔ اصلی (یک فهرست واحد `games` با ۲۰ بازی به ترتیب خواسته‌شده؛ هر کارت یک سطر)، `SkyBackdrop.jsx` (آسمان پویا) و `previews.jsx` (پیش‌نمایش‌ها و اوریِری).
- `src/engine/` — `three.js` (رندرر با کیفیت تطبیقی و سقف نسبت پیکسل بر پایهٔ توان دستگاه، بلوم، پاس افکت پایانی تیزکردن/کنتراست/وینیت/دانه/انحراف رنگی، شیدرهای واقع‌گرایانهٔ خورشید/زمین/ابر/جو، `createSkybox` و `createSpaceEnvironment`، ستاره‌ها)، `textures.js` (بافت‌های رویه‌ای: نقشه‌های روز/شب/ابر/برجستگی زمین و ماه، سیارات، کهکشان، سحابی، صخره و آسمان یکسره)، `lensflare.js` (جلوهٔ عدسی خورشید)، `particles.js` (سیستم ذرات و محیط بازتابی)، `orbit.js` (دوربین مداری)، `lab3d.js` (ابزار مشترک صحنه‌های آزمایشگاهی: برچسب Sprite، هاله، ستاره، کهکشان مارپیچی و آزادسازی زیردرخت)، `audio.js` (سنتز صدا، ریورب، افکت‌های غنی و موتور موسیقی محیطی با `startAmbience`/`stopAmbience`).
- `src/engine/babylon/` — موتور تازهٔ TypeScript برای بازی‌های Babylon.js (پایلوت: `workshop`): `engine.ts` (اولویت WebGPU + بازگشت خودکار WebGL2؛ پارامتر `?renderer=webgl|webgpu`)، `quality.ts` (کیفیت تطبیقی و `?quality=low|mid|high`)، `textures.ts` (بافت‌های رویه‌ای بوم‌محور و `DynamicTexture`)، `materials.ts` (PBR/Unlit/افزودنی)، `fx.ts` (`DefaultRenderingPipeline`: Bloom، DOF، FXAA/MSAA، رنگ‌بندی KHR Neutral، وینیت، دانه، انحراف رنگی + `SSAO2RenderingPipeline`)، `orbitCamera.ts` (`ArcRotateCamera` با اینرسی و بازنشانی فنری)، `particles.ts`، `assets.ts` (بارگذار GLB)، `motion.ts` (فنر میراشده). صحنه‌های Babylon باید `.ts` باشند و با `npm run typecheck` بررسی شوند.
- `src/games/solar/` — «کارآگاه منظومهٔ شمسی»: `SolarScene.js` مدل آموزشی ساکن (کاوش/چالش) است و بخش سوم «مدل واقعی منظومه شمسی» در `RealSolarModel.jsx` + `realSolarSystemScene.js` (خورشید متحرک، سیاره‌های همراه با ردّ مارپیچ و مدار بیضوی کپلری) جدا نگه داشته می‌شود؛ ورود از `SOLAR_MODES.real` و `enterReal`. لایه‌های سیارک‌ها/کویپر/اورت/دنباله‌دارها/قمرها در کاوش پیش‌فرض خاموش‌اند (`DEFAULT_LAYERS`) و قمرها از `PLANET_MOONS` در `solarData.js` می‌آیند؛ در `QUIZ_LAYERS` سیارک‌ها و کویپر روشن‌اند تا معماها قابل پاسخ بمانند.
- `src/games/<game>/` — هر بازی: کامپوننت اصلی، صحنه، داده و اجزای همان بازی (در `constellation/` پوشهٔ `art/` تصویرهای Free Art License و `constellationArtData.js` نگاشت آن‌هاست). `workshop/workshopBabylonScene.ts` صحنهٔ پایلوت Babylon.js است.
- `scripts/build-babylon-assets.mjs` — سازندهٔ دارایی‌های رویه‌ای Babylon: محیط HDR فضایی (RGBE) و مدل GLB کاوشگر با انیمیشن؛ خروجی در `public/assets/`.
- `src/games/defense/` — بازی «سپر زمین» (از ۲٫۱۴٫۰، هنر/صدا ۲٫۱۵٫۰): `defenseConfig.js` تنها منبع اعداد تعادل و مراحل، `defenseData.js` ریاضیات/نما/متن‌های خالص، `defenseSim.js` شبیه‌سازی قطعی گام‌ثابت (بدون DOM/Three)، `defenseScene.js` صحنهٔ سه‌بعدی (بافت واقعی زمین از `public/assets/solar/`، مدل‌های GLB از `public/assets/defense/` با `GLTFLoader`، کیفیت `?quality=low|mid|high`، آسمان تمیز بدون `createSkybox`) و `DefenseGame.jsx` رابط. منطق بازی را در فایل‌های خالص نگه دارید تا در `tests/defense.test.js` بدون مرورگر آزمون شود. نکته: `defenseScene.js` عمداً در فهرست صحنه‌های نیازمند اسکای‌باکس در `tests/engine.test.js` نیست، اما همچنان باید `createSpaceEnvironment`، `createLensFlare`، `env.dispose()` و `disposeScene` داشته باشد و از `lab3d.js` استفاده کند.
- `scripts/build-workshop-assets.mjs` — سازندهٔ بافت‌های واقعی WebP بازی «ساختار اجرام منظومه شمسی» از NASA SVS (Blue Marble و LROC Moon)، NASA 3D Resources و Solar System Scope (CC BY 4.0)؛ خروجی در `public/assets/workshop/` همراه `CREDITS.md`. صحنهٔ کارگاه در `bootstrap()` این بافت‌ها را با `loadWorkshopTextures` بارگذاری می‌کند و در صورت خطا بافت رویه‌ای قبلی را نگه می‌دارد؛ `normalCanvasFromAlbedo` در `textures.ts` نقشهٔ برجستگی ماه/عطارد/مریخ را از روشنایی همان عکس واقعی می‌سازد. هنگام `disposeCurrentBody` فقط متریال‌ها آزاد می‌شوند و بافت‌های کش‌شده (`nasaTex`/`texCache`) می‌مانند.
- `scripts/build-solar-assets.mjs` — سازندهٔ بافت‌های WebP بازی «کارآگاه منظومهٔ شمسی» از Solar System Scope (CC BY 4.0) در دو کیفیت 2K/1K؛ خروجی در `public/assets/solar/` همراه `CREDITS.md`. هیچ دانلودی در زمان اجرا انجام نمی‌شود.
- `public/assets/` — دارایی‌های همراه‌بسته‌شدهٔ Babylon (HDR و GLB) و پوشه‌های `solar/`، `workshop/` (بافت‌های واقعی WebP با CREDITS.md) و `defense/`؛ هیچ دارایی از CDN بارگذاری نمی‌شود.
- `src/components/ui.jsx` — اجزای مشترک (TopBar، IconButton، Modal، Toast، StarRating، ScoreRing، Confetti، GameLoader، ErrorBoundary)؛ `src/components/MiniQuiz.jsx` آزمون کوتاه مشترک بازی‌های تازه.
- `src/styles/` — `tokens.css`، `base.css`، `ui.css`، `landing.css`، `lab.css` (استایل مشترک آزمایشگاه‌های تازه؛ در `main.jsx` باید پس از CSS بازی‌ها import شود) و یک فایل برای هر بازی.
- `src/utils/` — `format.js`، `math.js`، `storage.js`، `noise.js`، `jalali.js` (تبدیل و قالب‌بندی تاریخ هجری شمسی).
- `tests/` — آزمون‌های واحد Node (`npm test`) برای داده‌ها و منطق بازی‌ها.
- `public/` — `favicon.svg`، `404.html`، `og-image.png`، `robots.txt`، `sitemap.xml` و `assets/` (HDR و GLB تولیدشده توسط اسکریپت).
- `docs/` — `VERSION`، `CHANGELOG.md`، `DESIGN.md`، `CONTRIBUTING.md`، `TESTING.md`، `SEO.md`، `deployment.md`، `operations.md`، `agent-memory/`.

## قواعد کلیدی

1. **بدون منبع خارجی:** هیچ CDN، فونت آنلاین، تصویر یا صدای دانلودی در زمان اجرا اضافه نکنید؛ بافت‌ها رویه‌ای و صداها سنتزشده‌اند. تنها تصویرهای همراه‌بسته‌شده، نقاشی‌های صورت‌های فلکی در `src/games/constellation/art/` هستند (Stellarium، مجوز Free Art License) و باید منبع، مجوز و فرادادهٔ `constellationArtData.js` همراهشان بماند؛ تصویر با مجوز نامشخص یا انحصاری اضافه نکنید.
2. **راست‌به‌چپ و فارسی:** متن‌ها فارسی‌اند و اعداد با `toFa()` نمایش داده می‌شوند. بدون ایموجی؛ فقط `lucide-react` یا SVG.
3. **توکن‌های طراحی:** رنگ/فاصله/شعاع را از `src/styles/tokens.css` بردارید و از کلاس‌های مشترک `ui.css` استفاده کنید.
4. **آزادسازی منابع:** هر صحنهٔ سه‌بعدی یا حلقهٔ انیمیشن باید در cleanup هوک کامل `dispose` شود (سازگاری با StrictMode). شنونده‌های `window` را هم بردارید.
5. **کارت‌های وسط‌چین با انیمیشن:** اگر عنصری `transform: translateX(-50%)` دارد، نباید انیمیشن `popIn` بگیرد (ترنسفورم کیفریم جای آن را می‌گیرد)؛ از `popInCenter` یا `popInCenterBoth` استفاده کنید.
6. **رکوردها:** با `submitBest(gameId, mode, score)`/`getBest` از `src/utils/storage.js` (پیشوند `astro-games:v1:`) و اتصال به `getAllBest`. ماه‌نورد برای هر مأموریت (`best:rover:m1..m12` و `roverProgress`)، بال‌های کیوان (`best:saturn:endless`)، نبرد بیگانگان (`best:aliens:default`)، لبهٔ افق (`best:blackhole:default`)، چرخ آسمان (`best:skydome:quiz`)، قطب‌نمای آسمان (`best:navigation:default`)، سایه‌های ماه و خورشید (`best:eclipse:quiz`) و بازی‌های آزمایشگاهی (`best:earthmotion:default`، `best:crescent:quiz`، `best:workshop:default`، `best:starlife:default`، `best:aurora:default`، `best:transit:default`، `best:defense:default`) رکورد جدا دارند؛ مدل زمین‌مرکزی کاوش آزاد است. کشف لایه‌های کارگاه در `found:workshop` ذخیره می‌شود.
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
- صفحهٔ اصلی و بازی‌های تغییریافته در دسکتاپ (۱۴۴۰×۹۰۰ و ۱۳۶۶×۷۶۸)، موبایل (۳۹۰×۸۴۴) و افقی گوشی (۸۴۴×۳۹۰) باز و کنسول بدون خطا بررسی شوند.
- یک دور کامل از بازی تغییریافته (شروع، پاسخ درست/غلط، راهنما، پایان، ذخیرهٔ رکورد) آزموده شود.
- تاریخ‌های نمایشی فارسی با `src/utils/jalali.js` و تقویم هجری شمسی (ارقام فارسی) نمایش داده شوند؛ تاریخ میلادی فقط کنار آن یا در متن علمی/غیرتاریخی.
- **مقیاس‌های نمایشی:** هر صحنه‌ای که اندازه/فاصله‌اش هم‌مقیاس نیست (گرفتگی‌ها، مدل زمین مرکزی، کویپر/اورت/دنباله‌دارها، مدار ماه) باید در رابط کاربری و مستندات صریحاً «نمایشی/فشرده» برچسب بخورد؛ محاسبه‌های علمی باید با یکای واقعی و تست واحد داشته باشند.
- **صفحه‌های افقی موبایل:** برای بازی‌های سه‌بعدی کلاس‌های `@media (orientation: landscape) and (max-height: 560px)` در CSS همان بازی نگه داشته شوند (چیدمان دو ستونی فشرده).

جزئیات بیشتر: `docs/CONTRIBUTING.md`، `docs/DESIGN.md` و `docs/agent-memory/MEMORY.md`.
