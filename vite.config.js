import { defineConfig } from 'vite';
export default defineConfig({ base: './', server: { hmr: false }, build: { chunkSizeWarningLimit: 2000 } });
