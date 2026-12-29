import { localParts, requestedInstant, skyInstant } from './core/astro';
import { govern, startGovernor } from './core/governor';
import { computeLayout } from './core/layout';
import type { Particles } from './core/particles';
import { createParticles } from './core/particles';
import { parseParams } from './core/params';
import type { Catalog } from './core/sky';
import { decodeCatalog } from './core/sky';
import type { ToggleState } from './core/toggle';
import { initialState, isSettled, step } from './core/toggle';
import catalogUrl from './data/stars.bin?url';
import { bindInput } from './input';
import type { LoadedMaps } from './render/maps';
import { loadMaps } from './render/maps';
import type { Stage, View } from './render/stage';
import { createStage, DeviceLost } from './render/stage';
import { createSound } from './sound';
import { createStats } from './stats';

function find<K extends keyof HTMLElementTagNameMap>(tag: K, id: string): HTMLElementTagNameMap[K] {
  const selector = `${tag}#${id}`;
  const element = document.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!element) throw new Error(`Falta ${selector}`);
  return element;
}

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
let maps: LoadedMaps | null = null;
let lightMaps: LoadedMaps | null = null;
let particles: Particles | null = null;
let sky = NaN;
let skyFade = 1;
const loading = loadCatalog();
const wantsLarge = (): boolean => governor.quality === 'high';
/** Primero los mapas livianos. Los grandes llegan después y solo con calidad alta. */
async function loadMoon(): Promise<void> {
  try {
    maps = lightMaps = await loadMaps('medium');
    if (!wantsLarge()) return;
    await firstDraw;
    const large = await loadMaps('high');
    // La calidad pudo bajar durante la descarga.
    if (wantsLarge()) maps = large;
  } catch (error) {
    console.warn('No se pudieron cargar los mapas de la Luna.', error);
  }
}
let drawn: () => void = () => undefined;
const firstDraw = new Promise<void>((resolve) => { drawn = resolve; });

/** Pone las estrellas donde están esta noche. Solo se llama con las chispas dentro del sol, así no se ve. */
function updateSky(): void {
  const instant = skyInstant(requestedInstant(Date.now(), params.date, params.time));
  if (Math.abs(instant - sky) < 60_000) return;
  sky = instant;
  particles = createParticles(catalog, instant, governor.quality);
  stage?.setParticles(particles);
}
beforeBurst = updateSky;

/** El catálogo ya llegó pero todavía no se dibuja: cambiar las chispas en pleno vuelo sería un salto. */
let skyPending = false;

function showPendingSky(): void {
  const burst = params.burst ?? state.burst;
  const pinned = params.burst !== null;
  if (!skyPending || (!pinned && burst > 0 && burst < 1)) return;
  skyPending = false;
  sky = NaN;
  updateSky();
  skyFade = burst === 1 && !pinned ? 0 : 1;
  document.documentElement.dataset.sky = 'ready';
}

void loading.then((loaded) => {
  catalog = loaded;
  skyPending = loaded !== null;
  if (!loaded) document.documentElement.dataset.sky = 'missing';
});

let stage: Stage | null = null;
let losses = 0;
let lastLoss = -Infinity;

/** Arma la escena en la placa de video. Si la placa se pierde, vuelve a empezar con un canvas nuevo. */
async function startStage(): Promise<void> {
  const next = await createStage(canvas, {
    // Tras dos pérdidas se deja de insistir con WebGPU.
    forceWebGL: params.forceWebGL || losses >= 2,
    hdr: params.hdr,
    onLost: () => {
      stage = null;
      next.dispose();
      restart();
    },
  });
  next.setQuality(applied);
  next.setMaps(maps);
  if (particles) next.setParticles(particles);
  stage = next;
  busy = false;
  next.draw(view());
  document.documentElement.dataset.backend = next.backend;
}

/** Empieza de nuevo con un canvas limpio, cada vez con más espera. Pérdidas muy separadas no se suman. */
function restart(): void {
  if (performance.now() - lastLoss > 60_000) losses = 0;
  lastLoss = performance.now();
  losses++;
  document.documentElement.dataset.losses = String(losses);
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
  document.documentElement.dataset.backend = 'none';
  console.warn('No se pudo iniciar el dibujo.', error);
}

function view(): View {
  return {
    layout,
    progress: params.progress ?? state.progress,
    burst: params.burst ?? state.burst,
    seconds: params.seconds ?? clock,
    skyFade,
  };
}

const still = params.progress !== null || params.burst !== null;
let clock = 0;
let frames = 0;
let busy = false;
let last = performance.now();
let density = devicePixelRatio;
let skyChecked = last;
const sound = createSound();

