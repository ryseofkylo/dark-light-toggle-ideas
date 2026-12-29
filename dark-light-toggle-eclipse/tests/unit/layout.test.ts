import { expect, test } from 'vitest';
import { computeLayout, moonX, rollAngle } from '../../src/core/layout';

const sizes: [number, number][] = [[1920, 1080], [390, 844], [844, 390], [3440, 1440], [320, 480], [1, 1]];

test.each(sizes)('en %i×%i el hueco entra en pantalla y las bolas entran en el hueco', (w, h) => {
  const l = computeLayout(w, h);
  expect(l.button.left).toBeGreaterThanOrEqual(0);
  expect(l.button.top).toBeGreaterThanOrEqual(0);
  expect(l.button.left + l.button.width).toBeLessThanOrEqual(w + 1e-9);
  expect(l.button.top + l.button.height).toBeLessThanOrEqual(h + 1e-9);
  expect(l.moonRadius).toBeLessThan(l.grooveRadius);
  expect(moonX(l, 1)).toBeCloseTo(l.sunX, 12);
  expect(moonX(l, 0)).toBeCloseTo(-l.sunX, 12);
});

test('la luna rueda sin patinar', () => {
  const l = computeLayout(1920, 1080);
  expect(rollAngle(l, 1) * l.moonRadius).toBeCloseTo(l.travel, 12);
});
