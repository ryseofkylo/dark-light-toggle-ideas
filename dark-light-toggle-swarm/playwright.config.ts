import { defineConfig } from '@playwright/test';

/** Sin estas opciones Chromium no ofrece un adaptador WebGPU en una máquina sin placa de video. */
const softwareWebGPU = [
  '--enable-unsafe-webgpu',
  '--use-webgpu-adapter=swiftshader',
  '--enable-features=Vulkan',
  // El compositor también tiene que usar Vulkan: si no, presentar el canvas destruye el dispositivo.
  '--use-angle=vulkan',
];

const port = Number(process.env.PORT ?? 4173);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  workers: Number(process.env.WORKERS ?? 4),
  fullyParallel: true,
  forbidOnly: true,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 640, height: 360 }, trace: 'off' },
  projects: [
    { name: 'webgl2' },
    { name: 'webgpu', use: { launchOptions: { args: softwareWebGPU } } },
  ],
  webServer: { command: `node node_modules/vite/bin/vite.js preview --port ${port} --strictPort --bypass-lock`, port, reuseExistingServer: false },
});
