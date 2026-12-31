import type { Texture } from 'three/webgpu';
import { acos, clamp, dot, exp, float, Fn, If, length, max, mix, pow, select, sign, sin, smoothstep, sqrt, texture, vec2, vec3, vec4 } from 'three/tsl';
import type { Light } from './light';
import type { Float, Vec2, Vec3 } from './nodes';
import { direction, fade, falling, grain, toDisplay } from './nodes';
import type { SceneUniforms } from './uniforms';
import { dropDistance, imagePoint, rimAt, scenePoint } from './uniforms';

/**
 * La gota mira la imagen de lo que tiene atrás y la dobla: casi nada en el centro, y cada vez más hacia el borde.
 * Encima van el volumen, el contorno y el reflejo de la tira, que es la única fuente de luz.
 */
export function shadeGlass(u: SceneUniforms, light: Light, behind: Texture, taps: number) {
  return Fn(() => {
    const { day, glow, hot, toward } = light;
    const g = u.groove;
    const p = scenePoint(u).toVar();
    // `level(0)`: dentro de un `If`, WebGPU no permite que la placa elija el nivel de detalle.
    const look = (q: Vec2): Vec3 => texture(behind, imagePoint(u, q)).level(float(0)).rgb;
    const center = vec2(u.knobX, 0);
    const v = p.sub(center).toVar();
    const r = max(length(v), 0.001).toVar();
    const edge = dropDistance(u, v).toVar();
    const c = look(p).toVar();

    If(edge.lessThan(1), () => {
      const radius = rimAt(u, v).x.toVar();
      /** Del centro al borde, de 0 a 1. */
      const e = clamp(r.div(radius), 0, 1).toVar();
      const outward = v.div(r).toVar();
      const facing = dot(outward, toward).toVar();

      const bend = pow(e, 4.4).mul(0.2).toVar();
      const split = pow(e, 4.4).mul(0.05).toVar();
      const frost = float(0.2).div(u.pixelRatio).add(pow(e, 4.4).mul(g.mul(0.03))).toVar();
      const spin = grain(p.mul(u.pixelRatio)).mul(2 * Math.PI).toVar();
      const sum = vec3(0).toVar();
      const total = [0, 0, 0];
      for (let i = 0; i < taps; i++) {
        const spread = direction(spin.add(i * 2.39996)).mul(Math.sqrt((i + 0.5) / taps)).mul(frost);
        // Cada muestra vale por un tono, de rojo a azul, y se dobla un poco distinto.
        const hue = (((i * 7) % taps) + 0.5) / taps;
        const weight = [Math.max(0, 1 - 2 * hue) * 2, 1 - Math.abs(2 * hue - 1), Math.max(0, 2 * hue - 1) * 2] as const;
        weight.forEach((w, k) => { total[k] = (total[k] ?? 0) + w; });
        const q = v.mul(bend.add(1).add(split.mul(hue - 0.5))).add(spread);
        sum.addAssign(look(q.add(center)).mul(vec3(...weight)));
      }
      const glass = sum.div(vec3(total[0] ?? 1, total[1] ?? 1, total[2] ?? 1)).toVar();

      // El astro está adentro: el agua que lo tapa apenas lo cambia. Se mide donde la lente lo muestra.
      const body = length(v.mul(bend.add(1)).add(center).sub(vec2(u.bodyX, 0)).div(u.stretch)).div(u.body);
      const water = smoothstep(0.985, 1.015, body).toVar();

      // Volumen en un solo gesto: más densa del lado de la luz, y clara del lado opuesto, donde la luz se junta.
      const lean = facing.mul(e).toVar();
      const dense = pow(smoothstep(-0.35, 1.05, lean), 1.3).mul(mix(0.5, 0.26, day));
      glass.mulAssign(dense.mul(mix(0.15, 1, water)).oneMinus());
      const gather = pow(smoothstep(0.2, 1, lean.negate()), 1.6).mul(mix(0.2, 0.8, day)).mul(water);
      glass.assign(mix(glass, mix(mix(glow, hot, day.mul(0.8)), vec3(1), mix(0.2, 0.62, day)), gather));

      // Contorno: una línea fina que cambia según mire a la luz, y la luz que sale por el lado opuesto.
      const depth = radius.sub(r).toVar();
      const away = pow(clamp(facing.negate(), 0, 1), 1.6).toVar();
      const line = fade(depth, max(g.mul(0.004), 0.8)).toVar();
      glass.mulAssign(line.mul(mix(0.1, 0.26, day)).mul(away.mul(0.6).oneMinus()).oneMinus());
      glass.assign(mix(glass, mix(glow, hot, 0.5), line.mul(pow(clamp(facing, 0, 1), 2)).mul(0.6)));
      const exit = exp(depth.sub(g.mul(0.012)).div(g.mul(away.mul(0.007).add(0.003))).pow(2).negate()).mul(away);
      glass.assign(mix(glass, vec3(1), exit.mul(mix(0.22, 0.7, day))));

      const shine = stripReflection(light, outward, facing, e).toVar();
      // Como en una foto: con mucha luz llega al blanco, y con poca conserva el color de la tira.
      const white = exp(shine.mul(0.75).negate()).oneMinus().toVar();
      const tinted = exp(mix(glow, hot, 0.55).mul(shine).negate()).oneMinus().div(max(white, 0.001)).min(1);
      glass.assign(mix(glass, mix(tinted, vec3(1), white.mul(0.7)), white.mul(mix(0.5, 1, water))));

      // Un velo apenas perceptible, más claro hacia la luz: el agua no es invisible.
      const veil = sqrt(e.mul(e).oneMinus()).mul(water).mul(mix(0.018, 0.05, day));
      const gloss = falling(0, 0.73, length(v.div(radius).sub(toward.mul(0.52)))).mul(mix(0.015, 0.1, water));
      glass.assign(mix(glass, vec3(1), veil.add(gloss)));
      c.assign(mix(c, glass, falling(-0.7, 0.3, edge)));
    });

    // El filamento de la tira, por encima de todo.
    const strip = light.strip(v);
    const halo = exp(strip.distance.div(g.mul(0.012)).pow(2).negate()).mul(strip.along).mul(smoothstep(-2, 1, edge));
    c.assign(mix(c, glow.mul(1.08), halo.mul(0.9)));
    const width = max(g.mul(0.0036), 0.8);
    c.assign(mix(c, hot, falling(width, width.add(1), strip.distance).mul(smoothstep(0, 0.35, strip.along))));
    // Un ruido de medio nivel evita las bandas en los degradados.
    const dither = grain(p.mul(u.pixelRatio).add(3.1)).sub(0.5).div(255);
    return vec4(toDisplay(clamp(c, 0, 1)).add(dither), 1);
  })();
}

