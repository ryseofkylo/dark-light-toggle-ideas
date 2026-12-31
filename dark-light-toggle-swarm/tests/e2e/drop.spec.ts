import type { Page } from '@playwright/test';
import { silhouette } from '../../src/core/drop';
import { knobX } from '../../src/core/layout';
import { FARTHEST, restingBend } from '../../src/core/toggle';
import { advance, gray, layout, lens, mean, open, state } from './api';
import { expect, test } from './fixtures';
import { readFrame } from './pixels';

const PINNED = '&quality=high&progress=';
const DEGREE = Math.PI / 180;

test.describe('aspecto', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  /** Lee colores por ángulo, en grados desde la tira, y por distancia al centro, de 0 a 1 en el borde de la gota. */
  const drop = async (page: Page, progress: number) => {
    await open(page, `${PINNED}${progress}`);
    const l = await layout(page);
    const view = lens(await readFrame(page), l, progress);
    const k = l.knobRadius / l.bodyRadius;
    const strip = (progress - 0.5) * Math.PI;
    const at = (degrees: number, e: number) => view.at(e * k * Math.cos(strip + degrees * DEGREE), e * k * Math.sin(strip + degrees * DEGREE));
    const light = (degrees: number, e: number) => mean([-4, -2, 0, 2, 4].map((d) => gray(at(degrees + d, e))));
    return { view, at, light };
  };

  test('la luz entra por el lado de la tira, donde se refleja, y se junta en el lado opuesto', async ({ page }) => {
    for (const progress of [0, 0.5, 1]) {
      const { at, light } = await drop(page, progress);
      let [best, angle, e] = [0, 0, 0];
      for (let r = 0.7; r < 0.93; r += 0.01) for (let d = -180; d < 180; d += 2) if (light(d, r) > best) [best, angle, e] = [light(d, r), d, r];
      expect(Math.abs(angle), `ángulo en ${progress}`).toBeLessThan(16);
      expect(e).toBeGreaterThan(0.8);
      expect(e).toBeLessThan(0.86);
      expect(best).toBeGreaterThan(225);
      // Es la tira y no un botón: chica, fina y con una punta más larga que la otra.
      const lit = Array.from({ length: 181 }, (_, i) => i - 90).filter((d) => gray(at(d, 0.833)) > 0.5 * (best + light(100, 0.833)));
      const [first, last] = [Math.min(...lit), Math.max(...lit)];
      expect(last - first).toBeGreaterThan(15);
      expect(last - first).toBeLessThan(75);
      expect(Math.abs(angle - (last + first) / 2)).toBeGreaterThan(4);
      expect(light(0, 0.9)).toBeLessThan(best - 50);
      expect(light(180, 0.98) - light(0, 0.95), `luz junta en ${progress}`).toBeGreaterThan(35);
    }
  });

  test('es transparente: entre el astro y el borde se ve el fondo del hueco', async ({ page }) => {
    const { view, at } = await drop(page, 0.5);
    const bottom = [0, 1, 2].map((c) => mean([-2.9, 2.9].map((x) => view.at(x, 0)[c] ?? 0)));
    for (const side of [80, 90, 100, -80, -90, -100]) at(side, 0.74).forEach((v, c) => { expect(Math.abs(v - (bottom[c] ?? 0))).toBeLessThan(32); });
  });

  test('de día no aparecen manchas rosadas en ningún lado del vidrio', async ({ page }) => {
    for (const progress of [1, 1 + FARTHEST]) {
      const { at } = await drop(page, progress);
      for (let e = 0.05; e < 0.9; e += 0.01) for (let d = 0; d < 360; d += 3) {
        const [r = 0, g = 0, b = 0] = at(d, e);
        // Rosa: el rojo manda y el azul le gana al verde.
        expect(r > g + 6 && b > g + 3, `${d}°, ${e}: ${r} ${g} ${b}`).toBe(false);
      }
    }
  });

  for (const progress of [-FARTHEST, 1 + FARTHEST]) {
    test(`apretada a fondo del lado ${progress > 0.5 ? 'derecho' : 'izquierdo'}, se dibuja la silueta aplastada`, async ({ page }) => {
      await open(page, `${PINNED}${progress}`);
      const [l, frame] = [await layout(page), await readFrame(page)];
      const x = knobX(l, progress);
      const shape = silhouette(l, x, restingBend(progress));
      const free = progress > 0.5 ? -1 : 1;
      const reach = shape.radius[free > 0 ? 0 : shape.radius.length / 2] ?? 0;
      // El contorno es donde más cambia el brillo. Se busca del lado libre: del otro está la pared.
      const line = (o: number) => mean(Array.from({ length: 15 }, (_, k) => gray(frame.at(Math.round(l.width / 2 + x + free * (reach + o)), Math.round(l.height / 2 + k - 7)))));
      const change = Array.from({ length: 61 }, (_, i) => Math.abs(line(i - 29) - line(i - 31)));
      expect(Math.abs(change.indexOf(Math.max(...change)) - 30)).toBeLessThanOrEqual(3);
      // Con la forma redonda estaría más de 30 píxeles más afuera.
      expect(2 * l.knobRadius - shape.width).toBeGreaterThan(30);
    });
  }
});

