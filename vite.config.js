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
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    cssCodeSplit: true,
  },
});
