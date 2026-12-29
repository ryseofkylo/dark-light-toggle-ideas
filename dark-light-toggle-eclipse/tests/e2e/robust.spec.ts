import type { Page } from '@playwright/test';
import type { Layout } from '../../src/core/layout';
import type { ToggleState } from '../../src/core/toggle';
import { expect, test } from './fixtures';
import { readFrame } from './pixels';

interface Memory { geometries: number; textures: number; programs: number; total: number }
interface Api {
  __eclipse: {
    layout(): Layout; state(): ToggleState & { settled: boolean }; frames(): number; advance(s: number): void; memory(): Memory | undefined; lose(): void; hdr(): boolean;
    sound(): { context: AudioContext; node: AudioNode } | null;
  };
}

async function open(page: Page, query = ''): Promise<void> {
  await page.goto(`/?test=1&quality=low${query}`);
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(page.locator('html')).toHaveAttribute('data-sky', /./);
}

/** Suma RGB en el centro del sol. */
async function sunLight(page: Page): Promise<number> {
  const l = await page.evaluate(() => (window as unknown as Api).__eclipse.layout());
  const frame = await readFrame(page);
  const half = frame.height / 2;
  return frame.at(Math.round(frame.width / 2 + l.sunX * half), Math.round(half)).reduce((a, b) => a + b);
}

test('muchos ciclos, cada uno con otra noche, no acumulan nada en la placa', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 180 });
  await open(page);
  const cycles = (n: number) => page.evaluate(async (count) => {
    const { __eclipse: api } = window as unknown as Api;
    const button = document.querySelector('button');
    const now = Date.now.bind(Date);
    for (let i = 0; i < count; i++) {
      Date.now = () => now() + 864e5;
      for (let k = 0; k < 2; k++) {
        button?.click();
        for (let j = 0; j < 4; j++) {
          api.advance(0.8);
          const before = api.frames();
          while (api.frames() === before) await new Promise((r) => requestAnimationFrame(r));
        }
      }
    }
    const memory = api.memory();
    return memory && [memory.geometries, memory.textures, memory.programs, memory.total];
  }, n);
  const first = await cycles(1);
  expect(first).toHaveLength(4);
  expect(await cycles(8)).toEqual(first);
});

