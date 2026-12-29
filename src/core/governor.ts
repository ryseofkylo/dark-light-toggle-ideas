import type { Quality } from './params';

export interface Governor {
  readonly quality: Quality;
  readonly count: number;
  readonly total: number;
}

/** Cuadros que se miran antes de decidir. Alcanza con una explosión. */
const WINDOW = 90;
/** Por debajo de 50 cuadros por segundo se baja la calidad. */
const SLOWEST = 1 / 50;

export const startGovernor = (quality: Quality): Governor => ({ quality, count: 0, total: 0 });

/** Baja un nivel si el promedio no alcanza. Nunca vuelve a subir: así no oscila entre dos niveles. */
export function govern(g: Governor, seconds: number): Governor {
  // Una pausa larga es una pestaña oculta o una carga, no una placa lenta.
  if (seconds > 0.25 || g.quality === 'low') return g;
  const count = g.count + 1;
  const total = g.total + seconds;
  if (count < WINDOW) return { ...g, count, total };
  const slow = total / count > SLOWEST;
  return startGovernor(slow ? (g.quality === 'high' ? 'medium' : 'low') : g.quality);
}
