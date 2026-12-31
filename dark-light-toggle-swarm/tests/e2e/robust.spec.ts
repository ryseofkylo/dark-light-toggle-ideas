import type { Page } from '@playwright/test';
import type { Api } from './api';
import { advance, count, deviation, gray, layout, lens, mean, open } from './api';
import { expect, test } from './fixtures';
import { readFrame } from './pixels';

const alive = (page: Page) => page.evaluate(() => (window as unknown as Api).__swarm.memory()?.total ?? 0);
const lose = (page: Page) => page.evaluate(() => { (window as unknown as Api).__swarm.lose(); });

/** Cuánto más rojo que azul es el astro: el sol pasa de 90 y la luna no llega a 25. */
async function redness(page: Page, progress: number): Promise<number> {
  const view = lens(await readFrame(page), await layout(page), progress);
  return mean(view.disc(0, 0, 0.7).map((c) => (c[0] ?? 0) - (c[2] ?? 0)));
}

test('se usa el motor que corresponde', async ({ page }, info) => {
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('data-backend', info.project.name);
});

test('muchos ciclos no acumulan nada en la placa ni compilan nada nuevo', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 180 });
  await open(page);
  const cycles = (n: number) => page.evaluate(async (times) => {
    const { __swarm: api } = window as unknown as Api;
    for (let i = 0; i < times * 2; i++) {
      document.querySelector('button')?.click();
      for (let j = 0; j < 4; j++) {
        api.advance(0.5);
        const before = api.frames();
        while (api.frames() === before) await new Promise((r) => requestAnimationFrame(r));
      }
    }
    const memory = api.memory();
    return memory && [memory.geometries, memory.textures, memory.programs, memory.total];
  }, n);
  const first = await cycles(1);
  expect(first).toHaveLength(4);
  expect(await cycles(8)).toEqual(first);
});

test('cambiar de tamaño cambia la cantidad de partículas y no deja nada colgado', async ({ page }) => {
  await open(page, '&quality=high');
  const small = await count(page);
  const use = () => page.evaluate(() => { const m = (window as unknown as Api).__swarm.memory(); return m && [m.geometries, m.programs]; });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(() => count(page), { timeout: 20_000 }).toBe(18_000);
  const first = await use();
  for (const [size, wanted] of [[640, small], [1440, 18_000]] as const) {
    await page.setViewportSize({ width: size, height: size === 640 ? 360 : 900 });
    await expect.poll(() => count(page), { timeout: 20_000 }).toBe(wanted);
  }
  await expect.poll(use).toEqual(first);
});

