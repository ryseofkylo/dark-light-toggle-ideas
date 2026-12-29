import { readFileSync } from 'node:fs';
import * as Astronomy from 'astronomy-engine';
import { describe, expect, test } from 'vitest';
import { createHorizon, DEG, fromLocal, localParts, MENDOZA, requestedInstant, skyInstant, sunAltitude } from '../../src/core/astro';
import { decodeCatalog } from '../../src/core/sky';
import names from '../fixtures/star-names.json';
import usno from '../fixtures/usno.json';

const { latitude, longitude } = MENDOZA;
const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-30T01:00:00Z');
const file = readFileSync('src/data/stars.bin');
const catalog = decodeCatalog(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));

function star(name: string): { ra: number; dec: number } {
  const i = (names as Record<string, number>)[name];
  if (i === undefined) throw new Error(`Falta ${name}`);
  return { ra: catalog.ra[i] ?? NaN, dec: catalog.dec[i] ?? NaN };
}

/** Separación real entre dos direcciones, en grados. */
function separation(a: { altitude: number; azimuth: number }, b: { altitude: number; azimuth: number }): number {
  const c = Math.sin(a.altitude) * Math.sin(b.altitude) + Math.cos(a.altitude) * Math.cos(b.altitude) * Math.cos(a.azimuth - b.azimuth);
  return Math.acos(Math.min(1, c)) / DEG;
}

test('el polo sur celeste queda al sur, a 32,89° de altura, en cualquier momento', () => {
  for (let i = 0; i < 200; i++) {
    const pole = createHorizon(NOW + i * 41.3 * HOUR, latitude, longitude, 'date')(0, -Math.PI / 2);
    expect(pole.altitude / DEG).toBeCloseTo(32.89, 6);
    expect(pole.azimuth / DEG).toBeCloseTo(180, 6);
  }
});

test('la Estrella Polar nunca sale', () => {
  const { ra, dec } = star('Polaris');
  let highest = -Infinity;
  for (let t = 0; t < 365 * 24; t += 1 / 6) highest = Math.max(highest, createHorizon(NOW + t * HOUR, latitude, longitude)(ra, dec).altitude);
  expect(highest / DEG).toBeLessThan(-31);
});

test('Sirio culmina al norte, a unos 73,8°', () => {
  const { ra, dec } = star('Sirius');
  let best = { altitude: -Infinity, azimuth: 0 };
  for (let m = 0; m < 24 * 60; m += 0.25) {
    const h = createHorizon(NOW + m * 60_000, latitude, longitude)(ra, dec);
    if (h.altitude > best.altitude) best = h;
  }
  expect(best.altitude / DEG).toBeGreaterThan(73.7);
  expect(best.altitude / DEG).toBeLessThan(73.9);
  expect(Math.cos(best.azimuth)).toBeGreaterThan(0.999);
});

describe('comparación con el Observatorio Naval de EE. UU.', () => {
  test.each(usno.samples)('$utc: todas las estrellas a menos de 0,05°', ({ utc, stars }) => {
    const toHorizon = createHorizon(Date.parse(utc), latitude, longitude);
    expect(stars.length).toBeGreaterThanOrEqual(5);
    for (const s of stars) {
      const { ra, dec } = star(s.name);
      const error = separation(toHorizon(ra, dec), { altitude: s.altitude * DEG, azimuth: s.azimuth * DEG });
      expect(error, s.name).toBeLessThan(0.05);
    }
  });
});

test('magnitudes y colores conocidos sobreviven al archivo reducido', () => {
  const index = (name: string) => (names as Record<string, number>)[name] ?? -1;
  const known = { Sirius: [-1.44, 0.01], Canopus: [-0.62, 0.16], Betelgeuse: [0.45, 1.5], Rigel: [0.18, -0.03] };
  for (const [name, [magnitude = NaN, bv = NaN]] of Object.entries(known)) {
    expect(Math.abs((catalog.magnitude[index(name)] ?? NaN) - magnitude), name).toBeLessThan(0.05);
    expect(Math.abs((catalog.bv[index(name)] ?? NaN) - bv), name).toBeLessThan(0.03);
  }
});

test('un catálogo cortado, alterado o que no es un catálogo se rechaza', () => {
  const whole = new Uint8Array(file);
  const changed = whole.slice();
  changed[5000] = (changed[5000] ?? 0) ^ 1;
  const html = new TextEncoder().encode('<!doctype html><html></html>'.padEnd(6000, ' '));
  for (const bad of [new Uint8Array(0), whole.slice(0, 6), whole.slice(0, 6012), whole.slice(0, -6), changed, html]) {
    expect(() => decodeCatalog(bad.slice().buffer)).toThrow('Catálogo dañado');
  }
});

test('la altura del Sol coincide con astronomy-engine', () => {
  const observer = new Astronomy.Observer(latitude, longitude, 0);
  for (let i = 0; i < 300; i++) {
    const ms = NOW + i * 29.7 * HOUR;
    const eq = Astronomy.Equator(Astronomy.Body.Sun, new Date(ms), observer, true, true);
    const hor = Astronomy.Horizon(new Date(ms), observer, eq.ra, eq.dec);
    expect(Math.abs(sunAltitude(ms, latitude, longitude) / DEG - hor.altitude)).toBeLessThan(0.05);
  }
});

describe('hora de Mendoza', () => {
  test('de día se usan las 22:00 de esa fecha', () => {
    expect(skyInstant(Date.parse('2026-12-29T15:00:00Z'))).toBe(Date.parse('2026-12-30T01:00:00Z'));
  });
  test('de noche se usa el momento pedido, también después de medianoche', () => {
    for (const utc of ['2026-12-30T02:30:00Z', '2026-12-30T06:00:00Z']) expect(skyInstant(Date.parse(utc))).toBe(Date.parse(utc));
  });
  test('el día termina con la puesta del Sol, no con el crepúsculo', () => {
    let changes = 0;
    for (let ms = Date.parse('2026-12-29T22:00:00Z'); ms < Date.parse('2026-12-30T01:00:00Z'); ms += 60_000) {
      const day = skyInstant(ms) !== ms;
      if (day === (skyInstant(ms + 60_000) !== ms + 60_000)) continue;
      changes++;
      expect(sunAltitude(ms, latitude, longitude) / DEG).toBeGreaterThan(-0.84);
      expect(sunAltitude(ms + 60_000, latitude, longitude) / DEG).toBeLessThan(-0.82);
    }
    expect(changes).toBe(1);
  });
  test('ida y vuelta, incluido el horario de verano de 2008', () => {
    expect(fromLocal('2026-06-21', '22:00')).toBe(Date.parse('2026-06-22T01:00:00Z'));
    expect(fromLocal('2008-01-15', '22:00')).toBe(Date.parse('2008-01-16T00:00:00Z'));
    expect(localParts(Date.parse('2026-01-01T02:59:00Z'))).toEqual({ date: '2025-12-31', time: '23:59' });
  });
  test('fecha y hora fijadas', () => {
    expect(requestedInstant(NOW, null, null)).toBe(NOW);
    expect(requestedInstant(NOW, '2026-07-09', null)).toBe(Date.parse('2026-07-10T01:00:00Z'));
    expect(requestedInstant(NOW, null, '23:30')).toBe(Date.parse('2026-12-30T02:30:00Z'));
  });
});
