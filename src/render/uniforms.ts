import { Vector2 } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { Layout } from '../core/layout';
import { moonX, rollAngle } from '../core/layout';

export function createUniforms() {
  const u = {
    progress: uniform(0),
    burst: uniform(0),
    aspect: uniform(1),
    groove: uniform(new Vector2()),
    radius: uniform(0),
    sunX: uniform(0),
    moonX: uniform(0),
    roll: uniform(0),
    /** Tamaño de un píxel en unidades de la escena. */
    pixel: uniform(0),
    /** Píxeles físicos por píxel CSS. */
    pixelRatio: uniform(1),
    /** Aparición de las estrellas si el catálogo llega cuando ya es de noche. */
    skyFade: uniform(1),
  };
  return {
    ...u,
    update(layout: Layout, progress: number, burst: number, pixelHeight: number, pixelRatio: number): void {
      u.progress.value = progress;
      u.burst.value = burst;
      u.aspect.value = layout.aspect;
      u.groove.value.set(layout.grooveHalfWidth, layout.grooveRadius);
      u.radius.value = layout.radius;
      u.sunX.value = layout.sunX;
      u.moonX.value = moonX(layout, progress);
      u.roll.value = rollAngle(layout, progress);
      u.pixel.value = 2 / pixelHeight;
      u.pixelRatio.value = pixelRatio;
    },
  };
}

export type SceneUniforms = ReturnType<typeof createUniforms>;
