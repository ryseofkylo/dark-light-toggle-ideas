'use strict';
// Tamiz: un tablero dibujado con puntos de luz.
// Partes: 1 datos · 2 cuentas y textos · 3 lienzos y medidas · 4 dibujo · 5 reloj de animación · 6 interacción.

/* ============ 1. Datos ============ */

// Todas las empresas son inventadas. Lo que se puede calcular no está acá: sale de `calcular()`.
const DATOS = {
  ahora: Date.UTC(2027, 0, 1, 12),
  // Registros revisados cada media hora, desde las 12:00 de ayer.
  registros: [26410, 26030, 35130, 33860, 42880, 34510, 33830, 26820, 25780, 34660, 41850, 41900, 34640, 35520, 41970, 50190,
    59080, 51790, 50970, 42570, 43850, 33800, 35590, 42340, 50020, 65960, 90380, 115500, 136000, 122100, 98980, 83110,
    66520, 58910, 41840, 33830, 26150, 27200, 34640, 34390, 42996, 42700, 50360, 51450, 59240, 58240, 50960, 50860],
  retenidos: { 28: [412, 'Faro los mandó dos veces'], 42: [17, 'Giral no informó la moneda'], 46: [1204, 'Bazar renombró una columna'] },
  // Registros cada 4 horas, del 25 dic a las 12:00 al 31 dic a las 12:00. Una fila por día. Las últimas 24 horas salen de `registros`.
  semana: [
    118200, 131500, 164800, 402300, 171900, 149600, // Navidad y sábado
    126400, 139800, 158300, 388700, 166200, 141500, // sábado y domingo
    121900, 148600, 192400, 571800, 288300, 382600, // domingo y lunes
    251300, 297400, 348900, 738500, 331200, 398100,
    262700, 311900, 352600, 779400, 318600, 412300,
    256800, 301200, 366500, 748900, 327400, 401700,
  ],
  registrosPorPunto: { hoy: 8000, semana: 48000 },
  ejes: { hoy: [[0, '12:00'], [12, '18:00'], [24, '00:00'], [36, '06:00'], [47, 'Ahora']], semana: [[0, '25 dic'], [12, '27 dic'], [24, '29 dic'], [36, '31 dic', 'ancho'], [41, 'Ahora']] },
  cuentas: 30,
  movimientos: {
    puntosPorDia: [10, 11, 4, 4, 10, 11, 11, 9, 8, 4, 3, 10, 11, 13, 11, 11, 5, 4, 11, 12, 10, 6, 3, 4, 4, 11, 11, 7, 11, 5], // del 3 dic al 1 ene
    corte: { dia: 27, llegaron: 72, esperados: 110 }, porPunto: 10,
    eje: [[0, '3 dic'], [15, '18 dic'], [29, '1 ene']],
  },
  // Nombre, nivel de cada día (0 nada, 1 poco, 2 bastante, 3 mucho), día del punto naranja y su radio. Del 19 dic al 1 ene.
  controles: [
    ['Faltantes', '01002001000200', 11, 4.4],
    ['Inválidos', '10210100211013', 13, 3],
    ['Duplicados', '00120010012003', 13, 5.4],
    ['Esquema', '00000200000003', 13, 5.4],
    ['Proceso', '10001000020000', null, 0],
  ],
  // Minutos desde las 00:00 y minutos de duración. La última noche es la de hoy.
  corrida: { inicio: [62, 58, 66, 60, 70, 57, 64, 61, 55, 68, 60, 63, 59, 60], duracion: [131, 138, 143, 146, 140, 147, 149, 151, 153, 149, 156, 152, 158, 190] },
  // `columna` apunta a `retenidos`. `cuentas` son las que no se pueden cerrar por ese problema. El ícono es una grilla de 5×5; N es naranja.
  problemas: [
    { id: 'faro', grupo: 'frenan', control: 2, columna: 28, cuentas: 2, arreglable: true, titulo: 'Faro mandó los cobros dos veces', detalle: (n) => `${n} retenidos, llegaron 02:14`, icono: '11000 11000 00000 000NN 000NN' },
    { id: 'bazar', grupo: 'frenan', control: 3, columna: 46, cuentas: 1, arreglable: true, titulo: 'Bazar renombró una columna', detalle: (n) => `${n} retenidos, hace 40 min`, icono: '10N01 10N01 10N01 10N01 10N01' },
    { id: 'lumen', grupo: 'frenan', control: 0, corte: true, cuentas: 1, titulo: (n) => `Faltan ${n} movimientos`, detalle: () => 'Banco Lumen, 30 dic', icono: '000N0 000N0 01000 11010 11011' },
    { id: 'giral', grupo: 'esperan', control: 1, columna: 42, cuentas: 0, titulo: (n) => `${n} transferencias sin moneda`, detalle: () => 'Giral, retenidas desde 09:20', icono: '01110 10001 10N01 10001 01110' },
  ],
  resueltos: [
    { quien: 'Julia', titulo: 'Reintegros con fecha en texto', detalle: 'Lo aprobó Julia, ayer' },
    { quien: 'Tomás', titulo: 'Archivo de sueldos vacío', detalle: 'Tomás lo pidió de nuevo, 30 dic' },
    { quien: 'Vos', titulo: '6 facturas contadas dos veces', detalle: 'Lo aprobaste vos, 29 dic' },
  ],
};

/* ============ 2. Cuentas y textos ============ */

const $ = (s, d = document) => d.querySelector(s), $$ = (s, d = document) => [...d.querySelectorAll(s)];
const sumar = (l) => l.reduce((a, b) => a + b, 0);
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const plural = (n, uno, varios) => (n === 1 ? uno : varios);
const PALABRA = ['Cero', 'Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco'];
const mediana = (l) => { const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
const agrupar = (l, n) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => sumar(l.slice(i * n, i * n + n)));

const CORTE = DATOS.movimientos.corte, POR_GRUPO = 8;
const valores = { hoy: DATOS.registros, semana: [...DATOS.semana, ...agrupar(DATOS.registros, POR_GRUPO)] };
/** En qué columna del gráfico cae una media hora de hoy. */
const columnaDe = (media, modo) => (modo === 'hoy' ? media : DATOS.semana.length + Math.floor(media / POR_GRUPO));
const cantidad = (p) => (p.corte ? CORTE.esperados - CORTE.llegaron : DATOS.retenidos[p.columna][0]);

/** Todas las cifras del tablero, con los arreglos aplicados o sin aplicar. */
function calcular(arreglado) {
  const abiertos = DATOS.problemas.filter((p) => !(arreglado && p.arreglable));
  const frenan = abiertos.filter((p) => p.grupo === 'frenan');
  const esperan = sumar(abiertos.map((p) => p.cuentas)), listas = DATOS.cuentas - esperan;
  const noches = DATOS.corrida.duracion, ultima = noches.at(-1), normal = mediana(noches.slice(0, -1));
  const columnas = (modo) => valores[modo].map((valor, i) => {
    const aca = abiertos.filter((p) => !p.corte && columnaDe(p.columna, modo) === i);
    return { valor, puntos: Math.round(valor / DATOS.registrosPorPunto[modo]), retenidos: aca.map((p) => DATOS.retenidos[p.columna]) };
  });
  return {
    abiertos, frenan, listas, esperan, ultima, normal, exceso: ultima - normal,
    porcentaje: Math.round(listas / DATOS.cuentas * 100),
    faltantes: sumar(abiertos.filter((p) => p.corte).map(cantidad)),
    retenidos: sumar(abiertos.filter((p) => !p.corte).map(cantidad)),
    totalAbiertos: sumar(abiertos.map(cantidad)),
    porControl: DATOS.controles.map((_, i) => sumar(abiertos.filter((p) => p.control === i).map(cantidad))),
    total: { hoy: sumar(valores.hoy), semana: sumar(valores.semana) },
    columnas: { hoy: columnas('hoy'), semana: columnas('semana') },
  };
}
const CUENTAS = [calcular(false), calcular(true)];
// `t` es el milisegundo de la entrada. `cambio` va de 0 a 1 mientras se aplican los arreglos o se cambia de período.
const FIN = 2000;
const e = { arreglado: false, modo: 'hoy', t: 0, cambio: { arreglos: 0, modo: 0 }, aro: null };
const cifras = () => CUENTAS[+e.arreglado];

