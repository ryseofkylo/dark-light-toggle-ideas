import type { Quality } from './params';

export interface Governor {
  readonly quality: Quality;
  readonly count: number;
  readonly total: number;
  /** Cuadros larguísimos seguidos. */
  readonly stalls: number;
}

/** Cuadros que se miran antes de decidir. Alcanza con una explosión. */
const WINDOW = 90;
/** Por debajo de 50 cuadros por segundo se baja la calidad. */
const SLOWEST = 1 / 50;
/** Una pausa suelta es una pestaña oculta o una carga. Varias seguidas son una placa que no puede. */
const STALL = 0.25;
const STALLS = 4;

export const startGovernor = (quality: Quality): Governor => ({ quality, count: 0, total: 0, stalls: 0 });

const lower = (quality: Quality): Quality => (quality === 'high' ? 'medium' : 'low');

/** Baja un nivel si el promedio no alcanza. Nunca vuelve a subir: así no oscila entre dos niveles. */
export function govern(g: Governor, seconds: number): Governor {
  if (g.quality === 'low') return g;
  if (seconds > STALL) {
    const stalls = g.stalls + 1;
    return stalls < STALLS ? { ...g, stalls } : startGovernor(lower(g.quality));
  }
  const count = g.count + 1;
  const total = g.total + seconds;
  if (count < WINDOW) return { ...g, count, total, stalls: 0 };
  return startGovernor(total / count > SLOWEST ? lower(g.quality) : g.quality);
}
