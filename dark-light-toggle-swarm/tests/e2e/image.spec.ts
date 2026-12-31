import { moonPoint } from '../../src/core/swarm';
import { count, deviation, gray, layout, lens, mean, open } from './api';
import { expect, test } from './fixtures';
import { readFrame } from './pixels';

test.use({ viewport: { width: 1440, height: 900 } });
const PINNED = '&quality=high&progress=';

test('luna: los mares y Tycho están donde corresponde', async ({ page }) => {
  await open(page, `${PINNED}0`);
  const view = lens(await readFrame(page), await layout(page), 0);
  const light = (latitude: number, longitude: number, r: number): number => {
    const p = moonPoint(latitude, longitude);
    return mean(view.disc(p.x, p.y, r).map(gray));
  };
  // Mares, comparados con las tierras altas del sur, a la misma distancia del borde de la sombra.
  const highlands = mean([light(-30, 15, 0.07), light(-25, 25, 0.07), light(-40, 20, 0.07)]);
  for (const [name, latitude, longitude] of [['Serenidad', 28, 18], ['Tranquilidad', 8, 31], ['Crisis', 17, 59], ['Nubes', -21, -17], ['Fecundidad', -4, 51]] as const) {
    expect(light(latitude, longitude, 0.06), name).toBeLessThan(highlands * 0.78);
  }
  // Tycho es la zona más clara de su alrededor.
  const tycho = moonPoint(-43.3, -11.4);
  const spot = mean(view.disc(tycho.x, tycho.y, 0.06).map(gray));
  const ring = Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * 2 * Math.PI;
    return mean(view.disc(tycho.x + 0.2 * Math.cos(a), tycho.y + 0.2 * Math.sin(a), 0.05).map(gray));
  });
  // Sin reforzarla da 1,125; reforzada, 1,167.
  expect(spot).toBeGreaterThan(mean(ring) * 1.145);
});

test('luna: coincide con el mapa de NASA, y no con el mapa espejado ni dado vuelta', async ({ page }) => {
  await open(page, `${PINNED}0`);
  const view = lens(await readFrame(page), await layout(page), 0);
  const map = await page.evaluate(async () => {
    const url = performance.getEntriesByType('resource').find((r) => r.name.includes('moon-color'))?.name ?? '';
    const bitmap = await createImageBitmap(await (await fetch(url)).blob());
    const ctx = new OffscreenCanvas(180, 90).getContext('2d');
    if (!ctx) throw new Error('Sin contexto 2D');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, 180, 90);
    return [...ctx.getImageData(0, 0, 180, 90).data];
  });
  const match = (flipX: number, flipY: number): number => {
    const [a, b]: [number[], number[]] = [[], []];
    for (let latitude = -60; latitude <= 60; latitude += 6) for (let longitude = -20; longitude <= 60; longitude += 6) {
      const p = moonPoint(latitude, longitude);
      a.push(mean(view.disc(p.x, p.y, 0.05).map(gray)));
      const i = (Math.floor(90 - latitude * flipY) >> 1) * 180 + (Math.floor(180 + longitude * flipX) >> 1);
      b.push(gray(map.slice(i * 4, i * 4 + 3)));
    }
    const [ma, mb] = [mean(a), mean(b)];
    return mean(a.map((v, i) => (v - ma) * ((b[i] ?? 0) - mb))) / (deviation(a) * deviation(b));
  };
  const right = match(1, 1);
  expect(right).toBeGreaterThan(0.7);
  for (const wrong of [match(-1, 1), match(1, -1), match(-1, -1)]) expect(wrong).toBeLessThan(right - 0.35);
});

test('sol: textura en todo el disco y nada de blanco puro', async ({ page }) => {
  await open(page, `${PINNED}1`);
  const view = lens(await readFrame(page), await layout(page), 1);
  const disc = view.disc(0, 0, 0.99);
  expect(disc.filter((c) => Math.min(...c) >= 250).length).toBe(0);
  // Tampoco cerca del blanco: el canal azul nunca acompaña al rojo.
  expect(disc.filter((c) => Math.min(...c) >= 215).length / disc.length).toBeLessThan(0.002);
  let [zones, weakest] = [0, Infinity];
  for (let y = -0.8; y <= 0.81; y += 0.2) for (let x = -0.8; x <= 0.81; x += 0.2) {
    if (Math.hypot(x, y) > 0.86) continue;
    zones++;
    weakest = Math.min(weakest, deviation(view.disc(x, y, 0.1).map(gray)));
  }
  expect(zones).toBeGreaterThan(50);
  // Textura fina: los granos ya no se cuentan en reposo, pero ninguna zona queda lisa.
  expect(weakest).toBeGreaterThan(5);
  // Estructura grande, no solo ruido de granos: hay regiones activas y filamentos.
  const large = [];
  for (let y = -0.75; y <= 0.76; y += 0.15) for (let x = -0.75; x <= 0.76; x += 0.15) if (Math.hypot(x, y) < 0.85) large.push(mean(view.disc(x, y, 0.08).map(gray)));
  expect(Math.max(...large) / Math.min(...large)).toBeGreaterThan(1.8);
});