const HORA = 36e5, DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const reloj = (ms) => new Date(ms).toISOString().slice(11, 16);
/** Qué tramo mide una columna: "02:00 a 02:30", o "jue 31 dic, 12:00 a 16:00". */
function tramo(i, modo) {
  const n = valores[modo].length, ancho = modo === 'hoy' ? HORA / 2 : HORA * 4, desde = DATOS.ahora - (n - i) * ancho, d = new Date(desde);
  const horas = `${reloj(desde)} a ${reloj(desde + ancho)}`;
  return modo === 'hoy' ? horas : `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}, ${horas}`;
}
const lineasRetenidos = (col) => col.retenidos.map(([n, por]) => `${miles(n)} retenidos, ${por}`);

function textos() {
  const c = cifras(), fr = c.frenan.length, hoy = e.modo === 'hoy', arreglables = DATOS.problemas.filter((p) => p.arreglable).length, cuantos = PALABRA[arreglables];
  const problemasConColumna = c.columnas[e.modo].map((col, i) => [col, i]).filter(([col]) => col.retenidos.length);
  const por = DATOS.registrosPorPunto[e.modo], [h, m] = [Math.floor(c.ultima / 60), c.ultima % 60];
  return {
    titulo: `${fr} ${plural(fr, 'cosa frena', 'cosas frenan')} el cierre`,
    bajada: `${miles(c.retenidos)} de ${miles(c.total.hoy)} registros están retenidos, para que nada malo llegue a tus informes.`,
    bannerAviso: e.arreglado ? 'Arreglado recién' : 'Encontrado mientras no estabas',
    bannerTitulo: e.arreglado ? `${cuantos} arreglos aplicados` : `${cuantos} de estos ya se pueden arreglar`,
    bannerBajada: e.arreglado ? 'Ya no queda nada retenido de Faro ni de Bazar.' : 'Un reintento de Faro causó los repetidos. Bazar solo renombró una columna.',
    tamizTitulo: `Por el tamiz, ${hoy ? 'últimas 24 horas' : 'últimos 7 días'}`,
    tamizEscala: `1 punto son unos ${miles(por)} registros`,
    tamizPalabras: `${miles(c.total[e.modo])} registros revisados en ${hoy ? 'las últimas 24 horas' : 'los últimos 7 días'}. ${problemasConColumna.map(([col, i]) => `${tramo(i, e.modo)}: ${lineasRetenidos(col).join('; ')}.`).join(' ')} Flechas para recorrer las columnas.`,
    medidorCuentas: `${c.listas} de ${DATOS.cuentas} cuentas`,
    medidorPie: `${c.esperan} ${plural(c.esperan, 'cuenta espera', 'cuentas esperan')} por ${fr} ${plural(fr, 'problema', 'problemas')}`,
    medidorPalabras: `${c.porcentaje} % listo para cerrar.`,
    faltantesPalabras: `Faltan ${c.faltantes} movimientos. El 30 de diciembre llegaron ${CORTE.llegaron} de ${CORTE.esperados}. Los demás días, del 3 de diciembre al 1 de enero, llegaron completos.`,
    controlesPalabras: `${miles(c.totalAbiertos)} abiertos, contando del 19 de diciembre al 1 de enero. ${DATOS.controles.map(([n], i) => `${n}: ${miles(c.porControl[i])}`).join('. ')}.`,
    corridaPalabras: `La última corrida duró ${h} horas y ${m} minutos. Lo normal son ${Math.floor(c.normal / 60)} horas y ${c.normal % 60} minutos.`,
    corridaPie: `${c.exceso} min más que lo normal, casi todo por el reintento de Faro.`,
  };
}

/** Íconos y logo: grillas de 5×5 puntos. 1 es claro, N es naranja y 0 queda apagado. */
const grillaSvg = (filas) => filas.split(' ').flatMap((f, y) => [...f].map((v, x) =>
  `<circle cx="${x * 5 + 2.5}" cy="${y * 5 + 2.5}" r="1.9" fill="${v === 'N' ? 'var(--naranja)' : '#f2f2f2'}"${v === '0' ? ' opacity=".13"' : ''}/>`)).join('');
$('#logo').innerHTML = grillaSvg('01110 11111 11N11 11111 01110').replace(/<circle[^>]*opacity[^>]*>/g, '');

const texto = (v, n) => (typeof v === 'function' ? v(miles(n)) : v);
function filaProblema(p) {
  const n = cantidad(p);
  return `<li><button type="button" class="fila" data-problema="${p.id}" aria-pressed="false"><svg viewBox="0 0 25 25" aria-hidden="true">${grillaSvg(p.icono)}</svg><span><strong>${texto(p.titulo, n)}</strong><small>${texto(p.detalle, n)}</small></span></button></li>`;
}
const filaResuelta = (r) => `<li><div class="fila"><span class="avatar ${r.quien[0].toLowerCase()}" aria-hidden="true">${r.quien[0]}</span><span><strong>${r.titulo}</strong><small>${r.detalle}</small></span></div></li>`;

function escribir() {
  const c = cifras(), t = textos();
  for (const el of $$('[data-texto]')) el.textContent = t[el.dataset.texto];
  $('#arreglar').textContent = e.arreglado ? 'Deshacer' : 'Aplicar arreglos';
  for (const b of $$('[data-modo]')) b.setAttribute('aria-pressed', String(b.dataset.modo === e.modo));
  $('#tamiz .eje').innerHTML = DATOS.ejes[e.modo].map(([, s, clase = '']) => `<span class="${clase}">${s}</span>`).join('');
  $$('.control b').forEach((b, i) => { b.textContent = miles(c.porControl[i]); b.classList.toggle('cero', !c.porControl[i]); });
  const g = $('#grafico'), n = valores[e.modo].length;
  g.setAttribute('aria-label', e.modo === 'hoy' ? 'Registros cada media hora' : 'Registros cada 4 horas');
  g.setAttribute('aria-valuemax', n); g.setAttribute('aria-valuenow', n); g.setAttribute('aria-valuetext', palabrasColumna(n - 1));
}
const palabrasColumna = (i) => { const col = cifras().columnas[e.modo][i]; return [tramo(i, e.modo), `${miles(col.valor)} revisados`, ...(col.retenidos.length ? lineasRetenidos(col) : ['Nada retenido'])].join('. '); };
function escribirBandeja() {
  const c = cifras();
  for (const g of ['frenan', 'esperan']) {
    const lista = c.abiertos.filter((p) => p.grupo === g);
    $(`[data-cuenta=${g}]`).textContent = lista.length;
    $(`[data-lista=${g}]`).innerHTML = lista.map(filaProblema).join('');
  }
  const recien = DATOS.problemas.filter((p) => !c.abiertos.includes(p)).map((p) => ({ quien: 'Vos', titulo: texto(p.titulo, cantidad(p)), detalle: 'Lo aprobaste vos, recién' }));
  $('[data-lista=resueltos]').innerHTML = [...recien, ...DATOS.resueltos].map(filaResuelta).join('');
}
$('.filas').innerHTML = DATOS.controles.map(([n]) => `<div class="control"><span>${n}</span><span class="pista"></span><b></b></div>`).join('');
$('#faltantes .eje').innerHTML = DATOS.movimientos.eje.map(([, s]) => `<span>${s}</span>`).join('');
escribir(); escribirBandeja();

