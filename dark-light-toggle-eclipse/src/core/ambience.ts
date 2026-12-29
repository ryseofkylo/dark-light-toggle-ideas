import type { Layout } from './layout';
import { moonX } from './layout';

export type Rgb = readonly [number, number, number];

export interface Ambience {
  /** Parte del sol que tapa la luna, de 0 a 1. */
  readonly coverage: number;
  readonly sunlight: number;
  readonly ember: number;
  /** Brillo de la corona. Máximo durante la explosión, tenue en reposo. */
  readonly corona: number;
  /** Luz que las chispas echan sobre la cerámica y la luna, RGB lineal. */
  readonly sparks: Rgb;
  readonly ambient: Rgb;
}

/** Fracción del disco solar que tapa la luna: área de intersección de dos círculos. */
export function coverage(distance: number, sun: number, moon: number): number {
  if (distance >= sun + moon) return 0;
  if (distance <= moon - sun) return 1;
  const a = Math.acos((distance ** 2 + sun ** 2 - moon ** 2) / (2 * distance * sun));
  const b = Math.acos((distance ** 2 + moon ** 2 - sun ** 2) / (2 * distance * moon));
  const kite = 0.5 * Math.sqrt((-distance + sun + moon) * (distance + sun - moon) * (distance - sun + moon) * (distance + sun + moon));
  return (sun ** 2 * a + moon ** 2 * b - kite) / (Math.PI * sun ** 2);
}

const linear = (v: number): number => (v <= 10.31475 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const srgb = (r: number, g: number, b: number): Rgb => [linear(r), linear(g), linear(b)];

/** Color de la cerámica lejos del sol, según cuánto está tapado. Tomado del video y entibiado hacia el crema. */
const STOPS: readonly (readonly [number, Rgb])[] = [
  [0, srgb(233, 227, 219)],
  [0.18, srgb(217, 215, 215)],
  [0.42, srgb(168, 175, 195)],
  [0.78, srgb(76, 87, 116)],
  [0.95, srgb(33, 39, 56)],
  [1, srgb(15, 17, 23)],
];

const smooth = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** El color promedio de las chispas en vuelo: dorado, rosa y violeta, cada vez más tenue. */
function sparkLight(burst: number): Rgb {
  const strength = smooth(0, 0.1, burst) * (1 - smooth(0.12, 0.72, burst));
  const pink = smooth(0.12, 0.36, burst);
  const violet = smooth(0.36, 0.62, burst);
  const at = (a: number, b: number, c: number): number => strength * ((a * (1 - pink) + b * pink) * (1 - violet) + c * violet);
  return [at(1, 0.85, 0.2), at(0.55, 0.13, 0.14), at(0.17, 0.28, 1)];
}

function ambientAt(amount: number): Rgb {
  let i = 1;
  while (i < STOPS.length - 1 && amount > (STOPS[i]?.[0] ?? 1)) i++;
  const [from, a] = STOPS[i - 1] ?? [0, [0, 0, 0]];
  const [to, b] = STOPS[i] ?? [1, [0, 0, 0]];
  const t = (amount - from) / (to - from);
  // En raíz cuadrada el paso entre colores se ve parejo.
  const mix = (x: number, y: number): number => (Math.sqrt(x) * (1 - t) + Math.sqrt(y) * t) ** 2;
  return [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])];
}

/**
 * Todo el ambiente sale de los dos números de la escena.
 * La noche dura mientras haya estrellas: si se destapa el sol con `burst` alto, asoma como una brasa
 * y se enciende a medida que las chispas vuelven.
 */
export function ambienceAt(layout: Layout, progress: number, burst: number): Ambience {
  const covered = coverage(Math.abs(layout.sunX - moonX(layout, progress)), layout.sunRadius, layout.moonRadius);
  const ember = smooth(0.42, 0.96, burst);
  const night = smooth(0.14, 0.76, burst);
  return {
    coverage: covered,
    sunlight: (1 - covered) * (1 - 0.93 * ember),
    ember,
    corona: smooth(0.92, 1, covered) * (1 - 0.5 * smooth(0.45, 1, burst)),
    sparks: sparkLight(burst),
    ambient: ambientAt(Math.max(covered, night)),
  };
}
