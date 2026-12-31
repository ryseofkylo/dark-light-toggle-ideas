import { describe, expect, test } from 'vitest';
import type { ToggleState } from '../../src/core/toggle';
import { cancelDrag, choose, dragTo, endDrag, initialState, isSettled, startDrag, step, stretch, toggle } from '../../src/core/toggle';

const run = (s: ToggleState, seconds: number, fps = 60, reduced = false): ToggleState => {
  for (let i = 0; i < Math.round(seconds * fps); i++) s = step(s, 1 / fps, reduced);
  return s;
};
/** Arrastra a velocidad constante. */
const drag = (s: ToggleState, from: number, to: number, seconds: number): ToggleState => {
  s = dragTo(startDrag(s), from);
  const n = Math.max(1, Math.round(seconds * 60));
  for (let i = 0; i <= n; i++) s = step(dragTo(s, from + ((to - from) * i) / n), 1 / 60);
  return s;
};

test('con un clic la perilla llega a los 0,35 s, se pasa un 9 % y vuelve', () => {
  let s = toggle(initialState());
  let [peak, when] = [0, 0];
  for (let t = 1 / 240; t < 2; t += 1 / 240) {
    s = step(s, 1 / 240);
    if (s.progress > peak) [peak, when] = [s.progress, t];
  }
  expect(when).toBeCloseTo(0.35, 2);
  expect(peak).toBeCloseTo(1.09, 2);
  expect(s.progress).toBe(1);
});

test('el enjambre se rearma en cerca de 0,9 s, sin retroceder', () => {
  let s = toggle(initialState());
  let done = 0;
  for (let t = 1 / 120; t < 3 && !done; t += 1 / 120) {
    const next = step(s, 1 / 120);
    expect(next.swarm).toBeGreaterThanOrEqual(s.swarm);
    s = next;
    if (s.swarm > 0.995) done = t;
  }
  expect(done).toBeGreaterThan(0.75);
  expect(done).toBeLessThan(1.05);
});

test('termina quieto y en valores exactos, a la ida y a la vuelta', () => {
  let s = run(toggle(initialState()), 3);
  expect(s).toMatchObject({ checked: true, progress: 1, swarm: 1, velocity: 0, veil: 0 });
  expect(isSettled(s)).toBe(true);
  s = run(toggle(s), 3);
  expect(s).toMatchObject({ checked: false, progress: 0, swarm: 0, velocity: 0 });
});

test('la velocidad de la pantalla no cambia el movimiento', () => {
  const at = (fps: number) => run(toggle(initialState()), 0.4, fps);
  for (const fps of [30, 60, 240]) {
    expect(at(fps).progress).toBeCloseTo(at(120).progress, 6);
    expect(at(fps).swarm).toBeCloseTo(at(120).swarm, 2);
  }
});

test.each([0.13, 0.5, 0.77])('con la perilla quieta en %f, el enjambre queda suspendido justo ahí', (place) => {
  let s = drag(initialState(), 0, place, 0.3);
  expect(s.swarm).not.toBe(place);
  s = run(s, 3);
  expect(s.swarm).toBe(place);
  expect(s.progress).toBe(place);
  expect(stretch(s.velocity)).toBe(1);
  const later = run(s, 20);
  expect(later.swarm).toBe(place);
  // Llegar desde el otro lado da lo mismo.
  const back = run(drag(run(toggle(initialState()), 3), 1, place, 0.3), 3);
  expect(back.swarm).toBe(place);
});

describe('al soltar', () => {
  const release = (from: number, to: number, seconds: number, hold = 0): boolean => {
    const start = from > 0.5 ? initialState(true) : initialState();
    return endDrag(run(drag(start, from, to, seconds), hold)).checked;
  };
  test('sin envión decide la mitad del recorrido', () => {
    expect(release(0, 0.45, 0.5, 1)).toBe(false);
    expect(release(0, 0.55, 0.5, 1)).toBe(true);
    expect(release(1, 0.55, 0.5, 1)).toBe(true);
    expect(release(1, 0.45, 0.5, 1)).toBe(false);
  });
  test('con envión alcanza con menos recorrido', () => {
    expect(release(0, 0.3, 0.1)).toBe(true);
    expect(release(1, 0.7, 0.1)).toBe(false);
    expect(release(0, 0.3, 1)).toBe(false);
  });
  test('un tirón hacia atrás se arrepiente aunque ya hubiera pasado la mitad', () => {
    let s = drag(initialState(), 0, 0.9, 0.4);
    for (let i = 1; i <= 6; i++) s = step(dragTo(s, 0.9 - i * 0.05), 1 / 60);
    expect(s.progress).toBeGreaterThan(0.5);
    expect(endDrag(s).checked).toBe(false);
  });
  test('si el sistema corta el gesto, vuelve al lado en que estaba', () => {
    const s = cancelDrag(drag(initialState(), 0, 0.9, 0.1));
    expect(run(s, 3)).toMatchObject({ checked: false, progress: 0, swarm: 0 });
  });
});

test('la perilla no se sale del hueco ni con el tirón más fuerte', () => {
  let s = initialState();
  let farthest = 0;
  for (let i = 0; i < 400; i++) {
    if (i % 7 === 0) s = toggle(s);
    if (i % 31 === 0) s = endDrag(step(dragTo(startDrag(s), i % 2), 1 / 1000));
    s = step(s, i % 13 === 0 ? 0.1 : 1 / 60);
    farthest = Math.max(farthest, s.progress - 1, -s.progress);
  }
  expect(farthest).toBeLessThanOrEqual(0.12);
});

test('20 cambios seguidos terminan donde empezaron, y 21 del otro lado', () => {
  for (const [count, checked] of [[20, false], [21, true]] as const) {
    let s = initialState();
    for (let i = 0; i < count; i++) s = run(toggle(s), 0.05);
    expect(run(s, 4)).toMatchObject({ checked, progress: checked ? 1 : 0, swarm: checked ? 1 : 0 });
  }
});

test('elegir el lado en que ya está no hace nada', () => {
  const s = initialState(true);
  expect(choose(s, true)).toBe(s);
  expect(choose(s, false).checked).toBe(false);
});

test('la perilla se estira un poco solo si va rápido', () => {
  expect(stretch(0)).toBe(1);
  expect(stretch(0.3)).toBeLessThan(1.001);
  expect(stretch(6)).toBeGreaterThan(1.05);
  expect(stretch(50)).toBeLessThanOrEqual(1.09);
  expect(stretch(-6)).toBe(stretch(6));
});

test('un intervalo enorme o nulo no rompe nada', () => {
  const s = step(toggle(initialState()), 1e6);
  expect(Number.isFinite(s.progress + s.swarm + s.velocity)).toBe(true);
  expect(step(s, 0)).toBe(s);
});

describe('movimiento reducido', () => {
  test('la escena salta oculta: nunca se ve a mitad de camino', () => {
    let s = toggle(initialState());
    let hidden = 0;
    for (let i = 0; i < 120; i++) {
      s = step(s, 1 / 60, true);
      expect([0, 1]).toContain(s.progress);
      expect([0, 1]).toContain(s.swarm);
      hidden = Math.max(hidden, s.veil);
    }
    expect(hidden).toBe(1);
    expect(s).toMatchObject({ progress: 1, swarm: 1, veil: 0 });
  });
  test('en la mano, el enjambre la sigue sin fundido', () => {
    const s = step(dragTo(startDrag(initialState()), 0.4), 1 / 60, true);
    expect(s).toMatchObject({ progress: 0.4, swarm: 0.4, veil: 0 });
  });
});
