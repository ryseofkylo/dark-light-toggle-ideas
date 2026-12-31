import type { Page } from '@playwright/test';
import type { Api } from './api';
import { advance, gray, layout, lens, mean, open, state } from './api';
import { expect, test } from './fixtures';
import { readFrame } from './pixels';

/** Espera el reposo y comprueba que `aria-checked`, el estado y los píxeles digan lo mismo. */
async function expectSettled(page: Page, checked: boolean, realTime = false): Promise<void> {
  await expect(page.getByRole('switch', { name: 'Modo claro' })).toHaveAttribute('aria-checked', String(checked));
  await expect(page.locator('html')).toHaveAttribute('data-theme', checked ? 'light' : 'dark');
  if (!realTime) await advance(page, 4);
  await expect.poll(async () => (await state(page)).settled, { timeout: 20_000 }).toBe(true);
  expect(await state(page)).toMatchObject({ checked, progress: checked ? 1 : 0, swarm: checked ? 1 : 0 });
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', String(checked));
  const frame = await readFrame(page);
  const l = await layout(page);
  const view = lens(frame, l, checked ? 1 : 0);
  const [r, , b] = [0, 1, 2].map((c) => mean(view.disc(0, 0, 0.7).map((p) => p[c] ?? 0))) as [number, number, number];
  // El sol es rojo anaranjado; la luna es gris.
  if (checked) expect(r - b).toBeGreaterThan(90);
  else expect(Math.abs(r - b)).toBeLessThan(25);
  // La página acompaña: clara de día, oscura de noche.
  const corner = gray(frame.at(3, frame.height - 4));
  if (checked) expect(corner).toBeGreaterThan(190);
  else expect(corner).toBeLessThan(60);
}

/** Punto del hueco en píxeles CSS para una posición de la perilla. */
async function at(page: Page, progress: number): Promise<{ x: number; y: number }> {
  const box = await page.getByRole('switch').boundingBox();
  if (!box) throw new Error('Sin botón');
  const r = box.height / 2;
  return { x: box.x + r + (box.width - 2 * r) * progress, y: box.y + r };
}

let lastMouse = { x: 0, y: 0 };
async function drag(page: Page, from: number, to: number, release = true): Promise<void> {
  const [a, b] = [await at(page, from), await at(page, to)];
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

test('teclado: Tab, Espacio, Enter y flechas', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('switch')).toBeFocused();
  for (const [key, checked] of [
    ['Space', true], ['Enter', false], ['ArrowLeft', false], ['ArrowRight', true], ['ArrowRight', true], ['ArrowLeft', false], ['ArrowUp', true], ['ArrowDown', false],
  ] as const) {
    await page.keyboard.press(key);
    await expectSettled(page, checked);
  }
});

test('arrastre completo: ida y vuelta', async ({ page }) => {
  await open(page);
  await drag(page, 0, 1);
  await expectSettled(page, true);
  await drag(page, 1, 0);
  await expectSettled(page, false);
});

test('al soltar decide la posición: antes de la mitad vuelve, después sigue', async ({ page }) => {
  await open(page);
  for (const [from, to, checked] of [[0, 0.4, false], [0, 0.62, true], [1, 0.6, true], [1, 0.38, false]] as const) {
    await drag(page, from, to, false);
    // Quieta en la mano, sin envión.
    await advance(page, 1);
    await page.mouse.up();
    await expectSettled(page, checked);
  }
});

