import { abs, clamp, dot, exp, Fn, length, max, min, mix, pow, smoothstep, vec2, vec4 } from 'three/tsl';
import type { Light } from './light';
import type { Float, Vec2 } from './nodes';
import { fade, falling, hex } from './nodes';
import type { SceneUniforms } from './uniforms';
import { scenePoint } from './uniforms';

/** Todo lo que está detrás del vidrio, menos las partículas: página, hueco, luz derramada y el velo del propio vidrio. */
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
    // Sombra de la perilla.
    const center = vec2(u.knobX, 0);
    const shadow = fade(length(p.sub(center).add(vec2(0, g.mul(0.035))).div(u.stretch)).sub(u.knob), g.mul(0.06));
    c.mulAssign(shadow.mul(mix(0.5, 0.34, day)).mul(falling(-1, 2, d)).oneMinus());

    // La luz de la tira tiñe en vez de sumarse: sobre un fondo claro, sumar luz no se nota.
    const v = p.sub(center).div(u.stretch).toVar();
    const strip = light.strip(v);
    const spill = fade(strip.distance, g.mul(0.075)).mul(0.66).add(fade(strip.distance, g.mul(0.3)).mul(mix(0.13, 0.34, day)));
    c.assign(mix(c, glow, clamp(spill.mul(strip.along.mul(0.75).add(0.25)), 0, 1)));
    c.assign(mix(c, glow.mul(1.08), exp(strip.distance.div(g.mul(0.012)).pow(2).negate()).mul(strip.along).mul(0.9)));
    const width = max(g.mul(0.0036), 0.8);
    c.assign(mix(c, hot, falling(width, width.add(1), strip.distance).mul(smoothstep(0, 0.35, strip.along))));

    // El vidrio: un velo parejo y la luz que entra por el lado de la tira.
    const r = length(v);
    const facing = dot(v.div(max(r, 0.001)), toward);
    const veil = mix(hex('#26262b'), hex('#f3f1ed'), day).mul(v.y.div(u.knob).mul(mix(0.35, 0.03, day)).add(1));
    const wash = fade(u.knob.sub(r), u.knob.mul(0.22)).mul(smoothstep(-0.25, 0.95, facing)).mul(mix(0.62, 0.6, day))
      .add(pow(clamp(facing.mul(r).div(u.knob).add(0.35).div(1.35), 0, 1), 2.2).mul(mix(0.42, 0.55, day)));
    const glass = mix(mix(c, veil, mix(0.75, 0.86, day)), glow, clamp(wash, 0, 1));
    return vec4(mix(c, glass, falling(u.knob.sub(1), u.knob, r)), 1);
  })();
}
