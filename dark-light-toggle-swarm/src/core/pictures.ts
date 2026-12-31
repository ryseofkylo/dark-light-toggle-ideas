/** Imagen ya decodificada: cuatro valores de 0 a 255 por píxel, de arriba hacia abajo. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly data: ArrayLike<number>;
}

export type Color = [number, number, number];

/** Lee un punto, con `u` y `v` de 0 a 1 y `v` hacia abajo. Devuelve los valores guardados, de 0 a 1. */
export type Sampler = (u: number, v: number) => Color;

const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

/** Reducir un mapa es lo más caro de armar el enjambre: se hace una vez y sirve para cualquier tamaño de ventana. */
const halves = new WeakMap<Picture, Picture>();

function halve(p: Picture): Picture {
  const known = halves.get(p);
  if (known) return known;
  const width = p.width >> 1;
  const height = p.height >> 1;
  const data = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 3; c++) {
        const i = (2 * y * p.width + 2 * x) * 4 + c;
        const j = i + p.width * 4;
        data[(y * width + x) * 4 + c] = ((p.data[i] ?? 0) + (p.data[i + 4] ?? 0) + (p.data[j] ?? 0) + (p.data[j + 4] ?? 0)) / 4;
      }
    }
  }
  const half = { width, height, data };
  halves.set(p, half);
  return half;
}

/** Promedia la imagen hasta el ancho más cercano al pedido: así cada grano toma el color de toda su zona. */
export function createSampler(picture: Picture, wantedWidth: number, wrap: boolean): Sampler {
  let p = picture;
  while (p.width / wantedWidth > Math.SQRT2 && p.width > 8 && p.height > 8) p = halve(p);
  const { width, height, data } = p;
  return (u, v) => {
    const x = u * width - 0.5;
    const y = v * height - 0.5;
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [x - x0, y - y0];
    const color: Color = [0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const [dx, dy] = [k & 1, k >> 1];
      const share = (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) / 255;
      const column = wrap ? (((x0 + dx) % width) + width) % width : clamp(x0 + dx, 0, width - 1);
      const i = (clamp(y0 + dy, 0, height - 1) * width + column) * 4;
      color[0] += share * (data[i] ?? 0);
      color[1] += share * (data[i + 1] ?? 0);
      color[2] += share * (data[i + 2] ?? 0);
    }
    return color;
  };
}
