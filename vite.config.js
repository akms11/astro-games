import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' برای سازگاری با GitHub Pages و دامنه اختصاصی
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    // مرورگرهای قدیمی‌تر (از جمله WebViewهای داخل‌برنامه‌ای) هم باید بسته را اجرا کنند
    target: ['es2019', 'safari13'],
    // مسیر کارگاه (Babylon.js + شیدرهای WebGPU/WebGL2) به‌صورت تنبل بارگذاری می‌شود؛ سقف هشدار برای همین چانک بزرگ‌تر است
    chunkSizeWarningLimit: 2600,
    cssCodeSplit: true,
  },
});
