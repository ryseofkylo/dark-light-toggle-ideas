'use strict';
// Tamiz: un tablero dibujado con puntos de luz.
// Partes: 1 datos · 2 cuentas y textos · 3 dibujo · 4 lienzos y animación · 5 interacción.

/* ============ 1. Datos ============ */

// Todas las empresas son inventadas. Lo que se puede calcular no está acá: sale de calcular().
const DATOS = {
  // Registros revisados cada media hora, desde las 12:00 de ayer.
  registros: [26410,26030,35130,33860,42880,34510,33830,26820,25780,34660,41850,41900,34640,35520,41970,50190,
    59080,51790,50970,42570,43850,33800,35590,42340,50020,65960,90380,115500,136000,122100,98980,83110,
    66520,58910,41840,33830,26150,27200,34640,34390,42996,42700,50360,51450,59240,58240,50960,50860],
  retenidos: { 28: [412, 'Faro los mandó dos veces'], 42: [17, 'Giral no informó la moneda'], 46: [1204, 'Bazar renombró una columna'] },
  // Vista de 7 días: 36 tramos de 4 horas, desde el 25 dic a las 12:00. Los últimos 6 se calculan con 'registros'.
  anteriores: [145260,180320,206380,453730,212240,227890,125590,165070,180830,386410,195800,211570,
    150050,173210,205690,417560,205600,240880,229720,282230,326810,654620,329860,370280,
    228870,266340,340650,699800,335390,389860,246850,302780,333800,747430,335630,404320],
  registrosPorPunto: { hoy: 8000, semana: 48000 },
  puntosPorDia: [10,11,4,4,10,11,11,9,8,4,3,10,11,13,11,11,5,4,11,12,10,6,3,4,4,11,11,7,11,5],
  faltante: { dia: 27, puntos: 4, cantidad: 38 },
  // Nombre, nivel por día (0 a 3), cantidad abierta, posición y radio del punto naranja.
  controles: [['Faltantes','01002001000200',38,11,4.4], ['Inválidos','10210100211013',17,13,3], ['Duplicados','00120010012003',412,13,5.4],
    ['Esquema','00000200000003',1204,13,5.4], ['Proceso','10001000020000',0,null,0]],
  cuentas: { listas: 26, total: 30, porArreglos: 3 },
  noches: { inicio: [62,58,66,60,70,57,64,61,55,68,60,63,59,60], duracion: [131,138,143,146,140,147,149,151,153,149,156,152,158,190] },
  // Dónde está cada problema de la bandeja: su columna de media hora y su fila de controles.
  problemas: {
    faro: { columna: 28, control: 2, frena: true, arreglable: true },
    bazar: { columna: 46, control: 3, frena: true, arreglable: true },
    lumen: { control: 0, frena: true },
    giral: { columna: 42, control: 1 },
  },
};
const AHORA = Date.UTC(2027, 0, 1, 12);

/* ============ 2. Cuentas y textos ============ */

