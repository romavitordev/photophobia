import fs from 'node:fs';
import { defineConfig } from 'vite';
const { version } = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url))); // o número da tela inicial vem daqui
export default defineConfig({ base: './', define: { __VERSAO__: JSON.stringify(version) }, build: { chunkSizeWarningLimit: 1200 } }); // caminhos relativos: funciona em subpasta do GitHub Pages
