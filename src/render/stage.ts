import { OrthographicCamera, Scene } from 'three/webgpu';
import type { Layout } from '../core/layout';
import type { Particles } from '../core/particles';
import type { Quality } from '../core/params';
import type { Frame } from './renderer';
import { createBackdrop } from './backdrop';
import type { LoadedMaps } from './maps';
import { toTextures } from './maps';
import type { BackendName } from './renderer';
import { createRenderer, gpuIdle, loseDevice, readFrame } from './renderer';
import { createSparks } from './sparks';
import { createUniforms } from './uniforms';

export interface View {
  readonly layout: Layout;
  readonly progress: number;
  readonly burst: number;
  readonly seconds: number;
  /** Aparición de las estrellas, de 0 a 1. */
  readonly skyFade: number;
}

export interface Stage {
  readonly backend: BackendName;
  readonly hdr: boolean;
  setMaps(maps: LoadedMaps | null): void;
  setParticles(particles: Particles): void;
  /** Cambia el nivel y, si vienen, las chispas de ese nivel. */
  setQuality(quality: Quality, particles?: Particles): void;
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
  /** `null` consulta a la pantalla. */
  readonly hdr: boolean | null;
  readonly onLost: () => void;
}

/** La placa se perdió mientras arrancaba. */
export class DeviceLost extends Error {}

const MAX_PIXEL_RATIO: Record<Quality, number> = { low: 1, medium: 1.5, high: 2 };

/** Todo lo que vive en la placa de video. Si la placa se pierde, se descarta entero y se crea otro. */
export async function createStage(canvas: HTMLCanvasElement, options: StageOptions): Promise<Stage> {
  let alive = true;
  const start = { ready: false, lost: false };
  const { renderer, backend, hdr } = await createRenderer(canvas, options.forceWebGL, options.hdr, () => {
    if (!start.ready) start.lost = true;
    else if (alive) options.onLost();
  });
  if (start.lost) {
    void renderer.dispose();
    throw new DeviceLost();
  }
  start.ready = true;
  const scene = new Scene();
  const camera = new OrthographicCamera();
  let quality: Quality = 'high';
  let maps: LoadedMaps | null = null;
  let textures = toTextures(null);
  let uniforms = createUniforms(false, hdr);
  let backdrop: ReturnType<typeof createBackdrop> | null = null;
  let particles: Particles | null = null;
  let sparks: ReturnType<typeof createSparks> | null = null;

  const buildBackdrop = (): void => {
    backdrop?.dispose();
    backdrop = createBackdrop(uniforms, textures);
    scene.add(backdrop.group);
  };
  const buildSparks = (): void => {
    if (sparks) {
      scene.remove(sparks.mesh);
      sparks.dispose();
      sparks = null;
    }
    if (!particles) return;
    sparks = createSparks(uniforms, particles);
    scene.add(sparks.mesh);
  };
  const resize = (): void => {
    renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO[quality]));
    renderer.setSize(innerWidth, innerHeight, false);
  };
  const draw = (view: View): void => {
    if (!backdrop) buildBackdrop();
    uniforms.update(view.layout, view.progress, view.burst, renderer.domElement.height, renderer.getPixelRatio());
    uniforms.time.value = view.seconds;
    uniforms.skyFade.value = view.skyFade;
    sparks?.setFlying(view.burst > 0);
    renderer.render(scene, camera);
  };

  return {
    backend,
    hdr,
    setMaps: (next) => {
      if (next === maps && backdrop) return;
      maps = next;
      textures.color.dispose();
      textures.relief.dispose();
      textures.sun.dispose();
      textures = toTextures(maps);
      buildBackdrop();
    },
    setParticles: (next) => {
      particles = next;
      if (sparks?.count === next.count) sparks.setParticles(next);
      else buildSparks();
    },
    setQuality: (next, nextParticles) => {
      quality = next;
      particles = nextParticles ?? particles;
      uniforms = createUniforms(next === 'low', hdr);
      buildBackdrop();
      buildSparks();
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