const $ = selector => document.querySelector(selector);
const suma = lista => lista.reduce((a, b) => a + b, 0);
const mediana = v => { const o = [...v].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
const cifra = n => n.toLocaleString('es-AR', { useGrouping: 'always' });
const plural = (n, uno, varios) => `${cifra(n)} ${n === 1 ? uno : varios}`;
const dosCifras = n => String(n).padStart(2, '0');

const estado = { arreglado: false, modo: 'hoy' };

/** Todas las cifras del tablero, con los arreglos aplicados o sin aplicar. */
function calcular(arreglado = estado.arreglado) {
  const { registros, retenidos, faltante, controles, cuentas, noches, problemas } = DATOS;
  const abiertos = Object.values(problemas).filter(p => !(arreglado && p.arreglable));
  const columnas = new Set(abiertos.map(p => p.columna)), filas = new Set(abiertos.map(p => p.control));
  const quedan = Object.fromEntries(Object.entries(retenidos).filter(([i]) => columnas.has(+i)));
  const retenidosTotal = suma(Object.values(quedan).map(([cantidad]) => cantidad));
  const listas = cuentas.listas + (arreglado ? cuentas.porArreglos : 0);
  const ultima = noches.duracion.at(-1), normal = mediana(noches.duracion.slice(0, -1));
  return {
    total: suma(registros), quedan, retenidos: retenidosTotal, faltantes: faltante.cantidad, abiertos: retenidosTotal + faltante.cantidad,
    porControl: controles.map(([, , cantidad], j) => filas.has(j) ? cantidad : 0),
    frenan: abiertos.filter(p => p.frena).length,
    listas, cuentas: cuentas.total, esperan: cuentas.total - listas, porciento: Math.round(100 * listas / cuentas.total),
    duracion: ultima, normal, exceso: ultima - normal,
  };
}

/** Las columnas de "Por el tamiz" en cada período: valores, alturas en puntos y retenidos de cada una. */
function columnasDe(modo, arreglado = estado.arreglado) {
  const { registros, anteriores, registrosPorPunto } = DATOS, quedan = calcular(arreglado).quedan;
  const hoy = modo === 'hoy', porTramo = hoy ? 1 : 8;
  const valores = hoy ? registros : [...anteriores, ...Array.from({ length: registros.length / 8 }, (_, i) => suma(registros.slice(i * 8, i * 8 + 8)))];
  const primera = valores.length - registros.length / porTramo;
  const retenidos = {};
  for (const [i, dato] of Object.entries(quedan)) (retenidos[primera + Math.floor(i / porTramo)] ??= []).push(dato);
  return { valores, alturas: valores.map(v => Math.round(v / registrosPorPunto[modo])), retenidos };
}
/** Columna de un período donde cae una media hora de hoy. */
const columnaEn = (modo, mediaHora) => modo === 'hoy' ? mediaHora : DATOS.anteriores.length + Math.floor(mediaHora / 8);

const hora = ms => { const f = new Date(ms); return `${dosCifras(f.getUTCHours())}:${dosCifras(f.getUTCMinutes())}`; };
function horario(modo, i) {
  const largo = (modo === 'hoy' ? .5 : 4) * 3600e3, n = columnasDe(modo).valores.length;
  const desde = AHORA - (n - i) * largo, rango = `${hora(desde)} a ${hora(desde + largo)}`;
  if (modo === 'hoy') return rango;
  const dia = new Date(desde);
  return `${dia.getUTCDate()} ${dia.getUTCMonth() ? 'dic' : 'ene'}, ${rango}`;
}
const detalleRetenido = ([cantidad, motivo]) => `${plural(cantidad, 'retenido', 'retenidos')}, ${motivo}`;

/** El texto de cada número de puntos. */
function textosDeNumeros() {
  const q = calcular();
  return {
    tamiz: `${cifra(Math.round(suma(columnasDe(estado.modo).valores) / 1000))}K`,
    medidor: String(q.porciento), faltantes: cifra(q.faltantes), controles: cifra(q.abiertos),
    corrida: `${Math.floor(q.duracion / 60)}h${dosCifras(q.duracion % 60)}`,
  };
}

/** Escribe en la página todo texto que lleva una cifra calculada, a la vista u oculto. */
function escribirTextos() {
  const q = calcular(), { arreglado, modo } = estado, hoy = modo === 'hoy';
  const poner = (selector, texto) => { const e = $(selector); if (e.textContent !== texto) e.textContent = texto; };
  poner('#titulo', `${plural(q.frenan, 'cosa frena', 'cosas frenan')} el cierre`);
  poner('#bajada', `${cifra(q.retenidos)} de ${cifra(q.total)} registros están retenidos, para que nada malo llegue a tus informes.`);
  poner('#banner-titulo', arreglado ? 'Dos arreglos aplicados' : 'Dos de estos ya se pueden arreglar');
  poner('#arreglar', arreglado ? 'Deshacer' : 'Aplicar arreglos');
  poner('#cuenta-frenan', `· ${q.frenan}`);
  poner('#escala', `1 punto son unos ${cifra(DATOS.registrosPorPunto[modo])} registros`);
  poner('#cuentas', `${q.listas} de ${q.cuentas} cuentas`);
  poner('#pie-medidor', `${plural(q.esperan, 'cuenta espera', 'cuentas esperan')} por ${plural(q.frenan, 'problema', 'problemas')}`);
  poner('#pie-corrida', `${q.exceso} min más que lo normal, casi todo por el reintento de Faro.`);
  document.querySelectorAll('.filas-control b').forEach((b, j) => { b.textContent = cifra(q.porControl[j]); b.classList.toggle('cero', !q.porControl[j]); });
  document.querySelectorAll('[data-de]').forEach(e => { e.hidden = e.dataset.de !== modo; });

  const { valores, retenidos } = columnasDe(modo), pico = valores.indexOf(Math.max(...valores));
  const lista = Object.entries(retenidos).map(([i, datos]) => `${horario(modo, +i)}: ${datos.map(detalleRetenido).join('; ')}`);
  poner('#palabras-tamiz', `${cifra(suma(valores))} registros revisados en ${hoy ? 'las últimas 24 horas' : 'los últimos 7 días'}. El pico fue de ${cifra(valores[pico])}, ${horario(modo, pico)}. Retenidos: ${lista.join('. ')}. Con las flechas se recorre cada tramo.`);
  poner('#palabras-medidor', `${q.porciento} % de las cuentas está listo para cerrar.`);
  poner('#palabras-faltantes', `Faltan ${q.faltantes} movimientos del 30 dic. Movimientos recibidos por día, del 3 dic al 1 ene.`);
  poner('#palabras-controles', `${cifra(q.abiertos)} casos abiertos, del 19 dic al 1 ene.`);
  poner('#palabras-corrida', `La última corrida duró ${Math.floor(q.duracion / 60)} horas y ${q.duracion % 60} minutos. Lo normal son ${Math.floor(q.normal / 60)} horas y ${q.normal % 60} minutos.`);
}

/* ============ 3. Dibujo ============ */
// Cada función recibe el contexto (ya escalado por la densidad de la pantalla), el ancho de la tarjeta y los milisegundos
// desde que arranca la entrada. El mismo instante da siempre la misma imagen. A los 2600 ms ya está todo quieto.

const BLANCO = '#ffffff', NARANJA = '#ff8b4f', HALO_NARANJA = '#ff3c14', HALO_LAVANDA = '#9a94ff';
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const tramo = (t, inicio, dura) => lim((t - inicio) / dura);           // avance de 0 a 1
const frena = p => 1 - (1 - p) ** 3;                                    // arranca rápido y frena
const rebota = p => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;        // se pasa un poco y vuelve
const mezclar = (a, b, p) => p <= 0 ? a : p >= 1 ? b : a + (b - a) * p;
/** De blanco (0) a naranja (1). En el medio solo está mientras se aplican o se deshacen los arreglos. */
const tinte = p => p <= 0 ? BLANCO : p >= 1 ? NARANJA : `rgb(255 ${Math.round(255 - 116 * p)} ${Math.round(255 - 176 * p)})`;

function punto(c, x, y, r, color = BLANCO, a = 1) {
  if (r <= 0 || a <= 0) return;
  c.globalAlpha = a; c.fillStyle = color;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
}
const sellos = {};                                                      // cada halo se pinta una sola vez
function halo(c, x, y, r, color, a) {
  if (a <= 0) return;
  if (!sellos[color]) {
    const s = sellos[color] = document.createElement('canvas'); s.width = s.height = 128;
    const k = s.getContext('2d'), g = k.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 'ff'], [.15, 'b0'], [.35, '55'], [.6, '1a'], [1, '00']].forEach(([p, a]) => g.addColorStop(p, color + a));  // cae rápido: luz, no disco
    k.fillStyle = g; k.fillRect(0, 0, 128, 128);
  }
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
  c.drawImage(sellos[color], x - r, y - r, 2 * r, 2 * r);
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}
/** Aro que se abre y se borra. p va de 0 a 1. */
function aro(c, x, y, p, color) {
  if (p >= 1) return;
  c.globalAlpha = 1 - p; c.strokeStyle = color; c.lineWidth = 1;
  c.beginPath(); c.arc(x, y, 6 + 13 * p, 0, 7); c.stroke(); c.globalAlpha = 1;
}