/* ============ 3. Lienzos y medidas ============ */

const TAU = Math.PI * 2, BLANCO = [242, 242, 242], NARANJA = [255, 139, 79], LAVANDA = [154, 146, 245], GRIS = [185, 185, 190];
const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const entre = (a, b, k) => a + (b - a) * k;
const parte = (t, desde, dura) => limitar((t - desde) / dura);
const frenar = (k) => 1 - (1 - k) ** 3;
const suave = (k) => k * k * (3 - 2 * k);
const pasarse = (k) => (k <= 0 ? 0 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
const rgb = (c) => `rgb(${c.map(Math.round).join()})`;
const mezclar = (a, b, k) => (k <= 0 ? rgb(a) : k >= 1 ? rgb(b) : rgb(a.map((v, i) => entre(v, b[i], k))));

const densidad = () => Math.min(2, devicePixelRatio || 1);
const PIEZAS = ['tamiz', 'medidor', 'faltantes', 'controles', 'corrida', 'bandeja'];
const L = {};
for (const n of PIEZAS) {
  const marco = n === 'bandeja' ? $('.bandeja') : $(`#${n}`), lienzo = $('canvas', marco);
  L[n] = { marco, lienzo, c: lienzo.getContext('2d'), dibujos: 0, g: null };
}

/** Caja de un elemento, medida desde la esquina de su tarjeta. */
function caja(el, marco) {
  const a = el.getBoundingClientRect(), b = marco.getBoundingClientRect();
  return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
}
function ajustarLienzo(p) {
  const d = densidad(), w = Math.round(p.marco.clientWidth * d), h = Math.round(p.marco.clientHeight * d);
  if (p.lienzo.width !== w || p.lienzo.height !== h) { p.lienzo.width = w; p.lienzo.height = h; }
}
/** El paso sale del ancho. El radio lo acompaña, y dos puntos nunca se pisan. */
const radioPara = (paso, normal) => (r) => Math.min(r * (paso / normal) ** .75, paso * .46);

/** Acomoda los rótulos de un eje debajo de sus columnas. */
function ponerEje(marco, eje, x) {
  const el = $('.eje', marco), izq = caja(el, marco).x;
  $$('span', el).forEach((s, i) => { s.style.left = `${x(eje[i][0]) - izq + (i === 0 ? -3 : i === eje.length - 1 ? 3 : 0)}px`; });
}

const MEDIR = {
  tamiz({ marco }) {
    const z = caja($('.zona', marco), marco), borde = 4;
    const paso = (modo) => (z.w - borde * 2) / (valores[modo].length - 1);
    const sy = Math.min((z.h - borde * 2) / 17, Math.max(paso('hoy') * .84, 10)), base = z.y + z.h - borde;
    const g = { z, sy, base, hoy: paso('hoy'), semana: paso('semana'), x: (i, modo) => z.x + borde + i * g[modo], y: (j) => base - j * sy };
    g.r = radioPara(Math.min(g.hoy, sy), 12.9);
    ponerEje(marco, DATOS.ejes[e.modo], (i) => g.x(i, e.modo));
    return g;
  },
  medidor({ marco }) {
    const z = caja($('.zona', marco), marco), R = Math.min(Math.max(107, z.w * .29), z.w / 2 - 22, (z.h - 34) / 1.707);
    const cx = z.x + z.w / 2, cy = z.y + (z.h - R * 1.707) / 2 + R;
    $('.bajo-cifra', marco).style.top = `${cy - z.y + R * .25}px`;
    return { R, cx, cy, k: R / 107 };
  },
  faltantes({ marco }) {
    const z = caja($('.zona', marco), marco), n = DATOS.movimientos.puntosPorDia.length, borde = 3;
    const sx = (z.w - borde * 2) / (n - 1), sy = Math.min((z.h - borde * 2) / 14, sx * 1.03), base = z.y + z.h - borde;
    const g = { x: (i) => z.x + borde + i * sx, y: (j) => base - j * sy, r: radioPara(Math.min(sx, sy), 11.9) };
    ponerEje(marco, DATOS.movimientos.eje, g.x);
    return g;
  },
  controles({ marco }) {
    const filas = $$('.pista', marco).map((p) => caja(p, marco)), { x, w } = filas[0], dias = DATOS.controles[0][1].length;
    const paso = Math.min(16 * Math.max(1, w / 240), (w - 11) / (dias - 1)), r = radioPara(paso, 16), ultimo = x + w - r(5.4) - 4;
    return { x: (j) => ultimo - (dias - 1 - j) * paso, y: (i) => filas[i].y + filas[i].h / 2, r };
  },
  corrida({ marco }) {
    const z = caja($('.zona', marco), marco), k = Math.min(z.w / 2 - 8, z.h / 2 - 1) / 103, cx = z.x + z.w / 2, cy = z.y + z.h / 2;
    $$('.hora', marco).forEach((s, i) => { s.style.left = `${cx - z.x + Math.sin(i * TAU / 4) * 96 * k}px`; s.style.top = `${cy - z.y - Math.cos(i * TAU / 4) * 96 * k}px`; });
    return { cx, cy, k };
  },
  bandeja({ marco }) { return { filas: $$('.fila', marco).map((f) => caja(f, marco)) }; },
};

function medir() {
  for (const n of PIEZAS) {
    const p = L[n];
    if (p.marco.clientWidth) { ajustarLienzo(p); ponerCifra(n); p.g = MEDIR[n](p); p.g.cifra = $('.cifra', p.marco) && caja($('.cifra', p.marco), p.marco); }
  }
}

/* ============ 4. Dibujo ============ */

function punto(c, x, y, r, color, alfa) {
  if (r <= 0 || alfa <= 0) return;
  c.globalAlpha = Math.min(1, alfa); c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
// Cada halo se dibuja una sola vez en un lienzo chico y después se estampa. `shadowBlur` es mucho más lento.
const HALOS = Object.fromEntries([['naranja', '255,60,20'], ['lavanda', '154,148,255'], ['blanco', '255,255,255']].map(([n, color]) => {
  const l = document.createElement('canvas'); l.width = l.height = 96;
  const c = l.getContext('2d'), d = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [en, a] of [[0, 1], [.2, .72], [.45, .28], [.7, .07], [1, 0]]) d.addColorStop(en, `rgba(${color},${a})`);
  c.fillStyle = d; c.fillRect(0, 0, 96, 96);
  return [n, l];
}));
function halo(c, tinte, x, y, r, alfa) {
  if (r <= 0 || alfa <= 0) return;
  c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, alfa);
  c.drawImage(HALOS[tinte], x - r, y - r, r * 2, r * 2);
  c.globalCompositeOperation = 'source-over';
}
function grilla(c, nx, ny, x, y, r, alfa) {
  c.globalAlpha = alfa; c.fillStyle = '#fff'; c.beginPath();
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { c.moveTo(x(i) + r, y(j)); c.arc(x(i), y(j), r, 0, TAU); }
  c.fill();
}

