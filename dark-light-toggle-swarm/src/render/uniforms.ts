import { DataTexture, FloatType, RGBAFormat, Vector2 } from 'three/webgpu';
import { atan, float, floor, int, ivec2, mix, mod, screenUV, sqrt, textureLoad, uniform, vec2 } from 'three/tsl';
import type { Bend } from '../core/drop';
import { RAYS, silhouette } from '../core/drop';
import type { Layout } from '../core/layout';
import { knobX } from '../core/layout';
import type { Float, Vec2 } from './nodes';

export interface View {
  readonly layout: Layout;
  readonly progress: number;
  readonly swarm: number;
  readonly bend: Bend;
  readonly seconds: number;
  readonly zoom: number;
  readonly lookX: number;
  readonly lookY: number;
}

export function createUniforms() {
  /** Contorno de la gota: un texel por dirección, con el radio, el radio de la tira y la pendiente. */
  const data = new Float32Array(RAYS * 4);
  const rim = new DataTexture(data, RAYS, 1, RGBAFormat, FloatType);
  rim.needsUpdate = true;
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
    /** Centro del astro: el centro de la masa de agua. */
    bodyX: uniform(0),
    /** Deformación del astro. */
    stretch: uniform(new Vector2(1, 1)),
    pixelRatio: uniform(1),
  };
  return {
    ...values,
    rim,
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
      const drop = silhouette(layout, values.knobX.value, view.bend);
      for (let i = 0; i < RAYS; i++) {
        const [before, after] = [drop.radius[(i + RAYS - 1) % RAYS] ?? 0, drop.radius[(i + 1) % RAYS] ?? 0];
        data.set([drop.radius[i] ?? 0, drop.strip[i] ?? 0, ((after - before) * RAYS) / (4 * Math.PI)], i * 4);
      }
      rim.needsUpdate = true;
      values.bodyX.value = drop.middle;
      // El astro acompaña a la gota, pero se deforma mucho menos.
      const own = (size: number): number => (size / (2 * layout.knobRadius)) ** 0.3;
      values.stretch.value.set(own(drop.width), own(drop.height));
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

/** Contorno de la gota en la dirección de `v`: radio, radio de la tira y pendiente. Une a mano los texeles vecinos. */
export function rimAt(u: SceneUniforms, v: Vec2) {
  const turn = atan(v.y, v.x).div(2 * Math.PI).add(1).mul(RAYS).toVar();
  const i = floor(turn).toVar();
  const at = (k: Float) => textureLoad(u.rim, ivec2(int(mod(k, RAYS)), int(0)));
  return mix(at(i), at(i.add(1)), turn.sub(i));
}

/** Distancia al borde de la gota desde un punto relativo a su centro. Negativa adentro. */
export function dropDistance(u: SceneUniforms, v: Vec2): Float {
  const rim = rimAt(u, v).toVar();
  return v.length().sub(rim.x).div(sqrt(rim.z.div(rim.x).pow(2).add(1)));
}
