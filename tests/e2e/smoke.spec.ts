import { expect, test } from './fixtures';
import { meanColor, readFrame } from './pixels';

test('la página dibuja con el backend esperado', async ({ page }, info) => {
  await page.goto('/?test=1');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(html).toHaveAttribute('data-backend', info.project.name);
  const frame = await readFrame(page);
  expect(frame.at(10, 10)).toEqual([236, 228, 212]);
  // En este entorno la presentación del canvas WebGPU sale negra (ver docs/PROGRESS.md), así que
  // la llegada a la pantalla solo se comprueba en WebGL 2.
  if (info.project.name === 'webgl2') {
    expect(await meanColor(page, await page.locator('#scene').screenshot())).toEqual([236, 228, 212]);
  }
});

test('se puede forzar WebGL 2', async ({ page }) => {
  await page.goto('/?test=1&backend=webgl');
  await expect(page.locator('html')).toHaveAttribute('data-backend', 'webgl2', { timeout: 30_000 });
});
