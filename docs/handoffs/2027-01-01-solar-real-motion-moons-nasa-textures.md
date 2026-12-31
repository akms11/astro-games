# ۲۰۲۷-۰۱-۰۱ — حرکت واقعی منظومه، قمرهای نام‌دار و بافت‌های واقعی ناسا در کارگاه (۲٫۱۸٫۰)

## خواستهٔ مالک
1. **کارآگاه منظومه شمسی — مدل واقعی:** حرکت خورشید در فضا واضح باشد و مدار سیاره‌ها در صفحه‌های متفاوت (نه یک صفحهٔ تخت) باشند، با الهام از تصاویر «حرکت واقعی منظومه شمسی».
2. **لایهٔ قمرها:** سرعت گردش/چرخش قمرها کم شود و نام هر قمر کنار خودش نوشته شود.
3. **ساختار اجرام منظومه شمسی:** استفاده از عکس‌ها و بافت‌های واقعی ناسا به‌جای بافت‌های رویه‌ای.

## چه شد
### منظومه — مدل واقعی (`src/games/solar/solarData.js` + `realSolarSystemScene.js` + `RealSolarModel.jsx`)
- **صفحه‌های مداری جدا:** `REAL_MODEL.displayInclDeg` (عطارد ۱۴٫۵، ناهید ۸٫۵، زمین ۵٫۵، مریخ ۹، مشتری ۶٫۵، کیوان ۱۰، اورانوس ۱۳، نپتون ۷٫۵ درجه) و `displayNodeDeg` (طول گرهٔ صعودی هر سیاره) اضافه شد. `realOrbitPosition` و `realOrbitPath` نقطه را در صفحهٔ مدار می‌سازند، حول محور x کج می‌کنند و سپس حول y به اندازهٔ گره می‌چرخانند. مدارهای خط صحنه هم از همان `realOrbitPath` می‌آیند، پس خط و سیاره هم‌صفحه‌اند. یک بند به دانشنامهٔ «دربارهٔ مدل» اضافه شد: «هر سیاره در صفحهٔ خودش می‌چرخد».
- **حرکت واضح خورشید:** `motionDir=[0.94, 0.16, -0.3]` (افقی/کناری تا خورشید جلودار کادر باشد)، `motionSpeed=2.3`، `flowSpeed=6.2`، `fieldSpeed=2.3`، `trailSeconds=16`، `wakeLength=20`. آسمان دور کم‌نور شد و دو لایهٔ ستارهٔ جاری (`createStreamLayer`؛ نزدیک u −82..68 و دور u −155..125) جای ستاره‌های میدان ساده را گرفتند؛ ستاره‌های نزدیک به دوربین با `nearFade` نرم محو می‌شوند تا لکهٔ بزرگ نسازند. `overviewTarget` پویا با `overviewOffset()` (موبایل ۱٫۵، تبلت ۲٫۸، دسکتاپ 7) عقب‌تر از خورشید است؛ `overviewRadius`، `refreshOverviewTarget` و `resetView`/`setFocus(null)` هم‌گام‌اند. دنبالهٔ نورانی ۶ اسپرایت، فلش و برچسب «جهت حرکت خورشید» بزرگ‌تر و دورتر شدند. سقف فاصلهٔ دوربین ۲۱۰.

### منظومه — لایهٔ قمرها (`solarData.js` + `SolarScene.js` + `SolarGame.jsx` + `src/styles/solar.css`)
- **کندی:** دورهٔ همهٔ ۱۹ قمر ۲ تا ۳ برابر شد (`moon 12`, `phobos 4.6`, `deimos 8`, `io 7.2`, `europa 10.5`, `ganymede 14.5`, `callisto 19.5`, `enceladus 7`, `rhea 9.2`, `titan 13`, `iapetus 18.5`, `miranda 6.2`, `ariel 8.8`, `umbriel 10.2`, `titania 11.2`, `oberon 12.8`, `proteus 6.4`, `triton 10.5`, `nereid 16.5`)؛ چرخش محور قمرها `dt * 0.12`.
- **نام کنار قمر:** `getBodyScreens` برای هر قمر `{ kind:'moon', parent, moId, fa, color, parentR }` می‌دهد. `parentR` از فاصلهٔ دوربین و FOV محاسبه می‌شود (نه `radiusPx` که در نمای دور صفر می‌شد) و `visible` فقط وقتی قمر داخل کادر است. `SolarOverlay` برچسب `.s-label--moon` را وقتی `selectedBody === s.parent` یا `selectedBody === null && s.parentR > 26` نشان می‌دهد؛ کلیک روی برچسب `onSelect(parent)` است. `focusRadiusFor` با `state.layers.moons` دوربین را عقب‌تر می‌برد (`maxOrb*2.6+1.2`) تا مدار همهٔ قمرها در کادر جا شود. متن راهنمای لایه هم به‌روز شد.

