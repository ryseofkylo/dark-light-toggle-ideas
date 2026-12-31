import { HalfFloatType, NodeMaterial, OrthographicCamera, QuadMesh, RenderTarget, Scene } from 'three/webgpu';
import type { Quality } from '../core/params';
import type { Swarm } from '../core/swarm';
import { shadeBackdrop } from './backdrop';
import { shadeGlass } from './glass';
import { createLight } from './light';
import type { BackendName, Frame } from './renderer';
import { createRenderer, gpuIdle, loseDevice, readFrame } from './renderer';
import { createSwarmMesh } from './swarm';
import type { View } from './uniforms';
import { createUniforms } from './uniforms';

export type { View };

export interface Stage {
  readonly backend: BackendName;
  setSwarm(swarm: Swarm): void;
  setQuality(quality: Quality): void;
  resize(): void;
  draw(view: View): void;
  idle(): Promise<void>;
  read(view: View): Promise<Frame>;
  memory(): object;
  /** Pierde la placa a propósito, para las pruebas. */
  lose(): void;
  size(): { width: number; height: number };
  dispose(): void;
}

export interface StageOptions {
  readonly forceWebGL: boolean;
  readonly onLost: () => void;
}

/** La placa se perdió mientras arrancaba. */
export class DeviceLost extends Error {}

const MAX_PIXEL_RATIO: Record<Quality, number> = { low: 1, medium: 1.5, high: 2 };
/** Veces que el vidrio mira la imagen de atrás en cada píxel. */
const TAPS: Record<Quality, number> = { low: 8, medium: 13, high: 20 };

/** Todo lo que vive en la placa de video. Si la placa se pierde, se descarta entero y se crea otro. */
export async function createStage(canvas: HTMLCanvasElement, options: StageOptions): Promise<Stage> {
  let alive = true;
  const start = { ready: false, lost: false };
  const { renderer, backend } = await createRenderer(canvas, options.forceWebGL, () => {
    if (!start.ready) start.lost = true;
    else if (alive) options.onLost();
  });
  if (start.lost) {
    void renderer.dispose();
    throw new DeviceLost();
  }
  start.ready = true;

  const uniforms = createUniforms();
  const light = createLight(uniforms);
  const behind = new RenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const paint = (node: NonNullable<NodeMaterial['fragmentNode']>): QuadMesh => {
    const material = new NodeMaterial();
    material.fragmentNode = node;
    material.depthTest = false;
    material.depthWrite = false;
    return new QuadMesh(material);
  };
  const backdrop = paint(shadeBackdrop(uniforms, light));
  let quality: Quality = 'high';
  let glass: QuadMesh | null = null;
  let mesh: ReturnType<typeof createSwarmMesh> | null = null;

  const resize = (): void => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO[quality]));
    renderer.setSize(innerWidth, innerHeight, false);
    behind.setSize(renderer.domElement.width, renderer.domElement.height);
  };
  const draw = (view: View): void => {
    uniforms.update(view, renderer.getPixelRatio());
    // Primero lo que está detrás del vidrio, en una imagen que no se muestra. Después el vidrio, que la mira.
    renderer.setRenderTarget(behind);
    backdrop.render(renderer);
    if (mesh) renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    glass?.render(renderer);
  };

  return {
    backend,
    setSwarm: (swarm) => {
      if (mesh) {
        scene.remove(mesh.mesh);
        mesh.dispose();
      }
      mesh = createSwarmMesh(uniforms, light, swarm);
      scene.add(mesh.mesh);
    },
    setQuality: (next) => {
      quality = next;
      (glass?.material as NodeMaterial | undefined)?.dispose();
      glass = paint(shadeGlass(uniforms, light, behind.texture, TAPS[next]));
      resize();
    },
    resize,
    draw,
    idle: () => gpuIdle(renderer),
    read: (view) => readFrame(renderer, () => { draw(view); }),
    memory: () => ({ ...renderer.info.memory }),
    lose: () => { loseDevice(renderer); },
    size: () => ({ width: renderer.domElement.width, height: renderer.domElement.height }),
    dispose: () => {
      alive = false;
      void renderer.dispose();
    },
  };
}
