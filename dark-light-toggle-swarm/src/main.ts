import { govern, startGovernor } from './core/governor';
import { computeLayout, particleCount } from './core/layout';
import { parseParams } from './core/params';
import type { Surfaces, Swarm } from './core/swarm';
import { createSwarm } from './core/swarm';
import type { ToggleState } from './core/toggle';
import { initialState, isSettled, restingBend, step } from './core/toggle';
import { bindInput } from './input';
import { loadSurfaces, plainSurfaces } from './render/maps';
import type { Stage, View } from './render/stage';
import { createStage, DeviceLost } from './render/stage';
import { createStats } from './stats';

function find<K extends keyof HTMLElementTagNameMap>(tag: K, id: string): HTMLElementTagNameMap[K] {
  const selector = `${tag}#${id}`;
  const element = document.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!element) throw new Error(`Falta ${selector}`);
  return element;
}

const root = document.documentElement;
const params = parseParams(new URLSearchParams(location.search));
/** En pantallas táctiles se empieza por el nivel medio. Después manda la velocidad medida. */
let governor = startGovernor(params.quality ?? (matchMedia('(pointer: coarse)').matches ? 'medium' : 'high'));
/** La calidad que se está dibujando. `governor` puede haber decidido ya otra. */
let applied = governor.quality;
let canvas = find('canvas', 'scene');
const button = find('button', 'switch');
const motionButton = find('button', 'motion');
const asksReduced = matchMedia('(prefers-reduced-motion: reduce)');
/** La animación es el contenido de la página: se ve siempre, salvo que la persona elija acá el fundido. */
let calm = readCalm();
const reducedMotion = (): boolean => asksReduced.matches && calm;

/** El almacenamiento puede estar bloqueado: entonces la elección dura hasta recargar. */
function readCalm(): boolean {
  try { return localStorage.getItem('motion') === 'reduced'; } catch { return false; }
}

/** El botón solo aparece si el sistema pide menos movimiento: en Windows, con los efectos de animación apagados. */
function showMotionButton(): void {
  motionButton.hidden = !asksReduced.matches;
  motionButton.textContent = calm ? 'Ver animación' : 'Reducir movimiento';
}
motionButton.addEventListener('click', () => {
  calm = !calm;
  try { localStorage.setItem('motion', calm ? 'reduced' : 'full'); } catch { /* Dura hasta recargar. */ }
  showMotionButton();
});
asksReduced.addEventListener('change', showMotionButton);
showMotionButton();

// 1. El interruptor. Funciona desde el principio, aunque el dibujo tarde o falle.

let layout = computeLayout(innerWidth, innerHeight);
let state = initialState((params.progress ?? 0) > 0.5);

function publish(next: ToggleState): void {
  state = next;
  button.setAttribute('aria-checked', String(state.checked));
  root.dataset.theme = state.checked ? 'light' : 'dark';
}

const input = bindInput(button, { get: () => state, set: publish, travelPixels: () => layout.travel });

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

let surfaces: Surfaces | null = null;
let swarm: Swarm | null = null;
let builtFrom: Surfaces | null = null;
const plain = plainSurfaces();

/** Rehace las partículas si cambió la cantidad que corresponde o si llegaron los datos. Las mismas para los dos lados. */
function updateSwarm(): void {
  const count = particleCount(layout.bodyRadius, applied);
  const source = surfaces ?? plain;
  if (swarm?.count === count && builtFrom === source) return;
  swarm = createSwarm(source, count);
  builtFrom = source;
  root.dataset.surface = surfaces ? 'nasa' : 'plain';
  stage?.setSwarm(swarm);
}

let stage: Stage | null = null;
let losses = 0;
let lastLoss = -Infinity;

/** Arma la escena en la placa de video. Si la placa se pierde, vuelve a empezar con un canvas nuevo. */
async function startStage(): Promise<void> {
  const next = await createStage(canvas, {
    // Tras dos pérdidas se deja de insistir con WebGPU.
    forceWebGL: params.forceWebGL || losses >= 2,
    onLost: () => {
      stage = null;
      next.dispose();
      restart();
    },
  });
  next.setQuality(applied);
  if (swarm) next.setSwarm(swarm);
  stage = next;
  busy = false;
  next.draw(view());
  root.dataset.backend = next.backend;
}

