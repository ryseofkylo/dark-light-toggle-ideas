import type { Page } from '@playwright/test';

/** Color promedio de una captura PNG, decodificada en el navegador. */
export async function meanColor(page: Page, png: Buffer): Promise<number[]> {
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
    if (!ctx) throw new Error('Sin contexto 2D');
    ctx.drawImage(bitmap, 0, 0);
    const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (data[i + c] ?? 0);
    return sum.map((v) => Math.round(v / (data.length / 4)));
  }, png.toString('base64'));
}

export interface Frame {
  readonly width: number;
  readonly height: number;
  readonly data: Buffer;
  /** Color RGB en píxeles, con el origen arriba a la izquierda. */
  at(x: number, y: number): number[];
}

interface RawFrame { width: number; height: number; data: Uint8Array }

/** Dibuja el estado actual en una textura y lo lee: funciona igual con WebGPU y con WebGL 2. */
export async function readFrame(page: Page): Promise<Frame> {
  const raw = await page.evaluate(async () => {
    const api = (window as unknown as { __eclipse: { read(): Promise<RawFrame> } }).__eclipse;
    const { width, height, data } = await api.read();
    let text = '';
    for (let i = 0; i < data.length; i += 0x8000) text += String.fromCharCode(...data.subarray(i, i + 0x8000));
    return { width, height, base64: btoa(text) };
  });
  const data = Buffer.from(raw.base64, 'base64');
  return {
    width: raw.width,
    height: raw.height,
    data,
    at: (x, y) => [...data.subarray((y * raw.width + x) * 4, (y * raw.width + x) * 4 + 3)],
  };
}
