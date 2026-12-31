import { expect, test } from 'vitest';
import { govern, startGovernor } from '../../src/core/governor';
import type { Quality } from '../../src/core/params';

const run = (from: Quality, seconds: number, frames: number): Quality => {
  let g = startGovernor(from);
  for (let i = 0; i < frames; i++) g = govern(g, seconds);
  return g.quality;
};

test('a 60 cuadros por segundo la calidad no se toca', () => {
  expect(run('high', 1 / 60, 5000)).toBe('high');
});

test('si la placa no alcanza baja de a un nivel, y se detiene en el más bajo', () => {
  expect(run('high', 1 / 30, 89)).toBe('high');
  expect(run('high', 1 / 30, 90)).toBe('medium');
  expect(run('high', 1 / 30, 180)).toBe('low');
  expect(run('high', 1 / 30, 5000)).toBe('low');
});

test('un tirón aislado o una pestaña oculta no cuentan como placa lenta', () => {
  let g = startGovernor('high');
  for (let i = 0; i < 1000; i++) g = govern(g, i % 50 === 0 ? 30 : i % 45 === 0 ? 0.08 : 1 / 60);
  expect(g.quality).toBe('high');
});

test('si cada cuadro tarda más de un cuarto de segundo, también baja', () => {
  expect(run('high', 0.3, 3)).toBe('high');
  expect(run('high', 0.3, 4)).toBe('medium');
  expect(run('high', 0.3, 8)).toBe('low');
});
