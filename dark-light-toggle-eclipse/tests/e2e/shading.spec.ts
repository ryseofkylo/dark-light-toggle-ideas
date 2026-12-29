import type { Page } from '@playwright/test';
import type { Layout } from '../../src/core/layout';
import { moonX } from '../../src/core/layout';
import { expect, test } from './fixtures';
import { readFrame } from './pixels';

/** Lee colores en radios de la luna, medidos desde el centro de la luna o del sol. */
async function open(page: Page, progress: number, burst: number, seconds = 0, quality = 'low') {
  await page.setViewportSize({ width: 800, height: 450 });
  await page.goto(`/?test=1&quality=${quality}&seconds=${seconds}&date=2026-12-29&time=22:00&progress=${progress}&burst=${burst}`);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(page.locator('html')).toHaveAttribute('data-sky', /./);
  const l = await page.evaluate(() => (window as unknown as { __eclipse: { layout(): Layout } }).__eclipse.layout());
  const frame = await readFrame(page);
  const color = (center: number, x: number, y: number, reach = 2): [number, number, number] => {
    const cx = Math.round((center + x * l.moonRadius + l.aspect) * (frame.height / 2));
    const cy = Math.round((1 - y * l.moonRadius) * (frame.height / 2));
    const sum: [number, number, number] = [0, 0, 0];
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
      frame.at(cx + i, cy + j).forEach((v, k) => { sum[k as 0] += v / (2 * reach + 1) ** 2; });
    }
    return sum;
  };
  const light = (c: number[]): number => c.reduce((a, b) => a + b);
  return {
    frame,
    moon: (x: number, y: number) => color(moonX(l, progress), x, y),
    sun: (x: number, y: number) => color(l.sunX, x, y),
    pixel: (x: number, y: number) => color(l.sunX, x, y, 0),
    moonLight: (x: number, y: number, reach?: number) => light(color(moonX(l, progress), x, y, reach)),
    sunLight: (x: number, y: number, reach?: number) => light(color(l.sunX, x, y, reach)),
  };
}

/** Cambia el relieve por una pendiente pareja: 1 sube hacia el este lunar, -1 baja. */
async function slopeEverywhere(page: Page, east: number): Promise<void> {
  const data = await page.evaluate((value) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 4;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Sin contexto 2D');
    context.fillStyle = `rgb(${128 + value * 50}, 128, 117)`;
    context.fillRect(0, 0, 4, 4);
    return canvas.toDataURL('image/png').split(',')[1] ?? '';
  }, east);
  await page.unroute(/moon-relief/);
  await page.route(/moon-relief/, (route) => route.fulfill({ contentType: 'image/png', body: Buffer.from(data, 'base64') }));
}

test('el sol ilumina el lado de la luna que lo mira, y la sombra cae del otro', async ({ page }) => {
  const at = await open(page, 0, 0);
  expect(at.moonLight(0.93, 0) - at.moonLight(-0.93, 0)).toBeGreaterThan(200);
  expect(at.moonLight(0.5, -1.35) - at.moonLight(-0.5, -1.35)).toBeGreaterThan(15);
  // Sin la luna encima, ese mismo lugar está más claro.
  const away = await open(page, 0.4, 0);
  expect(away.sunLight(-2.62 - 0.3, -1.35)).toBeGreaterThan(at.sunLight(-2.62 - 0.3, -1.35) - 5);
});

test('el relieve se ilumina del lado correcto: una ladera que mira al sol brilla más', async ({ page }) => {
  await page.goto('/?test=1&quality=low');
  // Con el sur arriba, el este lunar queda a la izquierda: lo que sube hacia el este mira hacia el sol.
  await slopeEverywhere(page, 1);
  const toSun = (await open(page, 0, 0)).moonLight(0.55, 0, 6);
  await slopeEverywhere(page, -1);
  const away = (await open(page, 0, 0)).moonLight(0.55, 0, 6);
  expect(toSun - away).toBeGreaterThan(60);
});

test('la corona rodea la luna y se apaga hacia afuera', async ({ page }) => {
  const at = await open(page, 1, 0);
  for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
    expect(at.sunLight(x * 1.03, y * 1.03, 1)).toBeGreaterThan(350);
    expect(at.sunLight(x * 1.03, y * 1.03, 1)).toBeGreaterThan(at.sunLight(x * 1.3, y * 1.3, 1) * 1.5);
  }
  expect(at.sunLight(0, 0)).toBeLessThan(60);
  // Filamentos: a la misma distancia, el brillo cambia con el ángulo.
  const ring = Array.from({ length: 120 }, (_, i) => at.sunLight(1.4 * Math.cos(i * Math.PI / 60), 1.4 * Math.sin(i * Math.PI / 60), 0));
  expect(Math.max(...ring) / Math.min(...ring)).toBeGreaterThan(1.5);
  // Antes de que el sol quede casi tapado no hay corona.
  const before = await open(page, 0.6, 0);
  expect(before.sunLight(0, 1.3)).toBeLessThan(before.sunLight(0, 1.6) + 60);
});

test('la luz se cuela por los valles de la luna, y con terreno liso no', async ({ page }) => {
  const limb = async () => {
    const at = await open(page, 0.95, 0);
    return Array.from({ length: 360 }, (_, i) => {
      const a = (100 - i / 6) * Math.PI / 180;
      return at.moonLight(0.99 * Math.cos(a), 0.99 * Math.sin(a), 0);
    });
  };
  const real = await limb();
  await slopeEverywhere(page, 0);
  const flat = await limb();
  expect(Math.max(...real.map((v, i) => v - (flat[i] ?? 0)))).toBeGreaterThan(80);
});

