import type { Texture } from 'three/webgpu';
import { abs, asin, atan, clamp, cos, cross, dFdx, dFdy, dot, float, length, max, mix, normalize, PI, pow, select, sin, smoothstep, sqrt, texture, vec2, vec3 } from 'three/tsl';
import type { Vec2, Vec3 } from './shading';
import { heights, KEY_LIGHT } from './shading';
import type { SceneUniforms } from './uniforms';

export interface MoonMaps { readonly color: Texture; readonly relief: Texture }

/** Cuánto se exagera el relieve real. A esta escala, sin exagerar, casi no se vería. */
const RELIEF = 3.4;

/**
 * Luna con color y relieve de NASA. Se ve como desde Mendoza: con el sur arriba.
 * Al rodar gira alrededor del eje vertical de la pantalla.
 */
export function shadeMoon(u: SceneUniforms, maps: MoonMaps, p: Vec2): Vec3 {
  const { sun, moon } = heights(u);
  const q = p.sub(vec2(u.moonX, 0)).div(u.moonRadius);
  const r2 = dot(q, q);
  const n = vec3(q, sqrt(max(float(1).sub(r2), 0))).div(max(length(vec3(q, sqrt(max(float(1).sub(r2), 0)))), 1)).toVar();

  // De la pantalla a la Luna: deshacer el rodado y poner el sur arriba.
  const [c, s] = [cos(u.roll), sin(u.roll)];
  const toMoon = (v: Vec3): Vec3 => vec3(v.x.mul(c).sub(v.z.mul(s)).negate(), v.y.negate(), v.x.mul(s).add(v.z.mul(c)));
  const toScreen = (v: Vec3): Vec3 => vec3(v.x.negate().mul(c).add(v.z.mul(s)), v.y.negate(), v.x.mul(s).add(v.z.mul(c)));
  const o = toMoon(n).toVar();

  const longitude = atan(o.x, o.z).div(PI.mul(2));
  const latitude = asin(clamp(o.y, -1, 1)).div(PI);
  const uv = vec2(longitude.add(0.5), latitude.add(0.5)).toVar();
  // En el meridiano opuesto la longitud salta de 1 a 0: se usa la derivada de la versión que no salta.
  const wrapped = longitude.add(1).fract();
  const gradient = (d: typeof dFdx) => {
    const [a, b] = [d(longitude), d(wrapped)];
    return vec2(select(abs(a).lessThan(abs(b)), a, b), d(latitude));
  };
  const [gx, gy] = [gradient(dFdx).toVar(), gradient(dFdy).toVar()];
  const albedo = texture(maps.color, uv).grad(gx, gy).rgb;
  const relief = texture(maps.relief, uv).grad(gx, gy).rgb;

  const decoded = relief.xy.mul(2).sub(1);
  const slope = decoded.mul(0.25).div(max(vec2(1).sub(abs(decoded)), 0.05)).mul(RELIEF);
  const east = normalize(vec3(o.z, 0, o.x.negate()).add(vec3(1e-5, 0, 0)));
  const north = cross(o, east);
  const bumped = normalize(toScreen(o.sub(east.mul(slope.x)).sub(north.mul(slope.y)))).toVar();

  const point = moon.add(n.mul(u.moonRadius));
  const toSun = sun.sub(point);
  const distance = length(toSun);
  const l = toSun.div(distance);
  // El sol es un disco grande y cercano: su luz pasa un poco el horizonte de la luna.
  const facing = clamp(dot(bumped, l).add(0.42).div(1.42), 0, 1).mul(smoothstep(-0.42, 0.35, dot(n, l)));
  // Al pasar por delante, el sol queda atrás: la luz se retira hacia el borde que todavía lo mira.
  const behind = smoothstep(0, 0.2, u.coverage);
  const sliver = pow(clamp(dot(bumped, vec3(1, 0, 0)), 0, 1), 4).mul(0.09);
  const falloff = u.sunRadius.mul(u.sunRadius).div(distance.mul(distance));
  const tint = mix(vec3(1, 0.9, 0.74), vec3(1, 0.36, 0.1), smoothstep(0, 0.7, u.ember));
  const direct = tint.mul(mix(facing, sliver, behind)).mul(falloff).mul(u.sunlight).mul(17);

  const key = max(dot(bumped, normalize(KEY_LIGHT)), 0);
  const open = mix(0.42, 1, smoothstep(0, 0.75, n.z.add(n.y.mul(0.15))));
  const sky = u.ambient.mul(key.mul(1.25).add(0.3)).mul(open);

  // El color de NASA está realzado: se baja la saturación hasta lo que ve el ojo.
  const gray = dot(albedo, vec3(0.3, 0.55, 0.15));
  const tone = pow(mix(vec3(gray), albedo, 0.45), vec3(1.35)).mul(1.5);
  // Las chispas la rodean: la iluminan de costado, por el borde.
  const rim = pow(float(1).sub(n.z), 2.5).mul(max(dot(bumped.xy, n.xy), 0));
  return tone.mul(direct.add(sky).add(u.sparks.mul(rim).mul(0.7)));
}
