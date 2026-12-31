import { describe, expect, test } from 'vitest';
import type { Bend, Silhouette } from '../../src/core/drop';
import { RAYS, silhouette, wallDistance } from '../../src/core/drop';
import type { Layout } from '../../src/core/layout';
import { computeLayout, knobX } from '../../src/core/layout';
import { cancelDrag, dragTo, endDrag, FARTHEST, initialState, restingBend, startDrag, step, toggle } from '../../src/core/toggle';

const ROUND: Bend = { two: 0, three: 0, four: 0 };
const layout = computeLayout(1440, 900);
const rays = Array.from({ length: RAYS }, (_, i) => i);
const angle = (i: number): number => (i / RAYS) * 2 * Math.PI;
const at = (progress: number, bend: Bend = restingBend(progress), l: Layout = layout): Silhouette => silhouette(l, knobX(l, progress), bend);

/** Superficie del polígono que forman los puntos del contorno. */
const area = (r: Float32Array): number => rays.reduce((sum, i) => sum + 0.5 * (r[i] ?? 0) * (r[(i + 1) % RAYS] ?? 0) * Math.sin((2 * Math.PI) / RAYS), 0);
/** Cuánto le falta al punto más salido para tocar la pared. Se mide contra la forma del hueco, sin usar los rayos. */
const clearance = (l: Layout, x: number, r: Float32Array): number => Math.min(...rays.map((i) => {
  const [px, py] = [x + (r[i] ?? 0) * Math.cos(angle(i)), (r[i] ?? 0) * Math.sin(angle(i))];
  return l.grooveHeight / 2 - Math.hypot(Math.max(Math.abs(px) - l.travel / 2, 0), py);
}));

/** Todo lo que puede pasar con la mano y sin ella: clics, tirones, apretones y soltadas en cualquier momento. */
function everything(visit: (progress: number, bend: Bend) => void): void {
  let s = initialState();
  let wild = 1;
  const next = (): number => (wild = (wild * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 6000; i++) {
    const dice = next();
    if (dice < 0.02) s = toggle(s);
    else if (dice < 0.05) s = startDrag(s);
    else if (dice < 0.08) s = endDrag(s);
    else if (dice < 0.085) s = cancelDrag(s);
    else if (dice < 0.4) s = dragTo(s, next() * 3 - 1);
    s = step(s, 1 / 60);
    if (i % 3 === 0) visit(s.progress, s);
  }
}

test('quieta es un círculo exacto, en cualquier lugar', () => {
  for (const progress of [0, 0.5, 1]) {
    const drop = at(progress);
    for (const r of drop.radius) expect(Math.abs(r - layout.knobRadius)).toBeLessThan(0.05);
    expect(drop.middle).toBeCloseTo(knobX(layout, progress), 3);
  }
});

test('el agua es siempre la misma y nunca atraviesa la pared, pase lo que pase', () => {
  const full = area(at(0).radius);
  everything((progress, bend) => {
    const drop = at(progress, bend);
    expect(Math.abs(area(drop.radius) / full - 1)).toBeLessThan(0.006);
    expect(clearance(layout, knobX(layout, progress), drop.radius)).toBeGreaterThan(1.5);
    expect(clearance(layout, knobX(layout, progress), drop.strip)).toBeGreaterThan(0.4);
  });
});

test.each([[390, 844], [2560, 1080], [320, 568]])('en %i×%i se deforma igual, a escala', (w, h) => {
  const small = computeLayout(w, h);
  for (const progress of [-0.15, 0.4, 1.1]) {
    const [a, b] = [at(progress), at(progress, undefined, small)];
    expect(b.width / small.knobRadius).toBeCloseTo(a.width / layout.knobRadius, 2);
    expect(b.height / small.knobRadius).toBeCloseTo(a.height / layout.knobRadius, 2);
  }
});

describe('apretada', () => {
  test('lo que pierde a lo ancho lo gana a lo alto, hasta apoyar también arriba y abajo', () => {
    let last = at(1);
    for (const progress of [1.08, 1.1, 1.12, 1.14, 1.16]) {
      const drop = at(progress);
      expect(drop.width).toBeLessThan(last.width - 2);
      expect(drop.height).toBeGreaterThan(last.height);
      last = drop;
    }
    const most = at(1 + FARTHEST);
    expect(most.width / (2 * layout.knobRadius)).toBeLessThan(0.87);
    expect(most.width / (2 * layout.knobRadius)).toBeGreaterThan(0.75);
    // Le quedaban 20 píxeles libres de cada lado: los llena.
    expect(layout.grooveHeight - most.height).toBeLessThan(12);
  });

  test('toma la curva de la pared', () => {
    const drop = at(1 + FARTHEST);
    const gaps = rays.filter((i) => Math.cos(angle(i)) > 0.6).map((i) => wallDistance(layout, knobX(layout, 1 + FARTHEST), Math.cos(angle(i)), Math.sin(angle(i))) - (drop.radius[i] ?? 0));
    expect(Math.max(...gaps)).toBeLessThan(layout.grooveHeight * 0.03);
    expect(Math.min(...gaps)).toBeGreaterThan(0);
  });

  test('no se hace cintura: del lado libre el contorno nunca se mete hacia adentro', () => {
    for (const progress of [1.07, 1.1, 1.13, 1 + FARTHEST]) {
      const { radius } = at(progress);
      // Cuánto sobresale cada punto hacia la izquierda. Alejándose del medio solo puede ir achicándose.
      const out = (i: number): number => -(radius[i] ?? 0) * Math.cos(angle(i));
      for (let i = 0; i < RAYS / 5; i++) for (const way of [1, -1]) {
        expect(out(RAYS / 2 + way * (i + 1))).toBeLessThan(out(RAYS / 2 + way * i) + 0.05);
      }
    }
  });

  test('los dos extremos son espejo', () => {
    const [day, night] = [at(1.13), at(-0.13)];
    for (const i of rays) expect(night.radius[(RAYS / 2 - i + RAYS) % RAYS]).toBeCloseTo(day.radius[i] ?? 0, 2);
    expect(night.middle).toBeCloseTo(-day.middle, 2);
  });
});

test('la cola deja una punta atrás y el frente redondo', () => {
  const drop = at(0.5, { two: 0, three: 0.05, four: 0 });
  expect(drop.radius[RAYS / 2]).toBeGreaterThan((drop.radius[0] ?? 0) + 8);
  expect(at(0.5, { ...ROUND, two: 0.1 }).width).toBeGreaterThan(at(0.5, { ...ROUND, two: 0.1 }).height * 1.15);
});