// ---------- números de puntos ----------
const GLIFOS = {
  0:'01110 10001 10001 10001 10001 10001 01110', 1:'00100 01100 00100 00100 00100 00100 11111',
  2:'01110 10001 00001 00110 01000 10000 11111', 3:'11111 00010 00100 00010 00001 10001 01110',
  4:'00010 00110 01010 10010 11111 00010 00010', 5:'11111 10000 11110 00001 00001 10001 01110',
  6:'00110 01000 10000 11110 10001 10001 01110', 7:'11111 00001 00010 00010 00100 01000 01000',
  8:'01110 10001 10001 01110 10001 10001 01110', 9:'01110 10001 10001 01111 00001 00010 01100',
  K:'10001 10010 10100 11000 10100 10010 10001', h:'10000 10000 10110 11001 10001 10001 10001',
  '.':'0 0 0 0 0 0 1', '%':'11001 11010 00010 00100 01000 01011 10011' };
for (const k in GLIFOS) GLIFOS[k] = GLIFOS[k].split(' ');
const anchoNumero = (texto, paso) => suma([...texto].map(l => (GLIFOS[l][0].length + 1) * paso)) - paso;

// xDer: borde derecho. y: borde superior. El tambor baja de a una celda entera.
function numero(c, texto, xDer, y, paso, t, inicio, { dura = 1000, a = 1, brillo = true } = {}) {
  const letras = [...texto], n = letras.length, ancho = anchoNumero(texto, paso);
  if (brillo) halo(c, xDer - ancho / 2, y + 3.5 * paso, ancho * .6, BLANCO, .08 * tramo(t, inicio, dura));
  let x = xDer - ancho;
  letras.forEach((l, i) => {
    const cols = GLIFOS[l][0].length;
    const aparece = inicio + dura * .4 * i / n, fija = inicio + dura * (.5 + .5 * (i + 1) / n);
    if (t >= aparece) {
      const falta = 1 - tramo(t, aparece, fija - aparece);
      const corrida = /\d/.test(l) ? Math.ceil(falta ** 2 * 40) : 0;    // celdas que faltan girar
      c.fillStyle = BLANCO; c.globalAlpha = a * tramo(t, aparece, 120);
      for (let f = 0; f < 7; f++) {
        const v = f + corrida, fila = v % 8; if (fila === 7) continue;  // una fila vacía entre cifras
        const g = corrida ? GLIFOS[(+l + Math.floor(v / 8)) % 10] : GLIFOS[l];
        for (let k = 0; k < cols; k++) if (g[fila][k] === '1') c.fillRect(x + k * paso, y + f * paso, paso * .8, paso * .8);
      }
      c.globalAlpha = 1;
    }
    x += (cols + 1) * paso;
  });
}