// --- Números de puntos ---
const GLIFOS = Object.fromEntries(Object.entries({
  0: '01110 10001 10001 10001 10001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 11111',
  2: '01110 10001 00001 00110 01000 10000 11111', 3: '11111 00010 00100 00010 00001 10001 01110',
  4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00010 00100 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', h: '10000 10000 10110 11001 10001 10001 10001',
  '.': '0 0 0 0 0 0 1', '%': '11001 11010 00010 00100 01000 01011 10011',
}).map(([k, v]) => [k, v.split(' ')]));
const ALTO = 7, VUELTA = ALTO + 1, esCifra = (s) => s >= '0' && s <= '9';
const celdasDe = (s) => [...s].reduce((n, x) => n + GLIFOS[x][0].length + 1, -1);
/** El paso cae en píxeles enteros de la pantalla: así todas las celdas miden lo mismo. */
const pasoCifra = (n) => { const d = densidad(), p = n === 'medidor' ? 5.6 * Math.max(1, (L.medidor.g?.k ?? 1)) : 3.6; return Math.round(p * d) / d; };

/** Qué dice cada número, según los arreglos y el período. */
function cifraDe(n, arreglado = e.arreglado, modo = e.modo) {
  const c = CUENTAS[+arreglado];
  return { tamiz: () => `${miles(c.total[modo] / 1000)}K`, medidor: () => `${c.porcentaje}%`, faltantes: () => miles(c.faltantes),
    controles: () => miles(c.totalAbiertos), corrida: () => `${Math.floor(c.ultima / 60)}h${String(c.ultima % 60).padStart(2, '0')}` }[n]?.();
}
/** Reserva en la página el lugar del número, para que los textos de al lado no se corran. */
function ponerCifra(n) {
  const el = $('.cifra', L[n].marco); if (!el) return;
  const p = pasoCifra(n); el.style.width = `${celdasDe(cifraDe(n)) * p}px`; el.style.height = `${ALTO * p}px`;
}

/**
 * Dibuja un número. Cada cifra es un tambor que baja de a una celda entera.
 * `t` es el milisegundo de la entrada; `cambio` va de 0 a 1 entre el número `antes` y `ahora`.
 */
function pintarCifra(c, derecha, arriba, paso, ahora, t = Infinity, antes = ahora, cambio = 1) {
  const d = densidad(), celda = paso - Math.max(1, Math.round(paso * .2 * d)) / d, px = (v) => Math.round(v * d) / d;
  const n = cambio < 1 ? Math.max(ahora.length, antes.length) : ahora.length;
  let x = derecha;
  for (let k = 0; k < n; k++) { // de derecha a izquierda
    const nueva = ahora.at(-1 - k), vieja = antes.at(-1 - k), ancho = GLIFOS[nueva ?? vieja][0].length, lugar = n - 1 - k;
    x -= ancho * paso;
    const empieza = 150 + lugar * 300 / n, termina = 150 + 1000 * (.45 + .55 * (lugar + 1) / n), corre = parte(t, empieza, termina - empieza);
    const gira = esCifra(nueva ?? 'x') || esCifra(vieja ?? 'x');
    let falta = 0, tira = () => nueva, brillo = 0;
    if (t < empieza) { tira = () => undefined; } else if (corre < 1 && gira) {
      falta = Math.round((1 - frenar(corre)) * VUELTA * (4 + lugar * 2)); brillo = 1 - corre;
      tira = (v) => String(((Number(nueva) - v * 3) % 10 + 10) % 10);
    } else if (cambio < 1 && nueva !== vieja) {
      const kk = frenar(limitar(cambio * 1.4 - lugar / n * .4)); falta = Math.round((1 - kk) * VUELTA); brillo = 1 - kk;
      tira = (v) => (v === 0 ? nueva : v === 1 ? vieja : undefined);
    }
    for (let f = 0; f < ALTO; f++) {
      const s = f + falta, fila = s % VUELTA, glifo = tira(Math.floor(s / VUELTA)), dibujo = glifo && GLIFOS[glifo];
      for (let i = 0; i < ancho; i++) {
        // En una cifra que cambia de ancho (un punto por un número) solo se ve lo que entra.
        const prendida = fila < ALTO && dibujo?.[fila][i] === '1', X = px(x + i * paso), Y = px(arriba + f * paso);
        if (!prendida && ancho === 1) continue;
        c.globalAlpha = prendida ? 1 : .055; c.fillStyle = prendida ? '#f2f2f2' : '#fff'; c.fillRect(X, Y, celda, celda);
        if (prendida) halo(c, 'blanco', X + celda / 2, Y + celda / 2, paso * 2.1, .07 + .2 * brillo);
      }
    }
    x -= paso;
  }
}
function cifraEn(c, g, n, t) {
  const a = e.cambio;
  // Con dos cambios a la vez manda el que está en curso.
  const antes = n === 'tamiz' ? cifraDe(n, e.arreglado, e.modo === 'hoy' ? 'semana' : 'hoy') : cifraDe(n, !e.arreglado);
  const avance = n === 'tamiz' ? (e.modo === 'hoy' ? 1 - a.modo : a.modo) : (e.arreglado ? a.arreglos : 1 - a.arreglos);
  pintarCifra(c, g.cifra.x + g.cifra.w, g.cifra.y, pasoCifra(n), cifraDe(n), t, antes, avance);
}

// Cuánto se destaca cada columna o fila: -1 apagada, 0 normal, 1 encendida. Cambia de a poco.
const realce = { tamiz: new Array(60).fill(0), faltantes: new Array(30).fill(0), controles: new Array(5).fill(0) };
const atenuar = (v) => (v < 0 ? entre(1, .35, -v) : 1);

// --- Por el tamiz ---
/** Todos los puntos de un período, ya ubicados. */
function puntosTamiz(g, modo, k, t) {
  const antes = CUENTAS[0].columnas[modo], despues = CUENTAS[1].columnas[modo], n = antes.length;
  return antes.map((col, i) => {
    const naranja = entre(+!!col.retenidos.length, +!!despues[i].retenidos.length, suave(k)), x = g.x(i, modo);
    const nace = 250 + i / (n - 1) * 280, punta = parte(t, nace, 60), destello = t < nace ? 0 : 1 - parte(t, nace, 270);
    return Array.from({ length: col.puntos }, (_, j) => {
      const arriba = j === col.puntos - 1, alto = col.puntos > 1 ? j / (col.puntos - 1) : 1, cuerpo = parte(t, nace + 120 + (1 - alto) * 60, 90);
      return {
        x, y: g.y(j), naranja, arriba: +arriba, destello: arriba ? destello : 0,
        r: g.r(arriba ? 3.1 : 2.2) * (arriba ? punta * (1 + .4 * destello) : cuerpo),
        alfa: arriba ? punta : cuerpo * entre(entre(.28, .62, alto), entre(.6, .95, alto), naranja),
      };
    });
  });
}
function pintarPunto(c, g, p, v = 0) {
  const a = p.alfa * atenuar(v), luz = Math.max(0, v), alfa = entre(a, Math.max(a, p.arriba ? 1 : .9), luz);
  if (p.naranja > 0) halo(c, 'naranja', p.x, p.y, g.r(3) * 4.4, alfa * p.naranja * (.4 + .25 * p.arriba + .2 * luz + .3 * p.destello));
  if (p.naranja < 1 && (p.arriba || luz)) halo(c, 'blanco', p.x, p.y, g.r(3.1) * (4 + 2 * p.destello), alfa * (1 - p.naranja) * ((p.arriba ? .15 : .05) + .12 * luz + .6 * p.destello));
  punto(c, p.x, p.y, p.r * (1 + .12 * luz), mezclar(BLANCO, NARANJA, p.naranja), alfa);
}