test('sin HDR: el lienzo no pide brillo por encima del blanco', async ({ page }, info) => {
  test.info().annotations.push({ type: 'motor', description: info.project.name });
  await open(page, `${PINNED}1`);
  const mode = await page.evaluate(() => {
    const context = document.querySelector<HTMLCanvasElement>('#scene')?.getContext('webgpu') as unknown as { getConfiguration?: () => { format: string; toneMapping?: { mode: string } } } | null;
    const c = context?.getConfiguration?.();
    return c ? `${c.format} ${c.toneMapping?.mode ?? 'standard'}` : 'webgl2';
  });
  expect(mode).toMatch(info.project.name === 'webgpu' ? /^(bgra|rgba)8unorm standard$/ : /^webgl2$/);
});

for (const progress of [0.35, 0.5, 0.65]) {
  test(`de cerca, en viaje (${progress}): se cuentan los granos y se ve agua entre ellos`, async ({ page }) => {
    await open(page, `${PINNED}${progress}`);
    const l = await layout(page);
    await open(page, `${PINNED}${progress}&zoom=8&x=${l.travel * (progress - 0.5) - 20}&y=20`);
    const frame = await readFrame(page);
    // Un grano es un punto más claro que todo lo que lo rodea a un grano de distancia.
    const spacing = Math.sqrt(Math.PI / ((await count(page)) * 0.76)) * l.bodyRadius * 8;
    const reach = Math.round(spacing * 0.85);
    let peaks = 0;
    const [x0, y0, side] = [500, 230, 440];
    for (let y = y0; y < y0 + side; y++) for (let x = x0; x < x0 + side; x++) {
      const v = gray(frame.at(x, y));
      let top = true;
      for (let k = 0; k < 12 && top; k++) {
        const a = (k / 12) * 2 * Math.PI;
        top = v > gray(frame.at(Math.round(x + reach * Math.cos(a)), Math.round(y + reach * Math.sin(a)))) + 6;
      }
      if (top) {
        peaks++;
        x += reach;
      }
    }
    // En reposo, el sol da 0,25 con la misma cuenta.
    expect(peaks / (side ** 2 / spacing ** 2)).toBeGreaterThan(0.45);
  });
}

for (const [name, progress, rough] of [['luna', 0, 0.012], ['sol', 1, 0.006]] as const) {
  test(`en reposo, ${name}: cuerpo macizo, con borde limpio y volumen de esfera`, async ({ page }) => {
    await open(page, `${PINNED}${progress}`);
    const l = await layout(page);
    const view = lens(await readFrame(page), l, progress);
    if (progress) expect(view.disc(0, 0, 0.95).filter((c) => (c[0] ?? 0) - (c[2] ?? 0) < 50).length, 'huecos').toBe(0);
    const ring = (r: number) => mean(Array.from({ length: 180 }, (_, k) => gray(view.at(r * Math.cos(k / 28.65), r * Math.sin(k / 28.65)))));
    expect(ring(0.94)).toBeLessThan(mean(view.disc(0, 0, 0.6).map(gray)) * 0.93);

    await open(page, `${PINNED}${progress}&zoom=4&x=${l.travel * (progress - 0.5)}`);
    const frame = await readFrame(page);
    const radius = l.bodyRadius * 4;
    /** Dónde termina el astro en cada dirección, en radios, donde el contraste alcanza para saberlo. */
    const edges = (channel: number): number[] => Array.from({ length: 120 }, (_, k) => {
      const a = (k / 120) * 2 * Math.PI;
      const line: number[] = [];
      for (let r = radius * 0.9; r < radius * 1.08; r++) line.push(frame.at(Math.round(720 + r * Math.cos(a)), Math.round(450 - r * Math.sin(a)))[channel] ?? 0);
      const [inner, outer] = [mean(line.slice(0, 20)), mean(line.slice(-20))];
      if (Math.abs(inner - outer) < 30) return 0;
      let i = line.length - 1;
      while (i > 0 && ((line[i] ?? 0) - (inner + outer) / 2) * (inner - outer) < 0) i--;
      return 0.9 + i / radius;
    }).filter(Boolean);
    const green = edges(1);
    expect(green.length).toBeGreaterThan(90);
    expect(deviation(green), 'irregularidad del borde').toBeLessThan(rough);
    // El agua lo muestra un poco más chico: la lente dobla más cuanto más lejos del centro.
    expect(mean(green)).toBeGreaterThan(0.955);
    expect(mean(green)).toBeLessThan(0.99);
    // Y a cada color lo dobla distinto: el azul termina antes que el rojo.
    if (!progress) expect(mean(edges(0)) - mean(edges(2))).toBeGreaterThan(0.0015);
  });
}

