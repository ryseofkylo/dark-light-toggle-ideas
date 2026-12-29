import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createHorizon, DEG, MENDOZA } from '../../src/core/astro';
import { createParticles, starColor, NOT_A_STAR, PARTICLE_QUALITY } from '../../src/core/particles';
import { decodeCatalog, projectSky } from '../../src/core/sky';
import { initialState, step, toggle } from '../../src/core/toggle';
import type { Spark } from '../../src/core/trajectory';
import { NUMBERS, sparkAt } from '../../src/core/trajectory';

const file = readFileSync('src/data/stars.bin');
const catalog = decodeCatalog(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const INSTANT = Date.parse('2026-12-30T01:00:00Z');
const RADIUS = 0.42;
const particles = createParticles(catalog, INSTANT, 'high');

function spark(i: number): Spark<number> {
  const s = particles.seed.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number];
  const [targetX = NaN, targetY = NaN, distance = NaN, mag = NaN] = particles.target.subarray(i * 4, i * 4 + 4);
  return { seed: s, targetX, targetY, distance, isStar: mag === NOT_A_STAR ? 0 : 1 };
}
const at = (i: number, burst: number) => sparkAt(NUMBERS, spark(i), burst, RADIUS);
const sample = Array.from({ length: 1500 }, (_, k) => Math.floor((k / 1500) * particles.count));

describe('proyección del cielo', () => {
  test('el polo sur cae en el centro del sol, el cenit arriba y el oeste a la derecha', () => {
    const pole = projectSky({ altitude: -MENDOZA.latitude * DEG, azimuth: Math.PI });
    expect(Math.hypot(pole.x, pole.y)).toBeLessThan(1e-12);
    expect(projectSky({ altitude: 1.4, azimuth: Math.PI }).y).toBeGreaterThan(0.5);
    expect(projectSky({ altitude: 0.6, azimuth: Math.PI + 0.3 }).x).toBeGreaterThan(0);
  });
  test('28° sobre el polo es media pantalla', () => {
    expect(projectSky({ altitude: (32.89 + 28) * DEG, azimuth: Math.PI }).y).toBeCloseTo(1, 10);
  });
});

test('cada estrella sobre el horizonte recibe una chispa, y ninguna de abajo', () => {
  const toHorizon = createHorizon(INSTANT, MENDOZA.latitude, MENDOZA.longitude);
  let expected = 0;
  for (let i = 0; i < catalog.count; i++) if (toHorizon(catalog.ra[i] ?? 0, catalog.dec[i] ?? 0).altitude > 0) expected++;
  expect(particles.starCount).toBe(expected);
  expect(new Set(particles.starIndex).size).toBe(expected);
  expect(expected).toBeGreaterThan(3000);
  expect(particles.starCount / particles.count).toBeLessThan(0.5);
});

test('con burst en 1, cada chispa asignada está sobre su estrella', () => {
  const toHorizon = createHorizon(INSTANT, MENDOZA.latitude, MENDOZA.longitude);
  for (let i = 0; i < particles.starCount; i++) {
    const c = particles.starIndex[i] ?? 0;
    const real = projectSky(toHorizon(catalog.ra[c] ?? 0, catalog.dec[c] ?? 0));
    const p = at(i, 1);
    expect(Math.hypot(p.x - real.x, p.y - real.y)).toBeLessThan(2e-6);
    expect(p.star).toBe(1);
    expect(p.glow).toBe(0);
  }
});

test('cada chispa lleva el brillo y el color de su propia estrella', () => {
  for (let i = 0; i < particles.starCount; i += 7) {
    const c = particles.starIndex[i] ?? 0;
    expect(particles.target[i * 4 + 3]).toBe(catalog.magnitude[c]);
    expect(Array.from(particles.tint.subarray(i * 3, i * 3 + 3))).toEqual(starColor(catalog.bv[c] ?? NaN).map(Math.fround));
  }
  const [blue, white, red] = [starColor(-0.2), starColor(0.1), starColor(1.6)];
  expect(blue[2]).toBeGreaterThan(blue[0] * 1.2);
  expect(red[0]).toBeGreaterThan(red[2] * 1.5);
  expect(white[0] / white[2]).toBeGreaterThan(0.75);
});