### کارگاه — بافت‌های واقعی ناسا (`scripts/build-workshop-assets.mjs`، `public/assets/workshop/`، `workshopBabylonScene.ts`، `src/engine/babylon/textures.ts`)
- **اسکریپت ساخت:** `npm run assets:workshop` فایل‌های WebP را در `public/assets/workshop/` می‌سازد و `CREDITS.md` می‌نویسد:
  - زمین (روز): NASA SVS Blue Marble 2048
  - ماه: NASA SVS CGI Moon Kit (`lroc_color_2k.jpg`، LRO/LROC — NASA/GSFC/Arizona State University)
  - ناهید، مریخ، مشتری، کیوان، نپتون: NASA 3D Resources — Images and Textures
  - خورشید، عطارد، اورانوس، حلقهٔ کیوان، ابر/شب/نرمال زمین: Solar System Scope (CC BY 4.0) — همان بافت‌های خودمیزبان `public/assets/solar/`
  - مجموع حدود ۱٫۵۶MB؛ هیچ دانلودی در زمان اجرا نیست.
- **بارگذاری:** `WORKSHOP_TEX_FILES` + `loadNasaCanvas` (کش سراسری canvas) + `loadWorkshopTextures()` در `bootstrap()` (موازی، هر خطا بی‌صدا → بافت رویه‌ای). `texturesForBody` ابتدا `this.nasaTex` را برمی‌دارد و در نبودش به `getEarthMaps`/`getRockyMaps`/`getPlanetCanvas`/`getSunCanvas`/`getRingCanvas` برمی‌گردد. برای ماه/عطارد/مریخ `normalCanvasFromAlbedo` (صادرشده از `textures.ts`، کش WeakMap) نقشهٔ برجستگی را از روشنایی همان عکس واقعی می‌سازد.
- **نکتهٔ مهم آزادسازی:** در `disposeCurrentBody` پیش‌تر `group.dispose(false, true)` بافت‌های کش‌شده را هم نابود می‌کرد؛ حالا متریال‌ها با `getDescendants(false)` جمع می‌شوند و `group.dispose(false, false)` + `material.dispose(false, false)` اجرا می‌شود تا `nasaTex`/`texCache` برای بازگشت دوباره به جسم سالم بمانند.

## آزمون‌ها
- `npm test`: **۱۴۱/۱۴۱** (چهار آزمون تازه: صفحه‌های کج/مستقل و نرمال صفحه‌ها، حرکت واضح خورشید، کندی و برچسب قمرها، بافت‌های واقعی WebP ناسا + CREDITS + جایگزین رویه‌ای). `npm run typecheck` و `npm run build` موفق.
- مرورگر واقعی (Playwright + Chrome، سرور ۴۳۱۸؛ اسکرین‌شات‌ها در `/private/.../T/astro-pw/`):
  - **منظومه — مدل واقعی:** دسکتاپ ۱۴۴۰×۹۰۰، موبایل ۳۹۰×۸۴۴، افقی ۸۴۴×۳۹۰؛ fps ۶۰، مدارها با کجی‌های متفاوت، ستاره‌های جاری، دنباله/فلش/برچسب جهت حرکت؛ بدون سرریز افقی و بدون خطای کنسول.
  - **منظومه — کاوش + قمرها:** روشن‌کردن «قمرها»، انتخاب زمین → برچسب «ماه»؛ انتخاب مشتری → «آیو، اروپا، گانیمد، کالیستو»؛ در موبایل/افقی هم فقط قمرهای سیارهٔ انتخاب‌شده برچسب دارند؛ اسکرین‌شات تأیید شد.
  - **کارگاه:** خورشید، ماه، زمین، مریخ، مشتری، کیوان، ناهید، عطارد، اورانوس، نپتون با بافت واقعی؛ WebGPU پیش‌فرض و `?renderer=webgl` (WebGL2) هر دو بدون خطا؛ رفت‌وبرگشت زمین→ماه→مشتری→زمین→خورشید→زمین سالم؛ موبایل/افقی با `?quality=low` بدون سرریز.

## گره‌های باز
- انتشار production (PR از `hamidrouhi:dev` به `akms11:master`)، ادغام در `main` و برچسب نسخه نیازمند تأیید مالک است.

## ثبت انتشار
- شاخهٔ `feat-026-solar-real-motion-nasa-textures` (کامیت `b9d0f12`) در `dev` ادغام شد (`a85aa92`) و `dev` به فورک push شد؛ Pull Request شمارهٔ ۱۲ از `hamidrouhi:dev` به `akms11:master` باز شد: https://github.com/akms11/astro-games/pull/12
- merge نهایی، استقرار production و snapshot به `main` فورک همراه برچسب `v2.18.0` توسط مالک (`akms11`) انجام می‌شود.
