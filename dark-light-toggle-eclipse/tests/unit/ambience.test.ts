import { expect, test } from 'vitest';
import { ambienceAt, coverage } from '../../src/core/ambience';
import { computeLayout, moonX } from '../../src/core/layout';
import { initialState, step, toggle } from '../../src/core/toggle';

const layout = computeLayout(1600, 900);
const steps = Array.from({ length: 1001 }, (_, i) => i / 1000);
const light = (progress: number, burst: number): number => ambienceAt(layout, progress, burst).ambient.reduce((a, b) => a + b);

test('la parte tapada del sol coincide con contar puntos', () => {
  for (const d of [0.05, 0.2, 0.7, 1.3, 1.8]) {
    let [inSun, both] = [0, 0];
    for (let x = -1; x <= 1; x += 0.004) for (let y = -1; y <= 1; y += 0.004) {
      if (Math.hypot(x, y) > 0.95) continue;
      inSun++;
      if (Math.hypot(x - d, y) < 1) both++;
    }
    expect(coverage(d, 0.95, 1)).toBeCloseTo(both / inSun, 2);
  }
  expect(coverage(1.95, 0.95, 1)).toBe(0);
  expect(coverage(0, 0.95, 1)).toBe(1);
});

test('con la luna quieta en su lugar es de día, y en el eclipse es de noche', () => {
  expect(ambienceAt(layout, 0, 0)).toMatchObject({ coverage: 0, sunlight: 1, ember: 0, corona: 0 });
  const dark = ambienceAt(layout, 1, 1);
  expect(dark.coverage).toBe(1);
  expect(dark.sunlight).toBe(0);
  expect(dark.corona).toBeGreaterThan(0.3);
  expect(light(1, 1)).toBeLessThan(light(0, 0) / 50);
});

test('el ambiente no cambia hasta que la luna toca el sol, y después solo se oscurece, sin saltos', () => {
  const touch = steps.find((p) => layout.sunX - moonX(layout, p) < layout.sunRadius + layout.moonRadius) ?? 1;
  expect(touch).toBeGreaterThan(0.15);
  expect(light(touch - 0.01, 0)).toBe(light(0, 0));
  for (let i = 1; i < steps.length; i++) {
    const [a, b] = [light(steps[i - 1] ?? 0, 0), light(steps[i] ?? 0, 0)];
    expect(b).toBeLessThanOrEqual(a + 1e-9);
    expect(Math.sqrt(a) - Math.sqrt(b)).toBeLessThan(0.02);
  }
});

test('a la vuelta sigue siendo de noche mientras haya estrellas, y el sol asoma como brasa', () => {
  const start = ambienceAt(layout, 0.3, 1);
  expect(light(0.3, 1)).toBeCloseTo(light(1, 1), 9);
  expect(start.ember).toBe(1);
  expect(start.sunlight).toBeLessThan(0.1);
  let before = start;
  for (let b = 1; b >= 0; b -= 0.01) {
    const now = ambienceAt(layout, 0, b);
    expect(now.sunlight).toBeGreaterThanOrEqual(before.sunlight - 1e-9);
    before = now;
  }
});

test('a la vuelta amanece mientras la luna termina de rodar, no después', () => {
  let s = toggle(initialState(true));
  let [arrival, halfway, t] = [0, 0, 0];
  while (s.burst > 0) {
    s = step(s, 1 / 60);
    t += 1 / 60;
    if (!arrival && s.progress < 0.1) arrival = t;
    // A la vista: la pantalla muestra más o menos la raíz de la luz.
    if (!halfway && Math.sqrt(light(s.progress, s.burst) / light(0, 0)) > 0.5) halfway = t;
  }
  expect(Math.abs(halfway - arrival)).toBeLessThan(0.25);
});

test('las chispas iluminan solo mientras vuelan: primero doradas y al final violetas', () => {
  const at = (b: number) => ambienceAt(layout, 1, b).sparks;
  expect(at(0)).toEqual([0, 0, 0]);
  expect(at(1)).toEqual([0, 0, 0]);
  const [r, , b] = at(0.1);
  expect(r).toBeGreaterThan(b * 4);
  const late = at(0.6);
  expect(late[2]).toBeGreaterThan(late[0] * 2);
});