/** Punto del hueco en píxeles CSS. Más allá de 0 y 1 queda pasando la pared. */
async function place(page: Page, progress: number): Promise<{ x: number; y: number }> {
  const l = await layout(page);
  return { x: l.width / 2 + l.travel * (progress - 0.5), y: l.height / 2 };
}

for (const [side, way] of [[1, 1], [0, -1]] as const) {
  test(`empujar contra la pared ${side ? 'derecha' : 'izquierda'} con el mouse: se comprime, cede de a poco y al soltar vuelve`, async ({ page }) => {
    await open(page);
    if (side) {
      await page.getByRole('switch').press('ArrowRight');
      await advance(page, 4);
    }
    const start = await place(page, side);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    const seen: { past: number; two: number }[] = [];
    for (const push of [0.1, 0.2, 0.4, 0.7]) {
      const p = await place(page, side + way * push);
      await page.mouse.move(p.x, p.y, { steps: 4 });
      await advance(page, 0.3);
      const s = await state(page);
      expect(s).toMatchObject({ dragging: true, swarm: side });
      seen.push({ past: (s.progress - side) * way, two: s.two });
    }
    seen.forEach((s, i) => {
      if (!i) return;
      expect(s.past).toBeGreaterThan(seen[i - 1]?.past ?? 0);
      expect(s.two).toBeLessThan(seen[i - 1]?.two ?? 0);
    });
    expect(seen[3]?.past).toBeLessThan(FARTHEST);
    expect(seen[3]?.two).toBeLessThan(-0.18);
    // De un empujón y con la mano quieta: cede un poco más, y después la imagen no cambia ni en un píxel.
    await page.mouse.move(start.x, start.y);
    const far = await place(page, side + way * 0.7);
    await page.mouse.move(far.x, far.y);
    const first = await state(page);
    await advance(page, 6);
    expect(((await state(page)).progress - first.progress) * way).toBeGreaterThan(0.004);
    const still = (await readFrame(page)).data;
    await advance(page, 1.3);
    expect((await readFrame(page)).data.equals(still)).toBe(true);

    await page.mouse.up();
    await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', String(side === 1));
    const waves: number[] = [];
    for (let i = 0; i < 24; i++) {
      await advance(page, 0.05);
      waves.push((await state(page)).two);
    }
    expect(Math.max(...waves)).toBeGreaterThan(0.03);
    await advance(page, 4);
    expect(await state(page)).toMatchObject({ checked: side === 1, progress: side, swarm: side, two: 0, three: 0, four: 0, settled: true });
  });
}

test('soltar apretada en cualquier momento del rebote no cambia de lado, ni con clics intermedios', async ({ page }) => {
  await open(page);
  const [start, end] = [await place(page, 0), await place(page, -0.5)];
  for (const wait of [0, 0.02, 0.1, 0.5]) {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 3 });
    await advance(page, wait);
    await page.mouse.up();
    await advance(page, 0.1);
    expect((await state(page)).checked).toBe(false);
  }
  await advance(page, 4);
  await page.mouse.click(start.x, start.y);
  await advance(page, 4);
  expect(await state(page)).toMatchObject({ checked: true, progress: 1, settled: true });
});