test('con burst en 0 todas están dentro del sol e invisibles; con 1 solo quedan estrellas', () => {
  for (let i = 0; i < particles.count; i++) {
    const p = at(i, 0);
    expect(Math.hypot(p.x, p.y)).toBeLessThan(RADIUS);
    expect(p.glow + p.star).toBe(0);
    if (i >= particles.starCount) expect(at(i, 1).glow + at(i, 1).star).toBe(0);
  }
});

test('al cambiar el tamaño del sol, las chispas que se apagan escalan con él y las estrellas no se mueven', () => {
  const [star, dust] = [0, particles.starCount + 5];
  for (const factor of [0.4, 2]) {
    const big = (i: number) => sparkAt(NUMBERS, spark(i), 1, RADIUS * factor);
    expect(Math.hypot(big(dust).x, big(dust).y)).toBeCloseTo(factor * Math.hypot(at(dust, 1).x, at(dust, 1).y), 9);
    expect(big(star).x).toBe(at(star, 1).x);
  }
});

test('la salida es en espiral: cada chispa gira y se aleja, siempre en el mismo sentido', () => {
  for (const i of sample) {
    let angle = 0;
    let before = at(i, 0);
    for (let b = 0.01; b <= 1.0001; b += 0.01) {
      const now = at(i, Math.min(1, b));
      angle += Math.atan2(before.x * now.y - before.y * now.x, before.x * now.x + before.y * now.y);
      expect(Math.hypot(now.x, now.y)).toBeGreaterThanOrEqual(Math.min(Math.hypot(before.x, before.y), 1) * 0.5 - 1e-9);
      before = now;
    }
    expect(angle).toBeLessThan(-1.4);
  }
});

test('no hay saltos al recorrer burst: el paso se achica junto con el avance', () => {
  const largest = (steps: number) => {
    let max = 0;
    for (const i of sample) {
      const scale = Math.max(1, spark(i).distance);
      let before = at(i, 0);
      for (let k = 1; k <= steps; k++) {
        const now = at(i, k / steps);
        max = Math.max(max, Math.hypot(now.x - before.x, now.y - before.y) / scale, Math.abs(now.glow - before.glow), Math.abs(now.star - before.star));
        before = now;
      }
    }
    return max;
  };
  const coarse = largest(200);
  // Un salto mediría lo mismo con cualquier paso. Una función continua mide diez veces menos.
  expect(largest(2000)).toBeLessThan(coarse * 0.13);
  expect(coarse).toBeLessThan(0.15);
});

test('interrumpir a mitad de camino no mueve ninguna chispa de golpe', () => {
  for (const cut of [0.9, 1.4, 2.1]) {
    let s = toggle(initialState());
    for (let t = 0; t < cut; t += 1 / 60) s = step(s, 1 / 60);
    expect(s.burst).toBeGreaterThan(0);
    expect(s.burst).toBeLessThan(1);
    const next = step(toggle(s), 1 / 60);
    for (const i of sample) {
      const [a, b] = [at(i, s.burst), at(i, next.burst)];
      expect(Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, spark(i).distance)).toBeLessThan(0.05);
    }
  }
});

test('la misma fecha da las mismas chispas; otra fecha, otro cielo', () => {
  expect(createParticles(catalog, INSTANT, 'low')).toEqual(createParticles(catalog, INSTANT, 'low'));
  expect(createParticles(catalog, INSTANT + 3 * 3_600_000, 'low').target).not.toEqual(createParticles(catalog, INSTANT, 'low').target);
});

test('sin catálogo no se inventan estrellas', () => {
  const p = createParticles(null, INSTANT, 'low');
  expect(p.starCount).toBe(0);
  expect(p.count).toBe(PARTICLE_QUALITY.low.total);
});

test('la calidad alta lleva 100.000 chispas, y cada nivel menos que el anterior', () => {
  expect(particles.count).toBe(100_000);
  const [medium, low] = (['medium', 'low'] as const).map((q) => createParticles(catalog, INSTANT, q).count);
  expect(medium).toBeLessThan(50_000);
  expect(low).toBeLessThan(20_000);
});