// ---------- por el tamiz ----------
const TAMIZ = { izq: 20, der: 22, py: 12.9, base: 280, filas: 18 };
const xTamiz = (w, n, i) => TAMIZ.izq + i * (w - TAMIZ.izq - TAMIZ.der) / (n - 1);
const yTamiz = h => TAMIZ.base - (h - 1) * TAMIZ.py;                    // punta de una columna de h puntos

// mal(i): 1 si la columna tiene retenidos. luz(i): 1 si está señalada, y entonces se enciende. sombra: 1 si hay alguna
// señalada, y entonces las demás bajan al 35 %. Los valores intermedios son las transiciones.
function porElTamiz(c, w, t, { alturas, mal = () => 0, luz = () => 0, sombra = 0 }) {
  const n = alturas.length, paso = (w - TAMIZ.izq - TAMIZ.der) / (n - 1), { py, base } = TAMIZ;
  const rPunta = Math.min(3.1, paso * .36), rCuerpo = Math.min(2.2, paso * .25);
  alturas.forEach((h, i) => {
    const x = xTamiz(w, n, i), sale = 250 + 430 * i / (n - 1), m = mal(i), l = luz(i), color = tinte(m);
    const k = mezclar(1, .35, sombra * (1 - l));
    for (let f = h; f < TAMIZ.filas; f++) punto(c, x, base - f * py, .8, BLANCO, .1);
    const p = tramo(t, sale, 120), cuerpo = tramo(t, sale + 120, 120), calma = tramo(t, sale + 60, 260);
    for (let f = 0; f < h - 1; f++) {
      const apagada = mezclar(.28 + .34 * f / h, .85, m);
      punto(c, x, base - f * py, rCuerpo * mezclar(1, 1.25, l), color, k * cuerpo * mezclar(apagada, 1, l));
      halo(c, x, base - f * py, 13, HALO_NARANJA, .5 * l * m); halo(c, x, base - f * py, 13, BLANCO, .12 * l * (1 - m));
    }
    const y = yTamiz(h), destello = .35 * (1 - calma), r = rPunta * (9 - 4 * calma);
    punto(c, x, y, rPunta * (1.45 - .45 * calma), color, k * p);
    halo(c, x, y, r, HALO_NARANJA, k * p * m * (.5 + destello)); halo(c, x, y, r, BLANCO, k * p * (1 - m) * (.16 + destello));
  });
}

