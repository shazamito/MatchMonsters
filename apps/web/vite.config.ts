import { copyFileSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const target = process.env.MM_SERVER ?? 'http://127.0.0.1:8787';

/** Limpa dist/ antes do build e copia _headers para a raiz de dist/ (exigido pelo Workers Static Assets). */
function workersAssetsPlugin(): Plugin {
  return {
    name: 'mm-workers-assets',
    apply: 'build',
    buildStart() {
      rmSync(path.join(rootDir, 'dist'), { recursive: true, force: true });
    },
    closeBundle() {
      const src = path.join(rootDir, '_headers');
      if (existsSync(src)) copyFileSync(src, path.join(rootDir, 'dist', '_headers'));
    },
  };
}

export default defineConfig({
  base: '/match-monsters/',
  plugins: [react(), workersAssetsPlugin()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/match-monsters/api': { target },
      '/match-monsters/ws': { target: target.replace(/^http/, 'ws'), ws: true },
    },
  },
  build: { outDir: 'dist/match-monsters', emptyOutDir: true, target: 'es2022', sourcemap: true },
});
