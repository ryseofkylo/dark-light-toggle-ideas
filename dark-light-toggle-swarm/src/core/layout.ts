import type { Quality } from './params';

/** Medidas de la escena en píxeles CSS. Origen en el centro de la pantalla, `y` hacia arriba. */
export interface Layout {
  readonly width: number;
  readonly height: number;
  readonly grooveHeight: number;
  /** De un extremo al otro del recorrido de la perilla. */
  readonly travel: number;
  readonly knobRadius: number;
  /** Radio de la luna y del sol. */
  readonly bodyRadius: number;
  /** Hueco, para ubicar el botón. */
  readonly button: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
}

const GROOVE_RATIO = 2.06;
const KNOB_RATIO = 0.441;
const BODY_RATIO = 0.7;

export function computeLayout(windowWidth: number, windowHeight: number): Layout {
  const width = Math.max(1, windowWidth);
  const height = Math.max(1, windowHeight);
  const grooveHeight = Math.max(24, Math.min(340, (width - 40) / GROOVE_RATIO, (height - 60) * 0.6));
  const grooveWidth = grooveHeight * GROOVE_RATIO;
  const knobRadius = grooveHeight * KNOB_RATIO;
  return {
    width,
    height,
    grooveHeight,
    travel: grooveWidth - grooveHeight,
    knobRadius,
    bodyRadius: knobRadius * BODY_RATIO,
    button: { left: (width - grooveWidth) / 2, top: (height - grooveHeight) / 2, width: grooveWidth, height: grooveHeight },
  };
}

export const knobX = (layout: Layout, progress: number): number => layout.travel * (progress - 0.5);

/** Radio de referencia: el de 1440×900, con 18.000 partículas. */
const REFERENCE_RADIUS = 104.96;
const REFERENCE_COUNT = 18_000;
const SHARE: Record<Quality, number> = { low: 0.55, medium: 1, high: 1 };

/**
 * Cuántas partículas hacen falta. En una esfera más chica van menos: con las mismas, el grano se achicaría
 * hasta desaparecer y parecería una foto. De a 500, para que cambiar un poco la ventana no rehaga todo.
 */
export function particleCount(bodyRadius: number, quality: Quality): number {
  const wanted = REFERENCE_COUNT * (bodyRadius / REFERENCE_RADIUS) ** 1.36 * SHARE[quality];
  return Math.max(1500, Math.round(wanted / 500) * 500);
}