// ---------- movimientos faltantes ----------
function faltantes(c, w, t) {
  const { puntosPorDia: dias, faltante: q } = DATOS, paso = (w - 32) / 29, base = 222;
  dias.forEach((h, i) => {
    const x = 18 + i * paso, alto = Math.ceil(frena(tramo(t, 500 + 400 * i / 29, 250)) * h);
    for (let f = 0; f < 15; f++) {
      const y = base - f * 12;
      if (f < alto - 1) punto(c, x, y, 2.1, BLANCO, .42);
      else if (f === alto - 1) { punto(c, x, y, 3); halo(c, x, y, 10, BLANCO, .13); }
      else if (i === q.dia && f >= h && f < h + q.puntos) {
        const p = tramo(t, 1250 + 100 * (f - h), 200);
        if (p > 0) { punto(c, x, y, 3.2 * rebota(p) * (1 + .35 * (1 - tramo(t, 1450 + 100 * (f - h), 200))), NARANJA); halo(c, x, y, 16, HALO_NARANJA, .5 * p); }
      } else punto(c, x, y, .8, BLANCO, .1);
    }
  });
}

// ---------- atrapado por cada control ----------
// mal(j): 1 si el control j tiene algo abierto, 0 si ya se arregló.
function controles(c, w, t, { mal = () => 1 } = {}) {
  const paso = (w - 169) / 13, RADIO = [1.1, 2.3, 3.4, 5.4], ALFA = [.3, .62, .8, 1];
  DATOS.controles.forEach(([, niveles, , naranja, rNaranja], j) => {
    const y = 64 + 48 * j, cabeza = (t - 600 - 125 * j) / 800 * 13, m = mal(j);
    [...niveles].forEach((v, i) => {
      const x = 103 + i * paso, d = cabeza - i;                          // d: celdas desde que pasó la luz
      if (d < 0) return punto(c, x, y, 1.1, BLANCO, .18);
      if (i === naranja) {
        const ms = d * 800 / 13;
        halo(c, x, y, 26, HALO_NARANJA, .55 * m * lim(ms / 150));
        punto(c, x, y, rNaranja * rebota(lim(ms / 220)), tinte(m));
        aro(c, x, y, lim(ms / 450), tinte(m));
      } else if (d < 4) { punto(c, x, y, Math.max(RADIO[v], 3.6 - .6 * d), BLANCO, 1 - .12 * d); if (d < 2) halo(c, x, y, 18, BLANCO, .35 * (1 - d / 2)); }
      else punto(c, x, y, RADIO[v], BLANCO, ALFA[v]);
    });
  });
}

