import { expect, test } from 'vitest';
import { parseParams as parse } from '../../src/core/params';

const parseParams = (search: string) => parse(new URLSearchParams(search));

test('en modo de prueba se fijan todos los valores', () => {
  expect(parseParams('?test=1&date=2026-12-29&time=22:00&progress=0.5&burst=0&seconds=2.5&quality=low&backend=webgl&hdr=1&stats=1&sound=1')).toEqual({
    test: true, date: '2026-12-29', time: '22:00', progress: 0.5, burst: 0, seconds: 2.5, quality: 'low', forceWebGL: true, hdr: true, stats: true, sound: true,
  });
});

test.each(['', '&test=0', '&test='])('sin test=1 se ignoran (%s)', (suffix) => {
  const p = parseParams(`?date=2026-12-29&time=22:00&progress=0.5&burst=0.5&seconds=3&quality=low&backend=webgl&hdr=1${suffix}`);
  expect(p).toEqual({ test: false, date: null, time: null, progress: null, burst: null, seconds: null, quality: null, forceWebGL: false, hdr: null, stats: false, sound: false });
});

test('los valores inválidos se descartan y los números se acotan', () => {
  expect(parseParams('?test=1&date=0001-01-01').date).toBeNull();
  const p = parseParams('?test=1&date=2026-02-30&time=25:00&progress=9&burst=x&seconds=-1&quality=ultra');
  expect(p).toMatchObject({ date: null, time: null, progress: 1, burst: null, seconds: null, quality: null });
});

test('acepta las tres calidades y acota por abajo', () => {
  for (const quality of ['low', 'medium', 'high']) expect(parseParams(`?test=1&quality=${quality}`).quality).toBe(quality);
  expect(parseParams('?test=1&progress=-2&burst=1e9')).toMatchObject({ progress: 0, burst: 1 });
});
