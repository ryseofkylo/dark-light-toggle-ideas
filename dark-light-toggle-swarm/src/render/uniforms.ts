import { Vector2 } from 'three/webgpu';
import { float, screenUV, uniform, vec2 } from 'three/tsl';
import type { Layout } from '../core/layout';
import { knobX } from '../core/layout';
import type { Vec2 } from './nodes';

export interface View {
  readonly layout: Layout;
  readonly progress: number;
  readonly swarm: number;
  /** Estiramiento horizontal de la perilla. */
  readonly stretch: number;
  readonly seconds: number;
  readonly zoom: number;
  readonly lookX: number;
  readonly lookY: number;
}

export function createUniforms() {
  const values = {
    /** Tamaño de la página en píxeles CSS. */
    page: uniform(new Vector2(1, 1)),
    progress: uniform(0),
    swarm: uniform(0),
    seconds: uniform(0),
    zoom: uniform(1),
    look: uniform(new Vector2()),
    /** Alto del hueco. Todas las medidas de la luz son proporcionales. */
    groove: uniform(1),
    travel: uniform(1),
    knob: uniform(1),
    body: uniform(1),
    knobX: uniform(0),
    stretch: uniform(new Vector2(1, 1)),
    pixelRatio: uniform(1),
  };
  return {
    ...values,
    update(view: View, pixelRatio: number): void {
      const { layout } = view;
      values.page.value.set(layout.width, layout.height);
      values.progress.value = view.progress;
      values.swarm.value = view.swarm;
      values.seconds.value = view.seconds;
      values.zoom.value = view.zoom;
      values.look.value.set(view.lookX, view.lookY);
      values.groove.value = layout.grooveHeight;
      values.travel.value = layout.travel;
      values.knob.value = layout.knobRadius;
      values.body.value = layout.bodyRadius;
      values.knobX.value = knobX(layout, view.progress);
      // Lo que gana a lo largo lo pierde a lo alto.
      values.stretch.value.set(view.stretch, 1 / Math.sqrt(view.stretch));
      values.pixelRatio.value = pixelRatio;
    },
  };
}

export type SceneUniforms = ReturnType<typeof createUniforms>;

/** Punto de la escena que toca este píxel, en píxeles CSS desde el centro y con `y` hacia arriba. */
export function scenePoint(u: SceneUniforms): Vec2 {
  return vec2(screenUV.x.sub(0.5), float(0.5).sub(screenUV.y)).mul(u.page).div(u.zoom).add(u.look);
}

/** Lo inverso: dónde quedó un punto de la escena en la imagen ya dibujada. */
export function imagePoint(u: SceneUniforms, p: Vec2): Vec2 {
  const s = p.sub(u.look).mul(u.zoom).div(u.page);
  return vec2(s.x.add(0.5), float(0.5).sub(s.y));
}