const PINTAR = {
  tamiz(c, g, t) {
    const m = suave(e.cambio.modo), k = e.cambio.arreglos;
    for (const [modo, a] of [['hoy', 1 - m], ['semana', m]]) if (a > 0) grilla(c, valores[modo].length, 18, (i) => g.x(i, modo), g.y, g.r(.8), .1 * a);
    if (m === 0 || m === 1) {
      puntosTamiz(g, m ? 'semana' : 'hoy', k, t).forEach((col, i) => { for (const p of col) pintarPunto(c, g, p, realce.tamiz[i]); });
    } else {
      // Cada punto viaja desde su lugar en un período hasta su lugar en el otro. Los que sobran se apagan.
      const A = puntosTamiz(g, 'hoy', k, t), B = puntosTamiz(g, 'semana', k, t);
      let previa = -1;
      A.forEach((a, i) => {
        const ib = Math.round(i * (B.length - 1) / (A.length - 1)), b = B[ib], repetida = ib === previa; previa = ib;
        const q = suave(limitar(e.cambio.modo * 1.35 - i / A.length * .35));
        for (let j = 0; j < Math.max(a.length, b.length); j++) {
          const pa = a[j] ?? { ...a.at(-1), alfa: 0, arriba: 0 }, pb = b[j] ?? { ...b.at(-1), alfa: 0, arriba: 0 }, p = {};
          for (const s of ['x', 'y', 'r', 'alfa', 'naranja', 'arriba', 'destello']) p[s] = entre(pa[s], s === 'alfa' && repetida ? 0 : pb[s], q);
          pintarPunto(c, g, p);
        }
      });
    }
    if (e.aro) {
      const q = frenar(e.aro.k), p = e.aro;
      c.globalAlpha = (1 - e.aro.k) * .9; c.strokeStyle = p.naranja ? rgb(NARANJA) : '#fff'; c.lineWidth = entre(2.2, .4, q);
      c.beginPath(); c.arc(p.x, p.y, entre(4, 26, q), 0, TAU); c.stroke();
    }
    cifraEn(c, g, 'tamiz', t);
  },

  medidor(c, g, t) {
    const n = 55, lleno = entre(CUENTAS[0].listas, CUENTAS[1].listas, suave(e.cambio.arreglos)) / DATOS.cuentas, llega = frenar(parte(t, 200, 900));
    const exacto = lleno * (n - 1), quieta = llega === 1 && (e.cambio.arreglos === 0 || e.cambio.arreglos === 1);
    const cabeza = quieta ? Math.round(exacto) : exacto * llega, sigue = 1 - llega, en = (i) => { const a = (-135 + i * 270 / (n - 1)) / 360 * TAU; return [g.cx + Math.sin(a) * g.R, g.cy - Math.cos(a) * g.R]; };
    for (let i = 0; i < n; i++) {
      // Los vecinos de la cabeza se apagan para que no los pise.
      const [x, y] = en(i), libre = t < 200 ? 1 : limitar(Math.abs(cabeza - i) - 1);
      if (i > cabeza + .001 || t < 200) { punto(c, x, y, 1.5 * g.k, '#fff', .3 * libre); continue; }
      const cerca = cabeza ? i / cabeza : 1, cola = sigue * limitar(1 - (cabeza - i) / 12);
      punto(c, x, y, entre(2, 4.2, cerca ** 1.5) * g.k, mezclar(LAVANDA, BLANCO, cola * .8), libre * (entre(.35, 1, cerca) + cola));
      halo(c, 'lavanda', x, y, 15 * g.k, .1 * cerca + .5 * cola);
    }
    if (t >= 200) {
      const [x, y] = en(cabeza);
      halo(c, 'lavanda', x, y, 30 * g.k, .95); punto(c, x, y, 8 * g.k, rgb([214, 210, 255]), 1); punto(c, x, y, 5 * g.k, '#fff', .85);
    }
    const p = pasoCifra('medidor'), s = cifraDe('medidor');
    pintarCifra(c, g.cx + celdasDe(s) * p / 2, g.cy - ALTO * p * .72, p, s, t, cifraDe('medidor', !e.arreglado), e.arreglado ? e.cambio.arreglos : 1 - e.cambio.arreglos);
  },

  faltantes(c, g, t) {
    const { puntosPorDia: dias, corte, porPunto } = DATOS.movimientos, faltan = Math.round((corte.esperados - corte.llegaron) / porPunto);
    grilla(c, dias.length, 15, g.x, g.y, g.r(.8), .1);
    dias.forEach((n, i) => {
      const sube = frenar(parte(t, 500 + i / (dias.length - 1) * 400, 250)), alto = n * sube, v = realce.faltantes[i], a = atenuar(v);
      for (let j = 0; j < Math.ceil(alto); j++) {
        const punta = j === Math.ceil(alto) - 1, y = punta ? g.y(Math.max(0, alto - 1)) : g.y(j);
        if (punta) halo(c, 'blanco', g.x(i), y, g.r(2.7) * 4, a * (.14 + .5 * (1 - sube)));
        punto(c, g.x(i), y, g.r(punta ? 2.7 : 1.9), rgb(BLANCO), a * (punta ? 1 : entre(.28, .6, j / n)));
      }
      if (i !== corte.dia) return;
      for (let f = 0; f < faltan; f++) {
        const k = parte(t, 1250 + f * 110, 170), r = pasarse(k), y = g.y(n + f), luz = Math.max(0, v);
        halo(c, 'naranja', g.x(i), y, g.r(3) * 4.6 * Math.max(r, 0), a * limitar(k * 2) * (.65 + .25 * luz + .5 * (1 - k)));
        punto(c, g.x(i), y, g.r(3) * r * (1 + .1 * luz), rgb(NARANJA), a * limitar(k * 3));
      }
    });
    cifraEn(c, g, 'faltantes', t);
  },

  controles(c, g, t) {
    const RADIOS = [1.1, 2.3, 3.4, 5.4], ALFAS = [.24, .5, .72, .95], ARO = 380;
    DATOS.controles.forEach(([, niveles, marca, radio], i) => {
      const n = niveles.length, cola = 4, empieza = 600 + i * 125, va = parte(t, empieza, 800) * (n + cola), antes = CUENTAS[0].porControl[i], k = suave(e.cambio.arreglos);
      const naranja = entre(+(antes > 0), +(CUENTAS[1].porControl[i] > 0), k), v = realce.controles[i], y = g.y(i);
      [...niveles].forEach((s, j) => {
        const x = g.x(j), nivel = +s, paso = va - j, prende = t < empieza ? 0 : limitar(paso), luz = paso > 0 && paso < cola && t < empieza + 800 ? 1 - paso / cola : 0;
        const esMarca = j === marca && antes > 0, a = v > 0 ? (esMarca ? 1 : .35) : atenuar(v);
        const color = esMarca ? naranja : 0, r = g.r(entre(1.1, esMarca ? entre(RADIOS[nivel], radio, naranja) : RADIOS[nivel], prende));
        if (luz) halo(c, 'blanco', x, y, g.r(5) * 3, .4 * luz);
        if (color) {
          halo(c, 'naranja', x, y, r * 4.3, prende * color * a * (.6 + .3 * Math.max(0, v)));
          // Al encenderse suelta un aro que se abre y se deshace.
          const q = (t - empieza - (j + 1) / (n + cola) * 800) / ARO;
          if (q > 0 && q < 1) { c.globalAlpha = (1 - q) * .9; c.strokeStyle = rgb(NARANJA); c.lineWidth = entre(1.8, .3, q); c.beginPath(); c.arc(x, y, r + frenar(q) * 14, 0, TAU); c.stroke(); }
        } else if (nivel === 3) halo(c, 'blanco', x, y, r * 3, .13 * prende * a);
        punto(c, x, y, r + luz * .9, mezclar(nivel || luz ? BLANCO : GRIS, NARANJA, color * prende), a * Math.max(entre(ALFAS[0], color ? 1 : ALFAS[nivel], prende), luz));
      });
    });
    cifraEn(c, g, 'controles', t);
  },

  corrida(c, g, t) {
    const { inicio, duracion } = DATOS.corrida, n = inicio.length, { normal } = CUENTAS[0], { cx, cy, k } = g;
    const en = (min, r) => { const a = min / 720 * TAU; return [cx + Math.sin(a) * r * k, cy - Math.cos(a) * r * k]; };
    const abre = suave(parte(t, 900, 540)), sale = parte(t, 1440, 160);
    for (let h = 0; h < 12; h++) if (h % 3) { const [x, y] = en(h * 60, 96); punto(c, x, y, k, '#fff', .3); }
    for (let i = 0; i < 90; i++) { const [x, y] = en(i * 8, 82); punto(c, x, y, .8 * k, '#fff', .09); }
    inicio.forEach((desde, i) => {
      const ultima = i === n - 1, r = entre(20, 82, i / (n - 1)), pasos = Math.round(duracion[i] / 720 * TAU * r / (ultima ? 4.9 : 4.3));
      for (let j = 0; j <= pasos; j++) {
        const lleva = duracion[i] * j / pasos, pasado = ultima && lleva > normal, [x, y] = en(desde + lleva, r);
        const ve = pasado ? limitar(sale * 1.6 - (lleva - normal) / (duracion[i] - normal) * .6) : t < 900 ? 0 : limitar((abre * (ultima ? normal : duracion[i]) - lleva) / 6 + .5);
        const frente = abre < 1 && !pasado ? limitar(1 - Math.abs(abre * duracion[i] - lleva) / 22) : 0;
        if (pasado) halo(c, 'naranja', x, y, 9.5 * k, ve * (.5 + .5 * (1 - sale)));
        else if (ultima) halo(c, 'blanco', x, y, 7 * k, .13 * ve);
        punto(c, x, y, (ultima ? (pasado ? 1.95 : 1.6) : 1) * k * (1 + .5 * frente), pasado ? rgb(NARANJA) : rgb(BLANCO), ve * (ultima ? 1 : entre(.22, .7, i / (n - 2)) + frente * .6));
      }
    });
    cifraEn(c, g, 'corrida', t);
  },

  /** Franja de luz que cruza cada fila, en escalones verticales. Cuando termina no queda nada dibujado. */
  bandeja(c, g, t) {
    const ESCALON = 9, ANCHO = 11;
    g.filas.forEach((f, i) => {
      const k = parte(t, 300 + i * 125, 1200 - (g.filas.length - 1) * 125);
      if (k <= 0 || k >= 1) return;
      const columnas = Math.ceil(f.w / ESCALON), frente = Math.round(suave(k) * (columnas + ANCHO));
      c.save(); c.beginPath(); c.roundRect(f.x, f.y, f.w, f.h, 7); c.clip(); c.fillStyle = '#fff';
      for (let j = 0; j < columnas; j++) {
        const d = frente - j; if (d < 0 || d > ANCHO) continue;
        c.globalAlpha = .17 * (1 - d / ANCHO); c.fillRect(f.x + j * ESCALON, f.y, ESCALON - 1.5, f.h);
      }
      c.restore();
    });
    L.bandeja.marco.style.setProperty('--marca', parte(t, 1300, 200).toFixed(3));
  },
};

