import type { Texture } from 'three/webgpu';
import { asin, atan, clamp, cos, exp, float, length, max, mix, PI, pow, sin, smoothstep, sqrt, texture, vec2, vec3 } from 'three/tsl';
import type { Float, Vec2, Vec3 } from './shading';
import { falling, noise3 } from './shading';
import type { SceneUniforms } from './uniforms';

/** Altura del terreno en el borde visible de la luna, de 0 (valle) a 1 (montaña). */
function limbHeight(u: SceneUniforms, relief: Texture, dir: Vec2): Float {
  // El mismo giro que usa la luna, para un punto con profundidad cero.
  const [x, y, z] = [dir.x.mul(cos(u.roll)).negate(), dir.y.negate(), dir.x.mul(sin(u.roll))];
  const uv = vec2(atan(x, z).div(PI.mul(2)).add(0.5), asin(clamp(y, -1, 1)).div(PI).add(0.5));
  const at = (level: number) => texture(relief, uv).level(float(level)).b;
  // Relieve local: el terreno menos su promedio ancho.
  return clamp(at(3).sub(at(6)).mul(9).add(0.5), 0, 1);
}

/** Hasta dónde llega el sol desde el centro de la luna en una dirección. Negativo si no llega. */
function sunReach(u: SceneUniforms, dir: Vec2): Float {
  const offset = u.sunX.sub(u.moonX);
  const across = offset.mul(dir.y);
  const inside = u.sunRadius.mul(u.sunRadius).sub(across.mul(across));
  return offset.mul(dir.x).add(sqrt(max(inside, 0))).sub(falling(-0.0001, 0, inside));
}

/** Tramos en que se divide el borde de la luna. Cada uno puede dejar pasar una perla de luz. */
const BEADS = 72;

/** Luz del sol que pasa rozando la luna: un derrame donde asoma y perlas en los valles donde apenas lo tapa. */
export function limbLight(u: SceneUniforms, relief: Texture, p: Vec2): Vec3 {
  const v = p.sub(vec2(u.moonX, 0));
  const r = max(length(v), 1e-4);
  const g = u.groove.y;
  const edge = r.sub(u.moonRadius).div(g);
  const gap = sunReach(u, v.div(r)).sub(u.moonRadius).div(g);
  const glare = exp(edge.abs().mul(-140)).mul(0.6).mul(smoothstep(-0.004, 0.02, gap))
    .add(exp(edge.abs().mul(-24)).mul(0.28).mul(smoothstep(0, 0.12, gap)));

  // Las perlas son redondas: se mide la distancia al centro de cada una, en el tramo propio y en los vecinos.
  const cell = atan(v.y, v.x).div(PI.mul(2)).mul(BEADS).round();
  let beads: Float = float(0);
  for (const k of [-1, 0, 1]) {
    const angle = cell.add(k).div(BEADS).mul(PI.mul(2));
    const dir = vec2(cos(angle), sin(angle));
    const depth = pow(limbHeight(u, relief, dir).oneMinus(), 3);
    const cover = sunReach(u, dir).sub(u.moonRadius).div(g);
    const strength = depth.mul(smoothstep(-0.085, -0.004, cover)).mul(falling(-0.002, 0.03, cover));
    const away = length(v.sub(dir.mul(u.moonRadius))).div(g);
    beads = beads.add(exp(away.div(strength.mul(0.02).add(0.004)).pow(2).negate()).add(exp(away.mul(-45)).mul(0.25)).mul(strength));
  }

  const partial = smoothstep(0.02, 0.5, u.coverage).mul(u.ember.oneMinus());
  return vec3(1, 0.83, 0.56).mul(glare.mul(0.85).add(beads.mul(1.6))).mul(partial);
}

/** Corona: anillo fino, filamentos que se abren hacia afuera y plumas cortas en los polos. */
export function corona(u: SceneUniforms, relief: Texture, p: Vec2): Vec3 {
  const v = p.sub(vec2(u.sunX, 0));
  const r = max(length(v), 1e-4);
  const dir = v.div(r) as Vec2;
  const h = max(r.div(u.moonRadius).sub(1), 0).toVar();
  const drift = u.time.mul(0.012);

  // Los filamentos se curvan apenas con la altura y se ensanchan al alejarse.
  const bend = noise3(vec3(dir.mul(2.1), h.mul(0.4).add(drift))).sub(0.5).mul(h.div(h.add(0.8))).mul(0.9);
  const turned = vec2(dir.x.sub(dir.y.mul(bend)), dir.y.add(dir.x.mul(bend)));
  const d = turned.div(length(turned));
  const broad = noise3(vec3(d.mul(2.6), drift.add(4)));
  const strands = noise3(vec3(d.mul(13), h.mul(0.9).add(drift)));
  const fine = u.simple ? strands : noise3(vec3(d.mul(38), h.mul(1.6).sub(drift)));
  const polar = pow(d.y.abs(), 5);
  const threads = pow(strands, 2).mul(1.3).add(pow(fine, 2.5).mul(0.9));
  const extent = mix(1.7, 4.2, polar).mul(mix(1.5, 0.62, smoothstep(0.25, 0.75, broad)));
  const streamers = exp(h.mul(extent).mul(-2.1)).mul(falling(0.5, 1.9, h)).mul(threads).mul(broad.mul(1.5).add(0.12));

  const valley = limbHeight(u, relief, p.sub(vec2(u.moonX, 0)).div(max(length(p.sub(vec2(u.moonX, 0))), 1e-4))).oneMinus();
  const inner = exp(h.mul(-34)).mul(mix(0.75, 1.2, valley));
  const halo = exp(h.mul(-7)).mul(0.24).add(exp(h.mul(-2.6)).mul(0.035));

  const light = vec3(1, 0.97, 0.93).mul(inner).add(vec3(0.9, 0.93, 1).mul(halo.add(streamers.mul(0.42))));
  return light.mul(u.corona);
}

/** La corona se derrama apenas sobre el borde oscuro de la luna. */
export function coronaSpill(u: SceneUniforms, p: Vec2): Vec3 {
  const inner = max(float(1).sub(length(p.sub(vec2(u.moonX, 0))).div(u.moonRadius)), 0);
  const v = p.sub(vec2(u.sunX, 0));
  const near = smoothstep(0.85, 1, length(v).div(u.moonRadius));
  return vec3(0.92, 0.95, 1).mul(exp(inner.mul(-70)).mul(0.5).add(exp(inner.mul(-14)).mul(0.035))).mul(near).mul(u.corona);
}
