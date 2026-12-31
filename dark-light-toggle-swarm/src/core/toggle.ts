/**
 * Estado del interruptor. Todo lo que se ve sale de `progress` (la perilla) y `swarm` (las partículas).
 * Funciones puras: reciben un estado y devuelven otro.
 */
export interface ToggleState {
  /** Lado elegido: falso es noche, verdadero es día. Es lo que informa `aria-checked`. */
  readonly checked: boolean;
  /** Posición de la perilla: 0 noche, 1 día. Al rebotar se pasa un poco de esos valores. */
  readonly progress: number;
  /** Velocidad de la perilla, en recorridos por segundo. */
  readonly velocity: number;
  /** Avance del enjambre: 0 luna, 1 sol. Persigue a la perilla y, si ella está quieta, la iguala. */
  readonly swarm: number;
  readonly swarmRate: number;
  /** Fundido para movimiento reducido: 1 es escena oculta. */
  readonly veil: number;
  readonly dragging: boolean;
  /** Posición de la perilla en el cuadro anterior, para medir el envión. */
  readonly previous: number;
}

export const FADE_SECONDS = 0.35;

/** Rebote de la perilla: el pico llega a los 0,35 s y se pasa un 9 %. */
const SWING = Math.PI / 0.35;
const BRAKE = -Math.log(0.09) / 0.35;
/** Un tirón fuerte no puede sacar la perilla del hueco. */
const FASTEST = 7;
const FARTHEST = 0.12;
/** Al soltar cuenta adónde llegaría la perilla en este tiempo con el envión que trae. */
const LOOK_AHEAD = 0.14;

/** El enjambre tarda cerca de 0,9 s en rearmarse después de un clic. */
const SWARM_RATE = 1.45;
const SWARM_GAIN = 9;
const SWARM_SMOOTHING = 0.05;
const MAX_STEP = 1 / 240;

const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

export function initialState(checked = false): ToggleState {
  const at = checked ? 1 : 0;
  return { checked, progress: at, velocity: 0, swarm: at, swarmRate: 0, veil: 0, dragging: false, previous: at };
}

export function isSettled(s: ToggleState): boolean {
  const target = s.checked ? 1 : 0;
  return !s.dragging && s.progress === target && s.swarm === target && s.veil === 0;
}

/** La perilla se elige; si ya estaba de ese lado, no pasa nada. */
export function choose(s: ToggleState, checked: boolean): ToggleState {
  return s.checked === checked && !s.dragging ? s : { ...s, checked, dragging: false };
}

export function toggle(s: ToggleState): ToggleState {
  return choose(s, !s.checked);
}

export function startDrag(s: ToggleState): ToggleState {
  const progress = clamp(s.progress, 0, 1);
  return { ...s, dragging: true, velocity: 0, progress, previous: progress };
}

export function dragTo(s: ToggleState, position: number): ToggleState {
  // Se redondea a menos de una centésima de píxel: así un mismo lugar es el mismo número, a la ida y a la vuelta.
  return s.dragging ? { ...s, progress: clamp(Math.round(position * 1e5) / 1e5, 0, 1) } : s;
}

/** Al soltar decide según dónde está la perilla y con qué envión viene. */
export function endDrag(s: ToggleState): ToggleState {
  if (!s.dragging) return s;
  return { ...s, dragging: false, checked: s.progress + s.velocity * LOOK_AHEAD > 0.5 };
}

/** El sistema cortó el gesto: no es una decisión, así que la perilla vuelve a donde estaba. */
export function cancelDrag(s: ToggleState): ToggleState {
  return s.dragging ? { ...s, dragging: false, velocity: 0 } : s;
}

/** Cuánto se estira la perilla en el sentido en que se mueve. Quieta vale 1. */
export function stretch(velocity: number): number {
  return 1 + 0.09 * (1 - Math.exp(-((velocity / 3.2) ** 2)));
}

export function step(s: ToggleState, seconds: number, reducedMotion = false): ToggleState {
  // Una pestaña que estuvo oculta puede entregar un intervalo enorme: se acota.
  const elapsed = clamp(seconds, 0, 0.1);
  if (elapsed < 1e-6) return s;
  let next = s;
  if (s.dragging) {
    const measured = clamp((s.progress - s.previous) / elapsed, -FASTEST, FASTEST);
    next = { ...s, velocity: s.velocity + (measured - s.velocity) * (1 - Math.exp(-elapsed / 0.04)) };
  }
  const steps = Math.ceil(elapsed / MAX_STEP);
  for (let i = 0; i < steps; i++) next = reducedMotion ? stepReduced(next, elapsed / steps) : stepFull(next, elapsed / steps);
  return { ...next, previous: next.progress };
}

function stepFull(s: ToggleState, dt: number): ToggleState {
  let { progress, velocity } = s;
  if (!s.dragging) {
    // Resorte que rebota, en su forma exacta: no depende del tamaño del paso.
    const target = s.checked ? 1 : 0;
    const offset = progress - target;
    const slope = (velocity + BRAKE * offset) / SWING;
    const decay = Math.exp(-BRAKE * dt);
    const c = Math.cos(SWING * dt);
    const n = Math.sin(SWING * dt);
    progress = target + decay * (offset * c + slope * n);
    velocity = decay * (velocity * c - (offset * SWING + BRAKE * slope) * n);
    if (progress < -FARTHEST || progress > 1 + FARTHEST) {
      progress = clamp(progress, -FARTHEST, 1 + FARTHEST);
      velocity = 0;
    }
    if (Math.abs(progress - target) < 5e-4 && Math.abs(velocity) < 1e-2) {
      progress = target;
      velocity = 0;
    }
  }

  const goal = clamp(progress, 0, 1);
  const wanted = clamp((goal - s.swarm) * SWARM_GAIN, -SWARM_RATE, SWARM_RATE);
  let swarmRate = s.swarmRate + (wanted - s.swarmRate) * (1 - Math.exp(-dt / SWARM_SMOOTHING));
  let swarm = clamp(s.swarm + swarmRate * dt, 0, 1);
  if (Math.abs(goal - swarm) < 6e-4 && Math.abs(swarmRate) < 0.02) {
    swarm = goal;
    swarmRate = 0;
  }
  return { ...s, progress, velocity, swarm, swarmRate, veil: Math.max(0, s.veil - dt / FADE_SECONDS) };
}

/** Sin animar la escena: se oculta, salta al destino y vuelve a aparecer. */
function stepReduced(s: ToggleState, dt: number): ToggleState {
  const goal = s.dragging ? s.progress : s.checked ? 1 : 0;
  const moved = { ...s, velocity: s.dragging ? s.velocity : 0, swarmRate: 0 };
  // Con la perilla en la mano, el movimiento lo hace la persona.
  if (s.dragging || (s.progress === goal && s.swarm === goal)) return { ...moved, swarm: goal, veil: Math.max(0, s.veil - dt / FADE_SECONDS) };
  const veil = s.veil + dt / FADE_SECONDS;
  return veil < 1 - 1e-9 ? { ...moved, veil } : { ...moved, veil: 1, progress: goal, swarm: goal };
}
