import { Vector2, Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { Layout } from '../core/layout';
import { moonX, rollAngle } from '../core/layout';
import { ambienceAt } from '../core/ambience';

/** `simple` quita las capas de detalle más finas. Se decide al compilar, así no cuestan nada. */
export function createUniforms(simple: boolean, hdr: boolean) {
  const u = {
    progress: uniform(0),
    burst: uniform(0),
    aspect: uniform(1),
    groove: uniform(new Vector2()),
    moonRadius: uniform(0),
    sunRadius: uniform(0),
    sunX: uniform(0),
    moonX: uniform(0),
    roll: uniform(0),
    /** Luz ambiente, RGB lineal. */
    ambient: uniform(new Vector3()),
    /** Luz de las chispas en vuelo, RGB lineal. */
    sparks: uniform(new Vector3()),
    /** Luz del sol que llega a la escena, de 0 a 1. */
    sunlight: uniform(1),
    /** 0 sol a pleno, 1 brasa: así reaparece mientras las chispas todavía no volvieron. */
    ember: uniform(0),
    /** Brillo máximo respecto del blanco de la página. En pantallas comunes es 1. */
    headroom: uniform(hdr ? 2.5 : 1),
    corona: uniform(0),
    /** Parte del sol tapada, de 0 a 1. */
    coverage: uniform(0),
    /** Segundos, solo para la superficie del sol. */
    time: uniform(0),
    /** Tamaño de un píxel en unidades de la escena. */
    pixel: uniform(0),
    /** Píxeles físicos por píxel CSS. */
    pixelRatio: uniform(1),
    /** Aparición de las estrellas si el catálogo llega cuando ya es de noche. */
    skyFade: uniform(1),
  };
  return {
    ...u,
    simple,
    update(layout: Layout, progress: number, burst: number, pixelHeight: number, pixelRatio: number): void {
      u.progress.value = progress;
      u.burst.value = burst;
      u.aspect.value = layout.aspect;
      u.groove.value.set(layout.grooveHalfWidth, layout.grooveRadius);
      u.moonRadius.value = layout.moonRadius;
      u.sunRadius.value = layout.sunRadius;
      u.sunX.value = layout.sunX;
      u.moonX.value = moonX(layout, progress);
      u.roll.value = rollAngle(layout, progress);
      const ambience = ambienceAt(layout, progress, burst);
      u.ambient.value.set(...ambience.ambient);
      u.sparks.value.set(...ambience.sparks);
      u.sunlight.value = ambience.sunlight;
      u.corona.value = ambience.corona;
      u.coverage.value = ambience.coverage;
      u.ember.value = ambience.ember;
      u.pixel.value = 2 / pixelHeight;
      u.pixelRatio.value = pixelRatio;
    },
  };
}

export type SceneUniforms = ReturnType<typeof createUniforms>;