test.describe('pérdida de la placa de video', () => {
  test.use({ allowedConsole: { patterns: [/Context Lost/i, /CONTEXT_LOST/, /device/i, /^No se pudo iniciar el dibujo/] } });

  test('la escena se rearma sola y conserva el estado', async ({ page }) => {
    await open(page);
    await page.getByRole('switch').click();
    await page.evaluate(() => { (window as unknown as Api).__eclipse.advance(6); });
    for (let loss = 1; loss <= 2; loss++) {
      await page.evaluate(() => { (window as unknown as Api).__eclipse.lose(); });
      await expect(page.locator('html')).toHaveAttribute('data-losses', String(loss));
      await expect.poll(() => page.evaluate(() => (window as unknown as Api).__eclipse.memory()?.total ?? 0), { timeout: 20_000 }).toBeGreaterThan(0);
      expect(await sunLight(page)).toBeLessThan(60);
    }
    await page.getByRole('switch').click();
    await page.evaluate(() => { (window as unknown as Api).__eclipse.advance(6); });
    expect(await sunLight(page)).toBeGreaterThan(350);
    // Después de dos pérdidas se usa el camino más seguro.
    await expect(page.locator('html')).toHaveAttribute('data-backend', 'webgl2');
  });

  test('si se pierde una y otra vez, queda el interruptor simple', async ({ page }) => {
    test.slow();
    await open(page, '&backend=webgl');
    for (let loss = 1; loss <= 5; loss++) {
      await expect.poll(() => page.evaluate(() => (window as unknown as Api).__eclipse.memory()?.total ?? 0), { timeout: 20_000 }).toBeGreaterThan(0);
      await page.evaluate(() => { (window as unknown as Api).__eclipse.lose(); });
      await expect(page.locator('html')).toHaveAttribute('data-losses', String(loss));
    }
    await expect(page.locator('html')).toHaveAttribute('data-backend', 'none');
    await expect(page.locator('#scene')).toBeHidden();
    await page.getByRole('switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test('la explosión no compila nada nuevo: la placa ya tiene todo listo', async ({ page }) => {
  await open(page, '&seconds=0');
  const programs = () => page.evaluate(() => (window as unknown as Api).__eclipse.memory()?.programs);
  await page.evaluate(() => { (window as unknown as Api).__eclipse.advance(0.1); });
  await expect.poll(() => page.evaluate(() => (window as unknown as Api).__eclipse.frames())).toBeGreaterThan(2);
  const before = await programs();
  expect(before).toBeGreaterThan(4);
  await page.getByRole('switch').click();
  await page.evaluate(() => { (window as unknown as Api).__eclipse.advance(1.6); });
  const drawn = await page.evaluate(() => (window as unknown as Api).__eclipse.frames());
  await expect.poll(() => page.evaluate(() => (window as unknown as Api).__eclipse.frames())).toBeGreaterThan(drawn + 2);
  expect(await programs()).toBe(before);
});

test.describe('sin placa ni WebGL', () => {
  test.use({ allowedConsole: { patterns: [/^No se pudo iniciar el dibujo/] } });
test('el interruptor sigue andando', async ({ page }) => {
  await page.addInitScript(() => {
    if ('gpu' in navigator) Object.defineProperty(navigator, 'gpu', { value: undefined });
    HTMLCanvasElement.prototype.getContext = () => null;
    console.error = () => undefined;
  });
  await page.goto('/?test=1&quality=low');
  await expect(page.locator('html')).toHaveAttribute('data-backend', 'none', { timeout: 30_000 });
  await page.getByRole('switch').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
});

test.describe('mapas de la luna', () => {
  test.use({ allowedConsole: { patterns: [/^No se pudieron cargar los mapas/, /status of 404/] } });
  test('si faltan, la luna se ve lisa y todo lo demás funciona', async ({ page }) => {
    await page.route(/moon-.*\.(webp|avif)/, (route) => route.fulfill({ status: 404, body: '' }));
    const known = page.waitForEvent('console', (m) => m.text().startsWith('No se pudieron cargar los mapas'));
    await open(page);
    await known;
    expect(await sunLight(page)).toBeGreaterThan(600);
  });
});

test('mapas lentos: la escena no los espera para siempre y se completa al llegar', async ({ page }) => {
  let release: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/moon-.*\.(webp|avif)/, async (route) => { await wait; await route.continue(); });
  // Las imágenes pendientes también demoran el evento `load`: no hay que esperarlo.
  await page.goto('/?test=1&quality=low&progress=0&burst=0', { waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  const plain = (await readFrame(page)).data;
  release();
  await expect.poll(async () => (await readFrame(page)).data.equals(plain), { timeout: 15_000 }).toBe(false);
});

test('el sonido arranca apagado, suena con M durante el cambio y calla al terminar', async ({ page }) => {
  await open(page);
  await page.getByRole('switch').click();
  expect(await page.evaluate(() => (window as unknown as Api).__eclipse.sound())).toBeNull();
  await page.keyboard.press('m');
  await page.getByRole('switch').click();
  const listen = (ms: number) => page.evaluate(async (time) => {
    const out = (window as unknown as Api).__eclipse.sound();
    if (!out) throw new Error('Sin sonido');
    const ear = new AnalyserNode(out.context, { fftSize: 8192 });
    out.node.connect(ear);
    const wave = new Float32Array(ear.fftSize);
    let peak = 0;
    for (const end = performance.now() + time; performance.now() < end;) {
      await new Promise((r) => setTimeout(r, 40));
      ear.getFloatTimeDomainData(wave);
      for (const v of wave) peak = Math.max(peak, Math.abs(v));
    }
    out.node.disconnect(ear);
    return peak;
  }, ms);
  const loud = await listen(1500);
  expect(loud).toBeGreaterThan(0.01);
  expect(loud).toBeLessThan(1);
  await expect.poll(() => page.evaluate(() => (window as unknown as Api).__eclipse.state().settled), { timeout: 20_000 }).toBe(true);
  await page.waitForTimeout(600);
  expect(await listen(300)).toBeLessThan(0.001);
});

test('al ocultar la pestaña el sonido se corta', async ({ page }) => {
  await open(page);
  await page.keyboard.press('m');
  const hide = (hidden: boolean) => page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { value, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  const running = () => page.evaluate(() => (window as unknown as Api).__eclipse.sound()?.context.state);
  await expect.poll(running).toBe('running');
  await hide(true);
  await expect.poll(running).toBe('suspended');
  await hide(false);
  await expect.poll(running).toBe('running');
});

test('el medidor solo aparece si se lo pide', async ({ page }) => {
  await open(page);
  await expect(page.locator('#stats')).toHaveCount(0);
  await page.goto('/?stats=1');
  await expect(page.locator('#stats')).toContainText('cuadros/s', { timeout: 40_000 });
});

test('HDR forzado: solo WebGPU lo acepta, y la escena se dibuja igual', async ({ page }, info) => {
  await open(page, '&hdr=1&progress=0&burst=0');
  expect(await page.evaluate(() => (window as unknown as Api).__eclipse.hdr())).toBe(info.project.name === 'webgpu');
  expect(await sunLight(page)).toBeGreaterThan(700);
});

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [2560, 1080], [240, 240]] as const) {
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