// --- Banner tramado ---
// Una banda de luz va y viene. Cada celda se prende si la luz supera su umbral, que sale de una tabla fija.
const BAYER8 = [[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25], [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]];
const CICLO = 7, VIVOS = [[.24, 232, 196, 92], [.38, 245, 158, 66], [.48, 240, 88, 88], [.60, 233, 100, 224], [.72, 120, 128, 246], [.90, 110, 205, 225]];
function colorVivo(u) {
  if (u <= VIVOS[0][0]) return VIVOS[0].slice(1);
  const i = VIVOS.findIndex((v) => v[0] >= u); if (i < 0) return VIVOS.at(-1).slice(1);
  const a = VIVOS[i - 1], b = VIVOS[i], k = (u - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((j) => entre(a[j], b[j], k));
}
// El derrame tiene un píxel por celda. La trama es ese mismo dibujo agrandado, con una reja transparente encima.
const B = { lienzo: $('#lienzo-banner'), derrame: $('#derrame'), marco: $('.trama'), dibujos: 0, t: 0, nx: 0, ny: 0, datos: null, celda: 4 };
B.c = B.lienzo.getContext('2d'); B.cd = B.derrame.getContext('2d');
const reja = document.createElement('canvas');
function medirBanner() {
  const d = densidad(), m = B.marco.getBoundingClientRect();
  B.celda = Math.round(4 * d);
  B.nx = Math.max(1, Math.round(m.width * d / B.celda)); B.ny = Math.max(1, Math.round(m.height * d / B.celda));
  const w = B.nx * B.celda, h = B.ny * B.celda, aire = Math.max(1, Math.round(d));
  B.lienzo.width = reja.width = w; B.lienzo.height = reja.height = h;
  B.lienzo.style.width = `${w / d}px`; B.lienzo.style.height = `${h / d}px`;
  const r = reja.getContext('2d');
  for (let x = 1; x <= B.nx; x++) r.fillRect(x * B.celda - aire, 0, aire, h);
  for (let y = 1; y <= B.ny; y++) r.fillRect(0, y * B.celda - aire, w, aire);
  B.derrame.width = B.nx; B.derrame.height = B.ny; B.datos = B.cd.createImageData(B.nx, B.ny);
  // En el celular `main` no tiene caja propia, así que se mide desde donde el navegador ubica el lienzo.
  const padre = B.derrame.offsetParent.getBoundingClientRect();
  Object.assign(B.derrame.style, { left: `${m.left - padre.left}px`, top: `${m.top - padre.top}px`, width: `${w / d}px`, height: `${h / d}px` });
}
function pintarBanner() {
  const { nx, ny, datos: { data } } = B, aparece = parte(e.t, 0, 600);
  for (let f = 0; f < ny; f++) {
    const Y = f / ny, centro = .5 + .17 * Math.cos(TAU * B.t / CICLO + 1.5 * Y - .5) - .07 * Y;
    for (let i = 0; i < nx; i++) {
      const X = i / nx, d = Math.abs(X - centro), luz = (d < .07 ? 1 : Math.exp(-(d - .07) / .085)) * aparece, umbral = (BAYER8[f % 8][i % 8] + .5) / 64, o = (f * nx + i) * 4;
      if (luz <= umbral) { data[o + 3] = 0; continue; }
      const [r, v, a] = colorVivo(X + .12 * Y + (umbral - .5) * .05);
      data[o] = r; data[o + 1] = v; data[o + 2] = a; data[o + 3] = 255 * (luz > .55 ? 1 : .55 + .45 * luz);
    }
  }
  B.cd.putImageData(B.datos, 0, 0);
  const { c, lienzo: { width: w, height: h } } = B;
  c.globalCompositeOperation = 'copy'; c.imageSmoothingEnabled = false; c.drawImage(B.derrame, 0, 0, w, h);
  c.globalCompositeOperation = 'destination-out'; c.drawImage(reja, 0, 0);
  B.dibujos++;
}

function pintar(n) {
  const p = L[n], d = densidad(); if (!p.g) return;
  p.c.setTransform(d, 0, 0, d, 0, 0); p.c.globalAlpha = 1; p.c.clearRect(0, 0, p.marco.clientWidth, p.marco.clientHeight);
  PINTAR[n](p.c, p.g, e.t); p.dibujos++;
}

/* ============ 5. Reloj de animación ============ */

const consulta = new URLSearchParams(location.search), PRUEBA = consulta.get('test') === '1';
const congelado = PRUEBA && (consulta.has('t') || consulta.has('reposo'));
// Movimiento reducido: si el sistema lo pide aparece un botón, y la elección se recuerda.
const pideMenos = matchMedia('(prefers-reduced-motion: reduce)'), botonMovimiento = $('#movimiento'), CLAVE = 'tamiz:movimiento';
let reducido = false;
try { reducido = pideMenos.matches && localStorage.getItem(CLAVE) === 'reducido'; } catch { /* sin memoria: arranca animado */ }

const sucias = new Set();
let pedido = 0, previo = 0, desdeBanner = 0, bannerALaVista = true;
const bannerVivo = () => bannerALaVista && !reducido && !congelado;
/** Anota qué tarjetas hay que volver a dibujar y pide un cuadro. Si nadie pide nada, no se dibuja nada. */
function pedir(...nombres) {
  for (const n of nombres) sucias.add(n);
  if (!pedido && !document.hidden) pedido = requestAnimationFrame(cuadro);
}
/** Acerca un valor a su destino a velocidad pareja. Devuelve si todavía se mueve. */
function avanzar(que, destino, ms, dura) {
  const v = e.cambio[que]; if (v === destino) return false;
  e.cambio[que] = reducido ? destino : destino > v ? Math.min(destino, v + ms / dura) : Math.max(destino, v - ms / dura);
  return true;
}
function avanzarRealce(ms) {
  let sigue = false;
  for (const n of Object.keys(realce)) realce[n].forEach((v, i) => {
    const meta = destinos[n][i] ?? 0; if (v === meta) return;
    const nuevo = reducido ? meta : v + (meta - v) * (1 - Math.exp(-ms / 50));
    realce[n][i] = Math.abs(meta - nuevo) < .02 ? meta : nuevo; sucias.add(n); sigue = true;
  });
  return sigue;
}
function cuadro(ahora) {
  pedido = 0;
  const ms = previo ? Math.min(100, ahora - previo) : 16; previo = ahora;
  let sigue = false;
  if (!congelado && e.t < FIN) { e.t = reducido ? FIN : Math.min(FIN, e.t + ms); PIEZAS.forEach((n) => sucias.add(n)); sigue = true; }
  if (avanzar('arreglos', +e.arreglado, ms, 600)) { for (const n of ['tamiz', 'medidor', 'controles']) sucias.add(n); sigue = true; }
  if (avanzar('modo', +(e.modo === 'semana'), ms, 500)) { sucias.add('tamiz'); sigue = true; }
  if (avanzarRealce(ms)) sigue = true;
  if (e.aro) { e.aro.k += ms / 450; if (e.aro.k >= 1) e.aro = null; sucias.add('tamiz'); sigue = true; }
  for (const n of sucias) pintar(n);
  sucias.clear();
  if (bannerVivo()) {
    // 30 cuadros por segundo alcanzan para la trama.
    B.t += ms / 1000; desdeBanner += ms; sigue = true;
    if (desdeBanner > 31) { desdeBanner = 0; pintarBanner(); }
  }
  if (sigue) pedir(); else previo = 0;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { cancelAnimationFrame(pedido); pedido = previo = 0; } else pedir();
});
new IntersectionObserver(([v]) => { bannerALaVista = v.isIntersecting; if (bannerALaVista) pedir(); }, { rootMargin: '60px' }).observe(B.marco);

