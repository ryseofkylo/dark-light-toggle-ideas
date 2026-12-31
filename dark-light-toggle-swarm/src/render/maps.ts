import type { Picture } from '../core/pictures';
import type { Surfaces } from '../core/swarm';
import moonColor from '../data/moon-color-2k.webp?url';
import moonRelief from '../data/moon-relief-2k.avif?url';
import sun from '../data/sun-304.webp?url';
import flares from '../data/sun-flares.webp?url';

async function loadPicture(url: string): Promise<Picture> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Sin contexto 2D');
  context.drawImage(image, 0, 0);
  return { width, height, data: context.getImageData(0, 0, width, height).data };
}

export async function loadSurfaces(): Promise<Surfaces> {
  const [a, b, c, d] = await Promise.all([moonColor, moonRelief, sun, flares].map(loadPicture));
  if (!a || !b || !c || !d) throw new Error('Faltan imágenes');
  return { moonColor: a, moonRelief: b, sun: c, flares: d };
}

/** Superficies lisas: con esto se ven la luna y el sol si los datos de NASA no llegan. */
export function plainSurfaces(): Surfaces {
  const plain = (...rgb: number[]): Picture => ({ width: 2, height: 2, data: Array.from({ length: 4 }, () => [...rgb, 255]).flat() });
  return { moonColor: plain(178, 174, 170), moonRelief: plain(128, 128, 117), sun: plain(100, 100, 100), flares: plain(0, 0, 0) };
}