test.describe('pérdida de la placa de video', () => {
  test.use({ allowedConsole: { patterns: [/Context Lost/i, /CONTEXT_LOST/, /device/i, /^No se pudo iniciar el dibujo/] } });

  test('la escena se rearma sola y conserva el estado', async ({ page }) => {
    await open(page);
    await page.getByRole('switch').click();
    await advance(page, 4);
    for (let loss = 1; loss <= 2; loss++) {
      await lose(page);
      await expect(page.locator('html')).toHaveAttribute('data-losses', String(loss));
      await expect.poll(() => alive(page), { timeout: 20_000 }).toBeGreaterThan(0);
      await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
      expect(await redness(page, 1)).toBeGreaterThan(90);
    }
    await page.getByRole('switch').click();
    await advance(page, 4);
    expect(Math.abs(await redness(page, 0))).toBeLessThan(25);
    // Después de dos pérdidas se usa el camino más seguro.
    await expect(page.locator('html')).toHaveAttribute('data-backend', 'webgl2');
  });

  test('si se pierde una y otra vez, queda el interruptor simple', async ({ page }) => {
    test.slow();
    await open(page, '&quality=low&backend=webgl');
    for (let loss = 1; loss <= 5; loss++) {
      await expect.poll(() => alive(page), { timeout: 20_000 }).toBeGreaterThan(0);
      await lose(page);
      await expect(page.locator('html')).toHaveAttribute('data-losses', String(loss));
    }
    await expect(page.locator('html')).toHaveAttribute('data-backend', 'none');
    await expect(page.locator('#scene')).toBeHidden();
    await page.getByRole('switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});

test.describe('sin placa ni WebGL', () => {
  test.use({ allowedConsole: { patterns: [/^No se pudo iniciar el dibujo/] } });
  test('queda un interruptor simple que funciona y sigue a la perilla', async ({ page }) => {
    await page.addInitScript(() => {
      if ('gpu' in navigator) Object.defineProperty(navigator, 'gpu', { value: undefined });
      HTMLCanvasElement.prototype.getContext = () => null;
      console.error = () => undefined;
    });
    await page.goto('/?test=1');
    await expect(page.locator('html')).toHaveAttribute('data-backend', 'none', { timeout: 30_000 });
    await expect(page.locator('#scene')).toBeHidden();
    const knob = () => page.evaluate(() => {
      const button = document.querySelector('button') as Element;
      return parseFloat(getComputedStyle(button, '::after').left) / button.clientWidth;
    });
    expect(await knob()).toBeCloseTo(0.029, 2);
    await page.getByRole('switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
    await expect.poll(knob).toBeCloseTo(0.543, 2);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(knob).toBeCloseTo(0.029, 2);
  });
});

test.describe('datos de NASA', () => {
  const data = /(moon|sun)-.*\.(webp|avif)/;
  test.describe('ausentes', () => {
    test.use({ allowedConsole: { patterns: [/^No se pudieron cargar los datos/, /status of 404/] } });
    test('las esferas se ven lisas y todo lo demás funciona', async ({ page }) => {
      await page.route(data, (route) => route.fulfill({ status: 404, body: '' }));
      await open(page, '&quality=low', 'plain');
      const view = lens(await readFrame(page), await layout(page), 0);
      expect(mean(view.disc(-0.4, 0.2, 0.2).map(gray))).toBeGreaterThan(90);
      await page.getByRole('switch').click();
      await advance(page, 4);
      expect(await redness(page, 1)).toBeGreaterThan(90);
    });
  });

  test('lentos: la escena no los espera para siempre y se completa al llegar', async ({ page }) => {
    let release: () => void = () => undefined;
    const wait = new Promise<void>((resolve) => { release = resolve; });
    await page.route(data, async (route) => { await wait; await route.continue(); });
    await page.goto('/?test=1&quality=low&progress=0&seconds=0', { waitUntil: 'commit' });
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    const texture = async () => deviation(lens(await readFrame(page), await layout(page), 0).disc(-0.35, 0, 0.35).map(gray));
    const plain = await texture();
    release();
    await expect.poll(texture, { timeout: 15_000 }).toBeGreaterThan(plain * 1.3);
  });
});

test('en reposo el sol respira y la luna queda quieta', async ({ page }) => {
  const change = async (progress: number): Promise<number> => {
    const frames = [];
    for (const seconds of [0, 3]) {
      await open(page, `&quality=medium&progress=${progress}&seconds=${seconds}`);
      frames.push((await readFrame(page)).data);
    }
    let sum = 0;
    for (let i = 0; i < (frames[0]?.length ?? 0); i++) sum += Math.abs((frames[0]?.[i] ?? 0) - (frames[1]?.[i] ?? 0));
    return sum;
  };
  expect(await change(0)).toBe(0);
  expect(await change(1)).toBeGreaterThan(10_000);
});

test('el medidor solo aparece si se lo pide', async ({ page }) => {
  await open(page);
  await expect(page.locator('#stats')).toHaveCount(0);
  await page.goto('/?stats=1');
  await expect(page.locator('#stats')).toContainText('cuadros/s', { timeout: 40_000 });
  await expect(page.locator('#stats')).toContainText('partículas');
});

for (const [width, height] of [[1440, 900], [320, 568], [390, 844], [844, 390], [2560, 1080], [240, 240]] as const) {
  test(`pantalla de ${width}×${height}: el interruptor entra y se puede tocar`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?test=1&quality=low');
    const box = await page.getByRole('switch').boundingBox();
    expect(box?.x).toBeGreaterThan(8);
    expect(box?.y).toBeGreaterThan(8);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThan(width - 8);
    expect(box?.height).toBeGreaterThan(44);
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([width, height]);
  });
}
