import { dot, float, length, max, mix, pow, smoothstep, sqrt, vec2, vec3 } from 'three/tsl';
import type { Vec2, Vec3 } from './shading';
import { noise3 } from './shading';
import type { SceneUniforms } from './uniforms';

/** Fotosfera: borde más oscuro y más cálido, como el Sol real, y granulación que se renueva despacio. */
export function shadeSun(u: SceneUniforms, p: Vec2): Vec3 {
  const q = p.sub(vec2(u.sunX, 0)).div(u.sunRadius);
  const mu = sqrt(max(float(1).sub(dot(q, q)), 0)).toVar();
  const surface = vec3(q, mu);
  const t = u.time;
  // Corrientes grandes que deforman los gránulos chicos.
  const flow = noise3(surface.mul(3.2).add(vec3(0, t.mul(0.05), t.mul(0.07)))).sub(0.5);
  const grain = noise3(surface.mul(19).add(flow.mul(1.4)).add(vec3(t.mul(0.12), 0, t.mul(0.2)))).toVar();
  const fine = u.simple ? grain : noise3(surface.mul(41).add(flow.mul(2)).sub(vec3(0, t.mul(0.16), t.mul(0.3))));
  const cells = grain.mul(0.65).add(fine.mul(0.35)).sub(0.5).add(flow.mul(0.5));

  const hot = mix(vec3(1, 0.66, 0.1), vec3(1, 0.97, 0.78), pow(mu, 0.5)).mul(mix(1, 1.14, mu));
  const live = hot.mul(cells.mul(vec3(0.03, 0.09, 0.42)).mul(mix(0.6, 1, mu)).add(1));
  const ember = mix(vec3(0.34, 0.045, 0.008), vec3(0.62, 0.13, 0.024), mu).mul(cells.mul(1.1).add(1));
  // Al calentarse pasa por el naranja antes de llegar al amarillo.
  const warm = mix(vec3(0.85, 0.3, 0.05), vec3(1, 0.62, 0.2), mu).mul(cells.mul(0.6).add(1));
  const cooling = mix(live, warm, smoothstep(0, 0.6, u.ember));
  const surfaceLight = mix(cooling, ember, smoothstep(0.5, 1, u.ember));
  // Se enciende cuando las chispas salen o vuelven a entrar.
  return surfaceLight.add(vec3(0.32, 0.22, 0.05).mul(u.sparks.x).mul(u.ember.oneMinus()));
}

/** Resplandor en el aire alrededor del sol. Al taparse pasa del crema al durazno, como un atardecer. */
export function sunGlow(u: SceneUniforms, p: Vec2): Vec3 {
  const outside = max(length(p.sub(vec2(u.sunX, 0))).sub(u.sunRadius), 0).div(u.groove.y);
  const near = outside.mul(-7).exp().mul(0.3).mul(pow(u.sunlight, 0.7));
  const wide = outside.mul(-1.15).exp().mul(0.15).mul(pow(u.sunlight, 0.4));
  const dusk = mix(vec3(1, 0.81, 0.55), vec3(1, 0.47, 0.25), smoothstep(0.1, 0.8, u.coverage));
  return mix(dusk, vec3(1, 0.36, 0.1), smoothstep(0, 0.7, u.ember)).mul(near.add(wide));
}
