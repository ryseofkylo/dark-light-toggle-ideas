import { expect, test } from 'vitest';
import { computeLayout, knobX, particleCount } from '../../src/core/layout';
import { parseParams } from '../../src/core/params';
import { FARTHEST } from '../../src/core/toggle';

test.each([[1440, 900], [390, 844], [844, 390], [320, 568], [2560, 1080], [240, 240]])('en %i×%i todo entra', (w, h) => {
  const l = computeLayout(w, h);
  expect(l.button.left).toBeGreaterThan(8);
  expect(l.button.top).toBeGreaterThan(8);
  expect(l.knobRadius * 2).toBeLessThan(l.grooveHeight);
  // En los extremos la perilla queda concéntrica con la punta redonda del hueco.
  expect(knobX(l, 1) + l.grooveHeight / 2).toBeCloseTo(l.button.width / 2, 6);
  expect(knobX(l, 0)).toBeCloseTo(-knobX(l, 1), 6);
  expect(l.bodyRadius).toBeLessThan(l.knobRadius * 0.8);
});

test('40.000 partículas en escritorio y cerca de 15.500 en un celular', () => {
  expect(particleCount(computeLayout(1440, 900).bodyRadius, 'high')).toBe(40_000);
  expect(particleCount(computeLayout(390, 844).bodyRadius, 'medium')).toBe(15_500);
  expect(particleCount(computeLayout(1440, 900).bodyRadius, 'low')).toBeLessThan(13_000);
  expect(particleCount(1, 'low')).toBeGreaterThan(1000);
});

test('los valores fijos solo se aceptan en modo de prueba', () => {
  const read = (query: string) => parseParams(new URLSearchParams(query));
  expect(read('progress=0.5&quality=low&backend=webgl&zoom=4')).toMatchObject({ test: false, progress: null, quality: null, forceWebGL: false, zoom: 1 });
  expect(read('test=1&progress=0.5&quality=low&backend=webgl&zoom=4')).toMatchObject({ test: true, progress: 0.5, quality: 'low', forceWebGL: true, zoom: 4 });
  expect(read('test=1&progress=nada&quality=mala')).toMatchObject({ progress: null, quality: null });
  // Más allá de los extremos solo se llega hasta la gota apretada a fondo.
  expect(read('test=1&progress=7').progress).toBe(1 + FARTHEST);
  expect(read('test=1&progress=-7').progress).toBe(-FARTHEST);
  expect(read('stats=1').stats).toBe(true);
});
