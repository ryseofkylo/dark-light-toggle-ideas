import type { Node } from 'three/webgpu';
import { clamp, dot, exp, float, floor, fract, length, max, min, mix, select, smoothstep, vec2, vec3 } from 'three/tsl';
import type { SceneUniforms } from './uniforms';

export type Float = Node<'float'>;
export type Vec2 = Node<'vec2'>;
export type Vec3 = Node<'vec3'>;

/** Luz suave del ambiente: viene de arriba y algo del lado del sol, para que las sombras no lo contradigan. */
export const KEY_LIGHT = vec3(0.24, 0.64, 0.73);

/** Alturas de la escena, en radios del hueco. La superficie está en 0. */
const DEPTH = 0.2;
const WALL = 0.34;

export function heights(u: SceneUniforms) {
  const g = u.groove.y;
  const floorZ = g.mul(-DEPTH);
  return {
    g,
    floorZ,
    wall: g.mul(WALL),
    moon: vec3(u.moonX, 0, floorZ.add(u.moonRadius)),
    /** Centro de luz del sol. Está algo por encima de la superficie para que también la bañe a ella. */
    sun: vec3(u.sunX, 0, g.mul(0.5)),
  };
}

/** Distancia al borde del hueco (negativa adentro) y dirección hacia afuera. */
export function grooveDistance(u: SceneUniforms, p: Vec2): { distance: Float; outward: Vec2 } {
  const straight = u.groove.x.sub(u.groove.y);
  const nearest = vec2(clamp(p.x, straight.negate(), straight), 0);
  const v = p.sub(nearest);
  const l = max(length(v), 1e-5);
  return { distance: l.sub(u.groove.y), outward: v.div(l) };
}

/** Sombra suave de la luna sobre un punto, vista desde una luz con tamaño. 1 es sin sombra. */
export function sphereShadow(point: Vec3, light: Vec3, lightRadius: Float, center: Vec3, radius: Float): Float {
  const toLight = light.sub(point);
  const reach = length(toLight);
  const dir = toLight.div(reach);
  const along = dot(center.sub(point), dir);
  const t = clamp(along, 0, reach);
  const miss = length(center.sub(point).sub(dir.mul(t)));
  // La penumbra crece con la distancia entre el punto y lo que tapa la luz.
  const blur = lightRadius.mul(t.div(reach)).add(radius.mul(0.05));
  const lit = clamp(miss.sub(radius).div(blur.mul(2)).add(0.5), 0, 1);
  return select(along.greaterThan(0), lit.mul(lit).mul(float(3).sub(lit.mul(2))), float(1));
}

/** Compresión de las luces altas hasta `peak`: por debajo de 0,8 no cambia nada. */
export function shoulder(c: Vec3, peak: Float): Vec3 {
  const over = max(c.sub(0.8), 0);
  const room = peak.sub(0.8);
  return min(c, 0.8).add(float(1).sub(exp(over.div(room).negate())).mul(room));
}

/** Baja de 1 a 0 entre `from` y `to`. `smoothstep` con los bordes al revés no está definido en WebGL. */
export function falling(from: Float | number, to: Float | number, v: Float): Float {
  return smoothstep(from, to, v).oneMinus();
}

export function hash3(p: Vec3): Float {
  const q = fract(p.mul(vec3(0.1031, 0.103, 0.0973))).toVar();
  q.addAssign(dot(q, q.yzx.add(33.33)));
  return fract(q.x.add(q.y).mul(q.z));
}

/** Ruido de valores en 3D, de 0 a 1. */
export function noise3(p: Vec3): Float {
  const i = floor(p).toVar();
  const f = fract(p).toVar();
  const w = f.mul(f).mul(vec3(3).sub(f.mul(2))).toVar();
  const at = (x: number, y: number, z: number) => hash3(i.add(vec3(x, y, z)));
  const low = mix(mix(at(0, 0, 0), at(1, 0, 0), w.x), mix(at(0, 1, 0), at(1, 1, 0), w.x), w.y);
  const high = mix(mix(at(0, 0, 1), at(1, 0, 1), w.x), mix(at(0, 1, 1), at(1, 1, 1), w.x), w.y);
  return mix(low, high, w.z);
}

