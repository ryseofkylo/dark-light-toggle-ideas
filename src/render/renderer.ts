import { RenderTarget, UnsignedByteType, WebGPURenderer } from 'three/webgpu';

export type BackendName = 'webgpu' | 'webgl2';

export async function createRenderer(
  canvas: HTMLCanvasElement,
  forceWebGL: boolean,
): Promise<{ renderer: WebGPURenderer; backend: BackendName }> {
  // Three.js avisa por consola si pide un adaptador y no hay. Se pregunta antes para elegir en silencio.
  let webgl = forceWebGL;
  if (!webgl) {
    const gpu = (navigator as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    const adapter = await gpu?.requestAdapter().catch(() => null);
    webgl = !adapter;
  }
  const renderer = new WebGPURenderer({ canvas, forceWebGL: webgl, antialias: false, alpha: false });
  await renderer.init();
  const isWebGPU = 'isWebGPUBackend' in renderer.backend;
  return { renderer, backend: isWebGPU ? 'webgpu' : 'webgl2' };
}

/** Dibuja un cuadro en una textura y devuelve sus píxeles RGBA de 8 bits, de arriba hacia abajo. */
export async function readFrame(
  renderer: WebGPURenderer,
  draw: () => void,
): Promise<{ width: number; height: number; data: Uint8Array }> {
  const { width, height } = renderer.domElement;
  const target = new RenderTarget(width, height, { type: UnsignedByteType, depthBuffer: false });
  renderer.setOutputRenderTarget(target);
  try {
    draw();
  } finally {
    renderer.setOutputRenderTarget(null);
  }
  const raw = await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height);
  target.dispose();
  const data = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  return { width, height, data };
}
