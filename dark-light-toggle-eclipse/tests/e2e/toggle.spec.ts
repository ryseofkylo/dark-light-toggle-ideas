import type { Page } from '@playwright/test';
import type { Layout } from '../../src/core/layout';
import type { ToggleState } from '../../src/core/toggle';
import { expect, test } from './fixtures';
import { readFrame } from './pixels';

interface Api { __eclipse: { state(): ToggleState & { settled: boolean }; layout(): Layout; advance(seconds: number): void } }

const state = (page: Page) => page.evaluate(() => (window as unknown as Api).__eclipse.state());
const layout = (page: Page) => page.evaluate(() => (window as unknown as Api).__eclipse.layout());

async function open(page: Page): Promise<void> {
  await page.goto('/?test=1&quality=low');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
}

/** Espera el reposo y comprueba que `aria-checked`, el estado y los píxeles digan lo mismo. */
async function expectSettled(page: Page, checked: boolean, realTime = false): Promise<void> {
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', String(checked));
  await expect(page.locator('html')).toHaveAttribute('data-theme', checked ? 'dark' : 'light');
  if (!realTime) await page.evaluate(() => { (window as unknown as Api).__eclipse.advance(6); });
  await expect.poll(async () => (await state(page)).settled, { timeout: 20_000 }).toBe(true);
  const s = await state(page);
  expect(s).toMatchObject({ checked, progress: checked ? 1 : 0, burst: checked ? 1 : 0 });
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', String(checked));
  const frame = await readFrame(page);
  const l = await layout(page);
  const px = frame.height / 2;
  const sun = frame.at(Math.round(frame.width / 2 + l.sunX * px), Math.round(px)).reduce((a, b) => a + b);
  if (checked) expect(sun, 'la luna oscura tapa el sol').toBeLessThan(60);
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

test('arrepentirse de volver: la luna sigue en la mano y todo queda como estaba', async ({ page }) => {
  await open(page);
  await page.getByRole('switch').click();
  await expectSettled(page, true);
  await drag(page, 1, 0.25, false);
  await page.evaluate(() => { (window as unknown as Api).__eclipse.advance(1); });
  const away = await state(page);
  expect(away).toMatchObject({ checked: true, dragging: true });
  expect(away.burst).toBeLessThan(0.7);
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  const back = await at(page, 0.8);
  await page.mouse.move(back.x, back.y, { steps: 6 });
  await page.mouse.up();
  await expectSettled(page, true);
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
  await expect.poll(async () => (await layout(page)).aspect).toBeCloseTo(390 / 844, 5);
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

  /** El fundido se elige con el botón que aparece solo si el sistema pide menos movimiento. */
  const chooseFade = (page: Page) => page.getByRole('button', { name: 'Reducir movimiento' }).click();

  test('la animación se ve igual, y el fundido elegido se recuerda', async ({ page }) => {
    await open(page);
    await page.getByRole('switch').click();
    const phase = () => page.evaluate(() => {
      const { __eclipse: api } = window as unknown as Api;
      api.advance(0.1);
      return api.state();
    });
    await expect.poll(async () => { const { burst } = await phase(); return burst > 0 && burst < 1; }).toBe(true);
    expect((await phase()).veil).toBe(0);
    await chooseFade(page);
    await open(page);
    await expect(page.getByRole('button', { name: 'Ver animación' })).toBeVisible();
  });

  test('la escena se oculta mientras cambia, y el fondo no salta si se interrumpe', async ({ page }) => {
    await open(page);
    await chooseFade(page);
    const look = () => page.evaluate(() => ({
      opacity: Number(getComputedStyle(document.querySelector('#scene') as Element).opacity),
      back: Number(/\d+/.exec(getComputedStyle(document.documentElement).backgroundColor)?.[0]),
    }));
    expect((await look()).opacity).toBe(1);
    await page.getByRole('switch').click();
    await expect.poll(async () => (await look()).opacity, { intervals: [20] }).toBeLessThan(0.7);
    // Todo en el mismo instante de la página: si no, mediría cuánto tarda Playwright y no si hay salto.
    const [before, after] = await page.evaluate(() => {
      const back = () => Number(/\d+/.exec(getComputedStyle(document.documentElement).backgroundColor)?.[0]);
      const first = back();
      document.querySelector('button')?.click();
      return [first, back()] as const;
    });
    expect(Math.abs(after - before)).toBeLessThan(5);
    await expectSettled(page, false, true);
    await expect.poll(async () => (await look()).opacity).toBe(1);
  });

  test('cambia sin explosión', async ({ page }) => {
    await open(page);
    await chooseFade(page);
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

test('sin pedido del sistema no aparece el botón de movimiento', async ({ page }) => {
  await open(page);
  await expect(page.locator('#motion')).toBeHidden();
});

test('un arrastre veloz, con uno o dos eventos, también cambia', async ({ page }) => {
  await open(page);
  let checked = false;
  for (const steps of [1, 2, 3]) {
    const a = await at(page, checked ? 1 : 0);
    const b = await at(page, checked ? 0 : 1);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps });
    await page.mouse.up();
    checked = !checked;
    await expectSettled(page, checked);
  }
});

test('la luna dibujada y el botón están donde dice el estado', async ({ page }) => {
  for (const [width, height] of [[640, 360], [360, 640]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/?test=1&quality=low&progress=0.9&burst=0');
    await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    const frame = await readFrame(page);
    const sum = (x: number, y: number) => frame.at(Math.round(x), Math.round(y)).reduce((a, b) => a + b);
    const box = await page.getByRole('switch').boundingBox();
    if (!box) throw new Error('Sin botón');
    const y = box.y + box.height / 2;
    // El borde dibujado del hueco es donde más cambia el brillo. Tiene que coincidir con el borde del botón.
    const edgeNear = (at: (offset: number, along: number) => number) => {
      const mean = (offset: number) => {
        let total = 0;
        for (let k = -8; k <= 8; k++) total += at(offset, k);
        return total / 17;
      };
      let [best, where] = [0, Infinity];
      for (let o = -16; o <= 16; o++) {
        const change = Math.abs(mean(o + 1) - mean(o - 1));
        if (change > best) [best, where] = [change, o];
      }
      expect(best).toBeGreaterThan(4);
      return where;
    };
    expect(Math.abs(edgeNear((o, k) => sum(box.x + o, y + k / 2)))).toBeLessThanOrEqual(3);
    expect(Math.abs(edgeNear((o, k) => sum(width / 2 - 20 + k, box.y + o)))).toBeLessThanOrEqual(3);
    // Del sol queda una medialuna: empieza donde termina la luna y termina en su propio borde.
    let [first, last] = [Infinity, -Infinity];
    for (let x = 0; x < width; x++) if (sum(x, y) > 550) { first = Math.min(first, x); last = Math.max(last, x); }
    const l = await layout(page);
    const moonEdge = width / 2 + (-l.sunX + l.travel * 0.9 + l.moonRadius) * (height / 2);
    const sunEdge = width / 2 + (l.sunX + l.sunRadius) * (height / 2);
    expect(Math.abs(first - moonEdge)).toBeLessThan(1.6);
    expect(Math.abs(last + 1 - sunEdge)).toBeLessThan(1.6);
  }
});

test('Enter mantenido cuenta una sola vez', async ({ page }) => {
  await open(page);
  await page.getByRole('switch').focus();
  for (let i = 0; i < 6; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expectSettled(page, true);
});

test('clic derecho, segundo dedo y toque con temblor', async ({ page }) => {
  await open(page);
  const c = await at(page, 0.5);
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await expectSettled(page, false);

  const send = (type: string, init: object) => page.getByRole('switch').dispatchEvent(type, { bubbles: true, ...init });
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x + 40, c.y, { steps: 4 });
  const held = (await state(page)).progress;
  await send('pointerdown', { pointerId: 77, isPrimary: false, button: 0, clientX: c.x });
  await send('pointermove', { pointerId: 77, isPrimary: false, clientX: c.x + 300 });
  expect((await state(page)).progress).toBe(held);
  await page.mouse.up();
  await expectSettled(page, false);

  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x + 3, c.y + 2);
  await page.mouse.up();
  await expectSettled(page, true);
});

test('un gesto cancelado por el sistema suelta la luna, y un clic sin puntero sigue sirviendo', async ({ page }) => {
  await open(page);
  await drag(page, 0, 0.5, false);
  expect((await state(page)).dragging).toBe(true);
  await page.getByRole('switch').evaluate((b: HTMLElement) => {
    // El puntero real del ratón es el 1 en Chromium.
    b.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }));
  });
  expect((await state(page)).dragging).toBe(false);
  // Lo que hace un lector de pantalla: un clic sin gesto previo.
  await page.getByRole('switch').evaluate((b: HTMLElement) => { b.click(); });
  await expectSettled(page, true);
  await page.mouse.up();
  await expectSettled(page, true);
});

test('si el sistema corta el arrastre de vuelta, sigue oscuro', async ({ page }) => {
  await open(page);
  await page.getByRole('switch').click();
  await expectSettled(page, true);
  await drag(page, 1, 0.1, false);
  await page.getByRole('switch').evaluate((b: HTMLElement) => {
    b.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }));
  });
  await page.mouse.up();
  await expectSettled(page, true);
});
