/**
 * Trayectoria de una chispa: función pura de su semilla y de `burst`.
 * Está escrita una sola vez sobre operaciones abstractas. Las pruebas la usan con números
 * y la placa de video con nodos de Three.js, así que no pueden diferir.
 */
export interface Algebra<T> {
  num(value: number): T;
  add(a: T, b: T): T;
  sub(a: T, b: T): T;
  mul(a: T, b: T): T;
  div(a: T, b: T): T;
  min(a: T, b: T): T;
  max(a: T, b: T): T;
  pow(a: T, b: T): T;
  sin(a: T): T;
  cos(a: T): T;
}

export interface Spark<T> {
  /** Cuatro valores al azar en [0, 1). */
  readonly seed: readonly [T, T, T, T];
  /** Destino, relativo al centro del sol. En unidades de escena si es estrella; si no, en radios del sol. */
  readonly targetX: T;
  readonly targetY: T;
  /** Distancia del destino al sol. */
  readonly distance: T;
  /** 1 si termina en una estrella, 0 si se apaga. */
  readonly isStar: T;
}

export interface SparkState<T> {
  readonly x: T;
  readonly y: T;
  /** Opacidad de la chispa caliente, que se apaga antes del final. */
  readonly glow: T;
  /** Opacidad de la estrella, que queda. */
  readonly star: T;
  /** Avance propio, de 0 a 1. */
  readonly age: T;
}

export const NUMBERS: Algebra<number> = {
  num: (v) => v,
  add: (a, b) => a + b,
  sub: (a, b) => a - b,
  mul: (a, b) => a * b,
  div: (a, b) => a / b,
  min: Math.min,
  max: Math.max,
  pow: (a, b) => a ** b,
  sin: Math.sin,
  cos: Math.cos,
};

/** Ángulo entre la salida y el destino, en radianes. */
export const initialTurn = (seed: number): number => 1.5 + 1.3 * seed;

export function sparkAt<T>(o: Algebra<T>, spark: Spark<T>, burst: T, sunRadius: T): SparkState<T> {
  const zero = o.num(0);
  const one = o.num(1);
  const clamp = (v: T) => o.min(one, o.max(zero, v));
  const ramp = (from: T, to: T, v: T) => {
    const t = clamp(o.div(o.sub(v, from), o.sub(to, from)));
    return o.mul(o.mul(t, t), o.sub(o.num(3), o.mul(o.num(2), t)));
  };
  const [s0, s1, s2, s3] = spark.seed;

  // Cada chispa sale un poco después que otra, pero todas llegan con burst = 1.
  const delay = o.mul(s0, o.num(0.24));
  const age = clamp(o.div(o.sub(burst, delay), o.sub(one, delay)));

  // `left` va de 1 a 0 frenando. Con 0 exacto, la posición es el destino exacto.
  // El exponente sobre `age` suaviza la partida.
  const left = o.pow(o.sub(one, o.pow(age, o.num(1.35))), o.add(o.num(2.6), o.mul(s1, o.num(1.6))));
  const start = o.mul(sunRadius, o.add(o.num(0.55), o.mul(s2, o.num(0.4))));
  const distance = o.mul(spark.distance, o.add(spark.isStar, o.mul(o.sub(one, spark.isStar), sunRadius)));
  const radius = o.sub(distance, o.mul(o.sub(distance, start), left));

  // Frenan girando como gira el cielo del sur alrededor del polo: en el sentido de las agujas del reloj.
  const turn = o.mul(left, o.add(o.num(1.5), o.mul(s3, o.num(1.3))));
  const ux = o.div(spark.targetX, spark.distance);
  const uy = o.div(spark.targetY, spark.distance);
  const c = o.cos(turn);
  const s = o.sin(turn);

  const appear = ramp(zero, o.num(0.07), age);
  const death = o.add(o.num(0.2), o.mul(o.mul(o.mul(s3, s3), s3), o.num(0.68)));
  const dustGlow = o.sub(one, ramp(o.mul(death, o.num(0.35)), death, age));
  const starGlow = o.sub(one, ramp(o.num(0.35), o.num(0.95), age));
  const glow = o.add(o.mul(spark.isStar, starGlow), o.mul(o.sub(one, spark.isStar), dustGlow));

  return {
    x: o.mul(radius, o.sub(o.mul(ux, c), o.mul(uy, s))),
    y: o.mul(radius, o.add(o.mul(ux, s), o.mul(uy, c))),
    glow: o.mul(appear, glow),
    star: o.mul(spark.isStar, ramp(o.num(0.3), o.num(0.9), age)),
    age,
  };
}
