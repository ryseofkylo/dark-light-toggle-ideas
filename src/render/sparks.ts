import type { Node } from 'three/webgpu';
import {
  CustomBlending, OneFactor, OneMinusSrcAlphaFactor, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry,
} from 'three/webgpu';
import { attribute, color, cos, exp, float, Fn, fract, length, max, min, mix, positionGeometry, pow, select, sin, smoothstep, step, varying, vec2, vec4 } from 'three/tsl';
import type { Particles } from '../core/particles';
import type { Algebra } from '../core/trajectory';
import { sparkAt } from '../core/trajectory';
import { falling } from './shading';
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

/** Mitad del tiempo de exposición de cada trazo, en unidades de `burst`. */
const EXPOSURE = 0.009;

/**
 * Un rectángulo por chispa: un trazo mientras vuela y un punto cuando ya es estrella.
 * Cada noche cambia solo los datos: rehacer el material frenaría el comienzo de la explosión.
 */
export function createSparks(u: SceneUniforms, particles: Particles) {
  const geometry = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(2, 2);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setIndex(quad.getIndex());
  const attributes = {
    seed: new InstancedBufferAttribute(particles.seed.slice(), 4),
    target: new InstancedBufferAttribute(particles.target.slice(), 4),
    tint: new InstancedBufferAttribute(particles.tint.slice(), 3),
  };
  geometry.setAttribute('sparkSeed', attributes.seed);
  geometry.setAttribute('sparkTarget', attributes.target);
  geometry.setAttribute('sparkTint', attributes.tint);

  const material = new MeshBasicNodeMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
  const seed = attribute<'vec4'>('sparkSeed', 'vec4');
  const target = attribute<'vec4'>('sparkTarget', 'vec4');
  const tint = attribute<'vec3'>('sparkTint', 'vec3');
  const isStar = step(-5, target.w);

  const at = (burst: Float) => sparkAt(NODES, {
    seed: [seed.x, seed.y, seed.z, seed.w],
    targetX: target.x, targetY: target.y, distance: target.z, isStar,
  }, burst, u.sunRadius);
  // Exposición larga: el trazo une dos instantes de la misma trayectoria. Es igual a la ida y a la vuelta.
  const state = at(u.burst);
  const before = at(max(u.burst.sub(EXPOSURE), 0));
  const after = at(min(u.burst.add(EXPOSURE), 1));

  // Una estrella brillante casi no crece: se satura en el centro y se difumina, como en una foto.
  const flux = pow(10, target.w.mul(-0.2));
  const starSize = pow(flux, 0.7).mul(0.95).add(0.68);
  const twinkle = sin(u.time.mul(seed.x.mul(2.4).add(1.1)).add(seed.z.mul(40))).mul(0.1).add(1);
  const starLight = min(flux.mul(5).add(0.07), 5).mul(twinkle).mul(state.star).mul(u.skyFade)
    // Las estrellas están detrás del sol. Las chispas no: salen de él.
    .mul(smoothstep(0.98, 1.04, length(vec2(state.x, state.y)).div(u.sunRadius)));

  // Pocas chispas brillantes y miles tenues: el polvo da volumen sin tapar los trazos.
  const rare = pow(fract(seed.y.mul(53.7)), 12);
  const sparkSize = rare.mul(0.7).add(0.5);
  const heat = state.age.add(seed.z.mul(0.16)).sub(0.05);
  const hue = mix(
    mix(mix(color('#ffd98a'), color('#ff9440'), smoothstep(0.05, 0.2, heat)), color('#f2508a'), smoothstep(0.2, 0.4, heat)),
    color('#7f68ff'), smoothstep(0.42, 0.68, heat),
  );
  const sparkLight = rare.mul(1.5).add(0.05).mul(mix(1.5, 0.9, smoothstep(0, 0.35, heat))).mul(state.glow);
  // De noche la chispa es luz y se suma. De día la luz no se ve sobre un fondo claro: pasa a ser color que lo cubre.
  const day = smoothstep(0.03, 0.42, u.ambient.y);
  const outside = smoothstep(0.96, 1.25, length(vec2(state.x, state.y)).div(u.sunRadius));
  const tone = heat.add(seed.w.sub(0.5).mul(0.2));
  const dayHue = mix(
    mix(mix(color('#ffa61f'), color('#ff7424'), smoothstep(0.04, 0.16, tone)), color('#ee3f78'), smoothstep(0.18, 0.34, tone)),
    color('#7655ee'), smoothstep(0.34, 0.5, tone),
  );
  const pigment = smoothstep(0.02, 0.4, rare).mul(state.glow.mul(1.8).min(1)).mul(day).mul(outside).mul(0.95).mul(step(1e-6, u.burst));
  const flying = sparkLight.mul(day.oneMinus()).mul(mix(1, mix(0.12, 1, outside), smoothstep(0, 0.2, day)));


  const share = starLight.div(max(starLight.add(flying).add(pigment), 1e-4));
  const size = mix(sparkSize, starSize, share).mul(u.pixelRatio).toVar();
  const light = mix(hue, tint, share).mul(starLight.add(flying)).mul(step(1e-6, u.burst));

  // El trazo va de la cola a la cabeza, con margen a los lados para el halo.
  const [head, tail] = [vec2(after.x, after.y), vec2(before.x, before.y)];
  const span = head.sub(tail);
  const stretch = length(span);
  const along = select(stretch.greaterThan(u.pixel.mul(0.05)), span.div(max(stretch, 1e-6)), vec2(1, 0));
  const across = vec2(along.y.negate(), along.x);
  const visible = step(0.004, starLight.add(flying).add(pigment));
  const margin = size.mul(3).add(1);
  const halfLength = stretch.div(u.pixel).mul(0.5);
  const local = positionGeometry.xy.mul(vec2(halfLength.add(margin), margin)).mul(visible);
  const middle = vec2(u.sunX, 0).add(head.add(tail).mul(0.5));
  const world = middle.add(along.mul(local.x).add(across.mul(local.y)).mul(u.pixel));
  material.vertexNode = vec4(world.x.div(u.aspect), world.y, 0, 1);

  const vLight = varying(light);
  const vPigment = varying(vec4(dayHue.mul(pigment), pigment));
  const vLocal = varying(local);
  const vHalf = varying(halfLength);
  const vSize = varying(size);
  const vStar = varying(share);
  const vWorld = varying(world);

  material.colorNode = Fn(() => {
    const beyond = max(vLocal.x.abs().sub(vHalf), 0);
    const distance = length(vec2(beyond, vLocal.y));
    // Núcleo nítido y un halo corto. El trazo se afina hacia las dos puntas, como en una foto de larga exposición.
    const core = falling(max(vSize.sub(0.5), 0), vSize.add(0.5), distance);
    const point = exp(distance.div(vSize).pow(2).mul(-1.1));
    const halo = exp(distance.div(vSize).mul(-1.5)).mul(mix(0.16, 0.1, vStar)).mul(falling(vSize.mul(1.5), vSize.mul(3).add(1), distance));
    const taper = float(1).sub(vLocal.x.abs().div(vHalf.add(vSize))).clamp(0, 1).sqrt();
    // La luna pasa por delante.
    const uncovered = smoothstep(u.moonRadius.sub(u.pixel), u.moonRadius.add(u.pixel), length(vWorld.sub(vec2(u.moonX, 0))));
    const shape = mix(core, point, vStar).mul(mix(1, taper, smoothstep(0, 4, vHalf)));
    // Color ya multiplicado por su opacidad: con opacidad cero, suma.
    return vec4(vLight.mul(shape.add(halo)), 0).add(vPigment.mul(shape)).mul(uncovered);
  })();

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return {
    mesh,
    count: particles.count,
    setParticles: (next: Particles) => {
      for (const key of ['seed', 'target', 'tint'] as const) {
        (attributes[key].array as Float32Array).set(next[key]);
        attributes[key].needsUpdate = true;
      }
    },
    /** Con las chispas dentro del sol se dibuja una sola, negra: así la placa ya tiene listo el programa. */
    setFlying: (flying: boolean) => { geometry.instanceCount = flying ? particles.count : 1; },
    dispose: () => {
      geometry.dispose();
      quad.dispose();
      material.dispose();
    },
  };
}