/** Empieza de nuevo con un canvas limpio, cada vez con más espera. Pérdidas muy separadas no se suman. */
function restart(): void {
  if (performance.now() - lastLoss > 60_000) losses = 0;
  lastLoss = performance.now();
  losses++;
  root.dataset.losses = String(losses);
  if (losses > 4) {
    reportStart('La placa de video se perdió demasiadas veces.');
    return;
  }
  const fresh = canvas.cloneNode() as HTMLCanvasElement;
  canvas.replaceWith(fresh);
  canvas = fresh;
  setTimeout(() => { startStage().catch(reportStart); }, 250 * losses);
}

/** Sin dibujo, el interruptor sigue andando con formas simples hechas en CSS. */
function reportStart(error: unknown): void {
  if (error instanceof DeviceLost) {
    restart();
    return;
  }
  root.dataset.backend = 'none';
  console.warn('No se pudo iniciar el dibujo.', error);
}

const still = params.progress !== null;

function view(): View {
  return {
    layout,
    progress: params.progress ?? state.progress,
    swarm: Math.min(1, Math.max(0, params.progress ?? state.swarm)),
    bend: params.progress === null ? state : restingBend(params.progress),
    seconds: params.seconds ?? clock,
    zoom: params.zoom,
    lookX: params.lookX,
    lookY: params.lookY,
  };
}

let clock = 0;
let frames = 0;
let busy = false;
let last = performance.now();
let density = devicePixelRatio;

const stats = params.stats
  ? createStats(() => {
      if (!stage) return 'sin dibujo';
      const { width, height } = stage.size();
      return `${stage.backend}\ncalidad ${applied}\n${swarm?.count ?? 0} partículas\n${width}×${height} px`;
    })
  : null;

/** Baja la calidad si la placa no alcanza. El cambio espera a que nada se mueva, y hasta entonces no se vuelve a medir. */
function adapt(elapsed: number): void {
  if (params.test || !stage) return;
  if (governor.quality === applied) governor = govern(governor, elapsed);
  if (governor.quality === applied || !isSettled(state)) return;
  applied = governor.quality;
  stage.setQuality(applied);
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const elapsed = (now - last) / 1000;
  last = now;
  publish(step(state, elapsed, reducedMotion()));
  stats?.(elapsed);
  // El sol no se mueve con movimiento reducido ni con la escena fija. Una pestaña oculta tampoco lo adelanta.
  if (!still && !reducedMotion()) clock += Math.min(Math.max(elapsed, 0), 0.1);
  // El fundido no espera a la placa de video.
  canvas.style.opacity = String(1 - state.veil * state.veil * (3 - 2 * state.veil));
  // Las formas de respaldo siguen a la perilla. Cuestan un estilo, y solo si no hay dibujo.
  if (!stage) button.style.setProperty('--progress', String(Math.min(1, Math.max(0, state.progress))));
  // Pasar la ventana a otro monitor cambia la densidad sin avisar con `resize`.
  if (devicePixelRatio !== density) {
    density = devicePixelRatio;
    stage?.resize();
  }
  if (busy || !stage) return;
  adapt(elapsed);
  // Cambiar las partículas en pleno vuelo sería un salto.
  if (still || isSettled(state)) updateSwarm();
  stage.draw(view());
  frames++;
  if (params.test) {
    // En las pruebas sin placa no hay presentación que frene la animación: sin esto se acumulan cuadros en cola.
    busy = true;
    void stage.idle().finally(() => { busy = false; });
  }
}

addEventListener('resize', () => stage?.resize());

if (params.test) {
  Object.assign(window, {
    __swarm: {
      read: () => stage?.read(view()),
      /** Cuadros que dibujó la animación, sin contar las lecturas de `read`. */
      frames: () => frames,
      state: () => ({ ...state, settled: isSettled(state) }),
      layout: () => layout,
      count: () => swarm?.count,
      /** Recursos vivos en la placa de video según Three.js. */
      memory: () => stage?.memory(),
      lose: () => { stage?.lose(); },
      /** Adelanta el reloj con los mismos pasos que daría la animación a 60 cuadros por segundo. */
      advance: (seconds: number) => {
        for (let t = 0; t < seconds; t += 1 / 60) publish(step(state, 1 / 60, reducedMotion()));
      },
    },
  });
}

// Sin los datos de NASA las esferas se ven lisas. Se espera un momento para no mostrarlas así si están por llegar.
const loading = loadSurfaces().then((loaded) => { surfaces = loaded; }, (error: unknown) => {
  console.warn('No se pudieron cargar los datos de la Luna y el Sol.', error);
});
await Promise.race([loading, new Promise((resolve) => setTimeout(resolve, 2000))]);
updateSwarm();
await startStage().catch(reportStart);
root.dataset.ready = 'true';
requestAnimationFrame(frame);
