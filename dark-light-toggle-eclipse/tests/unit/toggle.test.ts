import { describe, expect, test } from 'vitest';
import { createRandom } from '../../src/core/random';
import type { ToggleState } from '../../src/core/toggle';
import {
  BURST_SECONDS, cancelDrag, dragTo, endDrag, FOLLOW_RATE, initialState, isSettled, OFF_THRESHOLD, ON_THRESHOLD, RETURN_SECONDS, startDrag, step, toggle,
} from '../../src/core/toggle';

const DT = 1 / 60;

function run(s: ToggleState, seconds: number, visit?: (s: ToggleState) => void, reduced = false): ToggleState {
  for (let t = 0; t < seconds; t += DT) {
    s = step(s, DT, reduced);
    visit?.(s);
  }
  return s;
}

function timeUntil(s: ToggleState, done: (s: ToggleState) => boolean): number {
  let t = 0;
  while (!done(s) && t < 20) {
    s = step(s, DT);
    t += DT;
  }
  return t;
}

test('un clic lleva la luna al sol, y otro la devuelve', () => {
  const dark = run(toggle(initialState()), 6);
  expect(dark).toMatchObject({ checked: true, progress: 1, burst: 1 });
  expect(run(toggle(dark), 6)).toMatchObject({ checked: false, progress: 0, burst: 0 });
});

test('la explosión no empieza antes del umbral y dura lo previsto', () => {
  run(toggle(initialState()), 5, (s) => {
    if (s.burst > 0) expect(s.progress).toBeGreaterThanOrEqual(ON_THRESHOLD);
  });
  const fired = { ...initialState(), checked: true, progress: ON_THRESHOLD };
  expect(Math.abs(timeUntil(fired, (s) => s.burst === 1) - BURST_SECONDS)).toBeLessThan(0.25);
  expect(Math.abs(timeUntil(toggle(initialState(true)), (s) => s.burst === 0) - RETURN_SECONDS)).toBeLessThan(0.25);
});

