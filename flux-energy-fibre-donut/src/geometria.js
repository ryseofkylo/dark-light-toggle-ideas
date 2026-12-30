// El escenario mide 1080 × 1080. Las porciones se cuentan de 0 a 1, en sentido horario desde A0.
export const CX = 540, CY = 540, RAD = 420, VR = .2, A0 = 100 * Math.PI / 180;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
export const eio = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export const polar = (f, r) => { const a = A0 - f * Math.PI * 2; return [CX + Math.cos(a) * r * RAD, CY - Math.sin(a) * r * RAD]; };

/** Porción debajo de un punto del escenario, o -1. */
export function porcionEn(x, y, B, hueco, borde = .92) {
  const dx = (x - CX) / RAD, dy = (y - CY) / RAD, r = Math.hypot(dx, dy);
  if (r > borde || r < hueco) return -1;
  const f = (((A0 - Math.atan2(-dy, dx)) / (Math.PI * 2)) % 1 + 1) % 1;
  for (let i = 0; i < 5; i++) if (f >= B[i] && f < B[i + 1]) return i;
  return -1;
}

/** Centros de los textos: la mitad de cada porción, separados para no pisarse. ver[i] (0 a 1) es cuánto se ve cada uno. */
export function centros(B, separacion, ver) {
  const m = [0, 1, 2, 3, 4].map(i => (B[i] + B[i + 1]) / 2);
  const separar = (i, j, vuelta) => {
    const falta = separacion * Math.min(ver[i], ver[j]) - (m[j] + vuelta - m[i]);
    if (falta > 0) { m[i] -= falta / 2; m[j] += falta / 2; }
  };
  for (let n = 0; n < 40; n++) for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { separar(i, j, 0); separar(j, i, 1); }
  return m;
}
