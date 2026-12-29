import { RenderTarget, UnsignedByteType, WebGPURenderer } from 'three/webgpu';

export type BackendName = 'webgpu' | 'webgl2';

interface MinimalGPU { requestAdapter(options: { featureLevel: string }): Promise<object | null> }

/** Pregunta con las mismas opciones que usa Three.js. Un navegador que no contesta cuenta como un no. */
async function hasAdapter(): Promise<boolean> {
  const { gpu } = navigator as { gpu?: MinimalGPU };
  if (!gpu) return false;
  try {
    const timeout = new Promise<null>((resolve) => setTimeout(resolve, 3000, null));
    return (await Promise.race([gpu.requestAdapter({ featureLevel: 'compatibility' }), timeout])) !== null;
  } catch {
    return false;
  }
}

/** Espera a que la placa termine lo pendiente. */
export async function gpuIdle(renderer: WebGPURenderer): Promise<void> {
  const { device } = renderer.backend as { device?: { queue: { onSubmittedWorkDone(): Promise<unknown> } } };
  await device?.queue.onSubmittedWorkDone();
}

export async function createRenderer(
  canvas: HTMLCanvasElement,
  forceWebGL: boolean,
): Promise<{ renderer: WebGPURenderer; backend: BackendName }> {
  // Three.js avisa por consola si pide un adaptador y no hay. Se pregunta antes para elegir en silencio.
  const webgl = forceWebGL || !(await hasAdapter());
  const renderer = new WebGPURenderer({ canvas, forceWebGL: webgl, antialias: false, alpha: false });
  await renderer.init();
  const isWebGPU = 'isWebGPUBackend' in renderer.backend;
  return { renderer, backend: isWebGPU ? 'webgpu' : 'webgl2' };
}

let readTarget: RenderTarget | null = null;

/** Dibuja un cuadro en una textura y devuelve sus píxeles RGBA de 8 bits, de arriba hacia abajo. */
export async function readFrame(
  renderer: WebGPURenderer,
  draw: () => void,
): Promise<{ width: number; height: number; data: Uint8Array }> {
  const { width, height } = renderer.domElement;
  // Se reutiliza la textura: Three.js 0.188 falla en la lectura siguiente si se descarta la anterior.
  readTarget ??= new RenderTarget(width, height, { type: UnsignedByteType, depthBuffer: false });
  const target = readTarget;
  target.setSize(width, height);
  renderer.setOutputRenderTarget(target);
  try {
    draw();
  } finally {
    renderer.setOutputRenderTarget(null);
  }
  const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height);
  const data = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  if (!('isWebGPUBackend' in renderer.backend)) {
    // WebGL entrega las filas de abajo hacia arriba.
    const row = width * 4;
    for (let top = 0, bottom = (height - 1) * row; top < bottom; top += row, bottom -= row) {
      const saved = data.slice(top, top + row);
      data.copyWithin(top, bottom, bottom + row);
      data.set(saved, bottom);
    }
  }
  return { width, height, data };
}