function redibujar() { medir(); medirBanner(); PIEZAS.forEach(pintar); pintarBanner(); ubicarCartel(); }
/** Fundido corto de todos los lienzos. Reemplaza a las animaciones cuando se pide menos movimiento. */
function fundir() {
  for (const n of PIEZAS) L[n].lienzo.animate([{ opacity: 0 }, { opacity: 1 }], 350);
}
function mostrarMovimiento() {
  if (!pideMenos.matches) reducido = false;
  botonMovimiento.hidden = !pideMenos.matches;
  botonMovimiento.textContent = reducido ? 'Ver animación' : 'Reducir movimiento';
}
botonMovimiento.addEventListener('click', () => {
  reducido = !reducido;
  try { localStorage.setItem(CLAVE, reducido ? 'reducido' : 'completo'); } catch { /* no se recuerda */ }
  mostrarMovimiento(); pedir();
});
pideMenos.addEventListener('change', () => { mostrarMovimiento(); pedir(); });

/* ============ 6. Interacción ============ */

const grafico = $('#grafico'), cartel = $('.cartel');
// `sel` es la columna elegida en "Por el tamiz". `foco` es el problema que se señala desde la bandeja.
let sel = null, fija = false, foco = null, clavado = null;
let destinos = { tamiz: [], faltantes: [], controles: [] };

function actualizar() {
  const p = DATOS.problemas.find((x) => x.id === (foco ?? clavado)), columna = sel ?? (p && !p.corte ? columnaDe(p.columna, e.modo) : null);
  const senalar = (n, cual) => Array.from({ length: n }, (_, i) => (cual == null ? 0 : i === cual ? 1 : -1));
  destinos = {
    tamiz: senalar(valores[e.modo].length, columna), controles: senalar(DATOS.controles.length, p?.control),
    faltantes: senalar(DATOS.movimientos.puntosPorDia.length, p?.corte ? CORTE.dia : null),
  };
  const filas = $$('button.fila'), marcada = clavado ?? filas[0]?.dataset.problema;
  for (const f of filas) { f.classList.toggle('marcada', f.dataset.problema === marcada); f.setAttribute('aria-pressed', String(f.dataset.problema === clavado)); }
  ubicarCartel(); pedir();
}

