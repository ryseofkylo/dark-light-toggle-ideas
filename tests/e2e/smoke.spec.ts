import { expect, test } from './fixtures';
import { meanColor, readFrame } from './pixels';

test('la página dibuja con el backend esperado', async ({ page }, info) => {
  await page.goto('/?test=1&quality=low');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(html).toHaveAttribute('data-backend', info.project.name);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __eclipse: { frames(): number } }).__eclipse.frames())).toBeGreaterThan(2);
  const frame = await readFrame(page);
  // Cerámica crema en las esquinas: clara, y más cálida que gris.
  for (const [x, y] of [[10, 10], [630, 350]] as const) {
    const [r = 0, g = 0, b = 0] = frame.at(x, y);
    expect(r).toBeGreaterThan(225);
    expect(r - g).toBeGreaterThan(3);
    expect(g - b).toBeGreaterThan(4);
  }
  // En este entorno la presentación del canvas WebGPU sale negra (ver docs/PROGRESS.md), así que
  // la llegada a la pantalla solo se comprueba en WebGL 2.
  if (info.project.name === 'webgl2') {
    const shown = await meanColor(page, await page.screenshot({ clip: { x: 0, y: 0, width: 20, height: 20 } }));
    frame.at(10, 10).forEach((v, i) => { expect(Math.abs(v - (shown[i] ?? 0))).toBeLessThanOrEqual(3); });
  }
});

test('se puede forzar WebGL 2', async ({ page }) => {
  await page.goto('/?test=1&quality=low&backend=webgl');
  await expect(page.locator('html')).toHaveAttribute('data-backend', 'webgl2', { timeout: 30_000 });
});

test('la página normal, sin parámetros, arranca y responde', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  expect(await page.evaluate(() => '__eclipse' in window)).toBe(false);
  await page.getByRole('switch', { name: 'Modo oscuro' }).click();
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
});

test('la URL fija progress y burst aunque se use el botón', async ({ page }) => {
  await page.goto('/?test=1&quality=low&progress=0&burst=0');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  const before = await readFrame(page);
  await page.getByRole('switch').click();
  await page.evaluate(() => { (window as unknown as { __eclipse: { advance(s: number): void } }).__eclipse.advance(6); });
  expect((await readFrame(page)).data.equals(before.data)).toBe(true);
  await page.goto('/?test=1&quality=low&progress=1&burst=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  expect((await readFrame(page)).data.equals(before.data)).toBe(false);
});

for (const [name, script] of [
  ['no contesta', 'navigator.gpu.requestAdapter = () => new Promise(() => {})'],
  ['lanza un error', 'navigator.gpu.requestAdapter = () => { throw new Error("x"); }'],
] as const) {
  test(`si WebGPU ${name}, se usa WebGL 2`, async ({ page }) => {
    await page.addInitScript(script);
    await page.goto('/?test=1&quality=low');
    await expect(page.locator('html')).toHaveAttribute('data-backend', 'webgl2', { timeout: 30_000 });
  });
}

test('el interruptor responde aunque el dibujo todavía no haya arrancado', async ({ page }) => {
  await page.addInitScript('if (navigator.gpu) navigator.gpu.requestAdapter = () => new Promise(() => {})');
  await page.goto('/?test=1&quality=low');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  expect(await page.locator('html').getAttribute('data-ready')).toBeNull();
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
});
