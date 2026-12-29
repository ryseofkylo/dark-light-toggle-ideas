import { createHorizon, MENDOZA } from './astro';
import type { Quality } from './params';
import { createRandom } from './random';
import type { Catalog } from './sky';
import { projectSky } from './sky';
import { initialTurn } from './trajectory';

export interface Particles {
  /** Las primeras `starCount` chispas terminan en una estrella; el resto se apaga. */
  readonly count: number;
  readonly starCount: number;
  /** Índice en el catálogo de cada estrella asignada. */
  readonly starIndex: Uint32Array;
  /** 4 valores por chispa. */
  readonly seed: Float32Array;
  /** x, y, distancia, magnitud (o -10 si no es estrella). Las que no son estrella se miden en radios del sol. */
  readonly target: Float32Array;
  /** Color final de la estrella, RGB lineal. */
  readonly tint: Float32Array;
}

export const NOT_A_STAR = -10;

/** Total de chispas y magnitud límite. A menor calidad se dejan afuera las estrellas más tenues. */
export const PARTICLE_QUALITY: Record<Quality, { readonly total: number; readonly faintest: number }> = {
  low: { total: 14_000, faintest: 6.3 },
  medium: { total: 40_000, faintest: 7 },
  // El catálogo llega a 7,5, que guardado en 8 bits se lee como 7,52.
  high: { total: 100_000, faintest: 7.6 },
};

const SEED = 20261;

/** Temperatura a partir del índice B−V (Ballesteros 2012) y color aproximado de cuerpo negro, suavizado. */
export function starColor(bv: number): [number, number, number] {
  const kelvin = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
  const warm = Math.min(1, Math.max(0, (7200 - kelvin) / 4200));
  const cool = Math.min(1, Math.max(0, (kelvin - 7200) / 9000));
  return [1 - 0.38 * cool, 1 - 0.38 * warm - 0.2 * cool, 1 - 0.68 * warm];
}

export function createParticles(catalog: Catalog | null, instant: number, quality: Quality): Particles {
  const { total, faintest } = PARTICLE_QUALITY[quality];
  const random = createRandom(SEED);
  const seed = new Float32Array(total * 4);
  const target = new Float32Array(total * 4);
  const tint = new Float32Array(total * 3).fill(1);
  const starIndex: number[] = [];

  if (catalog) {
    const toHorizon = createHorizon(instant, MENDOZA.latitude, MENDOZA.longitude);
    // El catálogo viene ordenado por brillo: al pasar el límite no queda nada más por mirar.
    for (let i = 0; i < catalog.count && starIndex.length < total; i++) {
      const magnitude = catalog.magnitude[i] ?? 99;
      if (magnitude > faintest) break;
      const position = toHorizon(catalog.ra[i] ?? 0, catalog.dec[i] ?? 0);
      if (position.altitude <= 0) continue;
      const { x, y } = projectSky(position);
      const slot = starIndex.push(i) - 1;
      target.set([x, y, Math.hypot(x, y), magnitude], slot * 4);
      tint.set(starColor(catalog.bv[i] ?? 0.6), slot * 3);
    }
  }

  const starCount = starIndex.length;
  for (let i = 0; i < total; i++) {
    for (let k = 0; k < 4; k++) seed[i * 4 + k] = random();
    if (i >= starCount) {
      // Muchas chispas cerca del sol y pocas lejos.
      const angle = random() * 2 * Math.PI;
      const distance = 1.6 - 2.3 * Math.log(1 - random());
      target.set([Math.cos(angle) * distance, Math.sin(angle) * distance, distance, NOT_A_STAR], i * 4);
    }
    // Las que nacen juntas salen casi juntas: la explosión avanza en lenguas y no como un anillo parejo.
    const birth = Math.atan2(target[i * 4 + 1] ?? 0, target[i * 4] ?? 0) + initialTurn(seed[i * 4 + 3] ?? 0);
    const tongue = 0.5 + 0.27 * Math.sin(3 * birth + 0.6) + 0.23 * Math.sin(7 * birth + 2.1);
    seed[i * 4] = 0.55 * (seed[i * 4] ?? 0) + 0.45 * tongue;
  }
  return { count: total, starCount, starIndex: Uint32Array.from(starIndex), seed, target, tint };
}
