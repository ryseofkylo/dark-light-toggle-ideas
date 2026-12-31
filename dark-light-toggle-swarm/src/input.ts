import type { ToggleState } from './core/toggle';
import { cancelDrag, choose, dragTo, endDrag, startDrag, toggle } from './core/toggle';

/** Píxeles que hay que moverse para que un toque pase a ser un arrastre. */
const DRAG_SLOP = 6;
const ARROWS: Readonly<Record<string, boolean>> = { ArrowLeft: false, ArrowDown: false, ArrowRight: true, ArrowUp: true };

export interface InputHost {
  get(): ToggleState;
  set(next: ToggleState): void;
  /** Recorrido de la perilla en píxeles CSS. */
  travelPixels(): number;
}

/** Conecta el botón real con el estado. Devuelve una función para avisar que cambió el tamaño. */
export function bindInput(button: HTMLButtonElement, host: InputHost): { rebase(): void } {
  let pointer: number | null = null;
  let anchorX = 0;
  let anchorProgress = 0;
  let lastX = 0;
  let moved = false;
  let swallowClick = false;

  const anchor = (x: number): void => {
    anchorX = x;
    lastX = x;
    // Cuenta adónde la lleva la mano, que puede ser más allá de la pared.
    anchorProgress = host.get().pull;
  };

  button.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    pointer = e.pointerId;
    moved = false;
    swallowClick = false;
    button.setPointerCapture(e.pointerId);
    anchor(e.clientX);
  });

  button.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    lastX = e.clientX;
    if (!moved) {
      if (Math.abs(e.clientX - anchorX) < DRAG_SLOP) return;
      moved = true;
      swallowClick = true;
      host.set(startDrag(host.get()));
      // Se ancla en el borde de la tolerancia, no en la posición actual: un arrastre veloz trae pocos eventos.
      anchor(anchorX + Math.sign(e.clientX - anchorX) * DRAG_SLOP);
    }
    host.set(dragTo(host.get(), anchorProgress + (e.clientX - anchorX) / host.travelPixels()));
  });

  const finish = (e: PointerEvent): void => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    host.set((e.type === 'pointerup' ? endDrag : cancelDrag)(host.get()));
  };
  button.addEventListener('pointerup', finish);
  button.addEventListener('pointercancel', finish);
  button.addEventListener('lostpointercapture', finish);

  button.addEventListener('keydown', (e) => {
    // Mantener Enter apretado repite la tecla: cuenta una sola vez.
    if (e.repeat) e.preventDefault();
    const side = ARROWS[e.key];
    if (side === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (pointer === null) host.set(choose(host.get(), side));
  });

  button.addEventListener('click', (e) => {
    // El navegador también emite un clic al soltar un arrastre. Los de teclado y lectores de pantalla tienen detail 0.
    if (swallowClick && e.detail > 0) {
      swallowClick = false;
      return;
    }
    // Con la perilla en la mano, el teclado no decide.
    if (!host.get().dragging) host.set(toggle(host.get()));
  });

  return {
    rebase: () => {
      if (pointer !== null) anchor(lastX);
    },
  };
}
