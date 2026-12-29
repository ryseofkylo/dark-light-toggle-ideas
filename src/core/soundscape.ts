/** Niveles de cada voz, de 0 a 1, según lo que pasa en la escena. Con todo quieto son cero exacto. */
export interface Soundscape {
  /** La luna rodando sobre la cerámica. */
  readonly roll: number;
  /** Las chispas en el aire. */
  readonly rush: number;
  /** Tono del siseo, en Hz: agudo cerca del sol, grave al alejarse. */
  readonly rushPitch: number;
  /** Golpe grave de la explosión. */
  readonly rumble: number;
  /** Brillo de las estrellas al frenar o desprenderse. */
  readonly shimmer: number;
}

const bell = (v: number, center: number, width: number): number => Math.exp(-(((v - center) / width) ** 2));
const limit = (v: number): number => Math.min(1, v);

export function soundAt(burst: number, progressSpeed: number, burstSpeed: number): Soundscape {
  const flying = limit(Math.abs(burstSpeed) / 0.4);
  return {
    roll: limit(Math.abs(progressSpeed) / 3) ** 0.7,
    rush: flying * bell(burst, 0.22, 0.24),
    rushPitch: 420 + 3400 * Math.exp(-3.2 * burst),
    rumble: flying * bell(burst, 0.1, 0.14),
    shimmer: flying * bell(burst, 0.8, 0.14),
  };
}
