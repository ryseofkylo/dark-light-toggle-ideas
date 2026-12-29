import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  // Sin esto, el primer arranque de `npm run dev` carga dos copias de Three.js.
  optimizeDeps: { include: ['three/webgpu', 'three/tsl'] },
  test: { include: ['tests/unit/**/*.test.ts'], allowOnly: false },
});