describe('arrastre', () => {
  test('soltar antes del umbral vuelve sin disparar', () => {
    const held = dragTo(startDrag(initialState()), ON_THRESHOLD - 0.01);
    const end = run(endDrag(held), 4, (s) => {
      expect(s.burst).toBe(0);
      expect(s.checked).toBe(false);
    });
    expect(isSettled(end)).toBe(true);
    expect(end.progress).toBe(0);
  });

  test('un tirón fuerte soltado antes del umbral tampoco dispara', () => {
    let s = startDrag(initialState());
    for (const x of [0.2, 0.5, 0.79]) s = step(dragTo(s, x), DT);
    run(endDrag(s), 4, (v) => { expect(v.burst).toBe(0); });
  });

  test('cruzar el umbral confirma en el momento y suelta el gesto', () => {
    const s = dragTo(startDrag(initialState()), ON_THRESHOLD);
    expect(s).toMatchObject({ checked: true, dragging: false });
    expect(dragTo(s, 0)).toBe(s);
  });

  test('de vuelta: soltar antes del umbral conserva las estrellas', () => {
    const held = dragTo(startDrag(initialState(true)), OFF_THRESHOLD + 0.01);
    const end = run(endDrag(held), 4, (s) => { expect(s.burst).toBe(1); });
    expect(end).toMatchObject({ checked: true, progress: 1 });
    const past = dragTo(held, OFF_THRESHOLD);
    expect(past).toMatchObject({ checked: true, dragging: true });
    expect(endDrag(past)).toMatchObject({ checked: false, dragging: false });
  });

  test('de vuelta: arrepentirse antes de soltar devuelve cada estrella a su lugar', () => {
    let s = startDrag(initialState(true));
    const move = (from: number, to: number) => {
      for (let i = 1; i <= 60; i++) s = step(dragTo(s, from + ((to - from) * i) / 60), DT);
    };
    move(1, 0.2);
    s = run(s, 1);
    // Las estrellas ya se desprendieron, pero nada está decidido.
    expect(s).toMatchObject({ checked: true, dragging: true });
    expect(s.progress).toBeCloseTo(0.2, 9);
    expect(s.burst).toBeGreaterThan(0.35);
    expect(s.burst).toBeLessThan(0.55);
    const away = s.burst;
    move(0.2, 0.9);
    s = run(s, 0.6);
    expect(s.burst).toBeGreaterThan(away + 0.4);
    expect(run(endDrag(s), 5, (v) => { expect(v.checked).toBe(true); })).toMatchObject({ progress: 1, burst: 1 });
  });

  test('si el sistema corta el gesto, la elección no cambia aunque la luna esté lejos', () => {
    let s = startDrag(initialState(true));
    for (const x of [0.6, 0.3, 0.1]) s = step(dragTo(s, x), DT);
    expect(run(cancelDrag(s), 5)).toMatchObject({ checked: true, progress: 1, burst: 1 });
  });

  test('agarrar la luna camino al eclipse no suelta chispas antes de tiempo', () => {
    let s = startDrag(run(toggle(initialState()), 0.15));
    s = dragTo(s, 0.6);
    run(s, 1, (v) => { expect(v.burst).toBe(0); });

    // Tampoco levanta las que todavía estaban cayendo.
    s = startDrag(run(toggle(run(toggle(initialState(true)), 0.8)), 0.1));
    s = dragTo(s, 0.6);
    let before = s.burst;
    expect(before).toBeGreaterThan(0.5);
    run(s, 2, (v) => {
      expect(v.burst).toBeLessThanOrEqual(before);
      before = v.burst;
    });
  });

  test('soltar de vuelta con un tirón hacia el sol no la hace rodar para ese lado', () => {
    let s = run(dragTo(startDrag(initialState(true)), 0), 0.5);
    for (const x of [0.15, 0.3, 0.45]) s = step(dragTo(s, x), DT);
    expect(s.velocity).toBeGreaterThan(1);
    const end = run(endDrag(s), 5, (v) => { expect(v.progress).toBeLessThanOrEqual(0.45 + 1e-9); });
    expect(end).toMatchObject({ checked: false, progress: 0, burst: 0 });
  });

  test('las estrellas siguen a la mano con velocidad limitada, sin rebotar, y vuelven más rápido de lo que salieron', () => {
    let s = dragTo(startDrag(initialState(true)), 0);
    let before = s.burst;
    let fastest = 0;
    let lowest = 1;
    s = run(s, 3, (v) => {
      fastest = Math.max(fastest, (before - v.burst) / DT);
      lowest = Math.min(lowest, v.burst);
      before = v.burst;
    });
    expect(fastest).toBeGreaterThan(0.6);
    expect(fastest).toBeLessThanOrEqual(FOLLOW_RATE + 1e-6);
    expect(s.burst - lowest).toBeLessThan(0.01);
    fastest = 0;
    run(dragTo(s, 1), 1, (v) => { fastest = Math.max(fastest, (v.burst - before) / DT); before = v.burst; });
    expect(fastest).toBeGreaterThan(1.5 / BURST_SECONDS);
  });

  test('tirar hacia el día en plena explosión no sigue sacando chispas', () => {
    let s = startDrag(run(toggle(initialState()), 0.7));
    const from = s.burst;
    expect(from).toBeGreaterThan(0);
    expect(from).toBeLessThan(0.15);
    for (let i = 1; i <= 20; i++) s = step(dragTo(s, s.grabbed * (1 - i / 20)), DT);
    expect(run(s, 2).burst).toBeLessThan(from + 0.05);
  });

  test('una explosión que empieza con la luna en la mano sale a su velocidad', () => {
    let s = startDrag(run(toggle(run(toggle(initialState(true)), 0.8)), 0.1));
    s = run(dragTo(s, 0.6), 0.7);
    let before = s.burst;
    run(dragTo(s, 1), 1, (v) => {
      expect(v.burst - before).toBeLessThan(DT / BURST_SECONDS + 1e-6);
      before = v.burst;
    });
  });

  test('agarrar la luna en plena explosión no la apura', () => {
    let s = run(toggle(initialState()), 1);
    expect(s.burst).toBeGreaterThan(0);
    s = startDrag(s);
    let before = s.burst;
    run(s, 1, (v) => {
      expect(v.burst - before).toBeLessThan(DT / BURST_SECONDS + 1e-6);
      before = v.burst;
    });
  });

  test('la posición queda siempre entre 0 y 1', () => {
    expect(dragTo(startDrag(initialState()), -3).progress).toBe(0);
    expect(dragTo(startDrag(initialState(true)), 3).progress).toBe(1);
  });
});

test('acciones al azar: sin saltos, y en reposo lo visual coincide con `checked`', () => {
  const random = createRandom(2026);
  for (let round = 0; round < 200; round++) {
    let s = initialState();
    for (let i = 0; i < 12; i++) {
      let before = s;
      const action = random();
      if (action < 0.4) s = toggle(s);
      else if (action < 0.6) s = startDrag(s);
      else if (action < 0.8) s = dragTo(s, s.progress + (random() - 0.5) * 0.3);
      else s = endDrag(s);
      expect(s.burst).toBe(before.burst);
      const seconds = random() * 0.8;
      s = run(s, seconds, (now) => {
        expect(Math.abs(now.burst - before.burst)).toBeLessThan(FOLLOW_RATE * DT + 1e-6);
        expect(Math.abs(now.progress - before.progress)).toBeLessThan(0.2);
        before = now;
      });
    }
    s = run(endDrag(s), 6);
    expect(isSettled(s)).toBe(true);
    expect(s.progress).toBe(s.checked ? 1 : 0);
    expect(s.burst).toBe(s.checked ? 1 : 0);
  }
});

