import { abs, clamp, dot, exp, float, Fn, length, max, min, mix, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import type { Light } from './light';
import type { Float, Vec2 } from './nodes';
import { fade, falling, hex } from './nodes';
import type { SceneUniforms } from './uniforms';
import { dropDistance, scenePoint } from './uniforms';

/**
 * Todo lo que está detrás de la gota, menos las partículas: página, hueco, sombra y luz derramada.
 * El filamento de la tira no: si la lente lo viera, lo copiaría como una línea más.
 */
export function shadeBackdrop(u: SceneUniforms, light: Light) {
  return Fn(() => {
    const { day, glow, hot, toward } = light;
    const g = u.groove;
    const p = scenePoint(u).toVar();
    /** Distancia al borde del hueco, negativa adentro. */
    const groove = (q: Vec2): Float => length(vec2(max(abs(q.x).sub(u.travel.div(2)), 0), q.y)).sub(g.div(2));
    const d = groove(p).toVar();

    const slope = p.y.div(u.page.y).mul(mix(0.5, 0.1, day)).add(p.x.div(u.page.x).mul(0.06)).add(1);
    const c = mix(hex('#17171b'), hex('#dedbd5'), day).mul(slope).toVar();
    // Sombra que el hueco deja en la página y filo iluminado de abajo.
    c.mulAssign(fade(groove(p.add(vec2(0, g.mul(0.05)))), g.mul(0.09)).mul(mix(0.45, 0.2, day)).oneMinus());
    c.addAssign(exp(abs(d.sub(1)).negate()).mul(mix(0.05, 0.35, day)).mul(falling(-1, 0.2, p.y.div(g.mul(0.5)))).mul(smoothstep(-0.5, 0.5, d)));
    // Fondo del hueco, con la sombra de su pared.
    const wall = exp(min(d, 0).div(g.mul(0.07))).mul(smoothstep(-0.6, 1, p.y.div(g.mul(0.5))).mul(0.8).add(0.12));
    const well = mix(hex('#070709'), hex('#e6e4e0'), day).mul(wall.mul(mix(0.75, 0.34, day)).oneMinus());
    c.assign(mix(c, well, falling(-0.6, 0.6, d)));

    const v = p.sub(vec2(u.knobX, 0)).toVar();
    const inGroove = falling(-1, 2, d).toVar();
    // Sombra de la gota, del lado opuesto a la luz. En el medio, una mancha clara: la gota junta la luz.
    const shadow = fade(dropDistance(u, v.add(toward.mul(u.knob.mul(0.1)))), g.mul(0.05)).mul(inGroove);
    c.mulAssign(shadow.mul(mix(0.4, 0.22, day)).oneMinus());
    const spot = v.div(u.knob).add(toward.mul(0.5)).toVar();
    const [along, across] = [dot(spot, toward), dot(spot, vec2(toward.y.negate(), toward.x))];
    const caustic = exp(along.div(0.34).pow(2).add(across.div(0.62).pow(2)).negate()).mul(inGroove);
    c.assign(mix(c, mix(mix(glow, hot, day), vec3(1), mix(0.12, 0.74, day)), caustic.mul(mix(0.3, 0.85, day))));

    // La luz de la tira tiñe en vez de sumarse: sobre un fondo claro, sumar luz no se nota.
    const strip = light.strip(v);
    const spill = fade(strip.distance, g.mul(0.075)).mul(0.66).add(fade(strip.distance, g.mul(0.3)).mul(mix(0.13, 0.34, day)));
    c.assign(mix(c, glow, clamp(spill.mul(strip.along.mul(0.75).add(0.25)), 0, 1)));

    // El astro ilumina el agua y el fondo que lo rodean: el sol los entibia, la luna apenas los aclara.
    const away = max(length(p.sub(vec2(u.bodyX, 0)).div(u.stretch)).div(u.body).sub(1), 0).toVar();
    const sun = smoothstep(0.35, 1, u.swarm);
    c.assign(mix(c, hex('#ffb04a'), fade(away, float(0.2)).mul(0.62).add(fade(away, float(0.75)).mul(0.2)).mul(sun)));
    c.assign(mix(c, hex('#8f9cc4'), fade(away, float(0.16)).mul(0.2).mul(sun.oneMinus())));
    return vec4(c, 1);
  })();
}
