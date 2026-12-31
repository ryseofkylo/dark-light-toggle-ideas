import type { Node } from 'three/webgpu';
import { Color } from 'three/webgpu';
import { exp, fract, max, pow, select, sin, smoothstep, vec2, vec3 } from 'three/tsl';

export type Float = Node<'float'>;
export type Vec2 = Node<'vec2'>;
export type Vec3 = Node<'vec3'>;

/** Baja de 1 a 0 entre `from` y `to`. `smoothstep` con los bordes al revés no está definido en WebGL. */
export function falling(from: Float | number, to: Float | number, v: Float): Float {
  return smoothstep(from, to, v).oneMinus();
}

/** Se apaga con la distancia. Lo negativo cuenta como cero: si no, lejos del borde desborda y queda negro. */
export function fade(distance: Float, reach: Float): Float {
  return exp(max(distance, 0).div(reach).negate());
}

/** Ruido fijo por píxel, de 0 a 1. */
export function grain(p: Vec2): Float {
  return fract(sin(p.x.mul(12.9898).add(p.y.mul(78.233))).mul(43758.5453));
}

export const direction = (angle: Float): Vec2 => vec2(angle.cos(), angle.sin());

/** Color de CSS como luz lineal. */
export function hex(value: string): Vec3 {
  const { r, g, b } = new Color(value);
  return vec3(r, g, b);
}

/** De luz lineal a los valores que espera la pantalla. */
export function toDisplay(c: Vec3): Vec3 {
  const channel = (v: Float): Float => select(v.lessThan(0.0031308), v.mul(12.92), pow(v, 1 / 2.4).mul(1.055).sub(0.055));
  return vec3(channel(c.x), channel(c.y), channel(c.z));
}
