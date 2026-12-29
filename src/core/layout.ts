/** Medidas de la escena. Unidad: media altura de la pantalla. Origen en el centro, `y` hacia arriba. */
export interface Layout {
  readonly aspect: number;
  readonly grooveRadius: number;
  readonly grooveHalfWidth: number;
  readonly radius: number;
  readonly startX: number;
  readonly sunX: number;
  readonly travel: number;
  /** Hueco en píxeles CSS, para ubicar el botón. */
  readonly button: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
}

const GROOVE_RATIO = 2.15;

export function computeLayout(width: number, height: number): Layout {
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const aspect = w / h;
  const grooveHalfWidth = Math.min(aspect * 0.84, 1.08);
  const grooveRadius = grooveHalfWidth / GROOVE_RATIO;
  const sunX = grooveHalfWidth - grooveRadius;
  const px = h / 2;
  return {
    aspect,
    grooveRadius,
    grooveHalfWidth,
    radius: grooveRadius * 0.84,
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

/** Ángulo de una bola que rueda sin patinar, en radianes. Negativo: rueda hacia la derecha. */
export function rollAngle(layout: Layout, progress: number): number {
  return -(layout.travel * progress) / layout.radius;
}
