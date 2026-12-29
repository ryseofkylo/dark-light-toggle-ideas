import type { Page } from '@playwright/test';
import { DEG } from '../../src/core/astro';
import type { Layout } from '../../src/core/layout';
import { projectSky } from '../../src/core/sky';
import type { ToggleState } from '../../src/core/toggle';
import usno from '../fixtures/usno.json' with { type: 'json' };
import { expect, test } from './fixtures';
import type { Frame } from './pixels';
import { readFrame } from './pixels';

interface Api {
  __eclipse: { layout(): Layout; state(): ToggleState; advance(s: number): void; sky(): { instant: number; local: { date: string; time: string }; starCount: number } };
}

async function open(page: Page, query: string): Promise<Layout> {
  await page.goto(`/?test=1&${query}`);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(page.locator('html')).toHaveAttribute('data-sky', /./);
  return page.evaluate(() => (window as unknown as Api).__eclipse.layout());
}

/** Centro de luz alrededor de un punto, y el brillo máximo encontrado. */
function findLight(frame: Frame, x: number, y: number, reach: number) {
  let [sum, sx, sy, peak] = [0, 0, 0, 0];
  for (let j = Math.round(y) - reach; j <= Math.round(y) + reach; j++) {
    for (let i = Math.round(x) - reach; i <= Math.round(x) + reach; i++) {
      const light = frame.at(i, j).reduce((a, b) => a + b);
      peak = Math.max(peak, light);
      // Solo cuenta lo que se destaca: el fondo nocturno suma menos de 120.
      const w = Math.max(0, light - 300);
      sum += w;
      sx += w * i;
      sy += w * j;
    }
  }
  return { peak, x: sx / sum, y: sy / sum };
}

const sample = usno.samples.find((s) => s.utc === '2026-12-30T01:00:00Z');

test('las estrellas dibujadas están donde dice el Observatorio Naval', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 540 });
  const l = await open(page, 'quality=low&date=2026-12-29&time=22:00&progress=1&burst=1');
  const frame = await readFrame(page);
  const half = frame.height / 2;
  let checked = 0;
  for (const s of sample?.stars ?? []) {
    const p = projectSky({ altitude: s.altitude * DEG, azimuth: s.azimuth * DEG });
    // El píxel i cubre de i a i+1: su centro está en i + 0,5.
    const x = frame.width / 2 + (l.sunX + p.x) * half - 0.5;
    const y = half - p.y * half - 0.5;
    const hidden = Math.hypot(p.x, p.y) < l.moonRadius + 0.03;
    if (hidden || x < 8 || y < 8 || x > frame.width - 9 || y > frame.height - 9) continue;
    const light = findLight(frame, x, y, 4);
    expect(light.peak, s.name).toBeGreaterThan(500);
    // 0,5° son unos 4,8 píxeles cerca del centro. Se pide menos de 1,5.
    expect(Math.hypot(light.x - x, light.y - y), s.name).toBeLessThan(1.5);
    checked++;
  }
  expect(checked).toBeGreaterThanOrEqual(5);
});

test('sin explosión no se ve ninguna chispa, y a mitad de camino sí', async ({ page }) => {
  // Lejos de la corona, que también brilla.
  const bright = (f: Frame, l: Layout) => {
    const half = f.height / 2;
    let n = 0;
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
      const far = Math.hypot(x - f.width / 2 - l.sunX * half, y - half) > 1.8 * l.moonRadius * half;
      if (far && f.at(x, y).reduce((a, b) => a + b) > 300) n++;
    }
    return n;
  };
  let l = await open(page, 'quality=low&progress=1&burst=0');
  expect(bright(await readFrame(page), l)).toBe(0);
  l = await open(page, 'quality=low&progress=1&burst=0.3');
  expect(bright(await readFrame(page), l)).toBeGreaterThan(1500);
});

test('de día, el cielo es el de las 22:00', async ({ page }) => {
  await open(page, 'quality=low&date=2026-12-29&time=13:00');
  const sky = await page.evaluate(() => (window as unknown as Api).__eclipse.sky());
  expect(sky.local).toEqual({ date: '2026-12-29', time: '22:00' });
  expect(sky.starCount).toBeGreaterThan(2000);
});

