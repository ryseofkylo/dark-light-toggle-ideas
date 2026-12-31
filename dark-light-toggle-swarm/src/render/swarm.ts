import {
  CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry,
} from 'three/webgpu';
import { attribute, clamp, cos, dot, float, Fn, length, max, min, mix, positionGeometry, pow, select, sin, smoothstep, sqrt, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Swarm } from '../core/swarm';
import type { Algebra } from '../core/trajectory';
import { grainAt } from '../core/trajectory';
import type { Light } from './light';
import type { Float } from './nodes';
import { falling } from './nodes';
import type { SceneUniforms } from './uniforms';

/** Las mismas operaciones que `NUMBERS`, ejecutadas por la placa de video. */
const NODES: Algebra<Float> = {
  num: (v) => float(v),
  add: (a, b) => a.add(b),
  sub: (a, b) => a.sub(b),
  mul: (a, b) => a.mul(b),
  div: (a, b) => a.div(b),
  min: (a, b) => min(a, b),
  max: (a, b) => max(a, b),
  sin: (a) => sin(a),
  cos: (a) => cos(a),
  less: (a, b, then, otherwise) => select(a.lessThan(b), then, otherwise),
};

/**
 * Un disco por cada partícula. En viaje es una bolita suelta. Al llegar pierde su sombra y su borde,
 * se mezcla con las vecinas y toma el volumen de la esfera: entre todas forman un cuerpo macizo.
 */
export function createSwarmMesh(u: SceneUniforms, light: Light, swarm: Swarm) {
  const geometry = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(2, 2);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setIndex(quad.getIndex());
  geometry.instanceCount = swarm.count;
  geometry.setAttribute('grainMoon', new InstancedBufferAttribute(swarm.moon, 4));
  geometry.setAttribute('grainSun', new InstancedBufferAttribute(swarm.sun, 4));
  geometry.setAttribute('grainMoonTint', new InstancedBufferAttribute(swarm.moonTint, 3));
  geometry.setAttribute('grainSunTint', new InstancedBufferAttribute(swarm.sunTint, 3));
  geometry.setAttribute('grainSeed', new InstancedBufferAttribute(swarm.seed, 4));
  const moon = attribute<'vec4'>('grainMoon', 'vec4');
  const sun = attribute<'vec4'>('grainSun', 'vec4');
  const moonTint = attribute<'vec3'>('grainMoonTint', 'vec3');
  const sunTint = attribute<'vec3'>('grainSunTint', 'vec3');
  const seed = attribute<'vec4'>('grainSeed', 'vec4');

  const state = grainAt(NODES, { moon: [moon.x, moon.y, moon.z, moon.w], sun: [sun.x, sun.y, sun.z, sun.w], seed: [seed.x, seed.y, seed.z] }, u.swarm);
  const own = state.own.toVar();
  const place = vec2(state.x, state.y).toVar();
  const solid = state.solid.toVar();
  const size = state.size.mul(u.body).mul(solid.mul(0.35).add(1)).toVar();

  // En reposo el sol respira: cada grano se mueve menos de medio píxel y el brillo corre despacio. La luna queda quieta.
  const t = u.seconds;
  const breathe = vec2(sin(t.mul(0.7).add(seed.x.mul(40))), cos(t.mul(0.6).add(seed.y.mul(40)))).mul(0.35).mul(own);
  const flow = sin(place.x.mul(9.4).add(t.mul(0.5)).add(sin(place.y.mul(7.3).sub(t.mul(0.31))).mul(2.2))).mul(0.05).add(0.985);

  const edge = float(0.5).div(u.zoom.mul(u.pixelRatio));
  const local = positionGeometry.xy.mul(size.add(edge.mul(2)));
  const world = place.mul(u.body).add(breathe).add(local).mul(u.stretch).add(vec2(u.bodyX, 0));
  const screen = world.sub(u.look).mul(u.zoom).div(u.page.mul(0.5));

  // La tira también ilumina la luna, por el lado que la mira.
  const lit = pow(clamp(dot(place, light.toward), 0, 1), 2.5);
  const moonColor = moonTint.add(light.glow.mul(lit).mul(0.5).mul(moonTint.add(0.1)));
  const tint = mix(moonColor, sunTint.mul(flow), smoothstep(0.12, 0.85, own));

  const material = new MeshBasicNodeMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  });
  material.vertexNode = vec4(screen.x, screen.y, 0, 1);
  const [vTint, vLocal, vSize, vEdge] = [varying(vec3(tint)), varying(local), varying(size), varying(edge)];
  const [vPlace, vSolid, vOwn] = [varying(place.mul(u.body).add(local)), varying(solid), varying(own)];
  material.colorNode = Fn(() => {
    const blur = mix(vEdge, vSize.mul(0.75), vSolid);
    const grain = falling(vSize.sub(blur), vSize.add(vEdge), length(vLocal));
    // El cuerpo macizo termina en un círculo exacto.
    const out = length(vPlace).toVar();
    const inside = falling(u.body.sub(vEdge.mul(2)), u.body.add(vEdge.mul(0.5)), out);
    // Opaca: es color que cubre, así se ve igual sobre fondo oscuro y sobre fondo claro.
    const cover = grain.mul(mix(float(1), inside, vSolid)).toVar();

    const e = vLocal.div(max(vSize, 1e-4));
    const bead = dot(e, vec2(-0.32, 0.42)).mul(0.5).add(1).sub(dot(e, e).mul(0.2));
    // Altura de la esfera en este punto. El sol pasa de dorado a rojo hacia el borde; la luna apenas se oscurece.
    const height = sqrt(max(out.div(u.body).pow(2).oneMinus(), 0)).toVar();
    const sunBall = pow(height, 0.85).mul(vec3(0.42, 0.98, 1.15)).add(vec3(0.7, 0.2, 0.05));
    const moonBall = pow(height, 0.5).mul(0.3).add(0.74);
    const ball = mix(vec3(moonBall), sunBall, smoothstep(0.3, 0.7, vOwn));
    return vec4(vTint.mul(mix(vec3(bead), ball, vSolid)).mul(cover), cover);
  })();

  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    dispose: () => {
      geometry.dispose();
      quad.dispose();
      material.dispose();
    },
  };
}