test('sobre fondo claro las partículas cubren y se distinguen', async ({ page }) => {
  for (const progress of [0.5, 0.8, 1]) {
    await open(page, `${PINNED}${progress}`);
    const view = lens(await readFrame(page), await layout(page), progress);
    // Vidrio sin partículas, del lado contrario a la tira.
    const angle = (progress - 0.5) * Math.PI + Math.PI;
    const glass = view.at(1.3 * Math.cos(angle), 1.3 * Math.sin(angle));
    expect(gray(glass)).toBeGreaterThan(140);
    const far = view.disc(0, 0, 1).filter((c) => Math.hypot(...c.map((v, i) => v - (glass[i] ?? 0))) > 60).length / view.disc(0, 0, 1).length;
    expect(far, `avance ${progress}`).toBeGreaterThan(progress === 1 ? 0.95 : 0.5);
    const darker = mean(view.disc(0, 0, 1).map(gray));
    expect(darker).toBeLessThan(gray(glass) - 25);
  }
});

/** Color de la tira: qué tan saturado es, y su tono en grados. */
function hue([r = 0, g = 0, b = 0]: number[]): { chroma: number; degrees: number } {
  return { chroma: Math.max(r, g, b) - Math.min(r, g, b), degrees: (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI };
}

test('la tira da la vuelta por fuera del vidrio: de abajo azul a arriba ámbar, siempre visible', async ({ page }) => {
  const seen: { angle: number; chroma: number; degrees: number }[] = [];
  for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
    await open(page, `${PINNED}${progress}`);
    const l = await layout(page);
    const view = lens(await readFrame(page), l, progress);
    // Un poco por fuera del filamento, donde está el color. En cada ángulo se compara con el lado de enfrente.
    const ring = (l.knobRadius + l.grooveHeight * 0.05) / l.bodyRadius;
    const at = (a: number, r = ring) => view.at(r * Math.cos(a), r * Math.sin(a));
    const step = Math.PI / 36;
    let [x, y] = [0, 0];
    for (let k = 0; k < 72; k++) {
      const c = hue(at(k * step)).chroma ** 2;
      x += c * Math.cos(k * step);
      y += c * Math.sin(k * step);
    }
    const angle = Math.atan2(y, x);
    const [near, far] = [at(angle), at(angle + Math.PI)];
    expect(Math.hypot(...near.map((v, i) => v - (far[i] ?? 0))), `contraste en ${progress}`).toBeGreaterThan(45);
    seen.push({ angle: (angle * 180) / Math.PI, ...hue(near) });
    // Tiñe la página, fuera del hueco.
    if (progress === 0 || progress === 1) {
      const sign = progress ? 1 : -1;
      const out = (l.grooveHeight / 2 + 14) / l.bodyRadius;
      const other = view.at(progress ? -5 : 5, sign * out);
      expect(Math.hypot(...view.at(0, sign * out).map((v, i) => v - (other[i] ?? 0)))).toBeGreaterThan(40);
    }
  }
  [-90, -45, 0, 45, 90].forEach((wanted, i) => { expect(Math.abs((seen[i]?.angle ?? 0) - wanted)).toBeLessThan(12); });
  expect(Math.abs(seen[0]?.degrees ?? 0)).toBeGreaterThan(100);
  expect(seen[4]?.degrees).toBeGreaterThan(20);
  expect(seen[4]?.degrees).toBeLessThan(50);
  // Igual de presente en los dos fondos.
  const [night, day] = [seen[0]?.chroma ?? 0, seen[4]?.chroma ?? 0];
  expect(Math.max(night, day) / Math.min(night, day)).toBeLessThan(2.2);
});

test('la misma posición da siempre la misma imagen', async ({ page }) => {
  await open(page, '&quality=medium&progress=0.37');
  const first = (await readFrame(page)).data;
  await open(page, '&quality=medium&progress=0.37');
  expect((await readFrame(page)).data.equals(first)).toBe(true);
});