test('el resultado casi no depende de los cuadros por segundo', () => {
  const at = (fps: number) => {
    let s = toggle(initialState());
    for (let i = 0; i < fps; i++) s = step(s, 1 / fps);
    return s;
  };
  expect(Math.abs(at(30).burst - at(144).burst)).toBeLessThan(0.02);
  expect(Math.abs(at(30).progress - at(144).progress)).toBeLessThan(0.01);
});

test('una pausa larga no hace saltar la animación', () => {
  const s = run(toggle(initialState()), 1);
  expect(step(s, 60).burst - s.burst).toBeLessThan(0.05);
});

test('con movimiento reducido la escena cambia solo cuando está oculta', () => {
  let before = toggle(initialState());
  const end = run(before, 3, (s) => {
    expect([0, 1]).toContain(s.burst);
    if (s.burst !== before.burst || s.progress !== before.progress) expect(s.veil).toBeGreaterThan(0.9);
    before = s;
  }, true);
  expect(end).toMatchObject({ checked: true, progress: 1, burst: 1, veil: 0 });
});

describe('movimiento reducido y arrastre', () => {
  test('la luna sigue al dedo sin ocultar la escena', () => {
    let s = startDrag(initialState());
    for (const x of [0.1, 0.3, 0.6]) {
      s = step(dragTo(s, x), DT, true);
      expect(s).toMatchObject({ progress: x, veil: 0 });
    }
    s = run(s, 1, undefined, true);
    expect(s).toMatchObject({ progress: 0.6, veil: 0, dragging: true });
  });

  test('si se activa con chispas en el aire y la luna agarrada, no quedan congeladas', () => {
    let s = run(toggle(run(toggle(initialState()), 1.3)), 0.1);
    s = startDrag(s);
    s = dragTo(s, s.progress - 0.1);
    const held = s.progress;
    expect(s.burst).toBeGreaterThan(0);
    expect(run(s, 2, undefined, true)).toMatchObject({ burst: 0, veil: 0, progress: held });
  });
});

describe('hallazgos de la revisión de la etapa 1', () => {
  test('agarrar la luna en viaje y acompañarla no invierte la elección', () => {
    const toDark = run(toggle(initialState()), 0.15);
    expect(toDark.progress).toBeLessThan(0.5);
    const helped = dragTo(startDrag(toDark), toDark.progress + 0.05);
    expect(helped.checked).toBe(true);
    expect(run(endDrag(helped), 6)).toMatchObject({ checked: true, progress: 1, burst: 1 });

    const toLight = run(toggle(initialState(true)), 0.1);
    expect(dragTo(startDrag(toLight), toLight.progress - 0.05).checked).toBe(false);
  });

  test('agarrar la luna en viaje y tirar para el otro lado sí la invierte', () => {
    const toDark = run(toggle(initialState()), 0.15);
    expect(endDrag(dragTo(startDrag(toDark), toDark.progress - 0.05)).checked).toBe(false);
  });

  test('soltar con velocidad no empuja la luna más allá de donde se soltó', () => {
    for (const [checked, release] of [[false, 0.79], [true, 0.51]] as const) {
      for (const frames of [3, 6, 12, 24]) {
        const from = checked ? 1 : 0;
        let s = startDrag(initialState(checked));
        for (let i = 1; i <= frames; i++) s = step(dragTo(s, from + ((release - from) * i) / frames), DT);
        run(endDrag(s), 4, (v) => { expect(Math.abs(v.progress - from)).toBeLessThanOrEqual(Math.abs(release - from) + 1e-9); });
      }
    }
  });

  test('si se vuelve a elegir oscuro con el sol a la vista, las chispas esperan al eclipse', () => {
    let s = run(toggle(initialState(true)), 1.2);
    expect(s.burst).toBeGreaterThan(0);
    expect(s.progress).toBeLessThan(0.1);
    s = toggle(s);
    let before = s.burst;
    run(s, 6, (now) => {
      if (now.burst > before) expect(now.progress).toBeGreaterThanOrEqual(ON_THRESHOLD);
      before = now.burst;
    });
  });
});
