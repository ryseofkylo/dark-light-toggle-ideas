import { abs, atan, clamp, cos, length, mix, select, sin, smoothstep, vec2 } from 'three/tsl';
import type { Float, Vec2, Vec3 } from './nodes';
import { direction, falling, hex } from './nodes';
import type { SceneUniforms } from './uniforms';

/** Media abertura de la tira, en radianes. */
const HALF = 1.02;
/** Separación entre el vidrio y la tira, en altos del hueco. */
const GAP = 0.028;

/** La tira de luz: de noche abajo y azul violácea, de día arriba y ámbar. Al cambiar da la vuelta por la derecha. */
export function createLight(u: SceneUniforms) {
  const p = u.progress;
  const blend = (night: Vec3, half: Vec3, day: Vec3): Vec3 =>
    select(p.lessThan(0.5), mix(night, half, smoothstep(0, 0.5, p)), mix(half, day, smoothstep(0.5, 0.8, p)));
  const angle = p.sub(0.5).mul(Math.PI);
  return {
    day: smoothstep(0.12, 0.88, p),
    toward: direction(angle),
    /** Color de la luz que se derrama. */
    glow: blend(hex('#5f74ff'), hex('#f2b6c0'), hex('#ff9a0c')),
    /** Color del filamento. */
    hot: blend(hex('#c3ccff'), hex('#fff1f0'), hex('#ffe07a')),
    /** Distancia a la tira y cuánto brilla en ese punto de su largo. */
    strip(fromKnob: Vec2): { distance: Float; along: Float } {
      const [c, s] = [cos(angle), sin(angle)];
      const turned = vec2(fromKnob.x.mul(c).add(fromKnob.y.mul(s)), fromKnob.y.mul(c).sub(fromKnob.x.mul(s)));
      const t = clamp(atan(turned.y, turned.x), -HALF, HALF);
      const nearest = direction(t).mul(u.knob.add(u.groove.mul(GAP)));
      return { distance: length(turned.sub(nearest)), along: falling(0.45, HALF + 0.04, abs(t)) };
    },
  };
}

export type Light = ReturnType<typeof createLight>;
