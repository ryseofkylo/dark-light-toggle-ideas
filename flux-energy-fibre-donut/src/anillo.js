// El anillo de 24 horas. La medianoche está arriba y el día avanza en sentido horario.
import { META, PICO, potencia, sumar } from './datos.js';
import { CX, CY, lerp } from './geometria.js';

const BASE = 438, ALTO = 60, MEDIO = 468;
export const ZONA = [428, 580]; // Dónde se puede agarrar, en medidas del escenario.
export const direccion = h => { const a = h / 24 * Math.PI * 2; return [Math.sin(a), -Math.cos(a)]; };
export const horaEn = (x, y) => ((Math.atan2(x - CX, CY - y) / (Math.PI * 2) * 24) % 24 + 24) % 24;

// Luz de cada momento: [hora, rojo, verde, azul, fuerza].
const LUCES = [[0, .50, .62, 1, .62], [5, .48, .60, 1, .6], [7, 1, .68, .46, 1], [9.5, 1, .90, .78, 1], [13, .93, .97, 1, 1], [17, 1, .88, .70, 1], [19.5, 1, .55, .34, 1], [21.5, .58, .62, 1, .66], [24, .50, .62, 1, .62]];
export function luzEn(h) {
  let i = 0;
  while (LUCES[i + 1][0] < h) i++;
  const a = LUCES[i], b = LUCES[i + 1], k = (h - a[0]) / (b[0] - a[0]), f = lerp(a[4], b[4], k);
  return [1, 2, 3].map(c => lerp(a[c], b[c], k) * f);
}

const en = (h, r) => { const [x, y] = direccion(h); return `${(CX + x * r).toFixed(1)} ${(CY + y * r).toFixed(1)}`; };
/** Una raya cada cuarto de hora, tan larga como el consumo de ese momento. */
function rayas(hasta, kw) {
  let d = '';
  for (let i = 0; i < 96 && i / 4 < hasta; i++) { const h = i / 4, v = kw(h); if (v > .005) d += `M${en(h, BASE)}L${en(h, BASE + 3 + v / PICO * ALTO)}`; }
  return d;
}

export function crearAnillo(svg) {
  const q = c => svg.querySelector(c), pasado = q('.pasado'), uno = q('.uno'), perilla = q('.perilla'), astro = q('.astro');
  q('.meta').setAttribute('r', BASE + 3 + META / PICO * ALTO);
  q('.horas').innerHTML = [0, 6, 12, 18].map(h => { const [x, y] = direccion(h); return `<text x="${CX + x * 519}" y="${CY + y * 519}">${h} h</text>`; }).join('');
  let ultima = -2, cuarto = -1;
  return {
    pintar(h, elegida, visible, dia, cambio) {
      const total = t => sumar(potencia(t, dia));
      const [x, y] = direccion(h), luz = luzEn(h), m = Math.max(...luz);
      svg.style.opacity = visible;
      const c = Math.ceil(h * 4);
      if (cambio) q('.dia').setAttribute('d', rayas(24, total));
      if (cambio || c !== cuarto) pasado.setAttribute('d', rayas(h, total));
      cuarto = c;
      if (cambio || elegida !== ultima) uno.setAttribute('d', elegida < 0 ? '' : rayas(24, t => potencia(t, dia)[elegida]));
      ultima = elegida;
      perilla.setAttribute('transform', `translate(${(CX + x * MEDIO).toFixed(2)} ${(CY + y * MEDIO).toFixed(2)}) rotate(${(h * 15).toFixed(2)})`);
      astro.style.fill = `rgb(${luz.map(c => Math.round(c / m * 255))})`;
    },
  };
}
