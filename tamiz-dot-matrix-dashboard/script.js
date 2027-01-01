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

escribirTextos();
