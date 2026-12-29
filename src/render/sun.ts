import { dot, float, length, max, mix, mx_noise_float, pow, smoothstep, sqrt, vec2, vec3 } from 'three/tsl';
import type { Vec2, Vec3 } from './shading';
import type { SceneUniforms } from './uniforms';

/** Fotosfera: borde más oscuro y más cálido, como el Sol real, y manchas difusas que fluyen despacio. */
export function shadeSun(u: SceneUniforms, p: Vec2): Vec3 {
  const q = p.sub(vec2(u.sunX, 0)).div(u.sunRadius);
  const mu = sqrt(max(float(1).sub(dot(q, q)), 0)).toVar();
  const t = u.time;
  // Girada, para que ningún eje del ruido quede de frente a la pantalla.
  const surface = vec3(
    q.x.mul(0.8).add(mu.mul(0.6)),
    q.y.mul(0.8).add(q.x.mul(0.36)).sub(mu.mul(0.48)),
    mu.mul(0.64).sub(q.x.mul(0.48)).add(q.y.mul(0.6)),
  );
  // Corrientes grandes que arrastran y estiran las manchas, como humo.
  const flow = vec3(
    mx_noise_float(surface.mul(1.7).add(vec3(0, 0, t.mul(0.05)))),
    mx_noise_float(surface.mul(1.7).add(vec3(31, 0, t.mul(0.05)))),
    mx_noise_float(surface.mul(1.7).add(vec3(0, 47, t.mul(0.05)))),
  ).toVar();
  const soft = mx_noise_float(surface.mul(2.6).add(flow.mul(0.75)).add(vec3(0, t.mul(0.04), t.mul(0.07))));
  // Apenas más finas: dan textura sin romper lo difuso.
  const wisps = u.simple ? soft : mx_noise_float(surface.mul(5).add(flow.mul(1.6)).sub(vec3(0, t.mul(0.06), t.mul(0.12))));
  const cells = soft.mul(0.5).add(wisps.mul(0.16)).add(flow.x.mul(0.15)).toVar();

  const hot = mix(vec3(1, 0.66, 0.1), vec3(1, 0.97, 0.78), pow(mu, 0.5)).mul(mix(1, 1.14, mu));
  const live = hot.mul(cells.mul(vec3(0.03, 0.09, 0.42)).mul(mix(0.6, 1, mu)).add(1));
  // Lo frío queda rojo oscuro y lo caliente tira al dorado.
  const ember = mix(vec3(0.36, 0.035, 0.008), vec3(0.74, 0.17, 0.026), pow(mu, 1.3))
    .mul(max(cells.mul(vec3(0.85, 1.7, 1.6)).add(1), 0.2));
  // Al calentarse pasa por el naranja antes de llegar al amarillo.
  const warm = mix(vec3(0.85, 0.3, 0.05), vec3(1, 0.62, 0.2), mu).mul(cells.mul(vec3(0.6, 1, 1.2)).add(1));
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
