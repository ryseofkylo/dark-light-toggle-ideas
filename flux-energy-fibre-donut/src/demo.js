// La demo que se reproduce sola: 14 segundos, y cada valor sale solo del tiempo t.
import { DIA, NOCHE, consumo, bordes } from './datos.js';
import { eio, lerp, ss, clamp, polar, porcionEn, VR } from './geometria.js';

export const LOOP = 14;
const K = [];
{
  const B = bordes(DIA);
  K.push([0, 900, 960], [1.8, 900, 960]);
  for (let i = 0; i < 5; i++) {
    const p = polar((B[i] + B[i + 1]) / 2, .44), t = 2.4 + i;
    K.push([t, p[0], p[1]], [t + .75, p[0] + 8, p[1] + 6]);
  }
  const N = bordes(NOCHE), p = polar((N[1] + N[2]) / 2, .42);
  K.push([8.9, p[0], p[1]], [10.4, p[0] + 10, p[1] + 4], [11.3, 900, 960], [14, 900, 960]);
}
function cursorEn(t) {
  t = clamp(t, 0, LOOP);
  let i = 0;
  while (i < K.length - 2 && K[i + 1][0] <= t) i++;
  const a = K[i], b = K[i + 1], k = eio((t - a[0]) / (b[0] - a[0] || 1));
  return [lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}

export function demoEn(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  const k = eio((t - 7.4) / 1.3) - eio((t - 11.4) / 1.2), B = bordes(consumo(k).v), hv = [0, 0, 0, 0, 0];
  for (let j = 0; j < 6; j++) {
    const i = porcionEn(...cursorEn(t - j * .03), B, VR);
    if (i >= 0) hv[i] += 1 / 6;
  }
  return {
    G: eio((t - .2) / 1.8) * (1 - eio((t - 12.5) / 1.4)),
    show: ss(1, 1.9, t) * (1 - ss(12.3, 13, t)),
    cuenta: ss(.6, 1.9, t),
    k, hv, centro: 0,
    cursor: [...cursorEn(t), ss(1.8, 2, t) * (1 - ss(11.1, 11.3, t))],
  };
}
