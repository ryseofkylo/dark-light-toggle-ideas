import { Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import { abs, color, cos, Fn, length, max, min, mix, positionGeometry, sin, smoothstep, varying, vec2, vec4 } from 'three/tsl';
import type { SceneUniforms } from './uniforms';

/** Fondo, hueco, sol y luna con formas planas. Etapa 1: solo para probar la interacción. */
export function createBackdrop(u: SceneUniforms): Mesh {
  const material = new MeshBasicNodeMaterial({ depthTest: false, depthWrite: false });
  material.vertexNode = vec4(positionGeometry.xy, 0, 1);
  const p = varying(positionGeometry.xy.mul(vec2(u.aspect, 1)));

  material.colorNode = Fn(() => {
    const disc = (x: typeof u.sunX) =>
      smoothstep(u.pixel, u.pixel.negate(), length(p.sub(vec2(x, 0))).sub(u.radius));
    const q = abs(p).sub(vec2(u.groove.x.sub(u.groove.y), 0));
    const pill = length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(u.groove.y);
    const inGroove = smoothstep(u.pixel, u.pixel.negate(), pill);

    const back = mix(color('#ece4d4'), color('#141b29'), u.progress);
    const groove = mix(color('#d8cdb8'), color('#0c111b'), u.progress);
    const c = mix(back, groove, inGroove).toVar();
    c.assign(mix(c, color('#f59a23'), disc(u.sunX)));

    // Una marca descentrada deja ver que la luna rueda.
    const local = p.sub(vec2(u.moonX, 0)).div(u.radius);
    const mark = vec2(cos(u.roll), sin(u.roll)).mul(0.55);
    const spot = smoothstep(0.2, 0.17, length(local.sub(mark)));
    const face = mix(color('#a9a59d'), color('#020203'), u.progress);
    c.assign(mix(c, mix(face, face.mul(0.6), spot), disc(u.moonX)));
    return vec4(c, 1);
  })();

  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  return mesh;
}
