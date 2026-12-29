import type { Node } from 'three/webgpu';
import { Group, Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu';
import {
  clamp, dot, If, exp, float, Fn, length, max, mix, normalize, positionGeometry, pow, screenCoordinate, smoothstep, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { corona, coronaSpill, limbLight } from './corona';
import type { SceneMaps } from './maps';
import { shadeMoon } from './moon';
import type { Float, Vec2, Vec3 } from './shading';
import { grooveDistance, hash3, heights, KEY_LIGHT, noise3, shoulder, sphereShadow } from './shading';
import { shadeSun, sunGlow } from './sun';
import type { SceneUniforms } from './uniforms';

/** Cerámica mate con un hueco, iluminada por el ambiente y por el sol. */
function shadeCeramic(u: SceneUniforms, p: Vec2): Vec3 {
  const { g, floorZ, wall, moon, sun } = heights(u);
  const { distance, outward } = grooveDistance(u, p);

  // Perfil del hueco: cae a pique en el borde y se curva hasta apoyarse en el piso.
  const t = clamp(distance.negate().div(wall), 0, 1).toVar();
  const height = floorZ.mul(float(1).sub(pow(float(1).sub(t), 2.6)));
  const steep = floorZ.negate().div(wall).mul(2.6).mul(pow(float(1).sub(t), 1.6)).mul(smoothstep(0, 0.06, t));
  // Un bisel ancho y apenas marcado suaviza el borde de afuera.
  const bevel = exp(max(distance, 0).div(g.mul(-0.035))).mul(smoothstep(-0.02, 0, distance.div(g))).mul(0.55);
  const n = normalize(vec3(outward.mul(steep.add(bevel)).negate(), 1)).toVar();
  const point = vec3(p, height).toVar();
  const inside = smoothstep(0, 1, t);

  // Ambiente: domina la luz de arriba, con sombra del borde y de la luna.
  const key = normalize(KEY_LIGHT);
  const rim = grooveDistance(u, p.add(KEY_LIGHT.xy.div(KEY_LIGHT.z).mul(height.negate()))).distance;
  const rimShadow = float(1).sub(smoothstep(g.mul(-0.16), g.mul(0.1), rim).mul(inside).mul(0.2));
  const toMoon = moon.sub(point);
  const moonDistance = length(toMoon);
  const near = u.moonRadius.div(moonDistance);
  const contact = float(1).sub(clamp(dot(n, toMoon.div(moonDistance)), 0, 1).mul(near.mul(near)).mul(0.8));
  const keyShadow = mix(0.86, 1, sphereShadow(point, point.add(key.mul(4)), g.mul(1.6), moon, u.moonRadius));
  const cavity = float(1).sub(inside.mul(exp(distance.add(wall).div(g.mul(0.22)))).mul(0.12));
  const facing = max(dot(n, key), 0).div(key.z);
  const sky = u.ambient.mul(facing.mul(0.5).add(0.5)).mul(rimShadow).mul(contact).mul(keyShadow).mul(cavity);

  // Sol: cae con la distancia y la luna le hace sombra.
  const toSun = sun.sub(point);
  const reach = length(toSun);
  const lit = clamp(dot(n, toSun.div(reach)).add(0.08), 0, 1);
  const falloff = g.mul(g).div(reach.mul(reach).add(g.mul(g).mul(0.35)));
  const shadow = sphereShadow(point, sun, u.sunRadius.mul(0.75), moon, u.moonRadius);
  const tint = mix(vec3(1, 0.78, 0.54), vec3(1, 0.3, 0.07), smoothstep(0, 0.7, u.ember));
  const direct = tint.mul(lit).mul(falloff).mul(shadow).mul(u.sunlight).mul(0.62);

  // Chispas: una luz ancha alrededor del sol que ocupa más lugar a medida que se abren.
  const spread = u.burst.mul(3).add(0.5).mul(g);
  const sparks = u.sparks.mul(lit.mul(0.7).add(0.3)).mul(exp(max(length(p.sub(vec2(u.sunX, 0))).sub(u.sunRadius), 0).div(spread).negate())).mul(0.085);

  // Grano muy fino del material: se nota de cerca, no de lejos.
  if (u.simple) return sky.add(direct).add(sparks);
  const grain = noise3(vec3(p.mul(230), 0)).sub(0.5).mul(0.012).add(1);
  return sky.add(direct).add(sparks).mul(grain);
}

/** Salida común: comprime las luces altas y agrega ruido para que los degradados no formen bandas al pasar a 8 bits. */
function finish(c: Vec3, peak: Float = float(1)): Vec3 {
  const pixel = screenCoordinate.xy.floor();
  const dither = hash3(vec3(pixel, 1)).add(hash3(vec3(pixel, 7))).sub(1);
  const out = shoulder(c, peak).toVar();
  return max(out.add(dither.mul(pow(max(out, 0.0004), vec3(0.55))).mul(2.2 / 255)), 0);
}

type Uniform = SceneUniforms['sunX'];

function layer(u: SceneUniforms, order: number, center: Uniform | null, radius: Uniform | null, shade: (p: Vec2) => Node<'vec4'>): Mesh {
  const material = new MeshBasicNodeMaterial({ depthTest: false, depthWrite: false, transparent: center !== null });
  // Los discos dibujan solo su cuadrado, con dos píxeles de margen para el borde.
  const world = center && radius
    ? positionGeometry.xy.mul(radius.add(u.pixel.mul(2))).add(vec2(center, 0))
    : positionGeometry.xy.mul(vec2(u.aspect, 1));
  material.vertexNode = vec4(world.x.div(u.aspect), world.y, 0, 1);
  const p = varying(world) as Vec2;
  material.colorNode = Fn(() => shade(p))();
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

/** Cerámica, sol y luna, en ese orden. */
export function createBackdrop(u: SceneUniforms, maps: SceneMaps) {
  const disc = (p: Vec2, center: Uniform, radius: Uniform) =>
    smoothstep(u.pixel.negate(), u.pixel, length(p.sub(vec2(center, 0))).sub(radius)).oneMinus();
  const meshes = [
    layer(u, 0, null, null, (p) => {
      const c = shadeCeramic(u, p).add(sunGlow(u, p)).toVar();
      // Se saltean mientras no aportan nada: son lo más caro del fondo.
      If(u.corona.greaterThan(0), () => { c.addAssign(corona(u, maps.relief, p)); });
      If(u.coverage.greaterThan(0), () => { c.addAssign(limbLight(u, maps.relief, p)); });
      return vec4(finish(c), 1);
    }),
    layer(u, 1, u.sunX, u.sunRadius, (p) => vec4(finish(shadeSun(u, maps.sun, p).mul(u.headroom.sub(1).mul(0.5).add(1)), u.headroom), disc(p, u.sunX, u.sunRadius))),
    layer(u, 2, u.moonX, u.moonRadius, (p) => vec4(finish(shadeMoon(u, maps, p).add(limbLight(u, maps.relief, p)).add(coronaSpill(u, p))), disc(p, u.moonX, u.moonRadius))),
  ];
  const group = new Group().add(...meshes);
  return {
    group,
    dispose: () => {
      group.removeFromParent();
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as MeshBasicNodeMaterial).dispose();
      }
    },
  };
}