// ---------- listo para cerrar ----------
function medidor(c, w, t, fraccion) {
  const cx = w / 2, cy = 184, R = 107, N = 55, cabeza = frena(tramo(t, 200, 900)) * fraccion * (N - 1);
  const pos = i => { const a = (135 + 270 * i / (N - 1)) * Math.PI / 180; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; };
  for (let i = 0; i < N; i++) {
    const [x, y] = pos(i);
    if (i <= cabeza) { const u = i / Math.max(cabeza, 1); punto(c, x, y, 2 + 2.2 * u * u, BLANCO, .35 + .65 * Math.min(1, 1.15 * u)); }
    else punto(c, x, y, 1.5, BLANCO, .3);
  }
  const [x, y] = pos(Math.min(cabeza + 1, N - 1)), a = tramo(t, 200, 120);
  halo(c, x, y, 40, HALO_LAVANDA, a); halo(c, x, y, 18, '#b9b6ff', .8 * a);
}

// ---------- corrida nocturna ----------
function reloj(c, w, t) {
  const cx = w / 2, cy = 154, { inicio, duracion } = DATOS.noches, u = inicio.length - 1;
  const normal = mediana(duracion.slice(0, u)), ang = m => (m / 720 * 360 - 90) * Math.PI / 180;
  const aguja = 50 + 205 * tramo(t, 900, 700);                           // minuto hasta donde llegó el barrido
  inicio.forEach((ini, n) => {
    const r = 20 + n * 62 / u, ult = n === u, fin = Math.min(ini + duracion[n], aguja);
    const salto = (ult ? 1.1 : 2.9) / r * 720 / (2 * Math.PI);
    for (let m = ini; m <= fin; m += salto) {
      const x = cx + r * Math.cos(ang(m)), y = cy + r * Math.sin(ang(m)), pasado = ult && m > ini + normal;
      const filo = aguja < 250 && aguja - m < 12 ? .5 : 0;               // el borde del barrido brilla
      punto(c, x, y, ult ? 1.6 : 1, pasado ? NARANJA : BLANCO, lim((ult ? 1 : .22 + .5 * n / u) + filo));
    }
  });
  const medio = inicio[u] + normal + 23, a = tramo(t, 1500, 200);
  halo(c, cx + 82 * Math.cos(ang(medio)), cy + 82 * Math.sin(ang(medio)), 24, HALO_NARANJA, .5 * a);
  for (let h = 0; h < 12; h++) if (h % 3) punto(c, cx + 96 * Math.cos(ang(h * 60)), cy + 96 * Math.sin(ang(h * 60)), 1, BLANCO, .35);
}

/* ============ 4. Lienzos ============ */
const textos = textosDeNumeros(), FIN = 2600;
const PIEZAS = {
  tamiz(c, w, t) { const { alturas, retenidos } = columnasDe('hoy'); porElTamiz(c, w, t, { alturas, mal: i => +(i in retenidos) }); numero(c, textos.tamiz, w - 76, 19, 3.6, t, 150); },
  medidor(c, w, t) { const q = calcular(); medidor(c, w, t, q.listas / q.cuentas); numero(c, textos.medidor, w / 2 + 13, 149, 5.6, t, 200); numero(c, '%', w / 2 + 31, 171, 2.4, t, 200, { a: .55, brillo: false }); },
  faltantes(c, w, t) { faltantes(c, w, t); numero(c, textos.faltantes, w - 16, 18, 3.6, t, 500); },
  controles(c, w, t) { controles(c, w, t); numero(c, textos.controles, w - 66, 18, 3.6, t, 600); },
  corrida(c, w, t) { reloj(c, w, t); numero(c, textos.corrida, w - 44, 18, 3.6, t, 900); },
};
const vigia = new ResizeObserver(cambios => cambios.forEach(({ target }) => pintar(target)));
function pintar(tarjeta) {
  const canvas = tarjeta.querySelector('canvas'), c = canvas.getContext('2d'), d = Math.min(2, devicePixelRatio), w = tarjeta.clientWidth;
  canvas.width = Math.round(w * d); canvas.height = Math.round(tarjeta.clientHeight * d);
  c.setTransform(d, 0, 0, d, 0, 0);
  PIEZAS[tarjeta.id](c, w, FIN);
}
document.querySelectorAll('.tarjeta').forEach(t => vigia.observe(t));
escribirTextos();
