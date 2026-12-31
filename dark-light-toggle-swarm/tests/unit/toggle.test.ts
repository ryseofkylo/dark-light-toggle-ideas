import { describe, expect, test } from 'vitest';
import { FREE } from '../../src/core/layout';
import type { ToggleState } from '../../src/core/toggle';
import { cancelDrag, choose, dragTo, endDrag, FARTHEST, initialState, isSettled, startDrag, step, toggle } from '../../src/core/toggle';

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
  expect(s).toMatchObject({ two: 0, three: 0, four: 0 });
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
    if (i % 31 === 0) s = endDrag(step(dragTo(startDrag(s), (i % 2) * 9 - 4), 1 / 1000));
    s = step(s, i % 13 === 0 ? 0.1 : 1 / 60);
    farthest = Math.max(farthest, s.progress - 1, -s.progress);
  }
  expect(farthest).toBeLessThanOrEqual(FARTHEST);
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

describe('apretada contra la pared', () => {
  /** Mano quieta en este lugar, después de llegar desde el reposo. */
  const press = (pull: number, seconds: number): ToggleState => run(drag(initialState(pull > 0.5), pull > 0.5 ? 1 : 0, pull, 0.25), seconds);

  test('sigue la mano exacta hasta tocar, y después cede con resistencia creciente y un límite', () => {
    const at = (excess: number) => dragTo(startDrag(initialState(true)), 1 + excess).progress - 1;
    for (const e of [0.01, 0.03, FREE]) expect(at(e)).toBeCloseTo(e, 5);
    const gains = Array.from({ length: 12 }, (_, i) => at(FREE + (i + 1) * 0.05) - at(FREE + i * 0.05));
    gains.forEach((g, i) => {
      expect(g).toBeGreaterThan(0);
      if (i) expect(g).toBeLessThan((gains[i - 1] ?? 0) * 0.7);
    });
    expect(run(dragTo(startDrag(initialState(true)), 500), 20).progress - 1).toBeLessThan(FARTHEST + 1e-9);
  });

  test('mientras se la mantiene cede un poco más, despacio, y se asienta sin temblar', () => {
    let s = press(1.4, 0);
    const first = s.progress;
    let [last, flat] = [s.progress, s.two];
    for (let i = 0; i < 360; i++) {
      s = step(s, 1 / 60);
      expect(s.progress).toBeGreaterThanOrEqual(last);
      if (i > 30) expect(s.two).toBeLessThanOrEqual(flat + 1e-9);
      [last, flat] = [s.progress, s.two];
    }
    expect(s.progress - first).toBeGreaterThan(0.01);
    // Y ahí se queda, exacta.
    const { progress, two, four } = s;
    expect(run(s, 5)).toMatchObject({ progress, two, four });
  });

  test('más empuje, más aplastada', () => {
    const flat = [1.03, 1.08, 1.12, 1.2, 1.4].map((pull) => press(pull, 4).two);
    expect(flat[0]).toBe(0);
    for (let i = 1; i < flat.length; i++) expect(flat[i]).toBeLessThan((flat[i - 1] ?? 0) - 0.01);
  });

  test.each([[1, 1], [0, -1]])('al soltarla del lado %i nunca cambia de lado, y las ondas se apagan', (side, sign) => {
    for (const push of [0.06, 0.1, 0.3, 2]) for (const back of [0, 1, 2, 3]) {
      let s = press(side + sign * push, 0.4);
      // Aunque la mano ya venga volviendo a toda velocidad: si todavía aprieta, no cuenta como envión.
      for (let i = 1; i <= back; i++) s = step(dragTo(s, side + sign * (push + ((0.058 - push) * i) / back)), 1 / 120);
      s = endDrag(s);
      expect(s.checked).toBe(side === 1);
      let [wide, turns, last] = [0, 0, s.twoRate];
      for (let i = 0; i < 60 * 5; i++) {
        s = step(s, 1 / 60);
        expect(Math.abs(s.progress - side)).toBeLessThan(0.3);
        wide = Math.max(wide, s.two);
        if (s.twoRate * last < 0) turns++;
        last = s.twoRate;
      }
      expect(s).toMatchObject({ progress: side, two: 0, three: 0, four: 0 });
      expect(isSettled(s)).toBe(true);
      if (push > 0.2 && !back) {
        // Se pasa de largo hacia el otro lado y ondula varias veces.
        expect(wide).toBeGreaterThan(0.04);
        expect(turns).toBeGreaterThan(3);
      }
    }
  });

  test('si se la agarra mientras rebota, sigue desde donde está, sin saltar', () => {
    for (const side of [0, 1]) for (const frames of [0, 1, 3, 6, 10, 15, 25]) {
      let s = run(endDrag(press(side ? 1.5 : -0.5, 1)), frames / 60);
      const { progress, two } = s;
      s = startDrag(s);
      expect(s.progress).toBeCloseTo(progress, 2);
      expect(s.two).toBe(two);
      expect(dragTo(s, s.pull).progress).toBeCloseTo(progress, 2);
    }
  });

  test('los dos extremos se comportan igual', () => {
    for (const push of [0.1, 0.25]) {
      let [day, night] = [press(1 + push, 0.5), press(-push, 0.5)];
      for (let i = 0; i < 120; i++) {
        if (i === 20) [day, night] = [endDrag(day), endDrag(night)];
        expect(night.progress).toBeCloseTo(1 - day.progress, 6);
        expect(night.two).toBeCloseTo(day.two, 6);
        expect(night.three).toBeCloseTo(-day.three, 6);
        [day, night] = [step(day, 1 / 60), step(night, 1 / 60)];
      }
    }
  });
});

test('en viaje se estira hacia donde va, la cola llega tarde y al frenar bambolea', () => {
  for (const [from, way] of [[false, 1], [true, -1]] as const) {
    let s = toggle(initialState(from));
    const seen: ToggleState[] = [];
    for (let i = 0; i < 240; i++) seen.push((s = step(s, 1 / 120)));
    const moving = seen.filter((v) => Math.abs(v.velocity) > 3);
    expect(Math.max(...moving.map((v) => v.two))).toBeGreaterThan(0.08);
    expect(Math.max(...moving.map((v) => v.three * way))).toBeGreaterThan(0.04);
    const after = seen.slice(45).map((v) => v.two);
    expect(after.filter((v, i) => i && v * (after[i - 1] ?? 0) < 0).length).toBeGreaterThan(2);
  }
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
  test('la gota se aplasta bajo la mano, pero al soltarla no rebota ni ondula', () => {
    let s = step(dragTo(startDrag(initialState(true)), 1.3), 1 / 60, true);
    expect(s.progress).toBeGreaterThan(1.1);
    expect(s.two).toBeLessThan(-0.15);
    expect(s.swarm).toBe(1);
    s = endDrag(s);
    for (let i = 0; i < 90; i++) {
      s = step(s, 1 / 60, true);
      expect([s.two === 0, s.progress === 1]).toEqual([s.progress === 1, s.two === 0]);
    }
    expect(isSettled(s)).toBe(true);
    expect(s.checked).toBe(true);
  });
});