test('con la perilla quieta el enjambre queda suspendido, y da la misma imagen a la ida y a la vuelta', async ({ page }) => {
  await open(page, '&quality=medium');
  const l = await layout(page);
  const y = l.height / 2;
  const hold = async (from: number, to: number): Promise<Buffer> => {
    const start = l.width / 2 + l.travel * (from - 0.5);
    // Los 6 píxeles de tolerancia del arrastre no cuentan.
    const end = l.width / 2 + l.travel * (to - 0.5) + Math.sign(to - from) * 6;
    await page.mouse.move(start, y);
    await page.mouse.down();
    await page.mouse.move(end, y, { steps: 9 });
    await advance(page, 3);
    const s = await state(page);
    expect(s).toMatchObject({ dragging: true });
    expect(s.progress).toBeCloseTo(to, 3);
    expect(s.swarm).toBe(s.progress);
    const frame = (await readFrame(page)).data;
    // Dos segundos después sigue igual.
    await advance(page, 2);
    expect((await readFrame(page)).data.equals(frame)).toBe(true);
    return frame;
  };
  for (const place of [0.5, 0.3]) {
    const going = await hold(0, place);
    await page.mouse.move(l.width / 2 + l.travel * 0.6, y, { steps: 4 });
    await page.mouse.up();
    await page.getByRole('switch').press('ArrowRight');
    await advance(page, 4);
    const coming = await hold(1, place);
    let worst = 0;
    for (let i = 0; i < going.length; i++) worst = Math.max(worst, Math.abs((going[i] ?? 0) - (coming[i] ?? 0)));
    expect(worst, `en ${place}`).toBeLessThanOrEqual(1);
    await page.mouse.up();
    await page.getByRole('switch').press('ArrowLeft');
    await advance(page, 4);
  }
});

for (const [clicks, checked] of [[20, false], [21, true]] as const) {
  test(`${clicks} toques rápidos`, async ({ page }) => {
    await open(page);
    const { x, y } = await at(page, 0.5);
    for (let i = 0; i < clicks; i++) await page.mouse.click(x, y);
    await expectSettled(page, checked);
  });
}

test('cambio de tamaño en reposo y durante el arrastre', async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await layout(page)).width).toBe(390);
  await expectSettled(page, false);
  await drag(page, 0, 0.5, false);
  await page.setViewportSize({ width: 800, height: 400 });
  await expect.poll(async () => (await layout(page)).width).toBe(800);
  // El dedo se mueve un píxel: la perilla tiene que seguir donde estaba, no saltar a la escala nueva.
  const before = await state(page);
  await page.mouse.move(lastMouse.x + 1, lastMouse.y);
  const s = await state(page);
  expect(s.dragging).toBe(true);
  expect(Math.abs(s.progress - before.progress)).toBeLessThan(0.02);
  await page.mouse.up();
  await advance(page, 4);
  await page.getByRole('switch').press('ArrowLeft');
  await expectSettled(page, false);
  await drag(page, 0, 1);
  await expectSettled(page, true);
});

test.describe('táctil', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('toque, arrastre completo y arrastre corto', async ({ page }) => {
    await open(page);
    const c = await at(page, 0.5);
    await page.touchscreen.tap(c.x, c.y);
    await expectSettled(page, true);
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (from: number, to: number) => {
      const [a, b] = [await at(page, from), await at(page, to)];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
      for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + ((b.x - a.x) * i) / 10, y: a.y }] });
      await advance(page, 1);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await swipe(1, 0.7);
    await expectSettled(page, true);
    await swipe(1, 0);
    await expectSettled(page, false);
  });
});