test('interrumpir a mitad de la explosión: vuelve por el mismo camino, sin salto', async ({ page }) => {
  await open(page, 'quality=low');
  await page.getByRole('switch').click();
  const run = (seconds: number) => page.evaluate((s) => {
    const api = (window as unknown as Api).__eclipse;
    const seen: number[] = [];
    for (let t = 0; t < s; t += 1 / 60) {
      api.advance(1 / 120);
      seen.push(api.state().burst);
    }
    return seen;
  }, seconds);
  const out = await run(1.6);
  const middle = out.at(-1) ?? 0;
  expect(middle).toBeGreaterThan(0.2);
  expect(middle).toBeLessThan(0.9);
  await page.getByRole('switch').click();
  const back = await run(4);
  let before = back[0] ?? 0;
  for (const b of back) {
    expect(Math.abs(b - before)).toBeLessThan(0.02);
    before = b;
  }
  expect(back.at(-1)).toBe(0);
});

test('ninguna chispa ni estrella se dibuja sobre la luna', async ({ page }) => {
  for (const burst of [0.3, 1]) {
    const l = await open(page, `quality=low&date=2026-12-29&time=22:00&progress=1&burst=${burst}`);
    const frame = await readFrame(page);
    const half = frame.height / 2;
    // Sin el borde, que reciben la corona y la luz de las chispas.
    const r = l.moonRadius * half * 0.6;
    let brightest = 0;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (Math.hypot(x, y) < r) brightest = Math.max(brightest, frame.at(Math.round(frame.width / 2 + l.sunX * half + x), Math.round(half + y)).reduce((a, b) => a + b));
    }
    expect(brightest).toBeLessThan(90);
  }
});

test('con la página abierta, cada noche muestra su propio cielo', async ({ page }) => {
  await page.clock.setFixedTime('2026-12-30T01:00:00Z');
  await open(page, 'quality=low');
  const instant = () => page.evaluate(() => (window as unknown as Api).__eclipse.sky().instant);
  expect(await instant()).toBe(Date.parse('2026-12-30T01:00:00Z'));
  await page.clock.setFixedTime('2026-12-31T03:00:00Z');
  await page.getByRole('switch').click();
  expect(await instant()).toBe(Date.parse('2026-12-31T03:00:00Z'));
});

test('un catálogo lento no frena la escena, y las estrellas aparecen al llegar', async ({ page }) => {
  let release: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/stars.*\.bin/, async (route) => { await wait; await route.continue(); });
  await page.goto('/?test=1&quality=low');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await page.getByRole('switch').click();
  await page.evaluate(() => { (window as unknown as Api).__eclipse.advance(6); });
  const count = () => page.evaluate(() => (window as unknown as Api).__eclipse.sky().starCount);
  expect(await count()).toBe(0);
  release();
  await expect.poll(count).toBeGreaterThan(2000);
});

test.describe('sin catálogo', () => {
  test.use({ allowedConsole: { patterns: [/^No se pudo cargar el catálogo/, /status of 404/] } });

  test('una página web en lugar del catálogo no se lee como estrellas', async ({ page }) => {
    await page.route(/stars.*\.bin/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html>'.padEnd(6000, ' x') }));
    await open(page, 'quality=low');
    expect((await page.evaluate(() => (window as unknown as Api).__eclipse.sky())).starCount).toBe(0);
  });

  test('si falta el catálogo, el interruptor funciona y no se inventan estrellas', async ({ page }) => {
    await page.route(/stars.*\.bin/, (route) => route.fulfill({ status: 404, body: '' }));
    const known = page.waitForEvent('console', (m) => m.text().startsWith('No se pudo cargar el catálogo'));
    await open(page, 'quality=low');
    await known;
    expect((await page.evaluate(() => (window as unknown as Api).__eclipse.sky())).starCount).toBe(0);
    await page.getByRole('switch').click();
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });
});
