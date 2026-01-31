import { defineConfig } from 'vite';

export default defineConfig({
  base: '/invoice-web/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
  },
});
