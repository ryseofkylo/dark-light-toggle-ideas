import type { Texture } from 'three/webgpu';
import { clamp, dot, exp, float, Fn, If, length, max, mix, pow, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl';
import type { Light } from './light';
import type { Vec2, Vec3 } from './nodes';
import { direction, fade, falling, grain, toDisplay } from './nodes';
import type { SceneUniforms } from './uniforms';
import { imagePoint, scenePoint } from './uniforms';

/**
 * El vidrio mira la imagen de lo que tiene atrás y la dobla, la esmerila y le separa los colores.
 * Las tres cosas crecen hacia el borde: en el centro se ven los granos nítidos.
 */
export function shadeGlass(u: SceneUniforms, light: Light, behind: Texture, taps: number) {
  return Fn(() => {
    const g = u.groove;
    const p = scenePoint(u).toVar();
    // `level(0)`: dentro de un `If`, WebGPU no permite que la placa elija el nivel de detalle.
    const look = (q: Vec2): Vec3 => texture(behind, imagePoint(u, q)).level(float(0)).rgb;
    const center = vec2(u.knobX, 0);
    const v = p.sub(center).div(u.stretch).toVar();
    const r = length(v).toVar();
    const c = look(p).toVar();

    If(r.lessThan(u.knob.add(1)), () => {
      const e = clamp(r.div(u.knob), 0, 1).toVar();
      const outward = v.div(max(r, 0.001)).toVar();
      const bend = pow(e, 12).mul(0.27).toVar();
      const frost = float(0.22).div(u.pixelRatio).add(pow(e, 13).mul(g.mul(0.024))).toVar();
      const split = pow(e, 11).mul(0.055).toVar();
      const spin = grain(p.mul(u.pixelRatio)).mul(2 * Math.PI).toVar();
      const sum = vec3(0).toVar();
      const total = [0, 0, 0];
      for (let i = 0; i < taps; i++) {
        const spread = direction(spin.add(i * 2.39996)).mul(Math.sqrt((i + 0.5) / taps)).mul(frost);
        // Cada muestra vale por un tono, de rojo a azul, y se dobla un poco distinto.
        const hue = (((i * 7) % taps) + 0.5) / taps;
        const weight = [Math.max(0, 1 - 2 * hue) * 2, 1 - Math.abs(2 * hue - 1), Math.max(0, 2 * hue - 1) * 2] as const;
        weight.forEach((w, k) => { total[k] = (total[k] ?? 0) + w; });
        const q = v.mul(float(1).sub(bend).add(split.mul(hue - 0.5))).add(spread);
        sum.addAssign(look(q.mul(u.stretch).add(center)).mul(vec3(...weight)));
      }
      const glass = sum.div(vec3(total[0] ?? 1, total[1] ?? 1, total[2] ?? 1)).toVar();

      // Canto pulido: un filo del color de la tira, otro blanco enfrente y un reflejo suave arriba a la izquierda.
      const depth = u.knob.sub(r);
      const rim = fade(depth, max(g.mul(0.0045), 0.9)).toVar();
      const toward = dot(outward, light.toward);
      glass.assign(mix(glass, mix(light.glow, light.hot, 0.55), rim.mul(smoothstep(-0.1, 0.8, toward)).mul(0.95)));
      glass.assign(mix(glass, vec3(1), rim.mul(smoothstep(0.2, 1, outward.y)).mul(mix(0.35, 0.55, light.day)).mul(falling(-0.2, 0.6, toward))));
      const sheen = exp(depth.sub(g.mul(0.02)).div(g.mul(0.018)).pow(2).negate()).mul(smoothstep(0.55, 1, dot(outward, vec2(-0.6, 0.8))));
      glass.assign(mix(glass, vec3(1), sheen.mul(mix(0.1, 0.35, light.day))));
      c.assign(mix(c, glass, falling(u.knob.sub(0.7), u.knob.add(0.3), r)));
    });
    // Un ruido de medio nivel evita las bandas en los degradados.
    const dither = grain(p.mul(u.pixelRatio).add(3.1)).sub(0.5).div(255);
    return vec4(toDisplay(clamp(c, 0, 1)).add(dither), 1);
  })();
}
