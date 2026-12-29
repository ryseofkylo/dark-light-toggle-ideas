export type Quality = 'low' | 'medium' | 'high';

export interface Params {
  /** Los valores fijos solo se aceptan con `?test=1`. */
  readonly test: boolean;
  readonly date: string | null;
  readonly time: string | null;
  readonly progress: number | null;
  readonly burst: number | null;
  /** Reloj de la superficie solar, en segundos. */
  readonly seconds: number | null;
  readonly quality: Quality | null;
  readonly forceWebGL: boolean;
  /** `null` deja que decida la pantalla. */
  readonly hdr: boolean | null;
  /** Estos dos también valen fuera del modo de prueba. */
  readonly stats: boolean;
  readonly sound: boolean;
}

/** Lo único que se necesita de `URLSearchParams`; así este módulo no depende del navegador. */
export interface Query {
  get(key: string): string | null;
}

function unit(value: string | null): number | null {
  if (value === null || value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null;
}

/** Entre 1900 y 2100, donde valen las fórmulas de `astro.ts`. */
function isRealDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m || Number(m[1]) < 1900 || Number(m[1]) > 2100) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

export function parseParams(q: Query): Params {
  const test = q.get('test') === '1';
  const get = (key: string): string | null => (test ? q.get(key) : null);
  const date = get('date');
  const time = get('time');
  const quality = get('quality');
  const seconds = get('seconds');
  return {
    test,
    date: date !== null && isRealDate(date) ? date : null,
    time: time !== null && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : null,
    progress: unit(get('progress')),
    burst: unit(get('burst')),
    seconds: seconds !== null && /^\d{1,5}(\.\d+)?$/.test(seconds) ? Number(seconds) : null,
    quality: quality === 'low' || quality === 'medium' || quality === 'high' ? quality : null,
    forceWebGL: get('backend') === 'webgl',
    hdr: get('hdr') === null ? null : get('hdr') === '1',
    stats: q.get('stats') === '1',
    sound: q.get('sound') === '1',
  };
}
