import { LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture } from 'three/webgpu';
import type { Quality } from '../core/params';
import color2k from '../data/moon-color-2k.webp?url';
import color4k from '../data/moon-color-4k.webp?url';
import relief2k from '../data/moon-relief-2k.avif?url';
import relief4k from '../data/moon-relief-4k.avif?url';
import sunSurface from '../data/sun-surface.webp?url';
import type { MoonMaps } from './moon';

const GRAY = 'rgb(178, 174, 170)';
const FLAT = 'rgb(128, 128, 117)';
/** Brillo medio: el sol se ve liso. */
const EVEN = 'rgb(128, 128, 128)';

/** Un píxel parejo: así se ven la luna y el sol hasta que llegan los mapas reales. */
function plain(fill: string): OffscreenCanvas {
  const canvas = new OffscreenCanvas(1, 1);
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = fill;
    context.fillRect(0, 0, 1, 1);
  }
  return canvas;
}

function prepare(image: HTMLImageElement | OffscreenCanvas, isColor: boolean): Texture {
  const map = new Texture(image);
  map.colorSpace = isColor ? SRGBColorSpace : NoColorSpace;
  map.wrapS = RepeatWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

/** Imágenes ya decodificadas. Sirven para volver a armar las texturas si se pierde la placa de video. */
export interface LoadedMaps { readonly color: HTMLImageElement; readonly relief: HTMLImageElement; readonly sun: HTMLImageElement }

export interface SceneMaps extends MoonMaps { readonly sun: Texture }

export function toTextures(maps: LoadedMaps | null): SceneMaps {
  return {
    color: prepare(maps?.color ?? plain(GRAY), true),
    relief: prepare(maps?.relief ?? plain(FLAT), false),
    sun: prepare(maps?.sun ?? plain(EVEN), false),
  };
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function loadMaps(quality: Quality): Promise<LoadedMaps> {
  const [color, relief, sun] = await Promise.all([...(quality === 'high' ? [color4k, relief4k] : [color2k, relief2k]), sunSurface].map(loadImage));
  if (!color || !relief || !sun) throw new Error('Faltan mapas');
  return { color, relief, sun };
}
