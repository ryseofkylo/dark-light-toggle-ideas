// Datos de ejemplo: no son mediciones. Un día de invierno, en kW a cada hora en punto (0 a 23).
export const NOMBRES = ['Calefacción', 'Carga del auto', 'Cocina', 'Iluminación', 'Otros'];
export const DIA = [
  [.35, .30, .30, .30, .35, .50, .90, 1.1, .90, .60, .40, .30, .30, .25, .25, .30, .40, .60, .90, 1.0, .90, .80, .60, .40],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2.0, 2.2, 2.0, .80],
  [.04, .04, .04, .04, .04, .05, .15, .50, .35, .10, .10, .30, .90, .60, .15, .10, .20, .25, .20, .50, 1.0, .60, .15, .05],
  [.08, .04, .04, .04, .04, .08, .18, .20, .10, .05, .04, .04, .05, .05, .05, .05, .07, .15, .28, .36, .40, .40, .34, .20],
  [.14, .12, .12, .12, .12, .13, .18, .22, .22, .25, .30, .28, .25, .25, .28, .26, .26, .28, .32, .36, .38, .40, .32, .20],
];
export const COLORES = [[1, .86, .70], [.62, .82, 1], [.92, .95, 1], [1, .74, .52], [.45, .60, 1]];

const vuelta = h => ((h % 24) + 24) % 24;

/** kW de cada consumo a la hora h. Entre horas en punto, en línea recta. */
export function potencia(h) {
  h = vuelta(h);
  const i = Math.floor(h), f = h - i;
  return DIA.map(d => d[i] + (d[(i + 1) % 24] - d[i]) * f);
}
/** kWh de cada consumo desde las 0:00 hasta h: el área debajo de esas mismas rectas. */
export function acumulado(h) {
  const n = Math.floor(h), f = h - n;
  return DIA.map(d => {
    let e = 0;
    for (let i = 0; i < n; i++) e += (d[i] + d[(i + 1) % 24]) / 2;
    if (f > 0) { const a = d[n % 24], b = d[(n + 1) % 24]; e += f * (a + a + (b - a) * f) / 2; }
    return e;
  });
}
export const sumar = v => v.reduce((a, b) => a + b, 0);
export const PICO = Math.max(...DIA[0].map((_, h) => sumar(potencia(h))));
export const KWH_DIA = acumulado(24);

/** Bordes de cada porción, de 0 a 1. */
export function bordes(v) {
  const total = sumar(v) || 1;
  let suma = 0;
  return [0, ...v.map(x => (suma += x) / total)];
}
