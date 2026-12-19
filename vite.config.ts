/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

/**
 * Base path: '/' khi chạy local. Trên GitHub Pages workflow đặt VITE_BASE=/booking-ha-long/
 * (BrowserRouter dùng import.meta.env.BASE_URL làm basename).
 */
const base = process.env.VITE_BASE ?? '/';
// URL công khai dùng cho canonical / Open Graph / sitemap
process.env.VITE_SITE_URL ??= 'https://cyber-trunghl.github.io/booking-ha-long';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('recharts') || id.includes('d3-')) return 'charts';
          if (id.includes('leaflet')) return 'maps';
          if (id.includes('dexie')) return 'db';
          if (id.includes('@tanstack')) return 'table';
          if (id.includes('@radix-ui')) return 'radix';
          if (id.includes('react-dom') || id.includes('react-router') || id.includes('/react/') || id.includes('scheduler')) return 'react';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
