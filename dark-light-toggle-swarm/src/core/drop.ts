import type { Layout } from './layout';

/** Direcciones en que se mide el contorno de la gota. */
export const RAYS = 128;

// Medidas en altos del hueco.
/** Película que queda entre la gota apoyada y la pared. */
const FILM = 0.009;
/** Cuánto se redondea el encuentro con la pared: poco al tocar, mucho al apretar. */
const ROUND = 0.041;
const ROUNDER = 0.1;
/** Separación entre la gota y la tira de luz. Contra la pared, la tira se arrima. */
const STRIP_GAP = 0.028;
const STRIP_FILM = 0.003;
const STRIP_ROUND = 0.015;

/** Deformaciones de la gota. En cero es un círculo. */
export interface Bend {
  /** Estirada a lo largo del viaje si es positiva; aplastada si es negativa. */
  readonly two: number;
  /** Cola: positiva deja la punta a la izquierda. */
  readonly three: number;
  /** Ondas chicas. */
  readonly four: number;
}

/** Aplastamiento de la gota apretada a fondo. */
export const FLATTEST = -0.27;

export interface Silhouette {
  /** Del centro al borde en cada dirección, en píxeles CSS y en sentido antihorario desde la derecha. */
  readonly radius: Float32Array;
  /** Por dónde pasa la tira. */
  readonly strip: Float32Array;
  /** Centro de la masa de agua. */
  readonly middle: number;
  readonly width: number;
  readonly height: number;
}

const COS = Float64Array.from({ length: RAYS }, (_, i) => Math.cos((i / RAYS) * 2 * Math.PI));
const SIN = Float64Array.from({ length: RAYS }, (_, i) => Math.sin((i / RAYS) * 2 * Math.PI));

/** El menor de los dos, sin esquina. Nunca supera a ninguno. */
function softMin(a: number, b: number, round: number): number {
  const h = Math.max(round - Math.abs(a - b), 0) / round;
  return Math.min(a, b) - (h * h * round) / 4;
}

/** Desde un punto del eje del hueco hasta su pared, en la dirección dada por su coseno y su seno. */
export function wallDistance(layout: Layout, x: number, cos: number, sin: number): number {
  const r = layout.grooveHeight / 2;
  const half = layout.travel / 2;
  // Contra la parte recta, si cae ahí. Si no, contra la punta redonda de ese lado.
  const straight = r / Math.max(Math.abs(sin), 1e-9);
  const lands = x + straight * cos;
  if (Math.abs(lands) <= half) return straight;
  const d = x - Math.sign(lands) * half;
  return -d * cos + Math.sqrt(Math.max(0, r * r - d * d * sin * sin));
}

/**
 * Contorno de la gota según dónde está y cómo se deformó.
 * Nunca atraviesa la pared, y la superficie que ocupa es siempre la misma: lo que pierde a lo ancho lo gana a lo alto.
 */
export function silhouette(layout: Layout, x: number, bend: Bend): Silhouette {
  const { grooveHeight, knobRadius } = layout;
  const pressed = Math.max(0, bend.two / FLATTEST);
  const [a, b] = [Math.exp(bend.two), Math.exp(-bend.two)];
  // Apretada es más llena que una elipse: así apoya de plano.
  const power = 2 + 0.6 * pressed;
  const free = new Float64Array(RAYS);
  const wall = new Float64Array(RAYS);
  for (let i = 0; i < RAYS; i++) {
    const [c, s] = [COS[i] ?? 0, SIN[i] ?? 0];
    const base = (Math.abs(c / a) ** power + Math.abs(s / b) ** power) ** (-1 / power);
    free[i] = base - bend.three * (4 * c ** 3 - 3 * c) + bend.four * (8 * c ** 4 - 8 * c * c + 1);
    wall[i] = wallDistance(layout, x, c, s);
  }

  const radius = new Float32Array(RAYS);
  const round = (ROUND + ROUNDER * Math.min(1, pressed)) * grooveHeight;
  /** Apoya en la pared una gota de este tamaño y devuelve cuánto ocupa, en gotas en reposo. */
  const fill = (size: number): number => {
    let sum = 0;
    for (let i = 0; i < RAYS; i++) {
      const r = softMin(size * (free[i] ?? 0), (wall[i] ?? 0) - FILM * grooveHeight, round);
      radius[i] = r;
      sum += r * r;
    }
    return sum / (RAYS * knobRadius ** 2);
  };
  // Se busca el tamaño con el que entra la misma agua de siempre.
  let [low, high] = [knobRadius / 2, knobRadius * 3];
  for (let i = 0; i < 24; i++) {
    const size = (low + high) / 2;
    if (fill(size) < 1) low = size;
    else high = size;
  }

  let [middle, height] = [x, 0];
  const strip = new Float32Array(RAYS);
  for (let i = 0; i < RAYS; i++) {
    const r = radius[i] ?? 0;
    middle += (2 * r ** 3 * (COS[i] ?? 0)) / (3 * RAYS * knobRadius ** 2);
    height = Math.max(height, 2 * r * (SIN[i] ?? 0));
    strip[i] = softMin(r + STRIP_GAP * grooveHeight, (wall[i] ?? 0) - STRIP_FILM * grooveHeight, STRIP_ROUND * grooveHeight);
  }
  return { radius, strip, middle, width: (radius[0] ?? 0) + (radius[RAYS / 2] ?? 0), height };
}
