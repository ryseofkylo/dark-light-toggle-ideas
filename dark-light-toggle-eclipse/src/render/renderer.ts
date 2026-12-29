import { HalfFloatType, RenderTarget, UnsignedByteType, WebGPURenderer } from 'three/webgpu';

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
  const { device, gl } = renderer.backend as {
    device?: { queue: { onSubmittedWorkDone(): Promise<unknown> } };
    gl?: WebGL2RenderingContext;
  };
  if (device) {
    await device.queue.onSubmittedWorkDone();
    return;
  }
  const fence = gl?.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!gl || !fence) return;
  gl.flush();
  while (!gl.isContextLost() && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) {
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  gl.deleteSync(fence);
}

export async function createRenderer(
  canvas: HTMLCanvasElement,
  forceWebGL: boolean,
  wantHdr: boolean | null,
  onLost: () => void,
): Promise<{ renderer: WebGPURenderer; backend: BackendName; hdr: boolean }> {
  // Three.js avisa por consola si pide un adaptador y no hay. Se pregunta antes para elegir en silencio.
  const webgl = forceWebGL || !(await hasAdapter());
  // Solo WebGPU deja pasar del blanco de la página, y solo si la pantalla lo admite.
  const hdr = !webgl && (wantHdr ?? matchMedia('(dynamic-range: high)').matches);
  const renderer = new WebGPURenderer({
    canvas, forceWebGL: webgl, antialias: false, alpha: false, ...(hdr ? { outputType: HalfFloatType } : {}),
  });
  renderer.onDeviceLost = onLost;
  await renderer.init();
  const isWebGPU = 'isWebGPUBackend' in renderer.backend;
  return { renderer, backend: isWebGPU ? 'webgpu' : 'webgl2', hdr: hdr && isWebGPU };
}

/** Simula que el sistema le quita la placa a la página. */
export function loseDevice(renderer: WebGPURenderer): void {
  const { device, gl } = renderer.backend as { device?: { destroy(): void }; gl?: WebGL2RenderingContext };
  if (device) {
    device.destroy();
    // Three.js no avisa cuando la pérdida la pidió la propia página: se avisa a mano.
    renderer.onDeviceLost({ api: 'WebGPU', message: 'prueba', reason: null, originalEvent: null });
  } else gl?.getExtension('WEBGL_lose_context')?.loseContext();
}

export interface Frame { width: number; height: number; data: Uint8Array }

/** Una textura de lectura por renderer. */
const readTargets = new WeakMap<WebGPURenderer, RenderTarget>();

/** Dibuja un cuadro en una textura y devuelve sus píxeles RGBA de 8 bits, de arriba hacia abajo. */
export async function readFrame(
  renderer: WebGPURenderer,
  draw: () => void,
): Promise<Frame> {
  const { width, height } = renderer.domElement;
  // Se reutiliza la textura: Three.js 0.188 falla en la lectura siguiente si se descarta la anterior.
  const target = readTargets.get(renderer) ?? new RenderTarget(width, height, { type: UnsignedByteType, depthBuffer: false });
  readTargets.set(renderer, target);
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