/** El cartel va al costado de su columna, del lado donde entra. Nunca la tapa ni se sale de la tarjeta. */
function ubicarCartel() {
  cartel.hidden = sel === null; if (sel === null) return;
  const g = L.tamiz.g, col = cifras().columnas[e.modo][sel], marco = L.tamiz.marco.clientWidth, x = g.x(sel, e.modo), aire = Math.max(g[e.modo] / 2, 5) + 7, borde = 8;
  const lineas = col.retenidos.length ? lineasRetenidos(col).map((s) => `<span class="alerta">${s}</span>`).join('') : '<span>Nada retenido</span>';
  cartel.innerHTML = `<strong>${tramo(sel, e.modo)}</strong><span>${miles(col.valor)} revisados</span>${lineas}`;
  const der = marco - borde - (x + aire), izq = x - aire - borde;
  cartel.style.left = '0'; cartel.style.maxWidth = `${Math.floor(Math.min(280, Math.max(der, izq)))}px`;
  const { width: w, height: h } = cartel.getBoundingClientRect(), aDerecha = w <= der || der >= izq;
  cartel.style.left = `${aDerecha ? x + aire : x - aire - w}px`;
  cartel.style.top = `${limitar(g.y(col.puntos - 1) - h / 2, g.z.y, g.z.y + g.z.h - h)}px`;
}
function elegirColumna(i, fijar = fija) {
  sel = i; fija = i !== null && fijar;
  if (i !== null) { grafico.setAttribute('aria-valuenow', i + 1); grafico.setAttribute('aria-valuetext', palabrasColumna(i)); }
  actualizar();
}
function columnaEn(ev) {
  const g = L.tamiz.g, x = ev.clientX - L.tamiz.marco.getBoundingClientRect().left;
  return limitar(Math.round((x - g.x(0, e.modo)) / g[e.modo]), 0, valores[e.modo].length - 1);
}
function soltarAro() {
  const g = L.tamiz.g, col = cifras().columnas[e.modo][sel];
  if (!reducido) e.aro = { x: g.x(sel, e.modo), y: g.y(col.puntos - 1), naranja: col.retenidos.length > 0, k: 0 };
}
grafico.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && !fija) { const i = columnaEn(ev); if (i !== sel) elegirColumna(i); } });
grafico.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && !fija) elegirColumna(null); });
grafico.addEventListener('click', (ev) => { elegirColumna(columnaEn(ev), true); soltarAro(); pedir('tamiz'); });
addEventListener('pointerdown', (ev) => { if (fija && !grafico.contains(ev.target)) elegirColumna(null); });
grafico.addEventListener('focus', () => { if (sel === null && grafico.matches(':focus-visible')) elegirColumna(valores[e.modo].length - 1, true); });
grafico.addEventListener('blur', () => { if (sel !== null) elegirColumna(null); });
grafico.addEventListener('keydown', (ev) => {
  const ultima = valores[e.modo].length - 1, en = sel ?? ultima;
  const va = { ArrowLeft: en - 1, ArrowDown: en - 1, ArrowRight: en + 1, ArrowUp: en + 1, Home: 0, End: ultima }[ev.key];
  if (ev.key === 'Escape') { grafico.blur(); return; }
  if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); elegirColumna(en, true); soltarAro(); return; }
  if (va === undefined || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  ev.preventDefault(); elegirColumna(limitar(va, 0, ultima), true);
});

// Bandeja: al pasar por una fila se enciende su dato en los gráficos. El clic o el toque lo deja encendido.
const bandeja = $('.bandeja'), problemaEn = (ev) => ev.target.closest?.('[data-problema]')?.dataset.problema ?? null;
const enfocar = (id) => { if (id !== foco) { foco = id; actualizar(); } };
bandeja.addEventListener('pointerover', (ev) => { if (ev.pointerType === 'mouse') enfocar(problemaEn(ev)); });
bandeja.addEventListener('pointerleave', () => enfocar(null));
bandeja.addEventListener('focusin', (ev) => { if (ev.target.matches(':focus-visible')) enfocar(problemaEn(ev)); });
bandeja.addEventListener('focusout', () => enfocar(null));
bandeja.addEventListener('click', (ev) => {
  const id = problemaEn(ev); if (!id) return;
  clavado = clavado === id ? null : id; actualizar();
  // En pantallas chicas el gráfico queda lejos: se lo trae a la vista.
  if (clavado) $(DATOS.problemas.find((p) => p.id === id).corte ? '#faltantes' : '#tamiz').scrollIntoView({ block: 'nearest', behavior: reducido ? 'auto' : 'smooth' });
});

/** Cambia el estado del tablero. Textos en el acto; los puntos viajan hasta su lugar nuevo. */
function cambiar(nuevo) {
  Object.assign(e, nuevo, { t: FIN, aro: null }); sel = null; fija = false;
  escribir();
  if ('arreglado' in nuevo) {
    escribirBandeja(); foco = null;
    if (!cifras().abiertos.some((p) => p.id === clavado)) clavado = null;
  } else realce.tamiz.fill(0);
  actualizar(); medir(); PIEZAS.forEach((n) => sucias.add(n)); pedir();
  if (reducido) fundir();
}
for (const b of $$('[data-modo]')) b.addEventListener('click', () => { if (b.dataset.modo !== e.modo) cambiar({ modo: b.dataset.modo }); });
$('#arreglar').addEventListener('click', () => {
  cambiar({ arreglado: !e.arreglado });
  const t = textos(); $('#novedad').textContent = `${e.arreglado ? t.bannerTitulo : 'Arreglos deshechos'}. ${t.titulo}. ${t.bajada}`;
});

/* ============ Arranque ============ */

if (congelado) {
  e.t = consulta.has('reposo') ? FIN : limitar(Number(consulta.get('t')) || 0, 0, FIN); B.t = e.t / 1000;
} else if (reducido) { e.t = FIN; B.t = 2; }
mostrarMovimiento(); actualizar(); redibujar();
if (reducido) fundir();
// Cada vez que una tarjeta cambia de tamaño se mide todo de nuevo. Los tamaños se guardan para no medir de más.
let huella = '';
const alCambiarTamano = () => {
  const h = [densidad(), ...[...PIEZAS.map((n) => L[n].marco), B.marco].map((m) => `${m.clientWidth}x${m.clientHeight}`)].join();
  if (h !== huella) { huella = h; redibujar(); }
};
const observador = new ResizeObserver(alCambiarTamano);
for (const m of [...PIEZAS.map((n) => L[n].marco), B.marco]) observador.observe(m);
addEventListener('resize', alCambiarTamano);
document.fonts.ready.then(redibujar);

if (PRUEBA) window.__tamiz = {
  estado: () => {
    const c = cifras();
    return {
      t: e.t, modo: e.modo, arreglado: e.arreglado, columna: sel, total: c.total[e.modo], retenidos: c.retenidos, abiertos: c.totalAbiertos, faltantes: c.faltantes, porControl: c.porControl,
      listas: c.listas, porcentaje: c.porcentaje, normal: c.normal, exceso: c.exceso, registros: DATOS.registros,
      columnas: c.columnas[e.modo].map((x) => ({ valor: x.valor, puntos: x.puntos, retenidos: sumar(x.retenidos.map(([n]) => n)) })),
      numeros: Object.fromEntries(PIEZAS.filter((n) => cifraDe(n)).map((n) => [n, cifraDe(n)])),
      dibujos: { banner: B.dibujos, ...Object.fromEntries(PIEZAS.map((n) => [n, L[n].dibujos])) },
    };
  },
};