test('la superficie del sol se mueve, y despacio', async ({ page }) => {
  const read = async (seconds: number) => {
    const { frame } = await open(page, 0, 0, seconds);
    return frame.data;
  };
  const [a, soon, later] = [await read(1), await read(1.05), await read(6)];
  const change = (b: Buffer) => a.reduce((sum, v, i) => sum + Math.abs(v - (b[i] ?? 0)), 0);
  expect(change(later)).toBeGreaterThan(20_000);
  expect(change(soon)).toBeLessThan(change(later) / 4);
});

test('al volver, el sol asoma naranja, tiñe la luna, y después se aclara', async ({ page }) => {
  const [r, g, b] = await open(page, 0, 0.9).then((at) => {
    const [mr, , mb] = at.moon(0.93, 0);
    expect(mr / mb).toBeGreaterThan(1.7);
    return at.sun(0, 0);
  });
  expect(r).toBeGreaterThan(150);
  expect(g).toBeLessThan(r * 0.65);
  expect(b).toBeLessThan(r * 0.4);
  const [, dayGreen] = (await open(page, 0, 0)).sun(0, 0);
  expect(dayGreen).toBeGreaterThan(230);
});

test('el sol rojo es difuso: tiene manchas, pero sin saltos entre puntos vecinos', async ({ page }) => {
  const at = await open(page, 0, 1);
  const spots: number[] = [];
  let roughest = 0;
  for (let y = -0.6; y <= 0.6; y += 0.05) for (let x = -0.6; x <= 0.6; x += 0.05) {
    const here = at.sunLight(x, y, 1);
    spots.push(here);
    roughest = Math.max(roughest, Math.abs(here - at.sunLight(x + 0.05, y, 1)), Math.abs(here - at.sunLight(x, y + 0.05, 1)));
  }
  expect(Math.max(...spots) - Math.min(...spots)).toBeGreaterThan(50);
  expect(roughest).toBeLessThan(80);
});

test('las estrellas no se dibujan sobre el sol', async ({ page }) => {
  const at = await open(page, 0, 1);
  let bluest = 0;
  for (let y = -0.8; y <= 0.8; y += 0.01) for (let x = -0.8; x <= 0.8; x += 0.01) {
    if (Math.hypot(x, y) < 0.8) bluest = Math.max(bluest, at.pixel(x, y)[2]);
  }
  // La brasa casi no tiene azul; una estrella sí.
  expect(bluest).toBeLessThan(110);
});

test('las chispas pasan por dorado, rosa y violeta, en ese orden', async ({ page }) => {
  const count = async (burst: number) => {
    const { frame } = await open(page, 1, burst);
    const seen = { gold: 0, pink: 0, violet: 0 };
    for (let i = 0; i < frame.data.length; i += 4) {
      const [r = 0, g = 0, b = 0] = frame.data.subarray(i, i + 3);
      if (Math.max(r, g, b) - Math.min(r, g, b) < 45) continue;
      if (b > r) seen.violet++;
      else if (g > b) seen.gold++;
      else seen.pink++;
    }
    return seen;
  };
  const [early, middle, late] = [await count(0.15), await count(0.5), await count(0.7)];
  expect(early.gold).toBeGreaterThan(10 * (early.pink + early.violet));
  expect(middle.pink).toBeGreaterThan(middle.gold + middle.violet);
  expect(late.violet).toBeGreaterThan(late.gold + late.pink);
});

test('las chispas iluminan la cerámica a su alrededor', async ({ page }) => {
  // Lejos de la corona, y con la mediana de la zona, que ignora los trazos sueltos.
  const ceramic = async (burst: number) => {
    const at = await open(page, 1, burst);
    const zone: number[] = [];
    for (let x = -3; x < -2.4; x += 0.02) for (let y = -0.4; y < 0.4; y += 0.02) zone.push(at.pixel(x, y)[0]);
    return zone.sort((a, b) => a - b)[zone.length >> 1] ?? 0;
  };
  expect(await ceramic(0.12)).toBeGreaterThan(await ceramic(0) + 8);
});

test('al volver, el sol no se quema: conserva su disco amarillo', async ({ page }) => {
  // Con calidad alta, que es donde se acumulan las chispas.
  for (const burst of [0.1, 0.15, 0.22, 0.28]) {
    const at = await open(page, 0, burst, 0, 'high');
    let [burnt, all] = [0, 0];
    for (let x = -0.8; x <= 0.8; x += 0.02) for (let y = -0.8; y <= 0.8; y += 0.02) {
      if (Math.hypot(x, y) > 0.8) continue;
      all++;
      if (at.pixel(x, y)[2] >= 250) burnt++;
    }
    expect(burnt / all, `burst ${burst}`).toBeLessThan(0.04);
  }
});

test('al volver, las chispas se distinguen sobre el fondo ya claro', async ({ page }) => {
  const at = await open(page, 0, 0.25, 0, 'medium');
  let [background, vivid] = [0, 0];
  // A la derecha del sol, donde no hay ni luna ni hueco.
  for (let x = 1.4; x <= 2.2; x += 0.01) for (let y = -1.8; y <= 1.8; y += 0.01) {
    const [r, g, b] = at.pixel(x, y);
    if (Math.min(r, g, b) > 190) background++;
    else if (Math.max(r, g, b) - Math.min(r, g, b) > 70) vivid++;
  }
  expect(background).toBeGreaterThan(5000);
  expect(vivid).toBeGreaterThan(500);
});
