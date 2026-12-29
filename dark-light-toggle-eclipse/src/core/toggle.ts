/**
 * Estado del interruptor. Todo lo que se ve sale de `progress` y `burst`.
 * Funciones puras: reciben un estado y devuelven otro.
 */
export interface ToggleState {
  /** Destino elegido. Es lo que informa `aria-checked`. */
  readonly checked: boolean;
  /** Posición de la luna: 0 a la izquierda, 1 sobre el sol. */
  readonly progress: number;
  /** Velocidad de la luna, en recorridos por segundo. */
  readonly velocity: number;
  /** Fase de la explosión: 0 chispas dentro del sol, 1 estrellas en su lugar. */
  readonly burst: number;
  readonly burstRate: number;
  /** Fundido para movimiento reducido: 1 es escena oculta. */
  readonly veil: number;
  readonly dragging: boolean;
  /** Dónde estaba la luna al agarrarla. */
  readonly grabbed: number;
  /** Fase de la explosión al agarrarla, o al dispararse con ella en la mano. */
  readonly grabbedBurst: number;
  /** Si las chispas ya salieron con esta elección. */
  readonly fired: boolean;
  /** Posición de la luna en el paso anterior, para medir la velocidad del arrastre. */
  readonly previous: number;
}

/** Punto donde el arrastre hacia el sol se confirma y salen las chispas. */
export const ON_THRESHOLD = 0.8;
/** Soltar la luna de este punto para acá devuelve el día. La ida se confirma al cruzar; la vuelta, recién al soltar. */
export const OFF_THRESHOLD = 0.5;
export const BURST_SECONDS = 2.5;
export const RETURN_SECONDS = 2;
export const FADE_SECONDS = 0.35;
/** Tope de velocidad de las estrellas cuando siguen a la mano, en fases por segundo. */
export const FOLLOW_RATE = 0.8;

const SPRING = 6.5;
/** De vuelta la luna rueda más despacio: destapa el sol mientras amanece. */
const RETURN_SPRING = 4;
const RATE_SMOOTHING = 0.12;
/** Más alto, las estrellas rebotan cuando la mano se detiene. */
const FOLLOW_GAIN = 3;
const MAX_STEP = 1 / 120;

export function initialState(checked = false): ToggleState {
  const at = checked ? 1 : 0;
  return { checked, progress: at, velocity: 0, burst: at, burstRate: 0, veil: 0, dragging: false, grabbed: at, grabbedBurst: at, fired: checked, previous: at };
}

export function isSettled(s: ToggleState): boolean {
  const target = s.checked ? 1 : 0;
  return !s.dragging && s.progress === target && s.burst === target && s.veil === 0;
}

export function toggle(s: ToggleState): ToggleState {
  return { ...s, checked: !s.checked, dragging: false, fired: false };
}

export function startDrag(s: ToggleState): ToggleState {
  return { ...s, dragging: true, velocity: 0, grabbed: s.progress, grabbedBurst: s.burst, previous: s.progress };
}

/** Mueve la luna. De ida, al cruzar el umbral el gesto termina y la luna sigue sola. De vuelta sigue en la mano hasta soltarla. */
export function dragTo(s: ToggleState, position: number): ToggleState {
  if (!s.dragging) return s;
  const progress = Math.min(1, Math.max(0, position));
  // Además de pasar el umbral, tiene que ir hacia ese lado: la luna se puede agarrar en pleno viaje.
  const crossed = !s.checked && progress >= ON_THRESHOLD && progress > s.grabbed;
  return crossed
    ? { ...s, progress, checked: true, dragging: false, fired: false }
    : { ...s, progress };
}

export function endDrag(s: ToggleState): ToggleState {
  if (!s.dragging) return s;
  if (s.checked && s.progress <= OFF_THRESHOLD && s.progress < s.grabbed) {
    // Un tirón hacia el sol al soltar no puede volver a taparlo.
    return { ...s, checked: false, dragging: false, fired: false, velocity: Math.min(0, s.velocity) };
  }
  // Sin inercia hacia afuera: soltar antes del umbral nunca puede completar el eclipse.
  const velocity = s.checked ? Math.max(0, s.velocity) : Math.min(0, s.velocity);
  return { ...s, dragging: false, velocity };
}

