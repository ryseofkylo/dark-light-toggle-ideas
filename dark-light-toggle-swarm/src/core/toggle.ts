import type { Bend } from './drop';
import { FLATTEST } from './drop';
import { FREE } from './layout';

/**
 * Estado del interruptor. Todo lo que se ve sale de `progress` (la perilla) y `swarm` (las partículas).
 * Funciones puras: reciben un estado y devuelven otro.
 */
export interface ToggleState extends Bend {
  /** Lado elegido: falso es noche, verdadero es día. Es lo que informa `aria-checked`. */
  readonly checked: boolean;
  /** Posición de la gota: 0 noche, 1 día. Al rebotar o al apretarla contra la pared se pasa de esos valores. */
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
  /** Adónde la lleva la mano. Fuera de 0 a 1, empuja contra la pared. */
  readonly pull: number;
  /** Cuánto cedió de más por seguir apretada, de 0 a 1. */
  readonly give: number;
  /** Velocidad de cada deformación. */
  readonly twoRate: number;
  readonly threeRate: number;
  readonly fourRate: number;
}

export const FADE_SECONDS = 0.35;

/** Rebote de la perilla: el pico llega a los 0,35 s y se pasa un 9 %. */
const SWING = Math.PI / 0.35;
const BRAKE = -Math.log(0.09) / 0.35;
/** Un tirón fuerte no puede sacar la perilla del hueco. */
const FASTEST = 7;

/** Después de tocar la pared, la gota avanza cada vez menos y nunca más que esto. En recorridos. */
const YIELD = 0.092;
/** Si la mano se queda apretando, cede esta parte más, de a poco. */
const CREEP = 0.24;
const CREEP_SECONDS = 0.7;
/** Lo más lejos que llega, apretada a fondo. */
export const FARTHEST = FREE + YIELD * (1 + CREEP);

/** Ondas de la gota. La segunda es la más lenta; las otras dos van cerca de dos y tres veces más rápido. */
const WAVE = 2 * Math.PI * 3.6;
const WAVES = {
  two: { speed: WAVE, damping: 0.17 },
  three: { speed: WAVE * 1.9, damping: 0.16 },
  four: { speed: WAVE * 3, damping: 0.1 },
};
/** Con la mano apretando casi no ondula: se asienta. */
const HELD_DAMPING = 0.75;
/** En viaje: cuánto se estira y cuánto queda atrás la cola. */
const TRAVEL = { two: 0.1, three: 0.055 };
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
  return {
    checked, progress: at, velocity: 0, swarm: at, swarmRate: 0, veil: 0, dragging: false, previous: at, pull: at, give: 0,
    two: 0, twoRate: 0, three: 0, threeRate: 0, four: 0, fourRate: 0,
  };
}

export function isSettled(s: ToggleState): boolean {
  const target = s.checked ? 1 : 0;
  return !s.dragging && s.progress === target && s.swarm === target && s.veil === 0 && s.two === 0 && s.three === 0 && s.four === 0;
}

/** La perilla se elige; si ya estaba de ese lado, no pasa nada. */
export function choose(s: ToggleState, checked: boolean): ToggleState {
  return s.checked === checked && !s.dragging ? s : { ...s, checked, dragging: false };
}

export function toggle(s: ToggleState): ToggleState {
  return choose(s, !s.checked);
}

/** Lugar de la gota según adónde la lleva la mano: la sigue exacta hasta la pared, y después cede cada vez menos. */
function held(pull: number, give: number): number {
  const side = clamp(pull, 0, 1);
  const excess = Math.abs(pull - side);
  if (excess <= FREE) return pull;
  const room = YIELD * (1 + CREEP * give);
  return side + Math.sign(pull - side) * (FREE + room * (1 - Math.exp(-(excess - FREE) / YIELD)));
}

/** La toma donde está, aunque venga rebotando contra la pared: busca el empuje que la sostendría justo ahí. */
export function startDrag(s: ToggleState): ToggleState {
  const side = clamp(s.progress, 0, 1);
  const past = Math.abs(s.progress - side) - FREE;
  const room = YIELD * (1 + CREEP * s.give);
  const excess = past > 0 ? FREE - YIELD * Math.log(1 - Math.min(past / room, 0.99)) : past + FREE;
  const pull = side + Math.sign(s.progress - side) * excess;
  const progress = held(pull, s.give);
  return { ...s, dragging: true, velocity: 0, pull, progress, previous: progress };
}

/** Cuánto está apretada contra la pared en este lugar: 0 si no la toca, 1 a fondo. */
export function pressure(progress: number): number {
  return clamp((Math.max(progress - 1, -progress) - FREE) / (FARTHEST - FREE), 0, 1);
}

