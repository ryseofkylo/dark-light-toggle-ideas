import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  // Los avisos de licencia viajan con la página: el de Three.js y el de los datos.
  build: { target: 'es2022', chunkSizeWarningLimit: 1500, license: { fileName: 'licenses.md' } },
  plugins: [{
    name: 'credits',
    apply: 'build',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'CREDITS.md', source: readFileSync('CREDITS.md') }); },
  }],
  // Sin esto, el primer arranque de `npm run dev` carga dos copias de Three.js.
  optimizeDeps: { include: ['three/webgpu', 'three/tsl'] },
  test: { include: ['tests/unit/**/*.test.ts'], allowOnly: false },
});