/**
 * La tira reflejada en la cúpula: gruesa en el medio, fina en las puntas, nítida hacia afuera y difusa hacia adentro.
 * Está corrida del eje, con una punta corta y otra larga. Con simetría exacta parece un botón.
 */
function stripReflection(light: Light, outward: Vec2, facing: Float, e: Float): Float {
  const { toward } = light;
  /** Ángulo desde el medio de la tira. */
  const turn = acos(clamp(facing, -1, 1)).mul(sign(dot(outward, vec2(toward.y.negate(), toward.x)))).toVar();
  const skew = turn.add(0.2).toVar();
  const reach = mix(float(0.3), float(0.72), smoothstep(-0.12, 0.12, skew));
  const along = clamp(skew.div(reach).pow(2).oneMinus(), 0, 1).toVar();
  // Ondula menos de medio píxel: la superficie del agua nunca es perfecta.
  const wave = sin(turn.mul(7.3).add(1.1)).mul(0.0022).add(sin(turn.mul(13.1)).mul(0.0009));
  const off = e.sub(0.83).add(wave).toVar();
  const across = (thick: Float, inner: number): Float =>
    exp(off.div(thick).pow(2).negate().mul(select(off.greaterThan(0), float(3), float(1 / inner ** 2))));
  const wide = clamp(turn.div(1.15).pow(2).oneMinus(), 0, 1).toVar();
  return across(along.mul(0.017).add(0.003), 1.5).mul(along.pow(1.6)).mul(3.4)
    .add(across(wide.mul(0.05).add(0.02), 2.4).mul(wide.pow(2)).mul(0.2));
}
