import { OrthographicCamera, Scene } from 'three/webgpu';
import { localParts, requestedInstant, skyInstant } from './core/astro';
import { computeLayout } from './core/layout';
import { createParticles } from './core/particles';
import { parseParams } from './core/params';
import type { Catalog } from './core/sky';
import { decodeCatalog } from './core/sky';
import type { ToggleState } from './core/toggle';
import { initialState, isSettled, step } from './core/toggle';
import catalogUrl from './data/stars.bin?url';
import { bindInput } from './input';
import { createBackdrop } from './render/backdrop';
import { loadMaps, placeholderMaps } from './render/maps';
import { createRenderer, gpuIdle, readFrame } from './render/renderer';
import { createSparks } from './render/sparks';
import { createUniforms } from './render/uniforms';

function find<K extends keyof HTMLElementTagNameMap>(tag: K, id: string): HTMLElementTagNameMap[K] {
  const selector = `${tag}#${id}`;
  const element = document.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!element) throw new Error(`Falta ${selector}`);
  return element;
}

const params = parseParams(new URLSearchParams(location.search));
const quality = params.quality ?? 'high';
const canvas = find('canvas', 'scene');
const button = find('button', 'switch');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// 1. El interruptor. Funciona desde el principio, aunque el dibujo tarde o falle.

let layout = computeLayout(innerWidth, innerHeight);
let state = initialState((params.progress ?? 0) >= 0.5);
let beforeBurst: () => void = () => undefined;

function publish(next: ToggleState): void {
  if (next.checked && !state.checked && next.burst === 0) beforeBurst();
  state = next;
  button.setAttribute('aria-checked', String(state.checked));
  document.documentElement.dataset.theme = state.checked ? 'dark' : 'light';
}

const input = bindInput(button, {
  get: () => state,
  set: publish,
  travelPixels: () => (layout.travel * innerHeight) / 2,
});

function placeButton(): void {
  layout = computeLayout(innerWidth, innerHeight);
  for (const key of ['left', 'top', 'width', 'height'] as const) button.style[key] = `${layout.button[key]}px`;
  button.style.borderRadius = `${layout.button.height / 2}px`;
  input.rebase();
}
addEventListener('resize', placeButton);
placeButton();
publish(state);

// 2. El dibujo.

/** Sin catálogo la explosión funciona igual, pero el cielo queda vacío: nunca se inventan estrellas. */
async function loadCatalog(): Promise<Catalog | null> {
  try {
    const response = await fetch(catalogUrl);
    if (!response.ok) throw new Error(`respondió ${response.status}`);
    return decodeCatalog(await response.arrayBuffer());
  } catch (error) {
    console.warn('No se pudo cargar el catálogo de estrellas.', error);
    return null;
  }
}

let catalog: Catalog | null = null;
const loading = loadCatalog();
const loadingMaps = loadMaps(quality).catch((error: unknown) => {
  console.warn('No se pudieron cargar los mapas de la Luna.', error);
  return null;
});
const { renderer, backend } = await createRenderer(canvas, params.forceWebGL);
const uniforms = createUniforms(quality === 'low');
const scene = new Scene();
const camera = new OrthographicCamera();

/** Sin mapas la luna se ve lisa. Se espera un momento para no mostrarla así si están por llegar. */
const real = await Promise.race([loadingMaps, new Promise<null>((resolve) => setTimeout(resolve, 5000, null))]);
let backdrop = createBackdrop(uniforms, real ?? placeholderMaps());
scene.add(backdrop);
if (!real) {
  void loadingMaps.then((late) => {
    if (!late) return;
    scene.remove(backdrop);
    backdrop = createBackdrop(uniforms, late);
    scene.add(backdrop);
  });
}

let sky = NaN;
let sparks: ReturnType<typeof createSparks> | null = null;

/** Pone las estrellas donde están esta noche. Solo se llama con las chispas dentro del sol, así no se ve. */
function updateSky(): void {
  const instant = skyInstant(requestedInstant(Date.now(), params.date, params.time));
  if (Math.abs(instant - sky) < 60_000) return;
  sky = instant;
  const next = createSparks(uniforms, createParticles(catalog, instant, quality));
  if (sparks) {
    scene.remove(sparks.mesh);
    sparks.dispose();
  }
  sparks = next;
  scene.add(next.mesh);
}
beforeBurst = updateSky;
updateSky();

/** El catálogo ya llegó pero todavía no se dibuja: cambiar las chispas en pleno vuelo sería un salto. */
let skyPending = false;

function showPendingSky(): void {
  const burst = params.burst ?? state.burst;
  const pinned = params.burst !== null;
  if (!skyPending || (!pinned && burst > 0 && burst < 1)) return;
  skyPending = false;
  sky = NaN;
  updateSky();
  uniforms.skyFade.value = burst === 1 && !pinned ? 0 : 1;
  document.documentElement.dataset.sky = 'ready';
}

void loading.then((loaded) => {
  catalog = loaded;
  skyPending = loaded !== null;
  if (!loaded) document.documentElement.dataset.sky = 'missing';
});

function resize(): void {
  renderer.setPixelRatio(Math.min(devicePixelRatio, { low: 1, medium: 1.5, high: 2 }[quality]));
  renderer.setSize(innerWidth, innerHeight, false);
}
addEventListener('resize', resize);
resize();

function draw(): void {
  const progress = params.progress ?? state.progress;
  const burst = params.burst ?? state.burst;
  uniforms.update(layout, progress, burst, renderer.domElement.height, renderer.getPixelRatio());
  const still = params.progress !== null || params.burst !== null || reducedMotion.matches;
  uniforms.time.value = params.seconds ?? (still ? 0 : performance.now() / 1000);
  if (sparks) sparks.mesh.visible = burst > 0;
  renderer.render(scene, camera);
}

let frames = 0;
let busy = false;
let last = performance.now();
function frame(now: number): void {
  const elapsed = (now - last) / 1000;
  publish(step(state, elapsed, reducedMotion.matches));
  last = now;
  showPendingSky();
  uniforms.skyFade.value = Math.min(1, uniforms.skyFade.value + elapsed);
  // El fundido no espera a la placa de video.
  canvas.style.opacity = String(1 - state.veil * state.veil * (3 - 2 * state.veil));
  if (busy) return;
  draw();
  if (renderer.info.render.drawCalls > 0) frames++;
  if (params.test) {
    // En las pruebas sin placa no hay presentación que frene la animación: sin esto se acumulan cuadros en cola.
    busy = true;
    void gpuIdle(renderer).finally(() => { busy = false; });
  }
}

if (params.test) {
  Object.assign(window, {
    __eclipse: {
      read: () => readFrame(renderer, draw),
      /** Cuadros que dibujó la animación, sin contar las lecturas de `read`. */
      frames: () => frames,
      state: () => ({ ...state, settled: isSettled(state) }),
      layout: () => layout,
      sky: () => ({ instant: sky, local: localParts(sky), starCount: sparks?.particles.starCount ?? 0 }),
      /** Adelanta el reloj con los mismos pasos que daría la animación a 60 cuadros por segundo. */
      advance: (seconds: number) => {
        for (let t = 0; t < seconds; t += 1 / 60) publish(step(state, 1 / 60, reducedMotion.matches));
      },
    },
  });
}
draw();
document.documentElement.dataset.backend = backend;
document.documentElement.dataset.ready = 'true';
void renderer.setAnimationLoop(frame);
