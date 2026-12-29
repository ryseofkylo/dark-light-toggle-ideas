import type { Page } from '@playwright/test';
import type { Layout } from '../../src/core/layout';
import type { ToggleState } from '../../src/core/toggle';
import { expect, test } from './fixtures';
import { readFrame } from './pixels';

interface Api { __eclipse: { state(): ToggleState & { settled: boolean }; layout(): Layout; advance(seconds: number): void } }

const state = (page: Page) => page.evaluate(() => (window as unknown as Api).__eclipse.state());
const layout = (page: Page) => page.evaluate(() => (window as unknown as Api).__eclipse.layout());

async function open(page: Page): Promise<void> {
  await page.goto('/?test=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
}

/** Espera el reposo y comprueba que `aria-checked`, el estado y los píxeles digan lo mismo. */
async function expectSettled(page: Page, checked: boolean, realTime = false): Promise<void> {
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', String(checked));
  if (!realTime) await page.evaluate(() => { (window as unknown as Api).__eclipse.advance(6); });
  await expect.poll(async () => (await state(page)).settled, { timeout: 20_000 }).toBe(true);
  const s = await state(page);
  expect(s).toMatchObject({ checked, progress: checked ? 1 : 0, burst: checked ? 1 : 0 });
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', String(checked));
  const frame = await readFrame(page);
  const l = await layout(page);
  const px = frame.height / 2;
  const sun = frame.at(Math.round(frame.width / 2 + l.sunX * px), Math.round(px)).reduce((a, b) => a + b);
  if (checked) expect(sun, 'la luna negra tapa el sol').toBeLessThan(40);
  else expect(sun, 'el sol está a la vista').toBeGreaterThan(350);
}

/** Punto del hueco en píxeles CSS para una posición de la luna. */
async function at(page: Page, progress: number): Promise<{ x: number; y: number }> {
  const box = await page.getByRole('switch').boundingBox();
  if (!box) throw new Error('Sin botón');
  const r = box.height / 2;
  return { x: box.x + r + (box.width - 2 * r) * progress, y: box.y + r };
}

let lastMouse = { x: 0, y: 0 };

async function drag(page: Page, from: number, to: number, release = true): Promise<void> {
  const a = await at(page, from);
  const b = await at(page, to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 12 });
  lastMouse = b;
  if (release) await page.mouse.up();
}

test('clic: ida y vuelta, en tiempo real', async ({ page }) => {
  await open(page);
  await expectSettled(page, false, true);
  await page.getByRole('switch').click();
  await expectSettled(page, true, true);
  await page.getByRole('switch').click();
  await expectSettled(page, false, true);
});

test('teclado: Tab, Espacio y Enter', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('switch')).toBeFocused();
  await page.keyboard.press('Space');
  await expectSettled(page, true);
  await page.keyboard.press('Enter');
  await expectSettled(page, false);
});

test('arrastre completo: ida y vuelta', async ({ page }) => {
  await open(page);
  await drag(page, 0, 1);
  await expectSettled(page, true);
  await drag(page, 1, 0);
  await expectSettled(page, false);
});

test('arrastre cancelado: vuelve y nunca dispara', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const w = window as unknown as Api & { __maxBurst: number };
    w.__maxBurst = 0;
    const watch = () => {
      w.__maxBurst = Math.max(w.__maxBurst, w.__eclipse.state().burst);
      requestAnimationFrame(watch);
    };
    watch();
  });
  await drag(page, 0, 0.7, false);
  const held = await state(page);
  expect(held.dragging).toBe(true);
  expect(held.progress).toBeGreaterThan(0.6);
  await page.mouse.up();
  await expectSettled(page, false, true);
  expect(await page.evaluate(() => (window as unknown as { __maxBurst: number }).__maxBurst)).toBe(0);
});

test('después de un arrastre cancelado, el teclado sigue funcionando', async ({ page }) => {
  await open(page);
  await drag(page, 0, 0.5);
  await page.getByRole('switch').press('Enter');
  await expectSettled(page, true);
});

for (const [count, checked] of [[20, false], [21, true]] as const) {
  test(`${count} toques rápidos`, async ({ page }) => {
    await open(page);
    const { x, y } = await at(page, 0.5);
    for (let i = 0; i < count; i++) await page.mouse.click(x, y);
    await expectSettled(page, checked);
  });
}

test('cambio de tamaño en reposo y durante el arrastre', async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await drag(page, 0, 0.5, false);
  await page.setViewportSize({ width: 800, height: 400 });
  await expect.poll(async () => (await layout(page)).aspect).toBeCloseTo(2, 5);
  // El dedo se mueve un píxel: la luna tiene que seguir donde estaba, no saltar a la escala nueva.
  const before = await state(page);
  await page.mouse.move(lastMouse.x + 1, lastMouse.y);
  const s = await state(page);
  expect(s.dragging).toBe(true);
  expect(Math.abs(s.progress - before.progress)).toBeLessThan(0.02);
  await page.mouse.up();
  await expectSettled(page, false);
  await drag(page, 0, 1);
  await expectSettled(page, true);
});

test.describe('táctil', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('toque, arrastre completo y arrastre cancelado', async ({ page }) => {
    await open(page);
    const c = await at(page, 0.5);
    await page.touchscreen.tap(c.x, c.y);
    await expectSettled(page, true);

    const cdp = await page.context().newCDPSession(page);
    const swipe = async (from: number, to: number) => {
      const a = await at(page, from);
      const b = await at(page, to);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
      for (let i = 1; i <= 10; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + ((b.x - a.x) * i) / 10, y: a.y }] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await swipe(1, 0.75);
    await expectSettled(page, true);
    await swipe(1, 0);
    await expectSettled(page, false);
  });
});

test.describe('movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('cambia sin explosión', async ({ page }) => {
    await open(page);
    await page.evaluate(() => {
      const w = window as unknown as Api & { __seen: number[] };
      w.__seen = [];
      const watch = () => {
        w.__seen.push(w.__eclipse.state().burst);
        requestAnimationFrame(watch);
      };
      watch();
    });
    await page.getByRole('switch').click();
    await expectSettled(page, true, true);
    const seen = await page.evaluate(() => (window as unknown as { __seen: number[] }).__seen);
    expect(seen.length).toBeGreaterThan(5);
    expect(seen.every((b) => b === 0 || b === 1)).toBe(true);
  });
});
