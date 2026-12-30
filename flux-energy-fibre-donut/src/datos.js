// Datos de ejemplo: no son mediciones. Cada perfil suma 100.
export const NOMBRES = ['Calefacción', 'Carga del auto', 'Cocina', 'Iluminación', 'Otros'];
export const DIA = [38, 24, 16, 9, 13], NOCHE = [30, 34, 19, 11, 6];
export const KWH_DIA = 31.6, KWH_NOCHE = 36.2;
export const COLORES = [[1, .86, .70], [.62, .82, 1], [.92, .95, 1], [1, .74, .52], [.45, .60, 1]];

const mezcla = (a, b, k) => a + (b - a) * k;

/** Consumos entre el día (k = 0) y la noche (k = 1). */
export const consumo = k => ({ v: DIA.map((x, i) => mezcla(x, NOCHE[i], k)), kwh: mezcla(KWH_DIA, KWH_NOCHE, k) });

/** Bordes de cada porción, de 0 a 1. */
export function bordes(v) {
  const total = v.reduce((a, b) => a + b, 0) || 1;
  let suma = 0;
  return [0, ...v.map(x => (suma += x) / total)];
}
