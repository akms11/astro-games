# 2026-12-30 — پایلوت Babylon.js برای کارگاه منظومه شمسی (۲٫۱۲٫۰)

## خواسته
ایجاد Babylon.js به‌عنوان موتور اصلی بازی‌های سه‌بعدی با TypeScript، WebGPU + بازگشت WebGL2، PBR/HDR/سایه، پس‌پردازش (Bloom/SSAO/DOF)، دارایی GLB، دوربین/انیمیشن/ذرات، بهینه‌سازی و حفظ چارچوب سایت — با یک بازی پایلوت کامل و آزمایش‌شده پیش از گسترش.

## تصمیم معماری
- معماری Three.js حذف نشد (۱۹ بازی دیگر دست‌نخورده می‌مانند)؛ Babylon.js 9 + TypeScript به‌صورت لایهٔ موازی در `src/engine/babylon/` اضافه شد و فقط بازی «ساختار اجرام منظومه شمسی» (`#/workshop`) به آن منتقل شد.

## فایل‌های تازه/تغییریافته
- `src/engine/babylon/{engine,quality,textures,materials,fx,orbitCamera,particles,assets,motion}.ts` (تازه)
- `src/games/workshop/workshopBabylonScene.ts` (تازه؛ جایگزین `workshopScene.js` که حذف شد)، `workshopData.d.ts`
- `src/games/workshop/WorkshopGame.jsx` (import تازه + onReady/onError)
- `scripts/build-babylon-assets.mjs` (تازه)، `public/assets/env/astro_space_1k.hdr`، `public/assets/models/workshop_probe.glb`
- `tsconfig.json`، `package.json`/`package-lock.json` (Babylon 9.40، TypeScript 5.9، اسکریپت‌های typecheck/assets، نسخه ۲٫۱۲٫۰)، `vite.config.js`
- `tests/babylon.test.js` (تازه)، `tests/engine.test.js`، `tests/lab3d.test.js`، `tests/fixes.test.js`
- `docs/CHANGELOG.md`، `docs/VERSION`، `README.md`، `AGENTS.md`، `docs/DESIGN.md`، `docs/TESTING.md`، `docs/agent-memory/MEMORY.md`، `branches.md`

## آزمون‌ها
- `npm run typecheck` موفق؛ `npm test` → ۱۰۹/۱۰۹؛ `npm run build` موفق.
- مرورگر واقعی (Chrome headless، سرور توسعه): WebGPU فعال (backend=webgpu، quality=high، ~۶۰fps) و WebGL2 اجباری (`?renderer=webgl`) هر دو بدون خطا/هشدار؛ انتخاب لایه با کلیک سه‌بعدی در خورشید و زمین و هم‌گام‌سازی با React؛ مودال راهنما و چالش؛ `?quality=low`؛ موبایل ۳۹۰×۸۴۴ (tier=mid، انتخاب با لمس) و افقی ۸۴۴×۳۹۰ بدون سرریز.
- اسکرین‌شات‌های بررسی‌شده: خورشید، زمین، ماه، کیوان، مشتری، WebGL2، موبایل و افقی.

## باز
- push/deploy انجام نشد. گسترش به بازی‌های بعدی پس از تأیید مالک.
