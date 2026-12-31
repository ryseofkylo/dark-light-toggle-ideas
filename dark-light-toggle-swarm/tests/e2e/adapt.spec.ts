import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Página normal, sin modo de prueba, con un reloj de animación que va a la velocidad que se le pida. */
async function openNormal(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __step: number };
    w.__step = 16;
    let now = performance.now();
    const pending = new Set<FrameRequestCallback>();
    window.requestAnimationFrame = (callback) => { pending.add(callback); return 0; };
    setInterval(() => {
      now += w.__step;
      const due = [...pending];
      pending.clear();
      for (const callback of due) callback(now);
    }, 10);
  });
  await page.goto('/?stats=1');
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
}
const speed = (page: Page, step: number) => page.evaluate((s) => { (window as unknown as { __step: number }).__step = s; }, step);
const canvasWidth = (page: Page) => page.evaluate(() => (document.querySelector('#scene') as HTMLCanvasElement).width);

test.describe('calidad automática', () => {
  test.use({ viewport: { width: 200, height: 120 }, deviceScaleFactor: 2 });

  test('baja nivel por nivel, y lo que dice el medidor es lo que se dibuja', async ({ page }) => {
    test.slow();
    await openNormal(page);
    expect(await canvasWidth(page)).toBe(400);
    // Con la perilla agarrada nada se aplica, aunque pasen cientos de cuadros lentos.
    const box = await page.getByRole('switch').boundingBox();
    if (!box) throw new Error('Sin botón');
    await page.mouse.move(box.x + box.height / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.height / 2 + 15, box.y + box.height / 2, { steps: 3 });
    await speed(page, 33);
    await page.evaluate(() => new Promise<void>((resolve) => {
      let left = 250;
      const tick = () => { if (--left > 0) requestAnimationFrame(tick); else resolve(); };
      requestAnimationFrame(tick);
    }));
    expect(await canvasWidth(page)).toBe(400);
    await page.mouse.move(box.x + box.width - box.height / 2, box.y + box.height / 2, { steps: 3 });
    await page.mouse.up();
    // Se registra cada combinación de nivel y tamaño que aparece.
    const seen = new Set<string>();
    await expect.poll(async () => {
      const now = await page.evaluate(() => `${/calidad (\w+)/.exec(document.querySelector('#stats')?.textContent ?? '')?.[1]} ${/(\d+)×/.exec(document.querySelector('#stats')?.textContent ?? '')?.[1]}`);
      seen.add(now);
      return now;
    }, { timeout: 60_000, intervals: [50] }).toBe('low 200');
    expect([...seen].filter((s) => !s.includes('undefined'))).toEqual(['high 400', 'medium 300', 'low 200']);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('con cuadros larguísimos también baja', async ({ page }) => {
    await openNormal(page);
    await speed(page, 300);
    await expect(page.locator('#stats')).toContainText('calidad low', { timeout: 30_000 });
    expect(await canvasWidth(page)).toBe(200);
  });
});

test('el dibujo sigue el tamaño de la ventana', async ({ page }) => {
  await openNormal(page);
  await page.setViewportSize({ width: 500, height: 300 });
  await expect.poll(() => canvasWidth(page)).toBe(500);
});
