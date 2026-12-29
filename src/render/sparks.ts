import type { Node } from 'three/webgpu';
import {
  InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry,
} from 'three/webgpu';
import { attribute, color, cos, float, Fn, length, max, min, mix, positionGeometry, pow, sin, smoothstep, step, varying, vec2, vec4 } from 'three/tsl';
import type { Particles } from '../core/particles';
import type { Algebra } from '../core/trajectory';
import { sparkAt } from '../core/trajectory';
import type { SceneUniforms } from './uniforms';

type Float = Node<'float'>;

/** Las mismas operaciones que `NUMBERS`, ejecutadas por la placa de video. */
const NODES: Algebra<Float> = {
  num: (v) => float(v),
  add: (a, b) => a.add(b),
  sub: (a, b) => a.sub(b),
  mul: (a, b) => a.mul(b),
  div: (a, b) => a.div(b),
  min: (a, b) => min(a, b),
  max: (a, b) => max(a, b),
  pow: (a, b) => pow(a, b),
  sin: (a) => sin(a),
  cos: (a) => cos(a),
};

/** Un cuadrado por chispa, dibujado como punto redondo. */
export function createSparks(u: SceneUniforms, particles: Particles) {
  const geometry = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(2, 2);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setIndex(quad.getIndex());
  geometry.setAttribute('sparkSeed', new InstancedBufferAttribute(particles.seed, 4));
  geometry.setAttribute('sparkTarget', new InstancedBufferAttribute(particles.target, 4));
  geometry.setAttribute('sparkTint', new InstancedBufferAttribute(particles.tint, 3));
  geometry.instanceCount = particles.count;

  const material = new MeshBasicNodeMaterial({ depthTest: false, depthWrite: false, transparent: true });
  const seed = attribute<'vec4'>('sparkSeed', 'vec4');
  const target = attribute<'vec4'>('sparkTarget', 'vec4');
  const tint = attribute<'vec3'>('sparkTint', 'vec3');
  const isStar = step(-5, target.w);

  const state = sparkAt(NODES, {
    seed: [seed.x, seed.y, seed.z, seed.w],
    targetX: target.x, targetY: target.y, distance: target.z, isStar,
  }, u.burst, u.sunRadius);

  // Una estrella más brillante se ve más grande; por debajo de cierto tamaño, más tenue.
  const flux = pow(10, target.w.mul(-0.2));
  const starSize = max(flux.mul(5), 0.9);
  const starLight = min(flux.mul(5).add(0.12), 1);
  const sparkSize = seed.y.mul(1).add(0.9);
  const size = mix(sparkSize, starSize, state.star.div(max(state.star.add(state.glow), 1e-4))).mul(u.pixelRatio);
  const center = vec2(u.sunX.add(state.x), state.y);
  const alpha = min(state.glow.add(state.star.mul(starLight).mul(u.skyFade)), 1);

  // El cuadrado deja un píxel de margen para suavizar el borde. Las chispas invisibles no ocupan píxeles.
  const half = size.add(1).mul(u.pixel).mul(step(0.002, alpha));
  const world = center.add(positionGeometry.xy.mul(half));
  material.vertexNode = vec4(world.x.div(u.aspect), world.y, 0, 1);

  const heat = mix(
    mix(color('#ffc24a'), color('#f0709a'), smoothstep(0.1, 0.38, state.age.add(seed.z.mul(0.12)))),
    color('#8f6cf0'), smoothstep(0.34, 0.72, state.age.add(seed.z.mul(0.12))),
  );
  const vColor = varying(vec4(mix(heat, tint, state.star), alpha));
  const vLocal = varying(positionGeometry.xy.mul(size.add(1)));
  const vSize = varying(size);
  const vWorld = varying(world);

  material.colorNode = Fn(() => {
    const dot = smoothstep(vSize.sub(0.5), vSize.add(0.5), length(vLocal)).oneMinus();
    // La luna pasa por delante.
    const uncovered = smoothstep(u.moonRadius.sub(u.pixel), u.moonRadius.add(u.pixel), length(vWorld.sub(vec2(u.moonX, 0))));
    return vec4(vColor.rgb, vColor.a.mul(dot).mul(uncovered));
  })();

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return {
    mesh,
    particles,
    dispose: () => {
      geometry.dispose();
      quad.dispose();
      material.dispose();
    },
  };
}
