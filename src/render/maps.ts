import { LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from 'three/webgpu';
import type { Quality } from '../core/params';
import color2k from '../data/moon-color-2k.webp?url';
import color4k from '../data/moon-color-4k.webp?url';
import relief2k from '../data/moon-relief-2k.webp?url';
import relief4k from '../data/moon-relief-4k.webp?url';
import type { MoonMaps } from './moon';

/** Mapas de un píxel: gris parejo y sin relieve. Se usan hasta que llegan los reales. */
export function placeholderMaps(): MoonMaps {
  const flat = (fill: string): Texture => {
    const canvas = new OffscreenCanvas(1, 1);
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = fill;
      context.fillRect(0, 0, 1, 1);
    }
    return prepare(new Texture(canvas), fill === GRAY);
  };
  return { color: flat(GRAY), relief: flat('rgb(128, 128, 117)') };
}

const GRAY = 'rgb(178, 174, 170)';

function prepare(map: Texture, isColor: boolean): Texture {
  map.colorSpace = isColor ? SRGBColorSpace : NoColorSpace;
  map.wrapS = RepeatWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

export async function loadMaps(quality: Quality): Promise<MoonMaps> {
  const loader = new TextureLoader();
  const [color, relief] = await Promise.all(
    quality === 'high' ? [loader.loadAsync(color4k), loader.loadAsync(relief4k)] : [loader.loadAsync(color2k), loader.loadAsync(relief2k)],
  );
  return { color: prepare(color, true), relief: prepare(relief, false) };
}
