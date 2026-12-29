import type { Horizontal } from './astro';
import { DEG, MENDOZA } from './astro';

export interface Catalog {
  readonly count: number;
  /** Radianes, J2000. */
  readonly ra: Float64Array;
  readonly dec: Float64Array;
  readonly magnitude: Float32Array;
  readonly bv: Float32Array;
}

/** Lee el binario de `scripts/build-stars.mjs`. */
export function decodeCatalog(buffer: ArrayBuffer): Catalog {
  if (buffer.byteLength === 0 || buffer.byteLength % 6 !== 0) throw new Error('Catálogo dañado');
  const view = new DataView(buffer);
  const count = buffer.byteLength / 6;
  const ra = new Float64Array(count);
  const dec = new Float64Array(count);
  const magnitude = new Float32Array(count);
  const bv = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    ra[i] = (view.getUint16(i * 6, true) / 65536) * 2 * Math.PI;
    dec[i] = (view.getInt16(i * 6 + 2, true) / 32767) * (Math.PI / 2);
    magnitude[i] = view.getUint8(i * 6 + 4) / 25 - 2;
    bv[i] = view.getUint8(i * 6 + 5) / 80 - 0.5;
  }
  return { count, ra, dec, magnitude, bv };
}

/** Altura del polo sur celeste: el centro de la proyección, que cae justo detrás del sol. */
const CENTER = -MENDOZA.latitude * DEG;

/** Una unidad de escena (media pantalla) equivale a unos 28° alrededor del polo. */
export const SKY_SCALE = 1 / Math.tan(14 * DEG);

/**
 * Lleva una dirección del cielo al plano de la escena, mirando al sur, con el sol en el origen.
 * Es una proyección estereográfica: conserva la forma de las constelaciones.
 */
export function projectSky({ altitude, azimuth }: Horizontal): { x: number; y: number } {
  const side = azimuth - Math.PI;
  const cosAlt = Math.cos(altitude);
  const sinAlt = Math.sin(altitude);
  const depth = Math.sin(CENTER) * sinAlt + Math.cos(CENTER) * cosAlt * Math.cos(side);
  const scale = SKY_SCALE / (1 + depth);
  return {
    x: scale * cosAlt * Math.sin(side),
    y: scale * (Math.cos(CENTER) * sinAlt - Math.sin(CENTER) * cosAlt * Math.cos(side)),
  };
}
