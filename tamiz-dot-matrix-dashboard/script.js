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
const e = { arreglado: false, modo: 'hoy' };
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
  for (const g of ['frenan', 'esperan']) {
    const lista = c.abiertos.filter((p) => p.grupo === g);
    $(`[data-cuenta=${g}]`).textContent = lista.length;
    $(`[data-lista=${g}]`).innerHTML = lista.map(filaProblema).join('');
  }
  const recien = DATOS.problemas.filter((p) => !c.abiertos.includes(p)).map((p) => ({ quien: 'Vos', titulo: texto(p.titulo, cantidad(p)), detalle: 'Lo aprobaste vos, recién' }));
  $('[data-lista=resueltos]').innerHTML = [...recien, ...DATOS.resueltos].map(filaResuelta).join('');
  $('#arreglar').textContent = e.arreglado ? 'Deshacer' : 'Aplicar arreglos';
  for (const b of $$('[data-modo]')) b.setAttribute('aria-pressed', String(b.dataset.modo === e.modo));
  $('#tamiz .eje').innerHTML = DATOS.ejes[e.modo].map(([, s, clase = '']) => `<span class="${clase}">${s}</span>`).join('');
  $('.filas').innerHTML = DATOS.controles.map(([n], i) => `<div class="control"><span>${n}</span><span class="pista"></span><b${c.porControl[i] ? '' : ' class="cero"'}>${miles(c.porControl[i])}</b></div>`).join('');
}
$('#faltantes .eje').innerHTML = DATOS.movimientos.eje.map(([, s]) => `<span>${s}</span>`).join('');
escribir();
