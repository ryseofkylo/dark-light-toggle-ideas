import { expect, test } from 'vitest';
import { createRandom } from '../../src/core/random';

test('la misma semilla da la misma secuencia y otra semilla da otra', () => {
  const take = (seed: number) => Array.from({ length: 50 }, createRandom(seed));
  expect(take(7)).toEqual(take(7));
  expect(take(7)).not.toEqual(take(8));
});

test('los valores quedan en [0, 1) y se reparten parejo', () => {
  const values = Array.from({ length: 20000 }, createRandom(1));
  expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  expect(values.reduce((a, b) => a + b) / values.length).toBeCloseTo(0.5, 1);
});