/** Forma en la que se asienta la gota si se queda en este lugar. */
export function restingBend(progress: number): Bend {
  const p = pressure(progress);
  if (p === 0) return { two: 0, three: 0, four: 0 };
  return { two: FLATTEST * p, three: 0, four: 0 };
}

export function dragTo(s: ToggleState, position: number): ToggleState {
  if (!s.dragging) return s;
  // Se redondea a menos de una centésima de píxel: así un mismo lugar es el mismo número, a la ida y a la vuelta.
  const pull = Math.round(position * 1e5) / 1e5;
  return { ...s, pull, progress: held(pull, s.give) };
}

/** Al soltar decide según dónde está la gota y con qué envión viene. Apretada contra la pared, el envión no cuenta. */
export function endDrag(s: ToggleState): ToggleState {
  if (!s.dragging) return s;
  if (pressure(s.progress) > 0) return { ...s, dragging: false, velocity: 0, checked: s.progress > 0.5 };
  return { ...s, dragging: false, checked: s.progress + s.velocity * LOOK_AHEAD > 0.5 };
}

/** El sistema cortó el gesto: no es una decisión, así que la perilla vuelve a donde estaba. */
export function cancelDrag(s: ToggleState): ToggleState {
  return s.dragging ? { ...s, dragging: false, velocity: 0 } : s;
}

/** Resorte que rebota, en su forma exacta: el resultado no depende del tamaño del paso. */
function spring(at: number, rate: number, goal: number, swing: number, brake: number, dt: number): [number, number] {
  const offset = at - goal;
  const slope = (rate + brake * offset) / swing;
  const decay = Math.exp(-brake * dt);
  const c = Math.cos(swing * dt);
  const n = Math.sin(swing * dt);
  return [goal + decay * (offset * c + slope * n), decay * (rate * c - (offset * swing + brake * slope) * n)];
}

/** Las ondas de la gota persiguen la forma que le toca: aplastada si aprieta la pared, estirada y con cola si viaja. */
function ripple(s: ToggleState, progress: number, velocity: number, dt: number) {
  const rest = restingBend(progress);
  const rush = 1 - Math.exp(-((velocity / 3) ** 2));
  const calm = s.dragging && pressure(progress) > 0;
  const wave = (mode: keyof typeof WAVES, at: number, rate: number, goal: number): [number, number] => {
    const { speed } = WAVES[mode];
    const damping = calm ? HELD_DAMPING : WAVES[mode].damping;
    const [next, nextRate] = spring(at, rate, goal, speed * Math.sqrt(1 - damping ** 2), speed * damping, dt);
    // Por debajo de una décima de píxel ya no se ve.
    return Math.abs(next - goal) < 6e-4 && Math.abs(nextRate) < 0.03 ? [goal, 0] : [next, nextRate];
  };
  const [two, twoRate] = wave('two', s.two, s.twoRate, rest.two + TRAVEL.two * rush);
  const [three, threeRate] = wave('three', s.three, s.threeRate, TRAVEL.three * rush * Math.sign(velocity));
  const [four, fourRate] = wave('four', s.four, s.fourRate, rest.four);
  return { two, twoRate, three, threeRate, four, fourRate };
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
  let { progress, velocity, give } = s;
  if (s.dragging) {
    const pushing = Math.max(s.pull - 1, -s.pull) > FREE;
    give = pushing ? 1 + (give - 1) * Math.exp(-dt / CREEP_SECONDS) : 0;
    // Lo que falta ya es una centésima de píxel: se asienta del todo.
    if (give > 0.999) give = 1;
    progress = held(s.pull, give);
  } else {
    const target = s.checked ? 1 : 0;
    [progress, velocity] = spring(progress, velocity, target, SWING, BRAKE, dt);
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
  return { ...s, ...ripple(s, progress, velocity, dt), progress, velocity, give, swarm, swarmRate, veil: Math.max(0, s.veil - dt / FADE_SECONDS) };
}

/** Sin animar la escena: se oculta, salta al destino y vuelve a aparecer. */
function stepReduced(s: ToggleState, dt: number): ToggleState {
  const goal = s.dragging ? s.progress : s.checked ? 1 : 0;
  // Sin ondas: la gota toma directamente la forma que le toca.
  const still = { twoRate: 0, threeRate: 0, fourRate: 0 };
  const moved = { ...s, ...restingBend(s.progress), ...still, velocity: s.dragging ? s.velocity : 0, swarmRate: 0 };
  const swarm = clamp(goal, 0, 1);
  // Con la gota en la mano, el movimiento lo hace la persona.
  if (s.dragging || (s.progress === goal && s.swarm === goal)) return { ...moved, swarm, veil: Math.max(0, s.veil - dt / FADE_SECONDS) };
  const veil = s.veil + dt / FADE_SECONDS;
  return veil < 1 - 1e-9 ? { ...moved, veil } : { ...moved, ...restingBend(goal), veil: 1, progress: goal, swarm };
}
