import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1200 } }); // caminhos relativos: funciona em subpasta do GitHub Pages