const stats = params.stats
  ? createStats(() => {
      if (!stage) return 'sin dibujo';
      const { width, height } = stage.size();
      return `${stage.backend}${stage.hdr ? ' HDR' : ''}\ncalidad ${applied}\n${width}×${height} px`;
    })
  : null;

/** Baja la calidad si la placa no alcanza. El cambio espera a que nada se mueva, y hasta entonces no se vuelve a medir. */
function adapt(elapsed: number): void {
  if (params.test || !stage) return;
  if (governor.quality === applied) governor = govern(governor, elapsed);
  if (governor.quality === applied || !isSettled(state)) return;
  applied = governor.quality;
  // Mismo instante: de noche las estrellas que quedan no se mueven.
  particles = createParticles(catalog, sky, applied);
  if (maps) maps = lightMaps;
  stage.setQuality(applied, particles);
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const elapsed = (now - last) / 1000;
  last = now;
  publish(step(state, elapsed, reducedMotion()));
  sound.update(state, elapsed);
  stats?.(elapsed);
  // El sol no se mueve con movimiento reducido ni con la escena fija. Una pestaña oculta tampoco lo adelanta.
  if (!still && !reducedMotion()) clock += Math.min(Math.max(elapsed, 0), 0.1);
  showPendingSky();
  skyFade = Math.min(1, skyFade + elapsed);
  // El fundido no espera a la placa de video.
  canvas.style.opacity = String(1 - state.veil * state.veil * (3 - 2 * state.veil));
  // Las formas de respaldo siguen a la luna. Cuestan un estilo, y solo si no hay dibujo.
  if (!stage) button.style.setProperty('--progress', String(state.progress));
  // Pasar la ventana a otro monitor cambia la densidad sin avisar con `resize`.
  if (devicePixelRatio !== density) {
    density = devicePixelRatio;
    stage?.resize();
  }
  // El cielo se pone al día mientras nada se mueve, para no trabar el clic.
  if (!still && !params.test && state.burst === 0 && isSettled(state) && now - skyChecked > 5000) {
    skyChecked = now;
    updateSky();
  }
  if (busy || !stage) return;
  adapt(elapsed);
  // Cambiar los mapas en movimiento sería un salto.
  if (still || isSettled(state)) stage.setMaps(maps);
  stage.draw(view());
  frames++;
  if (params.test) {
    // En las pruebas sin placa no hay presentación que frene la animación: sin esto se acumulan cuadros en cola.
    busy = true;
    void stage.idle().finally(() => { busy = false; });
  }
}

addEventListener('resize', () => stage?.resize());

/** El sonido arranca apagado. La tecla M lo cambia; con `?sound=1` se enciende al primer gesto. */
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'm' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) sound.set(!sound.isOn());
});
if (params.sound) {
  const wake = (e: Event): void => {
    removeEventListener('pointerup', wake);
    removeEventListener('keydown', wake);
    if (!(e instanceof KeyboardEvent && e.key.toLowerCase() === 'm')) sound.set(true);
  };
  addEventListener('pointerup', wake);
  addEventListener('keydown', wake);
}

if (params.test) {
  Object.assign(window, {
    __eclipse: {
      read: () => stage?.read(view()),
      /** Cuadros que dibujó la animación, sin contar las lecturas de `read`. */
      frames: () => frames,
      state: () => ({ ...state, settled: isSettled(state) }),
      layout: () => layout,
      /** Recursos vivos en la placa de video según Three.js. */
      memory: () => stage?.memory(),
      lose: () => { stage?.lose(); },
      sound: () => sound.output(),
      hdr: () => stage?.hdr,
      sky: () => ({ instant: sky, local: localParts(sky), starCount: particles?.starCount ?? 0 }),
      /** Adelanta el reloj con los mismos pasos que daría la animación a 60 cuadros por segundo. */
      advance: (seconds: number) => {
        for (let t = 0; t < seconds; t += 1 / 60) publish(step(state, 1 / 60, reducedMotion()));
      },
    },
  });
}

updateSky();
// Sin mapas la luna se ve lisa. Se espera un momento para no mostrarla así si están por llegar.
const moon = loadMoon();
await Promise.race([
  moon,
  new Promise<void>((resolve) => {
    const started = performance.now();
    const check = (): void => { if (maps || performance.now() - started > 2000) resolve(); else setTimeout(check, 30); };
    check();
  }),
]);
await startStage().catch(reportStart);
drawn();
// Con la escena fija, las capturas de calidad alta esperan los mapas grandes.
if (params.test && still) await Promise.race([moon, new Promise((resolve) => setTimeout(resolve, 5000))]);
document.documentElement.dataset.ready = 'true';
requestAnimationFrame(frame);
