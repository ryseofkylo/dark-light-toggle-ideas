import { expect, test } from 'vitest';
import { parseParams } from '../../src/core/params';

test('en modo de prueba se fijan todos los valores', () => {
  expect(parseParams('?test=1&date=2026-12-29&time=22:00&progress=0.5&burst=0&quality=low&backend=webgl')).toEqual({
    test: true, date: '2026-12-29', time: '22:00', progress: 0.5, burst: 0, quality: 'low', forceWebGL: true,
  });
});

test('sin test=1 se ignoran', () => {
  const p = parseParams('?date=2026-12-29&progress=0.5&quality=low&backend=webgl');
  expect(p).toEqual({ test: false, date: null, time: null, progress: null, burst: null, quality: null, forceWebGL: false });
});

test('los valores inválidos se descartan y los números se acotan', () => {
  const p = parseParams('?test=1&date=2026-02-30&time=25:00&progress=9&burst=x&quality=ultra');
  expect(p).toMatchObject({ date: null, time: null, progress: 1, burst: null, quality: null });
});
