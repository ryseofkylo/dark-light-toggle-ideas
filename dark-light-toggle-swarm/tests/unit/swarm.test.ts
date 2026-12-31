import { expect, test } from 'vitest';
import type { Picture } from '../../src/core/pictures';
import { createSampler } from '../../src/core/pictures';
import type { Surfaces, Swarm } from '../../src/core/swarm';
import { createSwarm, heatColor, moonPoint } from '../../src/core/swarm';
import type { GrainState } from '../../src/core/trajectory';
import { grainAt, NUMBERS } from '../../src/core/trajectory';

const picture = (width: number, height: number, at: (x: number, y: number) => number[]): Picture => {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([...at(i % width, Math.floor(i / width)), 255], i * 4);
  return { width, height, data };
};
const surfaces: Surfaces = {
  moonColor: picture(256, 128, (x, y) => [90 + (x % 60), 90 + (x % 60), 80 + (y % 60)]),
  moonRelief: picture(64, 32, () => [128, 128, 117]),
  sun: picture(128, 128, (x, y) => [60 + ((x * y) % 120), 0, 0]),
};
const COUNT = 6000;
const swarm = createSwarm(surfaces, COUNT);

const four = (a: Float32Array, i: number) => [a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]] as [number, number, number, number];
const at = (s: Swarm, i: number, progress: number): GrainState<number> => {
  const [a, b, c] = four(s.seed, i);
  return grainAt(NUMBERS, { moon: four(s.moon, i), sun: four(s.sun, i), seed: [a, b, c] }, progress);
};
const all = Array.from({ length: COUNT }, (_, i) => i);

test('las mismas partículas arman los dos lados', () => {
  expect(swarm.count).toBe(COUNT);
  expect([swarm.moon, swarm.sun, swarm.seed].map((a) => a.length)).toEqual([COUNT * 4, COUNT * 4, COUNT * 4]);
  expect([swarm.moonTint, swarm.sunTint].map((a) => a.length)).toEqual([COUNT * 3, COUNT * 3]);
  for (const a of [swarm.moon, swarm.sun, swarm.moonTint, swarm.sunTint, swarm.seed]) expect(a.every(Number.isFinite)).toBe(true);
  // Ninguna está escondida en ningún lado: todas tienen tamaño y color.
  for (const i of all) {
    expect(four(swarm.moon, i)[3]).toBeGreaterThan(0.004);
    expect(four(swarm.sun, i)[3]).toBeGreaterThan(0.004);
  }
});

test('siempre se arma igual', () => {
  const again = createSwarm(surfaces, COUNT);
  expect(again.moon).toEqual(swarm.moon);
  expect(again.sunTint).toEqual(swarm.sunTint);
});

test('en los extremos cada partícula está exactamente en su lugar', () => {
  for (const i of all) {
    const [m, s] = [four(swarm.moon, i), four(swarm.sun, i)];
    const [night, day] = [at(swarm, i, 0), at(swarm, i, 1)];
    expect(Math.hypot(night.x - m[0] * Math.cos(m[1]), night.y - m[0] * Math.sin(m[1]))).toBeLessThan(1e-6);
    expect(Math.hypot(day.x - s[0] * Math.cos(m[1] + s[1]), day.y - s[0] * Math.sin(m[1] + s[1]))).toBeLessThan(1e-6);
    expect(night.size).toBeCloseTo(m[3], 6);
    expect(day.size).toBeCloseTo(s[3], 6);
  }
});

/** Cuánto camina una partícula en todo el cambio, en radios. */
const walk = (s: Swarm, i: number): number => {
  let [length, last] = [0, at(s, i, 0)];
  for (let k = 1; k <= 60; k++) {
    const next = at(s, i, k / 60);
    length += Math.hypot(next.x - last.x, next.y - last.y);
    last = next;
  }
  return length;
};

test('también viajan las que salen del centro y vuelven al centro', () => {
  let tried = 0;
  for (let count = 2000; count < 5000; count += 45) {
    const other = createSwarm(surfaces, count);
    for (let i = 0; i < count; i++) {
      if (four(other.moon, i)[0] + four(other.sun, i)[0] > 0.25) continue;
      tried++;
      expect(walk(other, i)).toBeGreaterThan(0.7);
      // Que una camine poco es rarísimo y depende del azar: se mira también la órbita, que es la causa.
      expect(four(other.seed, i)[1]).toBeGreaterThan(0.29 - four(other.moon, i)[0] - four(other.sun, i)[0]);
    }
  }
  expect(tried).toBeGreaterThan(50);
});

test('casi ninguna tiene en el sol el mismo lugar que en la luna', () => {
  const same = all.filter((i) => {
    const [night, day] = [at(swarm, i, 0), at(swarm, i, 1)];
    return Math.hypot(day.x - night.x, day.y - night.y) < 0.05;
  });
  expect(same.length / COUNT).toBeLessThan(0.2);
});

