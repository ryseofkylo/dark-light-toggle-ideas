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

const HEADER = 12;
const MAGIC = 0x31475948; // 'HYG1'

/** Lee el binario de `scripts/build-stars.mjs`. Rechaza cualquier otra cosa: un dato dañado sería una estrella inventada. */
export function decodeCatalog(buffer: ArrayBuffer): Catalog {
  const bytes = new Uint8Array(buffer);
  const head = new DataView(buffer);
  const count = bytes.length > HEADER ? head.getUint32(4, true) : 0;
  let hash = 0x811c9dc5;
  for (let i = HEADER; i < bytes.length; i++) hash = Math.imul(hash ^ (bytes[i] ?? 0), 0x01000193) >>> 0;
  if (count === 0 || head.getUint32(0, true) !== MAGIC || bytes.length !== HEADER + count * 6 || head.getUint32(8, true) !== hash) {
    throw new Error('Catálogo dañado');
  }
  const view = new DataView(buffer, HEADER);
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