/** El sistema cortó el gesto: no es una decisión, así que la luna vuelve a donde estaba. */
export function cancelDrag(s: ToggleState): ToggleState {
  return s.dragging ? { ...s, dragging: false, velocity: 0 } : s;
}

export function step(s: ToggleState, seconds: number, reducedMotion = false): ToggleState {
  let next = s;
  // Una pestaña que estuvo oculta puede entregar un intervalo enorme: se acota.
  let left = Math.min(Math.max(0, seconds), 0.1);
  while (left > 1e-9) {
    const dt = Math.min(left, MAX_STEP);
    next = reducedMotion ? stepReduced(next, dt) : stepFull(next, dt);
    left -= dt;
  }
  return next;
}

/** Fase que les toca a las estrellas según dónde tiene la luna la mano. */
const held = (progress: number): number => 0.3 + 0.7 * Math.min(1, progress / 0.94);

function stepFull(s: ToggleState, dt: number): ToggleState {
  const target = s.checked ? 1 : 0;
  let { progress, velocity } = s;
  if (s.dragging) {
    const measured = (progress - s.previous) / dt;
    velocity += (measured - velocity) * 0.3;
  } else {
    // Resorte con amortiguación crítica, en su forma exacta: no depende del tamaño del paso.
    const spring = s.checked || s.burst === 0 ? SPRING : RETURN_SPRING;
    const offset = progress - target;
    const slope = velocity + spring * offset;
    const decay = Math.exp(-spring * dt);
    progress = target + (offset + slope * dt) * decay;
    velocity = (velocity - spring * slope * dt) * decay;
    if (progress < 0 || progress > 1) {
      progress = Math.min(1, Math.max(0, progress));
      velocity = 0;
    }
    if (Math.abs(progress - target) < 5e-4 && Math.abs(velocity) < 5e-3) {
      progress = target;
      velocity = 0;
    }
  }

  // Las chispas salen con el eclipse. Hasta entonces, las que estén en el aire siguen cayendo.
  const fired = s.checked && (s.fired || progress >= ON_THRESHOLD);
  const grabbedBurst = fired && !s.fired ? s.burst : s.grabbedBurst;
  let wanted = fired ? 1 / BURST_SECONDS : -1 / RETURN_SECONDS;
  if (s.dragging && fired) {
    // Con la luna en la mano las estrellas la siguen, para los dos lados. Más allá de donde ya estaban, a paso de explosión.
    const rise = s.burst < grabbedBurst ? FOLLOW_RATE : wanted;
    // Llevarla hacia el día nunca saca más chispas de las que ya había.
    const aim = progress < s.grabbed ? Math.min(held(progress), grabbedBurst) : held(progress);
    wanted = Math.min(rise, Math.max(-FOLLOW_RATE, (aim - s.burst) * FOLLOW_GAIN));
  }
  let burstRate = s.burstRate + (wanted - s.burstRate) * (1 - Math.exp(-dt / RATE_SMOOTHING));
  let burst = s.burst + burstRate * dt;
  if (burst <= 0 || burst >= 1) {
    burst = burst <= 0 ? 0 : 1;
    burstRate = 0;
  }
  const veil = Math.max(0, s.veil - dt / FADE_SECONDS);
  return { ...s, progress, velocity, burst, burstRate, veil, fired, grabbedBurst, previous: progress };
}

/** Sin animar la escena: se oculta, salta al destino y vuelve a aparecer. */
function stepReduced(s: ToggleState, dt: number): ToggleState {
  const target = s.checked ? 1 : 0;
  const progress = s.dragging ? s.progress : target;
  const arrived = s.progress === progress && s.burst === target;
  const moved = { ...s, velocity: 0, burstRate: 0, previous: s.progress };
  if (arrived) return { ...moved, veil: Math.max(0, s.veil - dt / FADE_SECONDS) };
  const veil = Math.min(1, s.veil + dt / FADE_SECONDS);
  return veil < 1 ? { ...moved, veil } : { ...moved, veil, progress, burst: target, fired: s.checked, previous: progress };
}
