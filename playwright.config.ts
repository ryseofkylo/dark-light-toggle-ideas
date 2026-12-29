import { defineConfig } from '@playwright/test';

/** Sin estas opciones Chromium no ofrece un adaptador WebGPU en una máquina sin placa de video. */
const softwareWebGPU = [
  '--enable-unsafe-webgpu',
  '--use-webgpu-adapter=swiftshader',
  '--enable-features=Vulkan',
  // El compositor también tiene que usar Vulkan: si no, presentar el canvas destruye el dispositivo.
  '--use-angle=vulkan',
];

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  workers: 2,
  forbidOnly: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', viewport: { width: 960, height: 540 }, trace: 'off' },
  projects: [
    { name: 'webgl2' },
    { name: 'webgpu', use: { launchOptions: { args: softwareWebGPU } } },
  ],
  webServer: { command: 'npm run preview', port: 4173, reuseExistingServer: false },
});
