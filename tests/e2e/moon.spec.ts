import type { Page } from '@playwright/test';
import type { Layout } from '../../src/core/layout';
import { rollAngle } from '../../src/core/layout';
import { expect, test } from './fixtures';
import { readFrame } from './pixels';

const DEG = Math.PI / 180;

/** Brillo medio de una zona de la Luna, por su latitud y longitud selenográficas. */
async function reader(page: Page, progress: number) {
  await page.setViewportSize({ width: 960, height: 540 });
  await page.goto(`/?test=1&quality=low&progress=${progress}&burst=0`);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  const l = await page.evaluate(() => (window as unknown as { __eclipse: { layout(): Layout } }).__eclipse.layout());
  const frame = await readFrame(page);
  const half = frame.height / 2;
  return (latitude: number, longitude: number): number => {
    // Con el sur arriba, el este lunar queda a la izquierda. Al rodar, todo avanza hacia la derecha.
    const a = longitude * DEG - rollAngle(l, progress);
    const x = -Math.cos(latitude * DEG) * Math.sin(a);
    const y = -Math.sin(latitude * DEG);
    const cx = Math.round(half * (l.aspect - l.sunX + l.travel * progress + x * l.moonRadius));
    const cy = Math.round(half * (1 - y * l.moonRadius));
    let sum = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) sum += frame.at(cx + i, cy + j).reduce((p, q) => p + q);
    return sum / 25;
  };
}

test('los mares y el cráter Tycho están en su lugar, con el sur arriba', async ({ page }) => {
  const at = await reader(page, 0);
  const tycho = at(-43, -11);
  for (const [name, lat, lon] of [['Serenidad', 28, 18], ['Tranquilidad', 8, 31], ['Crisis', 17, 59], ['Humores', -24, -39]] as const) {
    expect(tycho - at(lat, lon), name).toBeGreaterThan(120);
  }
  // Tierras altas junto al mar de la Tranquilidad y al de las Crisis.
  expect(at(-20, 20) - at(8, 31)).toBeGreaterThan(60);
  expect(at(5, 58) - at(17, 59)).toBeGreaterThan(40);
});

test('la luna rueda: los mismos mares avanzan con ella', async ({ page }) => {
  const at = await reader(page, 0.2);
  expect(at(5, 58) - at(17, 59)).toBeGreaterThan(40);
  expect(at(-43, -11) - at(8, 31)).toBeGreaterThan(120);
});
