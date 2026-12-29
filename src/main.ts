import { OrthographicCamera, Scene } from 'three/webgpu';
import { computeLayout } from './core/layout';
import { parseParams } from './core/params';
import type { ToggleState } from './core/toggle';
import { initialState, isSettled, step } from './core/toggle';
import { bindInput } from './input';
import { createBackdrop } from './render/backdrop';
import { createRenderer, readFrame } from './render/renderer';
import { createUniforms } from './render/uniforms';

function find<K extends keyof HTMLElementTagNameMap>(tag: K, id: string): HTMLElementTagNameMap[K] {
  const selector = `${tag}#${id}`;
  const element = document.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!element) throw new Error(`Falta ${selector}`);
  return element;
}

const params = parseParams(new URLSearchParams(location.search));
const canvas = find('canvas', 'scene');
const button = find('button', 'switch');

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const { renderer, backend } = await createRenderer(canvas, params.forceWebGL);
const uniforms = createUniforms();
const scene = new Scene();
const camera = new OrthographicCamera();
scene.add(createBackdrop(uniforms));

let layout = computeLayout(innerWidth, innerHeight);
let state = initialState();

function publish(next: ToggleState): void {
  state = next;
  button.setAttribute('aria-checked', String(state.checked));
  document.documentElement.dataset.theme = state.checked ? 'dark' : 'light';
}

const input = bindInput(button, {
  get: () => state,
  set: publish,
  travelPixels: () => (layout.travel * innerHeight) / 2,
});

function resize(): void {
  layout = computeLayout(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  for (const key of ['left', 'top', 'width', 'height'] as const) button.style[key] = `${layout.button[key]}px`;
  button.style.borderRadius = `${layout.button.height / 2}px`;
  input.rebase();
}
addEventListener('resize', resize);
resize();
publish(state);

function draw(): void {
  const progress = params.progress ?? state.progress;
  const burst = params.burst ?? state.burst;
  uniforms.update(layout, progress, burst, renderer.domElement.height);
  canvas.style.opacity = String(1 - state.veil * state.veil * (3 - 2 * state.veil));
  renderer.render(scene, camera);
}

let frames = 0;
let last = performance.now();
function frame(now: number): void {
  publish(step(state, (now - last) / 1000, reducedMotion.matches));
  last = now;
  draw();
  if (renderer.info.render.drawCalls > 0) frames++;
}

if (params.test) {
  Object.assign(window, {
    __eclipse: {
      read: () => readFrame(renderer, draw),
      /** Cuadros que dibujó la animación, sin contar las lecturas de `read`. */
      frames: () => frames,
      state: () => ({ ...state, settled: isSettled(state) }),
      layout: () => layout,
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
