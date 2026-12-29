/** Medidas de la escena. Unidad: media altura de la pantalla. Origen en el centro, `y` hacia arriba. */
export interface Layout {
  readonly aspect: number;
  readonly grooveRadius: number;
  readonly grooveHalfWidth: number;
  readonly moonRadius: number;
  readonly sunRadius: number;
  readonly startX: number;
  readonly sunX: number;
  readonly travel: number;
  /** Hueco en píxeles CSS, para ubicar el botón. */
  readonly button: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
}

/** Proporciones medidas en el video de referencia. */
const GROOVE_RATIO = 2.11;
const MOON_RATIO = 0.874;
const SUN_RATIO = 0.826;

export function computeLayout(width: number, height: number): Layout {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const aspect = w / h;
  const grooveHalfWidth = Math.min(aspect * 0.84, 0.92);
  const grooveRadius = grooveHalfWidth / GROOVE_RATIO;
  const sunX = grooveHalfWidth - grooveRadius;
  const px = h / 2;
  return {
    aspect,
    grooveRadius,
    grooveHalfWidth,
    moonRadius: grooveRadius * MOON_RATIO,
    sunRadius: grooveRadius * SUN_RATIO,
    startX: -sunX,
    sunX,
    travel: 2 * sunX,
    button: {
      left: w / 2 - grooveHalfWidth * px,
      top: h / 2 - grooveRadius * px,
      width: 2 * grooveHalfWidth * px,
      height: 2 * grooveRadius * px,
    },
  };
}

export function moonX(layout: Layout, progress: number): number {
  return layout.startX + layout.travel * progress;
}

/** Giro de una bola que rueda sin patinar sobre la bandeja, en radianes: vista de arriba, su frente avanza hacia la derecha. */
export function rollAngle(layout: Layout, progress: number): number {
  return (layout.travel * progress) / layout.moonRadius;
}
