/**
 * Camino de una partícula entre la luna y el sol: función pura de sus dos lugares, su semilla y el avance.
 * Está escrita una sola vez sobre operaciones abstractas. Las pruebas la usan con números
 * y la placa de video con nodos de Three.js, así que no pueden diferir.
 */
export interface Algebra<T> {
  num(value: number): T;
  add(a: T, b: T): T;
  sub(a: T, b: T): T;
  mul(a: T, b: T): T;
  div(a: T, b: T): T;
  min(a: T, b: T): T;
  max(a: T, b: T): T;
  sin(a: T): T;
  cos(a: T): T;
  /** `then` si a < b; si no, `otherwise`. */
  less(a: T, b: T, then: T, otherwise: T): T;
}

export const NUMBERS: Algebra<number> = {
  num: (v) => v,
  add: (a, b) => a + b,
  sub: (a, b) => a - b,
  mul: (a, b) => a * b,
  div: (a, b) => a / b,
  min: Math.min,
  max: Math.max,
  sin: Math.sin,
  cos: Math.cos,
  less: (a, b, then, otherwise) => (a < b ? then : otherwise),
};

export interface Grain<T> {
  /** Lugar en la luna: distancia al centro en radios, ángulo, profundidad y tamaño. */
  readonly moon: readonly [T, T, T, T];
  /** Lugar en el sol: distancia, ángulo que falta girar desde la luna, profundidad y tamaño. */
  readonly sun: readonly [T, T, T, T];
  /** Turno de salida, órbita del remolino y desvío propio, en [0, 1). */
  readonly seed: readonly [T, T, T];
}

export interface GrainState<T> {
  /** Posición en radios del astro, relativa a su centro. */
  readonly x: T;
  readonly y: T;
  readonly depth: T;
  /** En radios del astro. */
  readonly size: T;
  /** Avance propio, de 0 (luna) a 1 (sol). */
  readonly own: T;
  /** Cuánto se fundió con sus vecinas: 1 en su lugar, 0 en viaje. */
  readonly solid: T;
}

const TAU = 2 * Math.PI;
/** Parte del recorrido que se reparte en turnos. */
const STAGGER = 0.42;
const BOUNCE = 2;
/** Tramo inicial y final sin remolino. */
const QUIET = 0.14;
/** Tramo inicial y final en que la partícula se suelta o se funde. */
const FUSE = 0.13;

export function grainAt<T>(o: Algebra<T>, g: Grain<T>, swarm: T): GrainState<T> {
  const [zero, one, two] = [o.num(0), o.num(1), o.num(2)];
  const clamp = (v: T): T => o.min(one, o.max(zero, v));
  const mix = (a: T, b: T, t: T): T => o.add(a, o.mul(o.sub(b, a), t));
  const scale = (v: T, k: number): T => o.mul(v, o.num(k));
  const [moonR, moonAngle, moonZ, moonSize] = g.moon;
  const [sunR, turn, sunZ, sunSize] = g.sun;
  const [s0, lane, s2] = g.seed;

  // Sale primero el lado hacia el que viaja la perilla.
  const side = o.mul(moonR, o.cos(moonAngle));
  const wait = scale(clamp(o.add(scale(o.sub(one, side), 0.31), scale(s0, 0.38))), STAGGER);
  const own = clamp(o.div(o.sub(swarm, wait), o.num(1 - STAGGER)));

  // Se pasa un poco y vuelve, en las dos llegadas.
  const a = o.mul(own, two);
  const b = o.sub(a, two);
  const rise = scale(o.mul(o.mul(a, a), o.sub(scale(a, BOUNCE + 1), o.num(BOUNCE))), 0.5);
  const land = scale(o.add(o.mul(o.mul(b, b), o.add(scale(b, BOUNCE + 1), o.num(BOUNCE))), two), 0.5);
  const eased = o.less(own, o.num(0.5), rise, land);
  // Nada en los extremos y máximo a mitad de camino: es lo que abre el remolino.
  // Se apaga antes de llegar: el último tramo queda para el rebote.
  const middle = clamp(o.div(o.sub(own, o.num(QUIET)), o.num(1 - 2 * QUIET)));
  const hump = scale(o.mul(middle, o.sub(one, middle)), 4);
  const flight = o.mul(o.mul(hump, hump), o.sub(o.num(3), scale(hump, 2)));

  const orbit = o.add(o.num(0.02), scale(lane, 1.08));
  const radius = mix(mix(moonR, sunR, eased), orbit, scale(flight, 0.86));
  const lap = o.mul(o.mul(own, own), o.sub(o.num(3), scale(own, 2)));
  const swirl = o.sub(scale(o.sub(s2, o.num(0.5)), 0.9), scale(radius, 1.1));
  const angle = o.add(o.add(moonAngle, o.mul(turn, eased)), o.add(scale(lap, TAU), o.mul(flight, swirl)));
  // Junta las partículas en tres brazos.
  const arms = o.mul(scale(flight, 0.3), o.sin(o.add(scale(angle, 3), scale(radius, 5))));
  const final = o.add(angle, arms);
  const depth = o.add(mix(moonZ, sunZ, own), scale(o.mul(flight, o.sin(o.add(final, scale(s0, TAU)))), 0.6));
  const near = o.add(one, scale(o.mul(flight, o.sub(depth, o.num(0.6))), 0.35));
  const loose = clamp(scale(o.min(own, o.sub(one, own)), 1 / FUSE));
  const solid = o.sub(one, o.mul(o.mul(loose, loose), o.sub(o.num(3), scale(loose, 2))));
  return {
    x: o.mul(radius, o.cos(final)),
    y: o.mul(radius, o.sin(final)),
    depth,
    size: o.mul(mix(moonSize, sunSize, own), o.mul(near, o.sub(one, scale(flight, 0.08)))),
    own,
    solid,
  };
}