test('es un viaje y no un fundido: todas recorren camino, y a la mitad casi ninguna está en su lugar', () => {
  let [shortest, home] = [Infinity, 0];
  for (const i of all) {
    shortest = Math.min(shortest, walk(swarm, i));
    const [start, half] = [at(swarm, i, 0), at(swarm, i, 0.5)];
    if (Math.hypot(half.x - start.x, half.y - start.y) < 0.1) home++;
  }
  expect(shortest).toBeGreaterThan(0.7);
  expect(home / COUNT).toBeLessThan(0.08);
});

test('ninguna partícula salta', () => {
  let longest = 0;
  for (const i of all.filter((k) => k % 5 === 0)) {
    let last = at(swarm, i, 0);
    for (let k = 1; k <= 1000; k++) {
      const next = at(swarm, i, k / 1000);
      longest = Math.max(longest, Math.hypot(next.x - last.x, next.y - last.y));
      last = next;
    }
  }
  expect(longest).toBeLessThan(0.05);
});

test('salen por turnos y rebotan al llegar', () => {
  const own = all.map((i) => at(swarm, i, 0.4).own);
  expect(own.filter((v) => v === 0).length).toBeGreaterThan(0);
  expect(own.filter((v) => v > 0.6).length).toBeGreaterThan(COUNT * 0.02);
  // Rebotar es pasarse del destino: sin remolino se ve en el giro propio.
  const grain = { moon: [0.5, 0, 0, 0.01], sun: [0.5, 1, 0, 0.01], seed: [0, 0.4, 0.5] } as const;
  const radii = Array.from({ length: 200 }, (_, k) => grainAt(NUMBERS, { ...grain, moon: [0, 0, 0, 0.01] }, 0.55 + (k / 200) * 0.45)).map((g) => Math.hypot(g.x, g.y));
  expect(Math.max(...radii)).toBeGreaterThan(0.52);
});

test('en vuelo no se escapan del vidrio', () => {
  let farthest = 0;
  for (const i of all) for (let k = 0; k <= 20; k++) {
    const g = at(swarm, i, k / 20);
    farthest = Math.max(farthest, Math.hypot(g.x, g.y));
  }
  expect(farthest).toBeLessThan(1 / 0.64);
});

test('la superficie cubre las dos esferas sin huecos', () => {
  for (const place of [(i: number) => at(swarm, i, 0), (i: number) => at(swarm, i, 1)]) {
    const grains = all.map(place);
    let empty = 0;
    let tried = 0;
    for (let y = -0.95; y <= 0.95; y += 0.05) for (let x = -0.95; x <= 0.95; x += 0.05) {
      if (Math.hypot(x, y) > 0.93) continue;
      tried++;
      if (!grains.some((g) => Math.hypot(g.x - x, g.y - y) < g.size)) empty++;
    }
    expect(tried).toBeGreaterThan(800);
    expect(empty / tried).toBeLessThan(0.003);
  }
});

test('fundidas en los dos extremos, y casi todas sueltas a mitad de viaje', () => {
  const solid = (progress: number) => all.map((i) => at(swarm, i, progress).solid);
  for (const end of [0, 1]) expect(solid(end).every((v) => v === 1)).toBe(true);
  expect(solid(0.5).filter((v) => v < 0.05).length / COUNT).toBeGreaterThan(0.7);
  // Se condensa de a poco: a cada partícula le llega su momento.
  const arriving = solid(0.85);
  expect(arriving.some((v) => v === 1)).toBe(true);
  expect(arriving.some((v) => v === 0)).toBe(true);
  expect(arriving.filter((v) => v > 0.1 && v < 0.9).length).toBeGreaterThan(COUNT * 0.03);
});

test('en reposo ninguna queda fuera del disco', () => {
  for (const end of [0, 1]) for (const i of all) {
    const g = at(swarm, i, end);
    expect(Math.hypot(g.x, g.y)).toBeLessThanOrEqual(1);
  }
});

test('la paleta del sol nunca llega al blanco', () => {
  for (let t = -1; t <= 2; t += 0.01) expect(heatColor(t)[2]).toBeLessThan(0.42);
  // Luminosa: hasta el tono más oscuro es un rojo encendido.
  expect(heatColor(0)[0]).toBeGreaterThan(0.35);
});

test('la luna se ve como desde Mendoza: Tycho arriba, Crisis a la izquierda', () => {
  expect(moonPoint(-43, -11).y).toBeGreaterThan(0.6);
  expect(moonPoint(17, 59).x).toBeLessThan(-0.7);
  expect(moonPoint(0, 0)).toEqual({ x: -0, y: -0, z: 1 });
});

test('el muestreo promedia la zona y une los bordes de la Luna', () => {
  const stripes = picture(64, 32, (x) => [x % 2 ? 200 : 100, 0, 0]);
  expect(createSampler(stripes, 8, true)(0.4, 0.5)[0] * 255).toBeCloseTo(150, 3);
  const sides = picture(16, 16, (x) => [x < 8 ? 0 : 200, 0, 0]);
  expect(createSampler(sides, 16, true)(0, 0.5)[0] * 255).toBeCloseTo(100, 3);
  expect(createSampler(sides, 16, false)(0, 0.5)[0]).toBe(0);
});