test.describe('movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  const chooseFade = (page: Page) => page.getByRole('button', { name: 'Reducir movimiento' }).click();

  test('la animación se ve igual, y el fundido elegido se recuerda', async ({ page }) => {
    await open(page);
    await page.getByRole('switch').click();
    const phase = () => page.evaluate(() => {
      const { __swarm: api } = window as unknown as Api;
      api.advance(0.05);
      return api.state();
    });
    await expect.poll(async () => { const { swarm } = await phase(); return swarm > 0 && swarm < 1; }, { intervals: [10] }).toBe(true);
    expect((await phase()).veil).toBe(0);
    await chooseFade(page);
    await open(page);
    await expect(page.getByRole('button', { name: 'Ver animación' })).toBeVisible();
  });

  test('cambia con un fundido, sin mover partículas, y el fondo no salta si se interrumpe', async ({ page }) => {
    await open(page);
    await chooseFade(page);
    await page.evaluate(() => {
      const w = window as unknown as Api & { __seen: number[] };
      w.__seen = [];
      const watch = () => {
        w.__seen.push(w.__swarm.state().swarm);
        requestAnimationFrame(watch);
      };
      watch();
    });
    const look = () => page.evaluate(() => Number(getComputedStyle(document.querySelector('#scene') as Element).opacity));
    expect(await look()).toBe(1);
    await page.getByRole('switch').click();
    await expect.poll(look, { intervals: [20] }).toBeLessThan(0.7);
    const [before, after] = await page.evaluate(() => {
      const back = () => Number(/\d+/.exec(getComputedStyle(document.documentElement).backgroundColor)?.[0]);
      const first = back();
      document.querySelector('button')?.click();
      return [first, back()] as const;
    });
    expect(Math.abs(after - before)).toBeLessThan(5);
    await expectSettled(page, false, true);
    await expect.poll(look).toBe(1);
    await page.getByRole('switch').click();
    await expectSettled(page, true, true);
    const seen = await page.evaluate(() => (window as unknown as { __seen: number[] }).__seen);
    expect(seen.length).toBeGreaterThan(5);
    expect(seen.every((s) => s === 0 || s === 1)).toBe(true);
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
    const [a, b] = [await at(page, checked ? 1 : 0), await at(page, checked ? 0 : 1)];
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps });
    await page.mouse.up();
    checked = !checked;
    await expectSettled(page, checked);
  }
});

test('el hueco y la perilla dibujados están donde dice el botón', async ({ page }) => {
  for (const [width, height] of [[1440, 900], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await open(page, '&quality=low&progress=0');
    const frame = await readFrame(page);
    const box = await page.getByRole('switch').boundingBox();
    if (!box) throw new Error('Sin botón');
    // El borde es donde más cambia el brillo en pocos píxeles.
    const edge = (at: (o: number, k: number) => number): number => {
      const line = (o: number) => mean(Array.from({ length: 21 }, (_, k) => at(o, k - 10)));
      const change = Array.from({ length: 25 }, (_, i) => Math.abs(line(i - 11) - line(i - 13)));
      expect(Math.max(...change)).toBeGreaterThan(4);
      return change.indexOf(Math.max(...change)) - 12;
    };
    const sum = (x: number, y: number) => gray(frame.at(Math.round(x), Math.round(y)));
    const middle = box.y + box.height / 2;
    expect(Math.abs(edge((o, k) => sum(box.x + box.width + o, middle + k / 2)))).toBeLessThanOrEqual(2);
    expect(Math.abs(edge((o, k) => sum(width / 2 + 30 + k, box.y + o)))).toBeLessThanOrEqual(2);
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
  await page.mouse.move(c.x + 30, c.y, { steps: 4 });
  const held = (await state(page)).progress;
  await send('pointerdown', { pointerId: 77, isPrimary: false, button: 0, clientX: c.x });
  await send('pointermove', { pointerId: 77, isPrimary: false, clientX: c.x + 300 });
  expect((await state(page)).progress).toBe(held);
  await advance(page, 1);
  await page.mouse.up();
  await expectSettled(page, false);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x + 3, c.y + 2);
  await page.mouse.up();
  await expectSettled(page, true);
});

test('un gesto cortado por el sistema vuelve a donde estaba, y un clic sin puntero sigue sirviendo', async ({ page }) => {
  await open(page);
  await drag(page, 0, 0.8, false);
  expect((await state(page)).dragging).toBe(true);
  await page.getByRole('switch').evaluate((b: HTMLElement) => {
    // El puntero real del ratón es el 1 en Chromium.
    b.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1, bubbles: true }));
  });
  expect(await state(page)).toMatchObject({ dragging: false, checked: false });
  // Lo que hace un lector de pantalla: un clic sin gesto previo.
  await page.getByRole('switch').evaluate((b: HTMLElement) => { b.click(); });
  await expectSettled(page, true);
  await page.mouse.up();
  await expectSettled(page, true);
});
