import { FARTHEST } from './toggle';

export type Quality = 'low' | 'medium' | 'high';

export interface Params {
  /** Los valores fijos solo se aceptan con `?test=1`. */
  readonly test: boolean;
  /** Posición de la gota: 0 noche, 1 día. Más allá, apretada contra la pared. */
  readonly progress: number | null;
  /** Reloj de la superficie del sol, en segundos. */
  readonly seconds: number | null;
  readonly quality: Quality | null;
  readonly forceWebGL: boolean;
  /** Acercamiento del dibujo y punto al que mira, en píxeles CSS desde el centro. */
  readonly zoom: number;
  readonly lookX: number;
  readonly lookY: number;
  /** También vale fuera del modo de prueba. */
  readonly stats: boolean;
}

/** Lo único que se necesita de `URLSearchParams`; así este módulo no depende del navegador. */
export interface Query {
  get(key: string): string | null;
}

function number(value: string | null, min: number, max: number): number | null {
  if (value === null || value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
}

export function parseParams(q: Query): Params {
  const test = q.get('test') === '1';
  const get = (key: string): string | null => (test ? q.get(key) : null);
  const quality = get('quality');
  return {
    test,
    progress: number(get('progress'), -FARTHEST, 1 + FARTHEST),
    seconds: number(get('seconds'), 0, 1e5),
    quality: quality === 'low' || quality === 'medium' || quality === 'high' ? quality : null,
    forceWebGL: get('backend') === 'webgl',
    zoom: number(get('zoom'), 1, 8) ?? 1,
    lookX: number(get('x'), -4000, 4000) ?? 0,
    lookY: number(get('y'), -4000, 4000) ?? 0,
    stats: q.get('stats') === '1',
  };
}
