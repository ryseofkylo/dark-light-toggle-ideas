'use strict';
/*
 * Interruptor claro/oscuro: un sol que se vuelve agujero negro.
 * Todo sale de dos cosas: en qué cambio estamos y cuántos segundos pasaron desde que se apretó.
 * Las medidas están en píxeles del video de referencia (960×720), con el hueco centrado en (480, 360).
 */

// ───────────────────────── 1. Línea de tiempo ─────────────────────────

const DIA_X = 659, NOCHE_X = 301, SOL_R = 100, AGUJERO_R = 46.5;
/** Lo que dura apretado el botón en la referencia. Hasta ahí la perilla solo se infla. */
const APRETADO = 0.084;
/** Desde acá un clic pendiente ya puede arrancar el cambio contrario. */
const PRINCIPAL = { ida: 1.0, vuelta: 1.06 };
const DURA = { ida: 2.0, vuelta: 2.35 };
/** Las tablas están en los tiempos de la referencia. La página las recorre más rápido, y el sonido también. */
const RITMO = 1.5;

const CURVAS = {
  ida: {
    solR: [0, 100, .017, 102, .05, 106, .1, 109, .15, 110, .2, 109, .25, 105, .3, 100, .35, 96, .4, 91, .45, 84, .5, 76, .55, 65, .6, 51, .633, 36, .667, 16, .69, 0],
    calor: [0, 0, .18, 0, .25, .14, .3, .3, .37, .5, .43, .68, .5, .85, .58, 1, .7, 1],
    solX: [0, 659, .5, 658, .567, 654, .633, 646, .667, 640, .7, 630],
    x: [.7, 630, .717, 623, .733, 616, .75, 607, .783, 585.5, .817, 558.5, .85, 524.5, .883, 482, .917, 439.5, .95, 405, .983, 378, 1.017, 356, 1.05, 339, 1.083, 326, 1.117, 316.5, 1.15, 310.5, 1.22, 303.5, 1.3, 301, 1.42, 301],
    r: [.7, 13, .717, 19, .733, 24.5, .75, 30, .783, 36, .817, 42.5, .85, 45, .883, 45, .917, 45.5, .967, 44.5, 1.017, 43, 1.083, 41.5, 1.117, 42, 1.2, 44.5, 1.3, 46.5],
    disco: [.717, .02, .78, .1, .85, .16, .9, .35, .95, .7, 1.03, 1],
    destello: [.55, 0, .62, .5, .667, 1, .7, 1, .75, .72, .8, .3, .86, 0],
    frenteR: [0.285, 860, 0.317, 722, 0.333, 702, 0.367, 654, 0.4, 624, 0.433, 567, 0.467, 529, 0.5, 506, 0.533, 479, 0.567, 427, 0.6, 403, 0.633, 348, 0.667, 310, 0.7, 273, 0.733, 241, 0.767, 199, 0.8, 168, 0.833, 135, 0.867, 114, 0.9, 85, 0.92, 74, 0.95, 50],
    frenteLuz: [.28, 1, .9, 1, .955, 0],
  },
  vuelta: {
    r: [0, 46.5, .017, 47.5, .05, 50.3, .083, 51.5, .117, 50.7, .15, 48.5, .183, 45, .217, 42, .25, 40, .283, 38, .317, 37, .35, 35, .383, 31, .417, 28, .45, 25.5, .483, 22.5, .517, 19.5, .533, 17, .55, 9, .56, 0],
    x: [0, 301, .15, 301, .183, 303, .217, 307.5, .25, 314, .283, 323.5, .317, 338, .35, 357, .383, 382, .417, 418, .45, 454, .483, 492, .517, 542, .533, 570, .55, 606, .567, 632, .583, 648, .617, 659],
    destello: [.28, 0, .417, .30, .483, .42, .517, .62, .533, .8, .55, 1.0, .567, 1.3, .583, 1.5, .6, 1.3, .617, 1.05, .633, 1.0, .667, .95, .7, .8, .75, .5, .8, .3, .9, 0],
    brillo: [.62, 0, .64, 1, .69, 1, .73, .75, .783, .42, .85, .3, .95, .34, 1.1, .22, 1.25, .13, 1.45, 0],
    solR: [.633, 60, .717, 84, .75, 100, .783, 116, .817, 123, .85, 125, .883, 123, .917, 118, .95, 113, .983, 109, 1.05, 104, 1.12, 101, 1.22, 100],
    calor: [.7, 1, .74, .9, .8, .86, .883, .74, .983, .58, 1.05, .52, 1.12, .43, 1.25, .28, 1.4, .16, 1.6, .09, 1.85, .02, 2.1, 0],
    frenteR: [0.617, 40, 0.633, 82, 0.667, 142, 0.7, 187, 0.717, 215, 0.733, 241, 0.75, 274, 0.783, 339, 0.817, 420, 0.85, 480, 0.883, 553, 0.917, 630, 0.95, 630, 0.983, 790, 1.05, 960],
    frenteLuz: [.6, .3, .64, 1, 1.0, 1, 1.1, 0],
    // Con qué velocidad gira y cae el polvo, en píxeles por segundo. Salen de medir la dirección de las estelas.
    giro: [0, 300, .083, 620, .167, 1100, .25, 1550, .333, 2420, .383, 3280, .417, 3650, .45, 3550, .483, 3640, .517, 4300, .55, 4700],
    caida: [0, 60, .083, 330, .167, 640, .25, 930, .333, 1400, .383, 1800, .417, 1880, .45, 1780, .483, 1900, .517, 2420, .533, 3100, .56, 3400],
    aroR: [.61, 100, .633, 135, .667, 202, .7, 263, .733, 325, .767, 378, .8, 430, .833, 475, .867, 518, .9, 558, .95, 606, 1, 645, 1.1, 712, 1.25, 790, 1.45, 860, 1.7, 910],
    aroLuz: [.605, 0, .63, 1, .85, 1, 1.0, .75, 1.2, .42, 1.4, .14, 1.6, 0],
  },
};

/**
 * Contorno del papel quemado. Cada fila: segundos, y seis pares (coseno y seno de 1 a 6 vueltas) en milésimos del radio.
 * Son medidas numéricas de la referencia: dicen cuánto se aparta el borde de un círculo en cada dirección.
 */
const CONTORNO = {
  ida: [
    [0.317, -11, -23, 10, 8, -8, -2, 6, -2, -4, 3, 2, -4],
    [0.333, -8, -49, 7, 19, -4, -7, 1, 0, 2, 3, -5, -4],
    [0.367, 1, -82, -3, 32, 6, -12, -9, 2, 13, 4, -17, -6],
    [0.4, 12, -80, -14, 34, 17, -16, -20, 6, 23, 0, -26, -4],
    [0.433, 16, -50, -18, 20, 20, -9, -23, 3, 26, 1, -28, -3],
    [0.467, 35, -27, -32, 2, 28, 8, -23, -12, 18, 11, -15, -8],
    [0.5, 38, 1, -54, -10, 36, 24, -19, -20, 8, 15, 4, -7],
    [0.533, 10, 43, -45, -14, 16, 42, -9, -16, 13, 6, 3, 2],
    [0.567, 28, 46, 22, 0, -57, 66, -4, -15, 50, -4, -21, 16],
    [0.6, 69, 11, 51, 7, -58, 51, 11, -3, 26, 3, -15, -9],
    [0.633, 13, 10, -20, -14, -92, -38, 0, -15, 20, 9, 23, -23],
    [0.667, 16, 8, 4, -9, -18, -82, 10, 7, 10, 6, 14, 11],
    [0.7, -18, 10, 8, 7, 70, -65, 5, 20, 17, -2, -22, -3],
    [0.733, -4, 20, -3, -11, 113, 5, 1, 12, 0, 14, 9, -32],
    [0.767, -16, 19, -4, 7, 33, 142, 5, 11, 2, -6, 12, 12],
    [0.8, -6, 31, 10, -1, -80, 111, 23, 25, 5, -10, -18, -6],
    [0.833, -23, 72, 63, 38, -83, -55, -19, -28, -7, 5, 5, -1],
    [0.867, -7, 15, 45, -5, 20, -96, -6, -7, -18, 31, 10, 20],
    [0.9, 71, 68, 76, -39, 54, 28, 5, 31, 24, 14, -7, 16],
  ],
  vuelta: [
    [0.667, 9, 47, 3, -1, 7, -44, 0, 17, 40, 16, -24, 41],
    [0.7, 26, 58, 39, -7, -71, 16, 16, 20, 9, 25, -56, 26],
    [0.717, -2, -17, 45, 6, -76, 93, -22, -23, 18, 19, -30, 12],
    [0.733, 9, -6, -11, 2, -76, 76, 31, -17, -17, 6, -34, -14],
    [0.75, -16, -10, -5, -22, -37, 149, 10, -38, -7, -21, -13, 36],
    [0.783, -60, 11, -37, -26, 28, 109, -24, -26, -8, -28, 17, -1],
    [0.817, -88, -50, -108, 10, 41, 97, -28, -55, -31, -15, 8, 4],
    [0.85, -85, -40, -65, 28, 56, 42, -35, -13, 14, 3, 7, -14],
    [0.883, -53, -80, -45, 48, 45, 27, -41, -7, 36, 9, 0, -17],
    [0.917, -8, -114, -25, 41, 28, 12, -33, -13, 32, 13, -12, -14],
    [0.95, -56, -202, 33, 45, -2, 12, -26, -29, 42, 21, -37, -5],
  ],
};
function contorno(modo, t) {
  const filas = CONTORNO[modo];
  let i = 0;
  while (i < filas.length - 2 && t > filas[i + 1][0]) i++;
  const u = limitar((t - filas[i][0]) / (filas[i + 1][0] - filas[i][0]));
  return filas[i].slice(1).map((v, k) => mezcla(v, filas[i + 1][k + 1], u) / 1000);
}

/** Curva suave que pasa por todos los puntos sin pasarse de largo (Fritsch–Carlson). */
function curva(datos) {
  const n = datos.length / 2, x = [], y = [], m = new Array(n).fill(0), s = [];
  for (let i = 0; i < n; i++) { x.push(datos[2 * i]); y.push(datos[2 * i + 1]); }
  for (let i = 0; i < n - 1; i++) s.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i]);
  m[0] = s[0] ?? 0; m[n - 1] = s[n - 2] ?? 0;
  return (t) => {
    if (t <= x[0]) return y[0];
    if (t >= x[n - 1]) return y[n - 1];
    let i = 0;
    while (t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], u = (t - x[i]) / h, v = 1 - u;
    return y[i] * v * v * (1 + 2 * u) + y[i + 1] * u * u * (3 - 2 * u) + h * u * v * (m[i] * v - m[i + 1] * u);
  };
}
const C = Object.fromEntries(Object.entries(CURVAS).map(([k, g]) => [k, Object.fromEntries(Object.entries(g).map(([n, d]) => [n, curva(d)]))]));

const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rampa = (a, b, v) => { const t = limitar((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mezcla = (a, b, t) => a + (b - a) * t;

/** Azar con semilla: la misma semilla da siempre la misma escena. */
function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Arrastre. Cada tabla dice en qué instante de la animación cae cada parte del recorrido: segundos y avance de 0 a 1.
 * La vuelta llega hasta justo antes de la explosión, que sale sola al soltar.
 */
const AVANCE = {
  ida: curva([0, 0, .084, .015, .285, .15, .5, .32, .69, .48, .733, .54, .9, .7, 1.05, .81, 1.35, .93, 1.75, 1]),
  vuelta: curva([0, 0, .084, .02, .15, .12, .25, .34, .35, .6, .42, .78, .5, 1]),
};
const TOPE = { ida: 1.75, vuelta: .5 };
/** Dónde está la perilla en cada instante de un arrastre que empezó en `via`: avance y posición del momento de agarrar. */
function enMano(via, modo, t) {
  const p = AVANCE[modo](Math.min(t, TOPE[modo]));
  return p <= via.p ? via.x : mezcla(via.x, modo === 'ida' ? NOCHE_X : DIA_X, (p - via.p) / (1 - via.p));
}
/** Al revés: qué instante corresponde a un avance. */
function instante(modo, p) {
  let a = 0, b = TOPE[modo];
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (AVANCE[modo](m) < p) a = m; else b = m; }
  return (a + b) / 2;
}

// ───────────────────────── 2. Estado ─────────────────────────

const PASO = 1 / 240;
const e = {
  /** Lo que eligió la persona. Es lo que anuncia `aria-checked`. */
  oscuro: false,
  /** 'dia', 'noche', 'ida' o 'vuelta'. */
  modo: 'dia',
  /** Segundos desde que se apretó. En reposo, cuánto va inflada la perilla. */
  t: 0,
  apretando: false,
  /** Reloj de las superficies: sol, disco y polvo. */
  reloj: 0,
  /** Segundos desde el último comienzo de vuelta: los aros siguen aunque ya haya empezado otra ida. */
  tVuelta: 99,
  /** Segundos desde el último comienzo de ida: las chispas siguen cayendo aunque ya haya empezado la vuelta. */
  tIda: 99,
  /** Diferencias al encadenar cambios. Se apagan solas para que no haya saltos. */
  dx: 0, dr: 0, dsol: 0, dcalor: 0, dbrillo: 0, dpolvo: 1, dorado: 0,
  /** Quién mueve el tiempo: nada (corre solo), 'agarrada' (el dedo), 'soltada' (rebobina) o 'filmando'. */
  mano: '',
  /** Dónde empezó el arrastre que se está filmando. */
  via: null,
  /** Al soltar, la perilla pasa de donde estaba el dedo a su recorrido normal, sin salto. */
  corr: 0, corr0: 0, corrDura: 1,
};
/** Posición horizontal de la perilla en un instante de la ida o de la vuelta. */
function equis(modo, t) {
  if (e.mano === 'filmando') return enMano(e.via, modo, t);
  if (e.mano) return xFilmada(pelicula, t);
  const x = modo === 'ida' ? (t < .695 ? C.ida.solX(t) : C.ida.x(t)) : C.vuelta.x(t) + e.dx * Math.exp(-t / 0.07);
  return e.corr ? limitar(x + e.corr * (1 - rampa(0, e.corrDura, t - e.corr0)), NOCHE_X, DIA_X) : x;
}
/** Hasta dónde tiene que llegar el borde de fuego para cubrir toda la pantalla. */
let alcance = 860;
/** Cerca, el radio medido. Lejos, estirado para que en pantallas anchas también entre y salga por los costados. */
const estirar = (r, tope) => (r <= 600 ? r : 600 + (r - 600) * Math.max(1, (alcance - 600) / (tope - 600)));

function valores() {
  const { modo, t } = e, v = { solR: 0, solX: DIA_X, calor: 0, x: DIA_X, r: 0, disco: 0, destello: 0, cuerpo: 1, brillo: 0, frenteR: -1, frenteLuz: 0, dia: 0 };
  const resto = Math.exp(-t / 0.07);
  if (modo === 'dia' || modo === 'ida') {
    const c = C.ida, s = modo === 'dia' ? Math.min(t, APRETADO) : t;
    v.solR = Math.max(0, c.solR(s) + e.dsol * resto); v.solX = modo === 'ida' ? equis(modo, s) : c.solX(s);
    v.calor = limitar(c.calor(s) + e.dcalor * Math.exp(-t / 0.2));
    v.dia = 1;
    if (modo === 'ida') {
      if (s > .695) { v.r = c.r(s); v.disco = c.disco(s); }
      v.x = v.solX;
      v.destello = c.destello(s); v.cuerpo = rampa(.70, .73, s);
      v.brillo = e.dbrillo * Math.exp(-t / .2);
      if (s >= .955) v.dia = 0;
      else if (s > .27) { v.frenteR = estirar(c.frenteR(s - .02 * rampa(860, 1200, alcance) * (s < .33 ? 1 : 0)), 860); v.frenteLuz = c.frenteLuz(s); }
    }
  } else {
    const c = C.vuelta, s = modo === 'noche' ? Math.min(t, APRETADO) : t;
    if (s < .6) { v.r = Math.max(0, c.r(s) + e.dr * resto); v.disco = 1; }
    v.x = modo === 'vuelta' ? equis(modo, s) : c.x(s) + e.dx * resto;
    v.destello = c.destello(s); v.brillo = c.brillo(s);
    if (s > .6) {
      v.frenteR = estirar(c.frenteR(s), 960); v.frenteLuz = c.frenteLuz(s); v.dia = 1;
      v.solR = c.solR(s); v.calor = c.calor(s);
      if (s > 1.05) v.frenteR = -1;
    }
  }
  return v;
}

function empezar(modo, mudo = false) {
  const antes = valores();
  const inflada = e.modo === 'dia' || e.modo === 'noche' ? e.t : 0, salia = salidaPolvo(), dorado = remolino();
  e.modo = modo; e.t = inflada;
  e.dx = e.dr = e.dsol = e.dcalor = e.corr = 0; e.dbrillo = antes.brillo; e.dpolvo = salia; e.dorado = dorado;
  const ahora = valores();
  if (modo === 'ida') { e.dsol = antes.solR - ahora.solR; e.dcalor = antes.calor - ahora.calor; e.tIda = inflada; soltarGranitos(); }
  else { e.dx = antes.x - ahora.x; e.dr = antes.r - ahora.r; e.tVuelta = inflada; }
  soltarPolvo(); pelicula = enVivo();
  if (!mudo) sonido.cambio(modo, inflada);
}

/** Cuánto se ve del polvo de la noche: entra de a poco después de la ida. */
const salidaPolvo = () => (e.modo === 'ida' ? .12 * rampa(.32, .7, e.t) + .34 * rampa(.74, .88, e.t) + .54 * rampa(.95, 1.2, e.t) : e.modo === 'vuelta' ? mezcla(e.dpolvo, 1, rampa(0, .3, e.t)) : 1);

/** Cuánto se encendió el remolino dorado de la ida. Si en medio empieza una vuelta, se apaga de a poco. */
const remolino = () => (e.modo === 'ida' ? rampa(.78, 1.0, e.t) : e.modo === 'noche' ? 1 : e.modo === 'vuelta' ? e.dorado * (1 - rampa(0, .24, e.t)) : 0);

/** Avanza un paso fijo. Con los mismos pasos, la escena queda siempre igual. */
function paso() {
  e.reloj += PASO / RITMO;
  if (e.mano) return llevar();
  e.tVuelta += PASO; e.tIda += PASO;
  if (e.modo === 'dia' || e.modo === 'noche') {
    if (e.oscuro !== (e.modo === 'noche')) empezar(e.oscuro ? 'ida' : 'vuelta');
    else e.t = limitar(e.t + (e.apretando ? PASO : -PASO), 0, APRETADO);
  } else {
    e.t += PASO;
    const destino = e.modo === 'ida';
    if (e.oscuro !== destino && e.t >= PRINCIPAL[e.modo]) empezar(e.oscuro ? 'ida' : 'vuelta');
    else if (e.t >= DURA[e.modo]) { e.modo = destino ? 'noche' : 'dia'; e.t = 0; e.dx = e.dr = e.dsol = e.dcalor = e.corr = 0; }
  }
  moverParticulas();
  if (pelicula?.viva) anotar();
}

// ───────────────────────── 3. Partículas ─────────────────────────

/** Rectángulo visible, en píxeles de la referencia. */
let vista = { x0: 0, y0: 0, x1: 960, y1: 720 };
/** Granitos: quietos de día, chispas en la ida, y de vuelta a su lugar en la vuelta. */
let granos = [];
let polvo = [];
let estallido = [];
let puas = [];
/** 'quietos', 'cayendo', 'ausentes' o 'volviendo'. */
let granosModo = 'quietos';
const CELDA = 44;

function crearParticulas(desdeCero = false) {
  const mx = 40, viejos = new Map(granos.map((g) => [g.clave, g]));
  granos = [];
  // Una por celda, corrida al azar: al cambiar el tamaño de la ventana, las que ya estaban no se mueven.
  for (let j = Math.floor((vista.y0 - mx) / CELDA); j <= (vista.y1 + mx) / CELDA; j++) {
    for (let i = Math.floor((vista.x0 - mx) / CELDA); i <= (vista.x1 + mx) / CELDA; i++) {
      const a = azar((i + 500) * 7919 + (j + 500) * 104729);
      a();
      const cx = (i + a() * 1.6 - .3) * CELDA, cy = (j + a() * 1.6 - .3) * CELDA;
      const tam = a() ** 2.1, tono = a(), s = a();
      if (a() < .34) continue;
      const d = Math.hypot(cx - DIA_X, cy - 360);
      if (d < 118) continue;
      granos.push({ clave: `${i},${j}`, hx: cx, hy: cy, d, fi: Math.atan2(cy - 360, cx - DIA_X), tam: .8 + 1.95 * tam, tono, s, x: cx, y: cy, vx: 0, vy: 0, vivo: granosModo !== 'ausentes', sale: 0, cx: 0, cy: 0, vel: 1, pronto: 1, pronto2: s > .4 });
    }
  }
  // Si cambia el tamaño en pleno vuelo, cada granito sigue su viaje.
  if (granosModo === 'cayendo') granos = granos.map((g) => viejos.get(g.clave) ?? Object.assign(g, { vivo: false }));
  const a = azar(77), radioViejo = radioPolvo, seguir = !desdeCero && polvo.length > 0;
  radioPolvo = Math.max(...[[vista.x0, vista.y0], [vista.x1, vista.y0], [vista.x0, vista.y1], [vista.x1, vista.y1]].map(([x, y]) => Math.hypot(x - NOCHE_X, y - 360))) + 220;
  const cuantos = Math.min(4600, Math.round(1900 * radioPolvo / 810));
  if (seguir) {
    polvo.length = Math.min(polvo.length, cuantos);
    for (const p of polvo) { p.r *= radioPolvo / radioViejo; p.r0 *= radioPolvo / radioViejo; }
  } else polvo = [];
  for (let k = polvo.length; k < cuantos; k++) {
    const oro = a() < .055;
    const r0 = 50 + (radioPolvo - 50) * a(), fi0 = a() * 6.2832;
    polvo.push({ r0, fi0, r: r0, fi: fi0, viva: e.modo === 'ida' || e.modo === 'vuelta', giro: 0, caida: 0, tope: 0, luz: oro ? .34 + .36 * a() : .06 + .66 * a() ** 4.2, tam: oro ? 1.6 + 1.5 * a() : .5 + .5 * a(), oro, tibio: a(), vel: .8 + .4 * a(), vida: a(), vida0: a(), x: 0, y: 0, vx: 0, vy: 0, corrido: a() });
  }
  estallido = [];
  for (let k = 0; k < 900; k++) {
    const fi = a() * 6.2832;
    estallido.push({ r0: a(), fi, alcance: (90 + 230 * a() ** 1.6) * (1 + .22 * Math.sin(fi) + .12 * Math.sin(3 * fi + 1)), nace: .635 + .04 * a(), vida: .11 + .22 * a(), tam: .7 + .8 * a() });
  }
  puas = [];
  for (let k = 0; k < 120; k++) {
    // Casi todas para abajo y a la izquierda; pocas para arriba.
    let fi = a() * 6.2832;
    if (a() > .4 + .6 * (.5 + .5 * Math.cos(fi - 1.9))) fi = 1.9 + (a() - .5) * 2.8;
    puas.push({ fi, lejos: .92 + .3 * a() ** 1.7, largo: 18 + 40 * a(), tam: .55 + .5 * a(), luz: .55 + .45 * a(), torcido: (a() - .5) * .1 });
  }
  if (!e.mano) pelicula = e.modo === 'ida' || e.modo === 'vuelta' ? enVivo() : null;
}
let radioPolvo = 810;

/** Posición de un granito que vuelve a su lugar: sale del sol, abre en sentido horario y frena. */
function regreso(g, t) {
  const u = Math.max(0, t - .615 - .02 * g.s);
  const falta = Math.exp(-4.3 * u) * (1 - rampa(1.15, 1.75, u) * .9);
  const r = g.d * (1 - falta), fi = g.fi - (.75 + .5 * g.s) * falta;
  return [DIA_X + r * Math.cos(fi), 360 + r * Math.sin(fi)];
}

function soltarGranitos() {
  for (const g of granos) {
    if (granosModo === 'volviendo') {
      const [x, y] = regreso(g, e.tVuelta), [xa, ya] = regreso(g, e.tVuelta - .01);
      Object.assign(g, { x, y, vx: (x - xa) / .01, vy: (y - ya) / .01 });
    } else Object.assign(g, { x: g.hx, y: g.hy, vx: 0, vy: 0 });
    g.vivo = true;
    // Se sueltan de a poco, desde el sol hacia afuera.
    g.sale = .105 + .27 * Math.min(1.15, Math.max(0, g.d - 100) / 600) + .05 * (g.s - .5);
    // Ninguna sigue un círculo perfecto: cada una gira alrededor de su propio centro y a su ritmo.
    const a = azar(g.s * 1e9);
    g.cx = (a() - .5) * 230; g.cy = (a() - .5) * 170; g.vel = .6 + .75 * a(); g.pronto = a();
  }
  granosModo = 'cayendo';
}

/** Repone el polvo que ya cayó. En la ida entra con la noche; en la vuelta se enciende de a poco desde la oscuridad. */
function soltarPolvo() {
  const vuelta = e.modo === 'vuelta';
  for (const p of polvo) {
    if (vuelta && p.viva) continue;
    // En la vuelta arrancan como si ya llevaran medio segundo cayendo.
    const cerca = p.r0 - (.25 * (380 * rampa(0, 400, p.r0) + 25) * p.vel + 7 + 1500 / p.r0);
    Object.assign(p, { viva: true, tope: 0, r: vuelta && cerca > 55 ? cerca : p.r0, fi: p.fi0, vida: vuelta ? -.3 * p.vida0 : 1 });
  }
}

/** De la distancia y el ángulo salen la posición y la velocidad de una mota. */
function ubicar(p, cx, viaje) {
  const c = Math.cos(p.fi), s = Math.sin(p.fi);
  p.x = cx + p.r * c; p.y = 360 + p.r * s;
  p.vx = -s * p.giro - c * p.caida + viaje; p.vy = c * p.giro - s * p.caida;
}
/**
 * La noche se traga todo con la salida del sol al revés. Al salir, a cada partícula le falta exp(-4,3 u) de su camino.
 * Dado vuelta, la caída depende de cuánto ya recorrió: arranca suave y llega a unas 4,3 veces la distancia por segundo.
 */
const TRAGA = 1.0;
function tragar(q, r, giro, caida, t, suerte) {
  const k = rampa(TRAGA, TRAGA + .16, t);
  if (k <= 0) return [giro, caida];
  q.tope = Math.max(q.tope, r * (q.tope ? 1.02 : 1.035 + .07 * suerte));
  const hecho = Math.max(0, 1 - r / q.tope);
  return [mezcla(giro, Math.max(giro * (1 - hecho), r * (3.2 + 2.2 * suerte) * hecho), k), Math.max(caida, 4.3 * q.tope * hecho * k)];
}
/** Velocidad con que el agujero cruza la pantalla. */
const cruce = (modo, t) => (equis(modo, t) - equis(modo, t - .01)) / .01;

function moverParticulas() {
  const { modo, t } = e;
  const vuelta = modo === 'vuelta';
  const v = valores();

  if (granosModo === 'cayendo') {
    let alguno = false;
    // El agujero, al cruzar la pantalla, las lleva con él.
    const arrastre = modo === 'ida' ? rampa(.7, .8, t) * cruce('ida', t) : 0;
    for (const g of granos) {
      if (!g.vivo) continue;
      alguno = true;
      const ti = e.tIda;
      if (ti < g.sale) continue;
      const suelta = 1 - rampa(.95, 1.2, ti), junto = Math.min(1, Math.hypot(g.x - v.x, g.y - 360) / 330);
      const dx = g.x - v.x - g.cx * junto * (1 - .7 * rampa(.7, .85, ti)) * suelta, dy = g.y - 360 - g.cy * junto * (1 - .7 * rampa(.7, .85, ti)) * suelta, r = Math.hypot(dx, dy) + 1e-3;
      const arranque = rampa(-.03, .26, ti - g.sale);
      let giro = (780 * Math.exp(-(((r - 230) / 330) ** 2)) + 90) * g.vel;
      let caida = mezcla(230, 520, rampa(.45, .7, ti)) * (r < 250 ? (250 / Math.max(r, 90)) ** .5 : mezcla(1, 250 / r, .6));
      // Con el agujero ya nacido valen las velocidades medidas en la referencia.
      const med = rampa(.68, .82, ti);
      giro = mezcla(giro, mezcla(1050, 640, rampa(150, 400, r)) * (.65 + .7 * g.pronto), med);
      caida = mezcla(caida, mezcla(mezcla(560, 860, rampa(.88, 1.0, ti)), mezcla(420, 600, rampa(.88, 1.0, ti)), rampa(110, 330, r)) * (.65 + .7 * g.pronto) * (.9 + .2 * g.tono), med);
      giro *= arranque; caida *= arranque;
      const ax = (-dy * giro - dx * caida) / r + arrastre, ay = (dx * giro - dy * caida) / r, k = 1 - Math.exp(-PASO * mezcla(17, 60, rampa(1, 1.2, ti)));
      g.vx += (ax - g.vx) * k; g.vy += (ay - g.vy) * k;
      g.x += g.vx * PASO; g.y += g.vy * PASO;
      // Pasada la noche ya se apagaron: sigue el polvo.
      if (ti > 1.1 || (ti > .7 && r < v.r * 1.12)) g.vivo = false;
    }
    if (!alguno) granosModo = 'ausentes';
  }
  if (vuelta && t >= .6 && granosModo !== 'volviendo') { granosModo = 'volviendo'; for (const g of granos) g.vivo = true; }
  if (modo === 'dia' && granosModo !== 'quietos') { granosModo = 'quietos'; for (const g of granos) Object.assign(g, { x: g.hx, y: g.hy, vivo: true }); }

  // El polvo cae en espiral. En la vuelta el agujero se lo traga entero.
  if (modo === 'dia' || (modo === 'ida' && t < .3) || (vuelta && t > .62)) return;
  const viaje = modo === 'ida' && t > .7 ? cruce('ida', t) : 0;
  const cx = v.x, prisa = vuelta ? rampa(0, .1, t) : 0, vg = C.vuelta.giro(t), vc = C.vuelta.caida(t), grande = Math.max(1, radioPolvo / 830);
  for (const p of polvo) {
    if (!p.viva) continue;
    let giro = (380 * rampa(0, 400, p.r) + 25) * p.vel, caida = giro * .5 + 14 + 3000 / p.r;
    if (vuelta) {
      // Lejos gira más rápido que cerca. La caída es casi pareja; en pantallas anchas, lo de afuera viene más rápido.
      giro = mezcla(giro, vg * (.5 + .5 * rampa(110, 270, p.r)) * p.vel, prisa);
      caida = mezcla(caida, vc * (.9 + .2 * p.vida0) * mezcla(1, grande, rampa(200, 600, p.r)), prisa);
      // Si la vuelta empieza en plena ida, las que ya venían cayendo cambian de velocidad de a poco.
      if (e.dorado > 0 && p.vida > 3) { const k = rampa(0, .22, t); giro = mezcla(p.giro, giro, k); caida = mezcla(p.caida, caida, k); }
    } else if (modo === 'ida') {
      const k = 1 + 1.3 * (1 - rampa(.9, 1.8, t)), q = rampa(.7, .82, t) * (1 - rampa(1.0, 1.3, t));
      giro = mezcla(giro * k, 680 * p.vel, q); caida = mezcla(caida * k, 460, q);
    }
    if (!vuelta) [giro, caida] = tragar(p, p.r, giro, caida, e.tIda, p.vida0);
    // Mismo ángulo de caída que en la vuelta: unos 53 grados.
    if (!vuelta) giro = mezcla(giro, caida * 1.33 * (.8 + .4 * p.tibio), rampa(.85, 1.05, e.tIda));
    p.fi += giro / p.r * PASO; p.r -= caida * PASO;
    p.vida += PASO * (vuelta ? 8 : 4);
    // Lo que llega al agujero no vuelve.
    if (p.r < v.r * 1.05 + 4) p.viva = false;
    p.giro = giro; p.caida = caida;
    ubicar(p, cx, viaje);
  }
}

// ───────────────────────── 4. Arrastre ─────────────────────────
// Las partículas solo saben avanzar. Para poder ir y volver con el dedo hace falta una película de su recorrido.
// En reposo se filma por adelantado, de a poco. En plena animación se va anotando lo que pasa, así se puede agarrar la
// perilla en cualquier momento: para atrás se lee lo anotado, y para adelante se sigue filmando desde ahí con copias.

let pelicula = null;
const CADA = 4;
const CAMPOS_G = ['x', 'y', 'vx', 'vy'], CAMPOS_P = ['r', 'fi', 'giro', 'caida', 'vida', 'tope'];

const guardar = (lista, campos, vivo) => {
  const m = campos.length + 1, c = new Float32Array(lista.length * m);
  for (let i = 0, o = 0; i < lista.length; i++, o += m) { const q = lista[i]; for (let h = 0; h < m - 1; h++) c[o + h] = q[campos[h]]; c[o + m - 1] = q[vivo] ? 1 : 0; }
  return c;
};
const sacarCuadro = () => ({ t: e.t, x: equis(e.modo, e.t), g: guardar(granos, CAMPOS_G, 'vivo'), p: guardar(polvo, CAMPOS_P, 'viva') });
/** Los otros relojes, contados desde el de la animación. */
const relojes = () => ({ dIda: e.tIda - e.t, dVuelta: e.tVuelta - e.t });

/** Película de lo que está pasando ahora mismo. */
const enVivo = () => ({ modo: e.modo, viva: true, pasos: 0, cuadros: [sacarCuadro()], ...relojes() });
function anotar() {
  if (e.modo !== pelicula.modo || e.t > TOPE[e.modo] + PASO) { if (e.modo !== pelicula.modo) pelicula = null; return; }
  if (++pelicula.pasos % CADA === 0) pelicula.cuadros.push(sacarCuadro());
}

/** Presta la escena a la película, hace algo y la devuelve como estaba. */
function prestar(f, hacer) {
  const antes = { ...e }, g = granos, p = polvo, gm = granosModo;
  granos = f.granos; polvo = f.polvo; granosModo = f.gm; Object.assign(e, f.e);
  hacer();
  f.gm = granosModo; f.e = { ...e };
  granos = g; polvo = p; granosModo = gm; Object.assign(e, antes);
}
/** Deja la película lista para seguir filmando desde este momento, con copias. */
function preparar(f, via) {
  Object.assign(f, { viva: false, pasos: 0, granos: granos.map((g) => ({ ...g })), polvo: polvo.map((p) => ({ ...p })), gm: granosModo, e: { ...e, mano: 'filmando', via } });
  return f;
}
/** Película desde el reposo. */
function filmar(modo) {
  const f = preparar({ modo, desdeReposo: true, cuadros: [] }, { p: AVANCE[modo](APRETADO), x: modo === 'ida' ? DIA_X : NOCHE_X });
  Object.assign(f.e, { modo, t: 0, dx: 0, dr: 0, dsol: 0, dcalor: 0, dbrillo: 0, dpolvo: 1, dorado: 0, corr: 0, [modo === 'ida' ? 'tIda' : 'tVuelta']: 0 });
  prestar(f, () => { soltarPolvo(); if (modo === 'ida') soltarGranitos(); f.cuadros.push(sacarCuadro()); Object.assign(f, relojes()); });
  return f;
}
/** Filma hasta el instante pedido, o la cantidad de pasos que se le permita. */
function rodar(f, hasta, pasos = Infinity) {
  if (!f.e || f.e.t >= Math.min(hasta, TOPE[f.modo])) return;
  prestar(f, () => {
    for (; pasos > 0 && e.t < Math.min(hasta, TOPE[f.modo]); pasos--) {
      e.t += PASO; e.tIda += PASO; e.tVuelta += PASO; moverParticulas();
      if (++f.pasos % CADA === 0) f.cuadros.push(sacarCuadro());
    }
    if (f.cuadros.at(-1).t < e.t && e.t >= TOPE[f.modo]) f.cuadros.push(sacarCuadro());
  });
}
/** Los dos cuadros que rodean un instante, y cuánto hay que mezclar. */
function entre(f, t) {
  const c = f.cuadros; let a = 0, b = c.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (c[m].t <= t) a = m; else b = m; }
  return [c[a], c[b], b > a ? limitar((t - c[a].t) / (c[b].t - c[a].t)) : 0];
}
const xFilmada = (f, t) => { const [a, b, k] = entre(f, t); return mezcla(a.x, b.x, k); };
/** Pone las partículas como estaban en un instante de la película. */
function proyectar(f, t) {
  rodar(f, t + PASO * CADA);
  const [a, b, k] = entre(f, t);
  const poner = (lista, a, b, campos, vivo) => {
    const m = campos.length + 1;
    for (let j = 0, o = 0; j < lista.length; j++, o += m) {
      const q = lista[j], sigue = b[o + m - 1] === 1 ? k : 0;
      for (let h = 0; h < m - 1; h++) q[campos[h]] = a[o + h] + (b[o + h] - a[o + h]) * sigue;
      q[vivo] = a[o + m - 1] === 1;
    }
  };
  poner(granos, a.g, b.g, CAMPOS_G, 'vivo'); poner(polvo, a.p, b.p, CAMPOS_P, 'viva');
  const cx = equis(f.modo, t), viaje = f.modo === 'ida' && t > .7 ? cruce('ida', t) : 0;
  for (const p of polvo) ubicar(p, cx, viaje);
}

const enReposo = () => (e.modo === 'dia' || e.modo === 'noche') && e.oscuro === (e.modo === 'noche') && !e.mano;
/** En reposo, adelanta la película de a pedacitos para que agarrar la perilla no cueste nada. */
function adelantarPelicula() {
  if (!enReposo()) return;
  const modo = e.modo === 'dia' ? 'ida' : 'vuelta';
  if (e.modo === 'noche' && polvo.some((p) => p.viva)) return;
  if (!pelicula?.desdeReposo || pelicula.modo !== modo) pelicula = filmar(modo);
  rodar(pelicula, Infinity, 24);
}
/** Lo que había antes de agarrar, cuando el arrastre empieza sobre el final de una vuelta. */
let previo = null;
/** Toma la perilla donde esté. Solo dice que no durante la explosión. `hacia`: -1 si el dedo va hacia la noche. */
function agarrar(hacia) {
  if (e.mano === 'soltada') { e.mano = 'agarrada'; return true; }
  if (e.modo === 'ida' && e.t >= TOPE.ida && e.oscuro) Object.assign(e, { modo: 'noche', t: 0, corr: 0 });
  if (e.modo === 'dia' || e.modo === 'noche') {
    if (!enReposo()) return false;
    const modo = e.modo === 'dia' ? 'ida' : 'vuelta';
    if (!pelicula?.desdeReposo || pelicula.modo !== modo) pelicula = filmar(modo);
    previo = null;
    Object.assign(e, { modo, dx: 0, dr: 0, dsol: 0, dcalor: 0, dbrillo: 0, dpolvo: 1, dorado: 0, corr: 0 });
    if (modo === 'ida') soltarGranitos();
  } else {
    if (e.modo === 'vuelta' && e.t >= PRINCIPAL.vuelta) {
      // El sol ya está en su lugar: empieza una ida, y si se arrepiente sigue lo que faltaba de la vuelta.
      if (hacia > 0) return false;
      previo = { ...e, gm: granosModo };
      empezar('ida', true);
    } else if (e.t > TOPE[e.modo]) return false;
    else if (!pelicula?.viva) pelicula = enVivo();
    if (pelicula.cuadros.at(-1).t < e.t) pelicula.cuadros.push(sacarCuadro());
    preparar(pelicula, { p: AVANCE[e.modo](e.t), x: equis(e.modo, e.t) });
  }
  e.mano = 'agarrada'; e.apretando = false; marcarRelojes();
  sonido.callar();
  return true;
}
function marcarRelojes() { e.tIda = e.t + pelicula.dIda; e.tVuelta = e.t + pelicula.dVuelta; }
/** Un paso con la perilla en la mano, o volviendo sola a su lugar. */
function llevar() {
  if (e.mano !== 'soltada') return;
  e.rebobina = Math.min(1, e.rebobina + PASO / e.rebobinaDura);
  e.t = instante(e.modo, e.desde * (1 - rampa(0, 1, e.rebobina)));
  if (e.rebobina >= 1) arrepentirse(); else marcarRelojes();
}
function rebobinar() {
  e.desde = AVANCE[e.modo](e.t);
  Object.assign(e, { mano: 'soltada', rebobina: 0, rebobinaDura: .3 + .5 * e.desde });
}
/** Vuelve al reposo de antes, como si nadie hubiera tocado. */
function arrepentirse() {
  const ida = e.modo === 'ida', f = pelicula;
  proyectar(f, 0);
  // El polvo que todavía no se había encendido se apaga; el que venía de antes sigue cayendo.
  for (const p of polvo) if (ida || p.vida <= .05) p.viva = false;
  pelicula = null;
  if (previo) { const { gm, oscuro, ...antes } = previo; Object.assign(e, antes, { mano: '' }); granosModo = gm; }
  else {
    Object.assign(e, { mano: '', modo: ida ? 'dia' : 'noche', t: 0, tVuelta: 99, dx: 0, dr: 0, dsol: 0, dcalor: 0, corr: 0 });
    if (ida) { granosModo = 'quietos'; for (const g of granos) Object.assign(g, { x: g.hx, y: g.hy, vivo: true }); }
  }
  previo = null;
  sonido.mano(ida ? 0 : 1);
}
/** Suelta el tiempo: la animación sigue sola desde donde estaba el dedo. */
function completar() {
  proyectar(pelicula, e.t); marcarRelojes();
  const x = equis(e.modo, e.t);
  e.mano = ''; e.corr = 0; previo = null;
  Object.assign(e, { corr: x - equis(e.modo, e.t), corr0: e.t, corrDura: e.modo === 'ida' ? .4 : Math.max(.06, .6 - e.t) });
  // Sigue anotando, por si la vuelven a agarrar.
  pelicula.cuadros = pelicula.cuadros.filter((c) => c.t < e.t); pelicula.cuadros.push(sacarCuadro());
  Object.assign(pelicula, { viva: true, desdeReposo: false, pasos: 0, granos: null, polvo: null, e: null });
  sonido.cambio(e.modo, e.t);
}
/** Cuánto hay de noche en este momento, de 0 a 1. Lo usa el zumbido. */
const nochedad = () => { const p = AVANCE[e.modo](e.t); return e.modo === 'ida' ? p : 1 - p; };

// ───────────────────────── 5. Dibujo ─────────────────────────

const COMUN = `#version 300 es
precision highp float;
uniform vec4 uFrente;   // centro x, radio, luz, hay día
uniform vec4 uOndas;    // forma del borde
uniform float uReloj, uForma[12];
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
/* Distancia al borde entre el día y la noche. Negativa del lado del día. */
float frente(vec2 p){
  if (uFrente.y < 0.) return uFrente.w > .5 ? -9e3 : 9e3;
  vec2 q=p-vec2(uFrente.x,360.); float a=atan(q.y,q.x), R=uFrente.y;
  float k=1.+uOndas.z*(.6*cos(9.*a+uOndas.w*1.3)+.3*cos(13.*a+uOndas.w*1.8));
  for(int i=0;i<6;i++) k+=uForma[2*i]*cos(float(i+1)*a)+uForma[2*i+1]*sin(float(i+1)*a);
  return length(q)-R*k;
}
`;

const FONDO_V = `#version 300 es
in vec2 aPos; void main(){ gl_Position=vec4(aPos,0.,1.); }`;

const FONDO_F = `${COMUN}
uniform vec2 uTam, uOrigen; uniform float uEsc;
uniform vec4 uSol;      // x, radio, calor, brillo que deja la explosión en el papel
uniform vec4 uAgujero;  // x, radio, disco, opacidad
uniform float uDestello, uVuelta;
uniform vec2 uAro;      // radio, luz
out vec4 color;
const float TAU=6.28318531;
float h3(vec3 p){ p=fract(p*vec3(.1031,.103,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.07+vec3(7.1,3.3,1.7); a*=.55; } return s/.96; }
vec3 rgb(float r,float g,float b){ return vec3(r,g,b)/255.; }
vec3 sumar(vec3 a, vec3 b){ return 1.-(1.-min(a,1.))*exp(-b); }

/* Hueco en forma de píldora: distancia al borde (negativa adentro) y hacia dónde queda el borde. */
vec3 hueco(vec2 p){ vec2 v=p-vec2(clamp(p.x,303.,657.),360.); float l=max(length(v),1e-3); return vec3(l-140.,v/l); }

vec3 deDia(vec2 p, vec3 h){
  float lejos=length((p-vec2(480.,360.))/vec2(1.05,1.));
  vec3 c=mix(rgb(236.,228.,207.),rgb(222.,212.,193.),smoothstep(150.,640.,lejos));
  // Papel: relieve muy suave, iluminado desde arriba a la izquierda.
  float g=n3(vec3(p*.028,1.))+.5*n3(vec3(p*.07,2.)), g2=n3(vec3((p+vec2(5.,6.))*.028,1.))+.5*n3(vec3((p+vec2(5.,6.))*.07,2.));
  c*=1.+(g-g2)*.028+(n3(vec3(p*.45,4.))-.5)*.010;
  float d=-h.x, luz=dot(h.yz,vec2(-.47,-.88)), dentro=smoothstep(-.8,.8,d);
  float hasta=mix(-19.,31.,smoothstep(-.62,.86,luz));
  float s=(1.-smoothstep(hasta-19.,hasta+17.,d))*dentro;
  c*=mix(vec3(1.),vec3(.53,.515,.495)-.085*exp(-max(d,0.)/9.),s);
  float abajo=smoothstep(.1,1.,h.z);
  c+=rgb(9.,11.,16.)*abajo*exp(-pow((d-6.)/12.,2.))+rgb(9.,11.,14.)*(.25+.75*abajo)*smoothstep(-.5,.3,h.z+h.y*.7)*exp(-pow((d-.5)/4.,2.));
  float der=smoothstep(.1,.7,h.y)*(1.-smoothstep(.8,1.,abs(h.z)));
  c*=1.-vec3(.05,.075,.085)*der*exp(-pow((d-3.)/3.,2.))-vec3(.02,.05,.07)*der*exp(-max(d,0.)/22.)*dentro;
  c+=rgb(8.,8.,8.)*der*exp(-pow((d-9.)/2.5,2.));
  c*=1.-.05*exp(-max(-d,0.)/4.)*(1.-dentro)*smoothstep(-.2,.7,luz);
  // Sombra del sol, corrida hacia abajo a la derecha, y su luz cálida sobre el papel.
  if(uSol.y>1.){
    float r=uSol.y; vec2 q=p-vec2(uSol.x,360.);
    float ds=length(q-vec2(9.,13.)*r/100.)-r;
    c*=1.-(vec3(.15,.18,.20))*(1.-smoothstep(-6.,30.*sqrt(r/100.),ds))*smoothstep(0.,60.,r);
    float dl=max(length(q)-r,0.);
    c*=1.-vec3(.0,.085,.13)*exp(-dl/34.)*(1.-.5*uSol.z);
  }
  return c;
}

vec3 deNoche(vec2 p, vec3 h){
  vec3 c=mix(rgb(20.,25.,45.),rgb(15.,22.,44.),smoothstep(100.,900.,p.x));
  c+=(n3(vec3(p*.03,1.))-.5)*.006;
  float d=-h.x, luz=dot(h.yz,vec2(-.35,-.94)), dentro=smoothstep(-1.,1.,d);
  // Resplandor del agujero, y del fogonazo antes de explotar.
  float da=length(p-vec2(uAgujero.x,360.)), fuerza=uAgujero.z*smoothstep(8.,46.,uAgujero.y);
  vec3 tibio=rgb(46.,22.,6.)*exp(-max(da-105.,0.)/82.)*fuerza;
  c+=tibio;
  float s=(1.-smoothstep(6.,44.,d))*dentro*smoothstep(-.1,.75,luz);
  float cerca=exp(-da/330.)*uAgujero.z;
  c=mix(c,mix(rgb(9.,7.,16.),rgb(56.,33.,20.),cerca*1.15),s*.95);
  float ab=smoothstep(-.15,.85,dot(h.yz,vec2(.42,.9)));
  vec3 filo=rgb(26.,29.,38.);
  c+=filo*ab*(exp(-max(d,0.)/25.)*dentro*.8+.5*exp(-pow(d/4.,2.))+.35*exp(-max(-d,0.)/7.)*(1.-dentro));
  c+=rgb(15.,14.,14.)*exp(-pow((d-1.)/2.4,2.))*(1.-ab)*(.35+.65*cerca);
  return c;
}

/* Hilos trenzados: v cruza la banda de 0 (afuera) a 1 (adentro), a es el ángulo. */
vec3 trenza(float v,float a,float t,float finos){
  if(v<-.6||v>1.5) return vec3(0.);
  float corte=smoothstep(-.02,.08,v)*(1.-smoothstep(.75,1.1,v));
  // Cordones gruesos en diagonal, con huecos oscuros entre medio.
  float b=a+v*.62, q=n3(vec3(cos(b)*finos*.32,sin(b)*finos*.32,t*2.)), g=n3(vec3(cos(b)*finos*.9,sin(b)*finos*.9,v*1.5+t*2.));
  float hilo=smoothstep(.37,.68,q*.62+g*.41);
  vec3 c=(rgb(130.,58.,20.)*.5+rgb(255.,140.,48.)*.72*hilo+rgb(255.,190.,92.)*.42*hilo*hilo)*corte;
  float o1=.05+.05*sin(a*7.+t*5.), o2=.2+.13*sin(a*5.-t*4.+1.), r1=smoothstep(.25,.6,q);
  c+=rgb(255.,190.,92.)*(1.2*exp(-pow((v-o1)/.10,2.))*(.2+1.*hilo)+.25*exp(-pow((v-o2)/.05,2.))*r1);
  c+=rgb(210.,90.,30.)*.15*exp(-abs(v)*7.);
  return c;
}

vec3 superficieSol(vec2 q,float r,float calor){
  float mu=sqrt(max(1.-dot(q,q),0.)); vec3 s=vec3(q,mu);
  float w=uReloj*.2; s.xz=mat2(cos(w),sin(w),-sin(w),cos(w))*s.xz;
  vec3 m=s*vec3(2.9,3.3,2.9);
  vec3 dv=vec3(n3(m*1.1+vec3(0,0,uReloj*.10)),n3(m*1.1+vec3(9.,0,uReloj*.10)),n3(m*1.1+vec3(0,17.,uReloj*.10)))-.5;
  float a=fbm(m+dv*.55+vec3(0,uReloj*.06,3.));
  float b=fbm(m*vec3(3.6,3.9,3.6)+dv*.9+vec3(uReloj*.12,0,8.));
  float v=(a-.5)*1.1+(b-.5)*1.45+.45+(mu-.72)*.34;
  vec3 c=mix(rgb(244.,130.,42.),rgb(251.,166.,62.),smoothstep(.12,.42,v));
  c=mix(c,rgb(255.,206.,88.),smoothstep(.36,.66,v));
  c=mix(c,rgb(255.,246.,160.),smoothstep(.62,1.2,v));
  c=mix(c,rgb(222.,118.,30.),.74*pow(1.-mu,1.9));
  float borde=1.-length(q);
  c=mix(c,rgb(255.,178.,66.),.8*exp(-pow((borde-.012)/.012,2.)));
  // Al calentarse pasa a amarillo pálido y después a blanco.
  vec3 palido=mix(rgb(254.,231.,138.),rgb(255.,246.,168.),smoothstep(.0,1.,v));
  vec3 blanco=mix(rgb(255.,240.,150.),rgb(255.,255.,246.),smoothstep(.0,.16,borde+.05*v));
  return mix(mix(c,palido,smoothstep(0.,.72,calor)),blanco,smoothstep(.62,1.,calor));
}

/* Agujero negro: cada rayo se dobla por la gravedad y junta la luz del disco cada vez que lo cruza. */
const float RI=2.35;
vec4 discoEn(vec3 p,vec3 ex,vec3 ey){
  float r=length(p); if(r<RI||r>8.2) return vec4(0.);
  float x=dot(p,ex), y=dot(p,ey), a=atan(y,x);
  float s=0.,s2=0.;
  // Dos copias desfasadas del dibujo: las vetas se estiran al girar y se renuevan sin que se note.
  for(int k=0;k<2;k++){
    float f=fract(uReloj*.16+.5*float(k)), g=a+f*6.2*pow(3./r,1.5), w=1.-abs(2.*f-1.);
    vec2 u=vec2(cos(g),sin(g));
    s+=w*(.66*n3(vec3(u*1.7,r*1.9+float(k)*13.))+.34*n3(vec3(u*4.2,r*4.2+float(k)*7.)));
    s2+=w*n3(vec3(u*8.,r*9.+float(k)*5.));
  }
  // Donde el disco se ve de canto las vetas finas no entran en un píxel: se promedian.
  float fino=clamp(1.5*uEsc*uAgujero.y/46.5/(1.+2.6*abs(y)/r),0.,1.);
  float veta=smoothstep(.30,.72,mix(.5,s,.35+.65*fino)*.72+mix(.5,s2,fino*fino)*.36);
  float borde=smoothstep(RI,RI+.75,r)*(1.-smoothstep(4.5,7.5,r+2.*(s-.5)));
  // El lado derecho viene hacia acá: se ve más brillante y más blanco.
  float v=x/r*sqrt(.5/r)*1.55, dop=pow(1./(1.-v),3.1);
  float brillo=pow(3.05/r,3.1)*dop;
  float op=borde*clamp(.45+.75*veta,0.,1.)*mix(1.,.55,smoothstep(4.,7.6,r));
  vec3 frio=mix(rgb(158.,66.,24.),rgb(255.,170.,90.),veta)*1.08;
  vec3 c=mix(frio,rgb(255.,226.,170.),smoothstep(.75,2.3,brillo*(.5+.75*veta)));
  c*=.80+.72*brillo*(.35+.75*veta);
  return vec4(c*op,op*.92);
}
vec4 agujero(vec2 p,out float tapa){
  tapa=0.; float R=uAgujero.y; vec2 q=(p-vec2(uAgujero.x,360.))/R*2.598; q.y=-q.y;
  float b=length(q); if(b>9.6) return vec4(0.);
  const float el=.30, ro=-.225;
  vec3 n=vec3(-sin(ro)*cos(el),cos(ro)*cos(el),sin(el)), ex=vec3(cos(ro),sin(ro),0.), ey=cross(n,ex);
  vec3 x=vec3(q,11.), v=vec3(0,0,-1.), luz=vec3(0.); float pasa=1., h2=dot(cross(x,v),cross(x,v)), antes=dot(x,n);
  float cae=0.; int cruces=0;
  for(int i=0;i<130;i++){
    // Pasos más cortos al acercarse al plano del disco: ahí es donde se nota la precisión.
    float r=length(x), dt=min(clamp(r*.095,.05,.9),.05+abs(antes)*.9);
    v+=-1.5*h2*x/pow(r,5.)*dt*.5; vec3 x1=x+v*dt; float r1=length(x1); v+=-1.5*h2*x1/pow(r1,5.)*dt*.5;
    float d=dot(x1,n);
    if(d*antes<0.){
      vec3 en=mix(x,x1,antes/(antes-d)); vec4 c=discoEn(en,ex,ey);
      // Segunda vuelta de la luz: el arco de abajo. Se separa del aro fino con un hueco oscuro.
      if(cruces==1) c*=smoothstep(2.65,3.1,length(en))*vec4(1.8,1.62,1.4,1.);
      if(cruces<2){ luz+=c.rgb*pasa; pasa*=1.-c.a; }
      cruces++;
    }
    antes=d; x=x1;
    if(r1<1.02){ cae=1.; break; }
    if(x.z<-9.||(r1>12.&&dot(x,v)>0.)) break;
  }
  float disco=uAgujero.z;
  luz*=disco; pasa=mix(1.,pasa,disco);
  // Con el disco todavía apagado solo se ve su franja de adelante, finita.
  float yb=q.y+.225*q.x+1.02-.03*q.x*q.x; luz+=rgb(225.,205.,175.)*exp(-pow(yb/.13,2.))*(1.-smoothstep(2.3,2.9,b))*(1.-disco)*smoothstep(.0,.05,disco);
  float px=2.598/(R*uEsc);
  float sombra=1.-smoothstep(2.598-px,2.598+px*1.2,b);
  luz+=rgb(26.,14.,3.)*sombra*pasa*.8;
  float aro=exp(-pow((b-2.61)/max(.078,px*.8),2.));
  luz+=(rgb(255.,230.,186.)*1.6*aro+rgb(255.,190.,110.)*.10*exp(-abs(b-2.62)*4.))*mix(.25,1.,pasa)*smoothstep(.1,.9,disco);
  // Resplandor propio del disco.
  luz+=rgb(255.,132.,52.)*.33*exp(-pow(length(vec2(q.x*.97+q.y*-.22,(q.y*.97+q.x*.22))*vec2(.74,1.12)-vec2(.1,.35))/3.9,2.))*(1.-sombra)*disco*(.3+.7*pasa)*(.25+.75*smoothstep(2.9,4.2,b));
  tapa=1.-(1.-max(sombra,cae*sombra))*pasa;
  return vec4(luz,sombra);
}

void main(){
  vec2 p=vec2(gl_FragCoord.x,uTam.y-gl_FragCoord.y)/uEsc+uOrigen;
  vec3 h=hueco(p);
  float f=frente(p);
  // Al explotar el borde no es liso: es una corona de rayos, más tupida abajo y a la izquierda.
  float nace=(1.-smoothstep(.68,.74,uVuelta))*step(uFrente.y,400.);
  if(nace>0.) f+=nace*11.;
  if(nace>0.&&f<120.&&f>-60.){
    vec2 q=p-vec2(uFrente.x,360.); float a=atan(q.y,q.x)/TAU+.5, sesgo=(.2+.8*(.5+.5*cos(a*TAU-3.14159-1.9)))*(.25+1.3*n1(a*19.+3.));
    for(int i=0;i<2;i++){
      float n=i==0?150.:97., c0=a*n, id=floor(c0), z=h1(id+float(i)*211.), tri=1.-abs(fract(c0)-.5)*2.;
      f-=nace*sesgo*(i==0?26.:46.)*(i==0?z*z:pow(z,5.))*smoothstep(0.,.9,tri)*clamp(uFrente.y/130.,.5,1.);
    }
  }
  if(uFrente.y>440.&&f>-60.&&f<60.){
    vec2 d=normalize(p-vec2(uFrente.x,360.)); float g=smoothstep(440.,530.,uFrente.y);
    f+=g*(26.*(n3(vec3(d*9.,uOndas.w*.3))-.5)+13.*(n3(vec3(d*27.,9.-uOndas.w*.4))-.5));
  }
  float m=1.-smoothstep(-2.5,2.5+3.*nace,f);
  vec3 c=vec3(0.);
  if(m>0.) c+=deDia(p,h)*m;
  if(m<1.) c+=deNoche(p,h)*(1.-m);

  if(uSol.w>0.){
    // La explosión deja el papel encendido, y después rosado.
    float l=length(p-vec2(659.,360.)), t=smoothstep(.72,.9,uVuelta);
    c=mix(c,rgb(255.,249.,196.),m*uSol.w*(1.-t)*exp(-pow(l/mix(290.,210.,smoothstep(.69,.74,uVuelta)),4.)));
    c=mix(c,mix(rgb(255.,240.,172.),rgb(255.,255.,236.),smoothstep(.3,.7,fbm(vec3(p*.055,uVuelta*9.)))),m*uSol.w*.6*(1.-smoothstep(.69,.75,uVuelta)));
    c*=mix(vec3(1.),vec3(1.11,1.025,.97),m*uSol.w*smoothstep(.70,.80,uVuelta));
  }

  // Halo y superficie del sol.
  if(uSol.y>1.&&m>0.){
    vec2 q=(p-vec2(uSol.x,360.))/uSol.y; float l=length(q);
    if(l<1.75){
      float a=atan(q.y,q.x), px=1./(uSol.y*uEsc);
      float lengua=n3(vec3(cos(a)*3.6,sin(a)*3.6,uReloj*.55))*.6+n3(vec3(cos(a)*9.,sin(a)*9.,uReloj*.8))*.4;
      float fuera=max(l-1.,0.), halo=min(1.,exp(-fuera/(.012+.20*lengua*lengua))*1.0);
      vec3 ch=mix(rgb(255.,166.,74.),rgb(255.,232.,150.),smoothstep(0.,.8,uSol.z));
      ch=mix(ch,rgb(255.,196.,150.),smoothstep(.03,.12,fuera)*(1.-uSol.z));
      c=mix(c,ch,halo*m);
      if(uSol.z>.3) c=mix(c,rgb(255.,253.,232.),.75*smoothstep(.55,1.,uSol.z)*exp(-fuera/.16)*m);
      float dentro=(1.-smoothstep(1.-px-.7*(1.-smoothstep(.69,.735,uVuelta)),1.+px*.6+.03*smoothstep(.5,1.,uSol.z)+.5*(1.-smoothstep(.69,.735,uVuelta)),l))*m;
      dentro*=mix(.35,1.,smoothstep(.69,.725,uVuelta));
      if(dentro>0.) c=mix(c,superficieSol(q*min(1.,.9995/max(l,1e-3)),uSol.y,uSol.z),dentro);
    }
  }

  // Fuego en el borde entre el día y la noche.
  if(uFrente.z>0.&&uFrente.y>0.&&f>-90.&&f<700.){
    vec2 q=p-vec2(uFrente.x,360.); float a=atan(q.y,q.x), R=uFrente.y, esc=clamp(R/210.,.75,2.3)*(1.+.35*smoothstep(420.,540.,R)), u=f/esc;
    // De lejos el fuego es más macizo y el papel quemado, más desparejo.
    float gran=smoothstep(440.,530.,R)*step(1.3,uVuelta);
    float T=uOndas.w*.12, k=0., gr=clamp(R/95.,1.6,4.2);
    vec2 dir=vec2(cos(a),sin(a));
    // Tres lenguas que se cruzan, como una soga, y se cortan a lo largo.
    for(int i=0;i<3;i++){
      float fi=float(i), n=n3(vec3(dir*(gr*.9+fi*.4),T+fi*11.)), n2=n3(vec3(dir*gr*2.4,T*1.3+fi*5.));
      float fase=a*(4.+2.*fi)+fi*2.1+T*5.+n2*2., cen=5.+20.*(n-.42)+5.*sin(fase);
      float an=2.5+12.*smoothstep(.2,.85,n2*.75+.25*(.5+.5*cos(fase+fi*2.+1.)))*smoothstep(.25,.7,n);
      // Cada lengua se corta y vuelve a aparecer: el borde es una fila de llamas, no una cinta.
      float corte=smoothstep(.34,.72,n3(vec3(dir*(gr*1.9+fi*.7),fi*9.+T*.7)));
      corte=mix(corte,smoothstep(.28,.66,n),gran*.7);
      k+=exp(-pow((u-cen)/(an*(.3+.8*corte)),2.))*corte*(1.15+.1*gran);
    }
    k*=mix(1.,smoothstep(-16.,2.,u),gran);
    // Al entrar en pantalla, en la ida, la llama más gruesa viene arriba.
    k*=1.-.6*smoothstep(470.,540.,R)*sin(a)*step(1.3,uVuelta);
    vec3 fuego=vec3(0.);
    fuego+=rgb(255.,100.,20.)*1.7*(min(k,1.6)+.22*exp(-pow((u-3.)/8.,2.)));
    fuego+=rgb(255.,205.,100.)*1.35*pow(min(k,1.4),2.8);
    fuego+=rgb(200.,85.,36.)*.55*exp(-abs(u-2.)/15.);
    float luzF=uFrente.z*mix(.4,1.,smoothstep(.67,.76,uVuelta));
    vec3 noche=fuego+rgb(150.,62.,18.)*.34*exp(-max(u,0.)/42.);
    // Papel quemado: una franja marrón oscura del lado de la noche.
    c=mix(c,rgb(74.,40.,38.),.72*exp(-max(f,0.)/105.)*(1.-m)*luzF);
    c*=1.-.45*exp(-pow((u-17.)/11.,2.))*(1.-m)*luzF;
    // Sobre el papel la luz no se suma: tiñe.
    float t1=1.-exp(-1.6*(k+.12*exp(-pow((u+2.)/7.,2.))));
    vec3 dia=mix(c,mix(rgb(250.,150.,70.),rgb(255.,240.,165.),clamp(k,0.,1.)),t1);
    dia=mix(dia,rgb(236.,188.,158.),.55*(1.-.7*gran)*exp(-pow((u+5.)/9.,2.))*(1.-t1));
    dia=mix(dia,mix(rgb(252.,176.,96.),rgb(255.,228.,190.),smoothstep(.25,.75,fbm(vec3(p*.045,T)))),(1.-smoothstep(80.,170.,R))*(.35+.6*exp(-max(-f,0.)/20.))*(1.-t1));
    c=mix(c,mix(sumar(c,noche),dia,m),luzF);
  }

  // Entre la soga y el papel se ve el interior del casco, marrón, y no la noche.
  if(uAro.y>0.&&uVuelta<.9) c=mix(c,rgb(126.,68.,42.),.9*(1.-m)*smoothstep(.635,.655,uVuelta)*(1.-smoothstep(.695,.75,uVuelta))*(1.-smoothstep(.90,.96,length(p-vec2(659.,360.))/uAro.x)));

  // Aros de la explosión: uno trenzado casi de frente, y otro fino e inclinado que lo cruza.
  if(uAro.y>0.){
    vec2 q=p-vec2(659.,360.); float R=uAro.x, tarde=smoothstep(330.,560.,R), T=uVuelta;
    float a=atan(q.y,q.x), ancho=mix(.27,.12,tarde)*R, v=(R*(1.+.012*sin(a*3.+1.))-length(q))/ancho;
    vec3 x=trenza(v,a,T,17.)*mix(1.,.55,tarde);
    x+=rgb(246.,150.,78.)*.9*(1.-smoothstep(.632,.662,T))*smoothstep(-.02,.06,v)*(1.-smoothstep(1.1,1.6,v));
    const float in_=.30; vec2 w=mat2(cos(in_),-sin(in_),sin(in_),cos(in_))*q; w.y/=.27;
    float A=R*mix(1.12,1.235,smoothstep(150.,230.,R)), l=length(w), a2=atan(w.y,w.x), grueso=mix(.15,.09,tarde)*A;
    float v2=(A-l)/grueso, punta=pow(abs(cos(a2)),3.);
    vec3 y=trenza(v2,a2,T+3.,15.)*mix(.12,1.,punta);
    float linea=abs(l-A)*mix(.29,1.,punta); 
    y+=rgb(255.,222.,150.)*exp(-pow(linea/mix(3.4+R*.009,2.2+R*.003,tarde),2.))*1.0;
    y*=1.-.45*(1.-smoothstep(.63,.68,T));
    vec3 luz=(x*mix(1.,.16,m)*(1.-.85*smoothstep(.84,.93,uVuelta))+y*mix(1.,smoothstep(.695,.74,uVuelta),m))*uAro.y;
    luz+=rgb(255.,220.,150.)*.75*exp(-pow((length(q)-R*.985)/7.,2.))*smoothstep(.84,.93,uVuelta)*uAro.y;
    vec3 sumada=sumar(c,luz*1.15);
    float q1=1.-exp(-1.5*max(luz.r,max(luz.g,luz.b))*mix(1.,1.7,smoothstep(.82,.95,uVuelta)));
    vec3 tenida=mix(c,mix(mix(rgb(178.,96.,52.),rgb(255.,240.,190.),clamp(luz.g*1.5,0.,1.)),rgb(255.,246.,212.),smoothstep(.72,.82,uVuelta)),q1*.9);
    c=mix(sumada,tenida,m);
  }

  // Fogonazo.
  float cxd=uAgujero.y>0.?uAgujero.x:uSol.x;
  if(uVuelta<1.2&&uDestello>0.){
    float l=length((p-vec2(cxd,360.)));
    float n=uDestello, R=88.*n;
    float bola=smoothstep(.60,.625,uVuelta)*(1.-smoothstep(.635,.672,uVuelta));
    vec3 g=rgb(255.,206.,120.)*2.5*bola*exp(-pow(l/(uAro.x*.62),5.))+rgb(255.,176.,84.)*.62*bola*smoothstep(.94,1.02,l/uAro.x)*exp(-max(l-uAro.x*.95,0.)/46.)
      +(rgb(255.,196.,112.)*3.9*n*n*exp(-pow(l/(R*.56+20.),2.)*.95)+rgb(255.,186.,92.)*1.9*n*exp(-l/(R*.5+34.)))*smoothstep(.50,.555,uVuelta)+(rgb(255.,200.,112.)*6.*n*exp(-pow(length((p-vec2(cxd-42.,354.))*vec2(.5,1.25))/34.,2.))*smoothstep(.40,.5,uVuelta)
        +rgb(255.,180.,86.)*10.*n*exp(-pow((l-uAgujero.y*1.12-2.)/6.,2.))*smoothstep(.26,.39,uVuelta)
        +rgb(255.,176.,104.)*2.3*n*exp(-length((p-vec2(cxd-20.,360.))*vec2(.85,1.1))/108.)*smoothstep(.34,.5,uVuelta))*(1.-smoothstep(.54,.575,uVuelta))+rgb(255.,140.,80.)*.24*smoothstep(.53,.58,uVuelta)*min(n*1.5,1.)*exp(-l/420.);
    g*=mix(1.,.0,m*smoothstep(.66,.72,uVuelta))*(1.-.75*smoothstep(.62,.68,uVuelta));
    c=sumar(c,g);
    if(uVuelta>.62) c=sumar(c,rgb(255.,216.,120.)*mix(1.,2.4,smoothstep(.72,.78,uVuelta))*max(0.,n-.1)*exp(-pow(l/mix(92.,125.,smoothstep(.63,.68,uVuelta)),4.)));
  } else if(uDestello>0.){
    float l=length(p-vec2(uSol.y>1.?uSol.x:uAgujero.x,360.));
    c=mix(c,rgb(255.,253.,238.),m*uDestello*min(1.,1.2*exp(-pow(l/205.,2.)*1.1)));
    // El agujero recién nacido es apenas un aro dorado en medio de la luz.
    if(uAgujero.y>1.) c=mix(c,rgb(246.,216.,140.),.8*uDestello*exp(-pow((l-uAgujero.y)/1.8,2.)));
  }

  // El agujero va por delante de todo.
  if(uAgujero.y>3.){
    float tapa; vec2 q=p-vec2(uAgujero.x,360.); float b=length(q)/uAgujero.y;
    if(b<3.7){
      vec4 g=agujero(p,tapa);
      // La luz del fondo se tuerce cerca del borde: de día se ve como un aro gris.
      vec3 detras=c; c*=1.-.4*(1.-m)*uAgujero.z*(1.-smoothstep(1.02,1.5,b));
      float lente=m*smoothstep(26.,44.,uAgujero.y);
      c*=1.-lente*.42*(1.-smoothstep(1.04,1.24,b));
      c=mix(c,rgb(255.,250.,236.),.8*lente*exp(-pow((b-1.36)/.13,2.)));
      // Antes de la explosión el resplandor tapa el disco y solo queda el hueco del centro.
      if(uVuelta<.62) tapa*=mix(1.,1.-smoothstep(.85,1.1,b),smoothstep(.44,.53,uVuelta))*(1.-smoothstep(.53,.548,uVuelta));
      float cerca=(1.-smoothstep(.55,.575,uVuelta))*smoothstep(.46,.52,uVuelta);
      float velo=.9*smoothstep(.47,.52,uVuelta)*step(uVuelta,.62);
      c=mix(sumar(c*(1.-tapa),g.rgb*(1.25+.9*smoothstep(.12,.35,uVuelta)*step(uVuelta,.62))),detras,max(velo,1.-uAgujero.w));
      c=mix(c,rgb(172.,128.,72.),.75*velo*(1.-smoothstep(.525,.548,uVuelta))*exp(-pow(b/.7,4.)));
      // Justo antes de la explosión el aro y el disco se queman en una sola mancha crema, estirada hacia la derecha.
      if(uVuelta<.62) c=sumar(c,rgb(255.,206.,134.)*cerca*(2.2*exp(-pow((b-1.35)/.42,2.))+2.6*exp(-pow(length((q/uAgujero.y-vec2(1.7,.35))*vec2(.75,1.5)),2.))));
    }
  }
  c+=(h1(dot(gl_FragCoord.xy,vec2(.0713,.1137)))-.5)/255.;
  color=vec4(c,1.);
}`;

const PART_V = `${COMUN}
layout(location=0) in vec2 aEsq; layout(location=1) in vec4 aPos; layout(location=2) in vec4 aDato; layout(location=3) in vec4 aTono;
uniform vec2 uTam, uOrigen; uniform float uEsc;
out vec2 vR; out vec4 vTono; flat out vec4 vD; flat out vec2 vDir; flat out float vDia, vLuz;
void main(){
  vec2 cab=aPos.xy, cola=aPos.zw, s=cab-cola; float l=length(s); vec2 d=l>.05?s/l:vec2(1.,0.), n=vec2(-d.y,d.x);
  float r=max(aDato.x,.42/uEsc), dia=1.-smoothstep(-6.,6.,frente(cab)), M=r*3.+5.+abs(aDato.z);
  vec2 q=vec2(aEsq.x*(l*.5+M),aEsq.y*M), w=(cab+cola)*.5+d*q.x+n*q.y;
  vR=q; vD=vec4(l*.5,r,aDato.y,aDato.z); vTono=aTono; vDir=d; vLuz=step(1.5,aDato.w); vDia=dia;
  float ver=aDato.w<.5&&dia>.5?0.:1.; // el polvo es solo de la noche
  vec2 pix=(w-uOrigen)*uEsc/uTam*2.-1.; gl_Position=ver>.5?vec4(pix.x,-pix.y,0.,1.):vec4(3.,3.,0.,1.);
}`;
const PART_F = `#version 300 es
precision highp float;
uniform float uEsc;
in vec2 vR; in vec4 vTono; flat in vec4 vD; flat in vec2 vDir; flat in float vDia, vLuz; out vec4 color;
/* Trazo que se afina hacia la cola. */
float trazo(vec2 q,float l,float r,float fin){ float u=clamp((q.x+l)/max(2.*l,1e-3),0.,1.); float x=clamp(q.x,-l,l); return length(q-vec2(x,0.))-r*mix(1.,mix(fin,1.,u),smoothstep(1.,4.,l)); }
void main(){
  float l=vD.x,r=vD.y,luz=vD.z,px=.7/uEsc;
  // Las estelas largas se curvan: vD.w es cuánto se aparta el medio de la línea recta.
  vec2 vL=vR; if(vD.w!=0.) vL.y-=vD.w*(1.-min(1.,vR.x*vR.x/max(l*l,1.)));
  vec4 a=vec4(0.),b=vec4(0.);
  if(vDia>0.){
    // Grano con volumen: brillo arriba a la izquierda, canto oscuro y sombra propia.
    vec2 off=vec2(1.1,1.5)*(.35+.4*r)*(1.+min(l,8.)*.22); off=vec2(dot(off,vDir),dot(off,vec2(-vDir.y,vDir.x)));
    float blando=.8+r*.55+min(l*.12,1.6);
    float so=.36*(1.-smoothstep(-blando,blando,trazo(vL-off,l,r,.7)))*luz;
    float d=trazo(vL,l,r,.55), cu=(1.-smoothstep(-px,px,d))*luz;
    vec2 g=vec2(vDir.x*vL.x-vDir.y*vL.y,vDir.y*vL.x+vDir.x*vL.y)/r; if(l>r) g=vec2(-vDir.y,vDir.x)*vL.y/r;
    float lu=dot(g,vec2(-.6,-.8));
    vec3 t=vTono.rgb*(1.+.32*lu)+vec3(.42,.38,.28)*smoothstep(.15,.85,lu)*smoothstep(1.,2.4,r);
    t=mix(t,vTono.rgb*.62,smoothstep(.45,1.,length(g))*step(l,r)*smoothstep(-.2,.7,-lu));
    t=mix(t,vTono.rgb*1.04,smoothstep(1.,4.,l)*.75); so*=1.-.45*smoothstep(1.,5.,l);
    a=mix(vec4(t*cu,cu+so*(1.-cu)),vec4(vTono.rgb*cu,cu),vLuz);
  }
  if(vDia<1.){
    float d=trazo(vL,l,r*.85,.3), u=clamp((vL.x+l)/max(2.*l,1e-3),0.,1.);
    float fu=mix(1.,mix(.35,1.1,u),smoothstep(1.,5.,l));
    float bl=px*1.6+r*.45, n=(1.-smoothstep(-bl,bl,d))*fu, halo=exp(-max(d,0.)/(r*.8+.4))*.30*fu*(1.-smoothstep(r*2.,r*3.+4.5,d));
    b=vec4(vTono.rgb*(n+halo)*luz,0.);
  }
  color=mix(b,a,vDia);
}`;

let lienzo = document.querySelector('#escena');
let gl = null, prog = null, bufInst = null, vaoF = null, vaoP = null;
let datos = new Float32Array(0), cantidad = 0;
let esc = 1, densidad = 1, calidad = 2, forma = { left: 0, top: 0, width: 0, height: 0 };

function programa(v, f) {
  const p = gl.createProgram();
  for (const [tipo, texto] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, texto); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    if (gl.isContextLost()) return null;
    throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
  }
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
  return { p, u };
}

function iniciarDibujo() {
  gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return false;
  const fondo = programa(FONDO_V, FONDO_F), part = programa(PART_V, PART_F);
  if (!fondo || !part) return false;
  prog = { fondo, part };
  const tri = gl.createBuffer(); bufInst = gl.createBuffer();
  vaoF = gl.createVertexArray(); gl.bindVertexArray(vaoF);
  gl.bindBuffer(gl.ARRAY_BUFFER, tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const l = gl.getAttribLocation(fondo.p, 'aPos'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  vaoP = gl.createVertexArray(); gl.bindVertexArray(vaoP);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufInst);
  for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(1 + i); gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 48, 16 * i); gl.vertexAttribDivisor(1 + i, 1); }
  gl.bindVertexArray(null);
  return true;
}

/** Cambia la resolución del dibujo sin tocar nada más. */
function medirLienzo() {
  densidad = Math.min(devicePixelRatio || 1, calidad);
  lienzo.width = Math.max(1, Math.round(innerWidth * densidad)); lienzo.height = Math.max(1, Math.round(innerHeight * densidad));
}
function medir() {
  const w = innerWidth, h = innerHeight;
  esc = Math.min(h / 720, w / 760);
  medirLienzo();
  vista = { x0: 480 - w / 2 / esc, y0: 360 - h / 2 / esc, x1: 480 + w / 2 / esc, y1: 360 + h / 2 / esc };
  alcance = Math.max(...[[vista.x0, vista.y0], [vista.x1, vista.y0]].map(([x, y]) => Math.hypot(x - DIA_X, y - 360))) + 110;
  forma = { left: (163 - vista.x0) * esc, top: (220 - vista.y0) * esc, width: 634 * esc, height: 280 * esc };
  for (const k in forma) boton.style[k] = `${forma[k]}px`;
  boton.style.borderRadius = `${forma.height / 2}px`;
  crearParticulas();
  // Si cambia el tamaño con la perilla en la mano, se vuelve a filmar con el tamaño nuevo.
  if (e.mano) refilmar();
}

function poner(x, y, xa, ya, tam, luz, r, g, b, esGrano, comba = 0) {
  if (luz <= .004) return;
  const m = 60;
  if ((x < vista.x0 - m && xa < vista.x0 - m) || (x > vista.x1 + m && xa > vista.x1 + m) || (y < vista.y0 - m && ya < vista.y0 - m) || (y > vista.y1 + m && ya > vista.y1 + m)) return;
  datos.set([x, y, xa, ya, tam, luz, comba, esGrano, r, g, b, 1], cantidad * 12);
  cantidad++;
}

/** Una mota del remolino de la ida: estela curva y dorada, como las de la vuelta. */
function estelaDorada(p, v, luz) {
  const { modo, t } = e, vel = Math.hypot(p.vx, p.vy) + 1, arranque = 1 - rampa(1.15, 1.4, e.tIda);
  // Mientras todavía caen lento, un mínimo de largo y un poco más de luz para que el remolino ya se vea lleno.
  const ex = Math.min(.034, 80 / vel, Math.max((.013 + .009 * p.vida0) * (p.oro ? 1.15 : 1), mezcla(18, 26 + 16 * p.vida0, arranque) / vel));
  const atras = (h) => { const r = p.r + p.caida * h, f = p.fi - p.giro / Math.max(p.r, 40) * h * .92, cx = v.x - (equis(modo, t) - equis(modo, t - h)); return [cx + r * Math.cos(f), 360 + r * Math.sin(f)]; };
  const [xa, ya] = atras(ex), [xm, ym] = atras(ex / 2), dx = p.x - xa, dy = p.y - ya, l = Math.hypot(dx, dy) + .01;
  // El agujero va rápido: ninguna estela puede pasarle por delante.
  const cerca = Math.min(p.r, Math.hypot(xm - v.x, ym - 360), Math.hypot(xa - v.x, ya - 360)), libre = rampa(v.r * 1.05, v.r * 1.3, cerca);
  if (libre <= 0) return;
  // Donde el agujero le gana de mano a la mota, la estela se doblaría como un gancho: se limita la curva.
  const comba = limitar((-(xm - (p.x + xa) / 2) * dy + (ym - (p.y + ya) / 2) * dx) / l, -.12 * l, .12 * l);
  const base = .9 * (.4 + .75 * Math.exp(-((p.r / 330) ** 2))) * (.8 + .25 * Math.cos(p.fi + 2.5) * p.tibio);
  const k = p.oro ? p.luz * 1.68 : Math.max(p.luz, .16 + .42 * p.vida0) * 1.28 * (.45 + .8 * p.vida0);
  poner(p.x, p.y, xa, ya, p.tam * (p.oro ? 1.1 : .55 + .3 * p.tibio), luz * libre * base * k * (1 + .5 * arranque), 1, p.oro ? .72 : .85 - .14 * p.tibio, p.oro ? .36 : .58 - .22 * p.tibio, 0, comba * .5);
}

function juntarParticulas(v) {
  // El polvo cuenta doble: mientras el remolino se enciende, cada mota lleva dos trazos.
  const total = granos.length + polvo.length * 2 + estallido.length + puas.length;
  if (datos.length < total * 12) datos = new Float32Array(total * 12);
  cantidad = 0;
  const { modo, t } = e, vuelta = modo === 'vuelta';
  // Polvo de la noche.
  const hayPolvo = modo === 'noche' || (modo === 'ida' && t > .32) || (vuelta && t < .605);
  if (hayPolvo) {
    const sale = salidaPolvo(), exp = vuelta ? mezcla(.016, .033, rampa(.08, .5, t)) : mezcla(.023, .0105, modo === 'ida' ? 1 - .3 * rampa(.72, .86, t) * (1 - rampa(1.0, 1.4, t)) - .6 * rampa(1.0, 1.25, t) : .4);
    const apuro = vuelta ? rampa(.04, .24, t) : 0, borde = vuelta ? 1 - rampa(.535, .575, t) : 1, rem = remolino();
    for (const p of polvo) {
      if (!p.viva || p.vida <= 0) continue;
      if (vuelta && p.r < v.r * 1.3) continue;
      const cerca = vuelta ? mezcla(rampa(60, 330, p.r), 1, rampa(.12, .32, t)) : Math.max(rampa(60, 330, p.r), .7 * rampa(1, 1.2, e.tIda));
      const nace = Math.min(1, p.vida);
      if (rem > 0) estelaDorada(p, v, rem * nace);
      if (rem >= 1) continue;
      const k = (1 - rem) * p.luz * (vuelta ? 1 + .1 * Math.exp(-(((t - .08) / .07) ** 2)) : 1) * nace * sale * borde * (.12 + .78 * cerca) * mezcla(1, (.4 + .75 * Math.exp(-((p.r / 330) ** 2))) * (.8 + .25 * Math.cos(p.fi + 2.5) * p.tibio), apuro) * mezcla(1, p.oro ? 1.2 : mezcla(1.6, 2.1, rampa(.42, .5, t)), apuro);
      const [r, g, b] = p.oro ? [1, .72, .36] : [mezcla(.78, 1, apuro), mezcla(.68, .85 - .14 * p.tibio, apuro), mezcla(.58, .58 - .22 * p.tibio, apuro)];
      // En reposo cada mota apunta un poco para su lado, y las doradas son manchas redondas.
      const largo0 = exp * (p.oro ? mezcla(.25, 1, apuro) : (.6 + .7 * p.vida0) * (vuelta ? 1 - .42 * Math.exp(-(((t - .08) / .07) ** 2)) - .45 * rampa(.44, .52, t) : 1)), giro = (p.vida0 - .5) * mezcla(1.5, .5, vuelta ? rampa(0, .06, t) : 0) * (1 - apuro), cg = Math.cos(giro), sg = Math.sin(giro);
      // Cerca del agujero también son rayas, no puntos.
      const minimo = apuro * (p.oro ? 20 : 14 + 30 * p.vida0), largo = Math.max(largo0, minimo / (Math.hypot(p.vx, p.vy) + 1));
      if (vuelta && t > .05) {
        // Estela de verdad: por dónde pasó la mota, contando que el agujero también se movía.
        const ex = Math.max((.013 + .009 * p.vida0) * (p.oro ? 1.15 : 1), mezcla(6, 16, rampa(.07, .24, t)) / (Math.hypot(p.vx, p.vy) + 1));
        const atras = (h) => { const r = p.r + p.caida * h, f = p.fi - p.giro / Math.max(p.r, 40) * h * .92, cx = v.x - (equis('vuelta', t) - equis('vuelta', t - h)); return [cx + r * Math.cos(f), 360 + r * Math.sin(f)]; };
        const [xa, ya] = atras(ex), [xm, ym] = atras(ex / 2), dx = p.x - xa, dy = p.y - ya, l = Math.hypot(dx, dy) + .01;
        const comba = (-(xm - (p.x + xa) / 2) * dy + (ym - (p.y + ya) / 2) * dx) / l;
        // En reposo muchas motas casi no se ven; al caer se encienden todas.
        const enciende = p.oro ? 1 : mezcla(1, Math.max(p.luz, .16 + .42 * p.vida0) / p.luz, rampa(.08, .3, t));
        poner(p.x, p.y, xa, ya, p.tam * mezcla(1, p.oro ? mezcla(.8, 1.1, rampa(.12, .28, t)) - .3 * rampa(.42, .5, t) : .55 + .3 * p.tibio, apuro), k * enciende * (p.oro ? mezcla(.7, 1.4, rampa(.1, .28, t)) : .8 * (.45 + .8 * p.vida0)), r, g, b, 0, comba * .5);
        continue;
      }
      const px = p.x;
      poner(px, p.y, px - (p.vx * cg - p.vy * sg) * largo, p.y - (p.vx * sg + p.vy * cg) * largo, p.tam * mezcla(1, p.oro ? mezcla(1.25, .75, rampa(.44, .5, t)) : .42 + .4 * p.tibio, apuro), k * mezcla(1, p.oro ? 1 : .35 + .9 * p.vida0, apuro), r, g, b, 0);
    }
  }
  // Granitos.
  if (granosModo !== 'ausentes') {
    const ti = granosModo === 'cayendo' ? e.tIda : 0, claro = rampa(.78, 1.15, ti);
    for (const g of granos) {
      if (!g.vivo) continue;
      const vaiven = e.mano ? .006 * Math.sin(e.reloj * 2.3 + g.s * 40) : 0;
      let x = g.x + g.vx * vaiven, y = g.y + g.vy * vaiven, xa = x, ya = y, luz = 1, tam = g.tam, oro = 0;
      if (granosModo === 'cayendo') {
        // Ninguna estela queda más corta que un trazo, aunque la chispa vaya lenta.
        const ex = Math.max(mezcla(.018, .024, rampa(.78, .88, ti)), rampa(.88, 1.0, ti) * 26 / (Math.hypot(g.vx, g.vy) + 1)); xa = x - g.vx * ex; ya = y - g.vy * ex;
        oro = rampa(0, 250, Math.hypot(g.vx, g.vy));
        tam *= mezcla(1, mezcla(.8, .3 + .72 / tam, claro), oro);
        // De noche la mitad casi no se ve: solo brillan las que van a llegar al agujero.
        // Las que todavía no se soltaron se apagan cuando el fuego les pasa por encima.
        if (modo === 'ida' && v.frenteR > 0 && Math.hypot(x - v.x, y - 360) > v.frenteR) luz = mezcla(.2, 1, oro);
        const afuera = modo === 'ida' && v.frenteR > 0 ? rampa(.85, 1, Math.hypot(x - v.x, y - 360) / v.frenteR) : 1;
        luz *= mezcla(1, .9, claro) * mezcla(1, g.pronto < .55 ? 1 - .58 * afuera : 1, rampa(.5, .62, ti) * (1 - rampa(.95, 1.1, ti)));
        const r = Math.hypot(x - v.x, y - 360); if (t > .6 && t < .8) luz *= rampa(10, 50, r); if (t <= .6 && v.solR > 0) luz *= rampa(v.solR * .9, v.solR * 1.05, r);
      } else if (granosModo === 'volviendo') {
        const tv = modo === 'vuelta' ? t : e.tVuelta;
        [x, y] = regreso(g, tv); [xa, ya] = regreso(g, tv - mezcla(.022, .034, rampa(.85, 1.1, tv)));
        oro = rampa(0, 1.6, Math.hypot(x - xa, y - ya)); tam *= mezcla(1, .95, oro);
        luz = rampa(.69, .77, tv) * mezcla(1, .85, oro) * (vuelta ? rampa(v.solR * .95, v.solR * 1.15, Math.hypot(x - DIA_X, y - 360)) : 1);
      }
      // Se funden de a una en el remolino dorado del polvo.
      if (granosModo === 'cayendo') luz *= 1 - rampa(.78 + .16 * g.pronto, .92 + .16 * g.pronto, ti);
      // De dorado a cobre. En vuelo se ponen más amarillos; al caer al agujero, casi blancos.
      const cobre = g.tono < .3 ? 1 : 0, caliente = granosModo === 'volviendo' ? oro * .8 * (1 - rampa(1.0, 1.7, t)) : oro * (.35 + .5 * rampa(.6, .72, ti));
      let r = mezcla(.87, .76, cobre), gg = mezcla(.63, .46, cobre), b = mezcla(.28, .30, cobre);
      r = mezcla(r, .97, caliente); gg = mezcla(gg, .83, caliente); b = mezcla(b, .44, caliente);
      // Recién salidos de la explosión son casi luz.
      if (vuelta && granosModo === 'volviendo') { const q = (1 - rampa(.8, 1.05, t)) * (g.pronto2 ? 1 : .45); r = mezcla(r, 1, q); gg = mezcla(gg, .95, q); b = mezcla(b, .66, q); }
      if (claro > 0) { r = mezcla(r, 1, claro); gg = mezcla(gg, .96, claro); b = mezcla(b, .80, claro); }
      poner(x, y, xa, ya, tam, luz, r, gg, b, vuelta && granosModo === 'volviendo' && t < .86 ? 2 : 1);
    }
  }
  // Púas: rayos que asoman por el borde de la bola mientras se abre.
  if (vuelta && t > .635 && t < .79 && v.frenteR > 0) {
    const f = contorno('vuelta', t), sale = 1 - rampa(.72, .79, t);
    for (const p of puas) {
      let k = 1;
      for (let i = 0; i < 6; i++) k += f[2 * i] * Math.cos((i + 1) * p.fi) + f[2 * i + 1] * Math.sin((i + 1) * p.fi);
      const r = v.frenteR * k * p.lejos, largo = p.largo * Math.min(1, v.frenteR / 170), c = Math.cos(p.fi), s = Math.sin(p.fi), gi = p.torcido * largo;
      poner(DIA_X + (r + largo * .6) * c, 360 + (r + largo * .6) * s, DIA_X + (r - largo * .4) * c - s * gi, 360 + (r - largo * .4) * s + c * gi, p.tam, sale * p.luz, 1, .95, .74, 2);
    }
  }
  // Chispas de la explosión: rectas, blancas y cortas.
  if (e.tVuelta > .6 && e.tVuelta < 1 && vuelta) {
    for (const s of estallido) {
      const u = (t - s.nace) / s.vida; if (u <= 0 || u >= 1) continue;
      const en = (k) => { const q = 1 - (1 - limitar(k)) ** 2.4, r = 18 + 70 * s.r0 + s.alcance * q * mezcla(.76, .95, rampa(.7, .8, t)), f = s.fi - .16 * (1 - q); return [DIA_X + r * Math.cos(f), 360 + r * Math.sin(f)]; };
      const [x, y] = en(u), [xa, ya] = en(Math.max(0, u - mezcla(.017, .03, rampa(.7, .78, t)) / s.vida));
      const lejos = t > .72 ? rampa(v.solR * .95, v.solR * 1.12, Math.hypot(xa - DIA_X, ya - 360)) : 1;
      // Adentro de la bola apenas se notan; afuera son rayos blancos.
      const adentro = v.frenteR > 0 && t < .72 ? 1 - rampa(.8, 1.02, Math.hypot(x - DIA_X, y - 360) / v.frenteR) : 0;
      poner(x, y, xa, ya, s.tam * mezcla(1, 1.55, rampa(.7, .78, t)), lejos * mezcla(1, .16, adentro) * (1 - rampa(.55, 1, u)), 1, mezcla(.96, .88, u), mezcla(.78, .52, u), 2);
    }
  }
}

function dibujar() {
  if (!gl || gl.isContextLost()) return;
  const v = valores();
  juntarParticulas(v);
  const w = lienzo.width, h = lienzo.height, k = esc * densidad;
  gl.viewport(0, 0, w, h);
  const ida = e.modo === 'ida', ts = e.t;
  const forma = contorno(ida ? 'ida' : 'vuelta', ts);
  const ondas = [0, 0, .012, ida ? -(ts - .733) * 20 : (ts - .783) * 14];
  const comunes = ({ p, u }) => {
    gl.useProgram(p);
    gl.uniform4f(u.uFrente, v.x, v.frenteR, v.frenteLuz, v.dia); gl.uniform4f(u.uOndas, ...ondas); gl.uniform1f(u.uReloj, e.reloj % 3600); gl.uniform1fv(u.uForma, forma);
    gl.uniform2f(u.uTam, w, h); gl.uniform2f(u.uOrigen, vista.x0, vista.y0); gl.uniform1f(u.uEsc, k);
  };
  const { fondo, part } = prog, u = fondo.u;
  gl.disable(gl.BLEND); comunes(fondo);
  gl.uniform4f(u.uSol, v.solX, v.solR, v.calor, v.brillo); gl.uniform4f(u.uAgujero, v.x, v.r, v.disco, v.cuerpo);
  gl.uniform1f(u.uDestello, v.destello); gl.uniform1f(u.uVuelta, e.tVuelta);
  const tv = e.tVuelta;
  gl.uniform2f(u.uAro, C.vuelta.aroR(tv), tv > .605 && tv < 1.6 ? C.vuelta.aroLuz(tv) : 0);
  gl.bindVertexArray(vaoF); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  if (cantidad) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); comunes(part);
    gl.bindVertexArray(vaoP); gl.bindBuffer(gl.ARRAY_BUFFER, bufInst);
    gl.bufferData(gl.ARRAY_BUFFER, datos.subarray(0, cantidad * 12), gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cantidad);
  }
}

// ───────────────────────── 6. Sonido ─────────────────────────

/*
 * Todo sintetizado con Web Audio. Arranca apagado: se prende con la tecla M o con ?sound=1.
 * Cada cambio se programa entero de una vez, y se corta si el cambio siguiente llega antes.
 */
const sonido = (() => {
  let ctx = null, salida = null, ruido = null, noche = null, escena = null, prendido = false;

  function crear(contexto) {
    ctx = contexto;
    const limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -6; limite.ratio.value = 12; limite.attack.value = .002; limite.release.value = .12;
    salida = ctx.createGain(); salida.gain.value = 0;
    salida.connect(limite).connect(ctx.destination);
    // Ruido en dos canales distintos: es lo que abre el sonido hacia los costados.
    ruido = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ruido.getChannelData(c), a = azar(900 + c); for (let i = 0; i < d.length; i++) d[i] = a() * 2 - 1; }
    noche = zumbido();
  }

  /** Las notas de un cambio están escritas en los tiempos de la referencia; esto las aprieta al ritmo de la página. */
  const K = 1 / RITMO;
  let compas = 1;
  const db = (v) => 10 ** (v / 20);
  /** Volumen por puntos [tiempo, decibeles], con subidas y bajadas parejas al oído. */
  function volumen(param, t0, puntos) {
    param.setValueAtTime(0, Math.max(0, t0));
    let primero = true;
    for (const [t, v] of puntos) {
      const cuando = Math.max(t0 + t * compas, ctx.currentTime);
      if (primero) param.setValueAtTime(db(v), cuando); else param.exponentialRampToValueAtTime(db(v), cuando);
      primero = false;
    }
  }
  function tono(destino, t0, dura, frecuencias, puntos, tipo = 'sine') {
    // Al soltar un arrastre, lo que ya pasó queda antes de ahora.
    if (t0 + dura * compas <= ctx.currentTime) return null;
    const ya = (t) => Math.max(0, t0 + t * compas);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo;
    frecuencias.forEach(([t, f], i) => (i ? o.frequency.exponentialRampToValueAtTime(f, ya(t)) : o.frequency.setValueAtTime(f, ya(t))));
    volumen(g.gain, t0, puntos);
    o.connect(g).connect(destino); o.start(ya(0)); o.stop(t0 + dura * compas);
    return o;
  }
  function soplo(destino, t0, dura, frecuencias, q, puntos, tipo = 'bandpass') {
    if (t0 + dura * compas <= ctx.currentTime) return;
    const ya = (t) => Math.max(0, t0 + t * compas);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruido; s.loop = true; f.type = tipo; f.Q.value = q;
    frecuencias.forEach(([t, v], i) => (i ? f.frequency.exponentialRampToValueAtTime(v, ya(t)) : f.frequency.setValueAtTime(v, ya(t))));
    volumen(g.gain, t0, puntos);
    s.connect(f).connect(g).connect(destino); s.start(ya(0), (ya(0) * 1.7) % 3); s.stop(t0 + dura * compas);
  }

  /** Noche: cuatro notas graves que respiran cada una a su ritmo, y un soplo que va y viene. */
  function zumbido() {
    const total = ctx.createGain(); total.gain.value = 0; total.connect(salida);
    [[43.65, -18, .11], [65.4, -23, .17], [98, -29, .23], [130.8, -34, .13]].forEach(([f, v, lento]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o.frequency.value = f; g.gain.value = db(v); l.frequency.value = lento; lg.gain.value = db(v) * .35;
      l.connect(lg).connect(g.gain); o.connect(g).connect(total); o.start(); l.start();
    });
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = .9;
    g.gain.value = db(-32); l.frequency.value = 1 / 1.35; lg.gain.value = db(-32.5);
    const sube = ctx.createGain(); sube.gain.value = 230;
    l.connect(lg).connect(g.gain); l.connect(sube).connect(f.frequency); s.connect(f).connect(g).connect(total); s.start(); l.start();
    return total;
  }

  function nuevaEscena() {
    const t = ctx.currentTime;
    if (escena) { escena.gain.cancelScheduledValues(t); escena.gain.setTargetAtTime(0, t, .05); const vieja = escena; setTimeout(() => vieja.disconnect(), 700); }
    escena = ctx.createGain(); escena.connect(salida);
  }

  function golpe(fuerte) {
    if (!sonando()) return;
    const t = ctx.currentTime + .002, v = fuerte ? 0 : -5;
    soplo(salida, t, .05, [[0, 4600]], .6, [[0, -60], [.0015, -17 + v], [.022, -52]]);
    tono(salida, t, .08, [[0, 210], [.05, 170]], [[0, -60], [.003, -23 + v], [.06, -58]]);
  }

  function ida(t0) {
    noche.gain.cancelScheduledValues(ctx.currentTime);
    noche.gain.setTargetAtTime(1, Math.max(ctx.currentTime, t0 + .75 * K), .25 * K);
    // La estrella cae: el tono baja mientras el volumen sube.
    tono(escena, t0, 1.5, [[0, 420], [.13, 400], [.65, 100], [1.25, 45]], [[0, -70], [.1, -30], [.3, -21], [.5, -15], [.68, -13], [.8, -17], [1.25, -35], [1.45, -75]]);
    soplo(escena, t0, 2, [[0, 5000], [.3, 2600], [.6, 1000], [.9, 330], [1.9, 200]], .8, [[0, -75], [.12, -48], [.4, -30], [.69, -20], [.95, -25], [1.25, -44], [1.9, -72]]);
    // Nace el agujero.
    tono(escena, t0 + .69 * K, 1.1, [[0, 105], [.12, 80], [.6, 52]], [[0, -50], [.018, -7], [.12, -10], [.45, -23], [1.05, -70]]);
    soplo(escena, t0 + .69 * K, .5, [[0, 900], [.4, 180]], .5, [[0, -50], [.012, -20], [.1, -28], [.45, -65]], 'lowpass');
  }

  function vuelta(t0) {
    noche.gain.cancelScheduledValues(ctx.currentTime);
    noche.gain.setTargetAtTime(0, Math.max(ctx.currentTime, t0 + .1 * K), .16 * K);
    // El zumbido se estira hacia el agudo, cada vez más rápido.
    [[43.65, 105, -19], [65.4, 175, -23], [98, 350, -28], [130.8, 700, -31]].forEach(([a, b, v]) =>
      tono(escena, t0 + .08 * K, .56, [[0, a], [.25, a * (b / a) ** .22], [.5, b]], [[0, v - 3], [.3, v], [.48, v + 5], [.53, -70]]));
    soplo(escena, t0 + .08 * K, .56, [[0, 1800], [.3, 3200], [.5, 5200]], .7, [[0, -60], [.3, -35], [.49, -20], [.53, -60]]);
    // Explosión.
    const x = t0 + .58 * K;
    soplo(escena, x, 1.6, [[0, 9000], [.15, 3600], [.6, 900], [1.4, 300]], .3, [[0, -40], [.01, -6], [.08, -9], [.35, -20], [.8, -36], [1.5, -75]], 'lowpass');
    tono(escena, x, 1.1, [[0, 145], [.12, 90], [.42, 43]], [[0, -40], [.01, -5], [.15, -7], [.5, -18], [1.05, -60]]);
    // Queda un acorde, seis campanas y un polvo de notas agudas.
    [130.8, 196, 261.6, 329.6].forEach((f, i) => tono(escena, x + .08 * i * K, 3.2, [[0, f]], [[0, -70], [.25, -30 - i], [1.4, -31 - i], [2.4, -45], [3.1, -78]]));
    [523.25, 659.3, 784, 987.8, 1174.7, 1568].forEach((f, i) => {
      tono(escena, x + (.12 + .073 * i) * K, 2.2, [[0, f]], [[0, -65], [.006, -30], [2.1, -66]]);
      tono(escena, x + (.12 + .073 * i) * K, .5, [[0, f * 2.76]], [[0, -70], [.004, -43], [.45, -75]]);
    });
    const a = azar(31);
    for (let i = 0; i < 12; i++) tono(escena, x + (.7 + 1.3 * a()) * K, .3, [[0, 3000 + 2000 * a()]], [[0, -75], [.004, -45 - 5 * a()], [.26, -78]]);
  }

  /** Toca la ida o la vuelta apretadas al ritmo de la página. */
  const tocar = (modo, t0) => { compas = K; (modo === 'ida' ? ida : vuelta)(t0); compas = 1; };

  const sonando = () => prendido && ctx && ctx.state === 'running';
  function cambio(modo, desde) {
    if (!sonando()) { if (noche) { noche.gain.cancelScheduledValues(0); noche.gain.value = modo === 'ida' ? 1 : 0; } return; }
    nuevaEscena();
    // El destello y el trueno caen con la imagen aunque el botón se haya soltado tarde o temprano.
    const t0 = ctx.currentTime - desde * K + .005;
    tocar(modo, t0);
  }

  /** Al agarrar la perilla en plena animación se corta lo que estaba sonando. */
  function callar() { if (escena && ctx) escena.gain.setTargetAtTime(0, ctx.currentTime, .05); }
  /** Mientras se arrastra, el zumbido de la noche acompaña la posición. */
  function mano(cuanto) {
    if (!noche) return;
    noche.gain.cancelScheduledValues(ctx.currentTime);
    if (sonando()) noche.gain.setTargetAtTime(cuanto, ctx.currentTime, .05); else noche.gain.value = cuanto;
  }

  const visible = () => prendido && !document.hidden;
  function ajustar() {
    if (!ctx) return;
    if (visible()) ctx.resume().catch(() => {});
    salida.gain.cancelScheduledValues(ctx.currentTime);
    salida.gain.setTargetAtTime(visible() ? 1 : 0, ctx.currentTime, .03);
    if (!visible()) setTimeout(() => { if (!visible()) ctx.suspend().catch(() => {}); }, 250);
  }
  function alternar(valor = !prendido) {
    prendido = valor;
    if (prendido && !ctx && window.AudioContext) {
      crear(new AudioContext());
      noche.gain.value = e.modo === 'noche' || e.modo === 'ida' ? 1 : 0;
    }
    ajustar();
  }
  document.addEventListener('visibilitychange', ajustar);

  /** Para revisar: dibuja el audio de un cambio sin parlantes. */
  async function grabar(modo, dura) {
    const guardado = [ctx, salida, noche, escena, ruido, prendido];
    const fuera = new OfflineAudioContext(2, 48000 * dura, 48000);
    crear(fuera); salida.gain.value = 1; prendido = true; escena = fuera.createGain(); escena.connect(salida);
    noche.gain.setValueAtTime(modo === 'ida' ? 0 : 1, 0);
    tocar(modo, .1);
    const b = await fuera.startRendering();
    [ctx, salida, noche, escena, ruido, prendido] = guardado;
    return [Array.from(b.getChannelData(0)), Array.from(b.getChannelData(1))];
  }
  return { cambio, mano, callar, golpe, alternar, grabar, get prendido() { return prendido; } };
})();

// ───────────────────────── 7. Interacción y reloj ─────────────────────────

const boton = document.querySelector('#interruptor');
const consulta = new URLSearchParams(location.search);
const PRUEBA = consulta.get('test') === '1';

function elegir(oscuro) {
  e.oscuro = oscuro;
  boton.setAttribute('aria-checked', String(oscuro));
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
}

/** Deja la escena quieta en un instante exacto. */
function congelar(modo, t = 0) {
  Object.assign(e, { modo: modo === 'ida' || modo === 'dia' ? 'dia' : 'noche', t: 0, apretando: false, reloj: 4, tVuelta: 99, tIda: 99, dx: 0, dr: 0, dsol: 0, dcalor: 0, corr: 0, mano: '' });
  const deDia = e.modo === 'dia';
  granosModo = deDia ? 'quietos' : 'ausentes';
  elegir(!deDia); crearParticulas(true);
  for (let i = 0; i < 120; i++) paso();
  if (modo === 'ida' || modo === 'vuelta') { elegir(deDia); paso(); const n = Math.round(t / PASO); for (let i = 0; i < n; i++) paso(); }
  dibujar();
}

/** Deja la escena quieta con la perilla en un punto del arrastre, de 0 a 1. */
function arrastrar(modo, p) {
  congelar(modo === 'ida' ? 'dia' : 'noche');
  agarrar(0); e.t = instante(modo, p); marcarRelojes();
  proyectar(pelicula, e.t); dibujar();
}

/** Si algo del dibujo falla, el interruptor sigue andando con formas simples. */
function arrancarDibujo() {
  let anda = false;
  try { anda = iniciarDibujo(); } catch (error) { console.error(error); }
  document.documentElement.dataset.motor = anda ? 'webgl' : 'ninguno';
  if (!anda) gl = null;
}
let intentos = 0;
function cuidarLienzo() {
  lienzo.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    // La placa de video se reinició. Con un lienzo nuevo se vuelve a empezar sin perder el estado.
    if (++intentos > 5) { gl = null; document.documentElement.dataset.motor = 'ninguno'; return; }
    setTimeout(() => {
      const nuevo = lienzo.cloneNode(); lienzo.replaceWith(nuevo); lienzo = nuevo;
      arrancarDibujo(); cuidarLienzo(); medir(); if (quieto()) dibujar();
    }, 300);
  });
}

// Animación reducida: si el sistema la pide aparece un botón, y la elección se recuerda.
const pideMenos = matchMedia('(prefers-reduced-motion: reduce)');
const botonMovimiento = document.querySelector('#movimiento');
const CLAVE = 'agujero-negro:movimiento';
let reducido = false;
const quieto = () => reducido || congelado;
let congelado = false;
try { reducido = pideMenos.matches && localStorage.getItem(CLAVE) === 'reducido'; } catch { /* sin memoria: arranca animado */ }
function mostrarMovimiento() {
  if (!pideMenos.matches) reducido = false;
  botonMovimiento.hidden = !pideMenos.matches;
  botonMovimiento.textContent = reducido ? 'Ver animación' : 'Reducir movimiento';
}
/** Lleva la escena directo al estado elegido, sin recorrido. */
function saltar() {
  Object.assign(e, { modo: e.oscuro ? 'noche' : 'dia', t: 0, tVuelta: 99, tIda: 99, dx: 0, dr: 0, dsol: 0, dcalor: 0, dbrillo: 0, dpolvo: 1, dorado: 0, corr: 0, mano: '' });
  granosModo = e.oscuro ? 'ausentes' : 'quietos';
  for (const p of polvo) p.viva = false;
  crearParticulas(); paso(); dibujar();
}
let fundido = 0;
function fundir() {
  clearTimeout(fundido);
  lienzo.style.transition = 'opacity .35s'; lienzo.style.opacity = 0;
  fundido = setTimeout(() => { saltar(); lienzo.style.opacity = 1; }, 350);
}
botonMovimiento.addEventListener('click', () => {
  reducido = !reducido;
  try { localStorage.setItem(CLAVE, reducido ? 'reducido' : 'completo'); } catch { /* no se recuerda */ }
  clearTimeout(fundido); lienzo.style.opacity = 1; saltar(); mostrarMovimiento();
});
pideMenos.addEventListener('change', mostrarMovimiento);

// Un clic elige el destino en el acto, aunque la animación anterior no haya terminado.
boton.addEventListener('click', () => {
  // El clic que manda el navegador al terminar un arrastre no cuenta. Tampoco uno con la perilla en la mano.
  if (comerClic || e.mano === 'agarrada') { comerClic = false; return; }
  elegir(!e.oscuro); e.apretando = false;
  if (e.mano === 'soltada') completar();
  if (reducido) { sonido.cambio(e.oscuro ? 'ida' : 'vuelta', 0); fundir(); }
});
const apretar = () => { e.apretando = true; sonido.golpe(true); };
const soltar = () => { if (e.apretando) sonido.golpe(false); e.apretando = false; };
boton.addEventListener('pointerdown', (ev) => { if (ev.button === 0 && ev.isPrimary) apretar(); });
for (const nombre of ['pointerup', 'pointercancel', 'blur']) addEventListener(nombre, soltar);
boton.addEventListener('keydown', (ev) => {
  if (ev.key !== ' ' && ev.key !== 'Enter') return;
  // Tecla mantenida: vale una sola vez.
  if (ev.repeat) ev.preventDefault(); else apretar();
});
boton.addEventListener('keyup', soltar);

// Arrastre: a partir de 4 píxeles deja de ser un clic y la perilla sigue al dedo.
let gesto = null, comerClic = false;
const dedoX = (ev) => ev.clientX / esc;
/** Qué avance corresponde a donde está el dedo. La perilla recorre lo que le falta para cada lado desde donde la agarraron. */
function avanceDedo() {
  const { p0, xp, x0, x } = gesto, ida = e.modo === 'ida', d = (x - x0) * (ida ? -1 : 1), ancho = DIA_X - NOCHE_X;
  const falta = Math.abs((ida ? NOCHE_X : DIA_X) - xp), hecho = Math.abs((ida ? DIA_X : NOCHE_X) - xp);
  // Si la perilla casi no se movió pero la animación va avanzada, hace falta un poco más de dedo para rebobinar.
  return d >= 0 ? p0 + (1 - p0) * limitar(d / Math.max(falta, ancho * (1 - p0) * .6, 1)) : p0 * (1 - limitar(-d / Math.max(hecho, ancho * p0 * .6, 1)));
}
function seguirDedo() {
  if (!gesto?.mueve || reducido) return;
  if (!gesto.tiene) {
    if (!agarrar(gesto.x - (gesto.espera ? gesto.xEspera : gesto.inicio))) { if (!gesto.espera) Object.assign(gesto, { espera: true, xEspera: gesto.x }); return; }
    Object.assign(gesto, { tiene: true, x0: gesto.espera ? gesto.x : gesto.inicio, p0: Math.max(AVANCE[e.modo](e.t), pelicula.e?.via.p ?? 0), xp: equis(e.modo, e.t) });
  }
  // Sin suavizado: la escena va al instante exacto que marca el dedo.
  if (e.mano === 'agarrada') { e.t = instante(e.modo, avanceDedo()); marcarRelojes(); }
}
function terminarGesto(cancelado, ahora = 0) {
  const g = gesto; if (!g) return;
  if (!g.mueve) { gesto = null; return; }
  comerClic = true;
  // Velocidad de los últimos 80 milésimos, en píxeles de la escena por segundo. Negativa: hacia la noche.
  const cerca = g.rastro.findIndex((m) => ahora - m.t < 80), v0 = g.rastro.at(cerca < 0 || cerca === g.rastro.length - 1 ? -2 : cerca) ?? g.rastro[0], dt = (g.rastro.at(-1).t - v0.t) / 1000;
  const vel = dt > .008 && ahora - g.rastro.at(-1).t < 60 ? (g.x - v0.x) / dt : 0, tiron = Math.abs(vel) > 400;
  if (g.tiene && e.mano === 'agarrada') {
    const haciaAlla = e.modo === 'ida' ? vel < 0 : vel > 0;
    if (!cancelado && (tiron ? haciaAlla : avanceDedo() > .5)) { elegir(e.modo === 'ida'); completar(); } else { elegir(e.modo !== 'ida'); rebobinar(); }
  } else if (!cancelado) {
    // Sin escena que mover, o con otra animación en curso: decide hacia dónde fue el dedo.
    const total = g.x - g.inicio, hacia = tiron ? vel < 0 : total < 0;
    if ((tiron || Math.abs(total) > (DIA_X - NOCHE_X) / 2) && hacia !== e.oscuro) { elegir(hacia); if (reducido) { sonido.cambio(hacia ? 'ida' : 'vuelta', 0); fundir(); } }
  }
  gesto = null; boton.classList.remove('agarrado');
}
boton.addEventListener('pointerdown', (ev) => {
  if (ev.button !== 0 || !ev.isPrimary) return;
  comerClic = false;
  const x = dedoX(ev);
  gesto = { id: ev.pointerId, inicio: x, x, cliente: ev.clientX, espera: false, mueve: false, tiene: false, rastro: [{ t: ev.timeStamp, x }] };
  try { boton.setPointerCapture(ev.pointerId); } catch { /* el dedo ya se levantó */ }
});
boton.addEventListener('pointermove', (ev) => {
  if (gesto?.id !== ev.pointerId) return;
  gesto.x = dedoX(ev); gesto.ultimo = ev.clientX;
  gesto.rastro.push({ t: ev.timeStamp, x: gesto.x }); if (gesto.rastro.length > 40) gesto.rastro.shift();
  if (!gesto.mueve && Math.abs(ev.clientX - gesto.cliente) > 4) { gesto.mueve = true; boton.classList.add('agarrado'); }
  seguirDedo();
});
boton.addEventListener('pointerup', (ev) => {
  if (gesto?.id === ev.pointerId) terminarGesto(false, ev.timeStamp);
  // El clic que sigue llega enseguida; después de eso ya no hay nada que ignorar.
  setTimeout(() => { comerClic = false; }, 0);
});
boton.addEventListener('pointercancel', () => terminarGesto(true));
addEventListener('blur', () => terminarGesto(true));
/** Cambió el tamaño con la perilla en la mano: película nueva, y el dedo sigue desde donde está. */
function refilmar() {
  const { t, modo, mano } = e, x = equis(modo, t);
  if (pelicula.desdeReposo) {
    Object.assign(e, { mano: '', modo: modo === 'ida' ? 'dia' : 'noche', oscuro: modo !== 'ida', t: 0 });
    if (modo === 'ida') { granosModo = 'quietos'; for (const g of granos) Object.assign(g, { x: g.hx, y: g.hy, vivo: true }); }
    for (const p of polvo) p.viva = false;
    pelicula = null; agarrar(0); e.t = t; e.mano = mano; marcarRelojes(); proyectar(pelicula, t);
  } else {
    // Lo anotado antes ya no sirve: se sigue desde este momento.
    const via = { p: AVANCE[modo](t), x };
    pelicula = { modo, cuadros: [sacarCuadro()], ...relojes() }; preparar(pelicula, via);
  }
  if (gesto?.tiene) Object.assign(gesto, { x: gesto.ultimo / esc, x0: gesto.ultimo / esc, rastro: [{ t: gesto.rastro.at(-1).t, x: gesto.ultimo / esc }], p0: AVANCE[modo](t), xp: x });
}
addEventListener('keydown', (ev) => {
  if (ev.key.toLowerCase() === 'm' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) sonido.alternar();
});
if (consulta.get('sound') === '1') {
  // El navegador solo deja sonar después de un gesto.
  const despertar = (ev) => { if (ev.key?.toLowerCase() === 'm') return; removeEventListener('pointerup', despertar, true); removeEventListener('keydown', despertar, true); if (!sonido.prendido) sonido.alternar(true); };
  addEventListener('pointerup', despertar, true); addEventListener('keydown', despertar, true);
}
addEventListener('resize', () => { medir(); if (quieto()) dibujar(); });

arrancarDibujo(); cuidarLienzo(); mostrarMovimiento();
medir(); elegir(false);
if (reducido) saltar();

let ultimo = performance.now(), sobra = 0, cuadros = 0, tiempo = 0, fpsAntes = 0, vigilar = !PRUEBA, midiendo = '';
/**
 * Baja la resolución si no llega a 50 cuadros por segundo. En reposo prueba, y si no sirve la devuelve. Con la perilla en
 * la mano decide en medio segundo, porque ahí es donde más se nota.
 */
function vigilarCalidad(ms) {
  if (!vigilar || ms > 250) return;
  const que = e.mano === 'agarrada' ? 'mano' : e.modo === 'dia' || e.modo === 'noche' ? 'reposo' : '';
  if (que !== midiendo) { midiendo = que; cuadros = tiempo = 0; if (que !== 'reposo') fpsAntes = 0; }
  if (!que) return;
  cuadros++; tiempo += ms;
  if (tiempo < (que === 'mano' ? 500 : 2000)) return;
  const fps = cuadros * 1000 / tiempo; cuadros = tiempo = 0;
  if (fpsAntes && fps < fpsAntes * 1.1) { calidad = densidad / .75; vigilar = false; medirLienzo(); return; }
  if (fps >= 50) { fpsAntes = 0; return; }
  if (densidad <= .6) { vigilar = que === 'mano'; return; }
  if (que === 'reposo') fpsAntes = fps;
  calidad = densidad * .75; medirLienzo();
}

/** Con `?fps=1`, un cartelito con los cuadros por segundo, el cuadro más lento y la resolución. */
let medidor = null, mCuadros = 0, mTiempo = 0, mPeor = 0;
if (consulta.get('fps') === '1') {
  medidor = document.createElement('output'); medidor.id = 'medidor'; medidor.setAttribute('aria-hidden', 'true'); medidor.textContent = 'midiendo…';
  document.body.append(medidor);
}
function medirCuadro(ms) {
  mCuadros++; mTiempo += ms; mPeor = Math.max(mPeor, ms);
  if (mTiempo < 500) return;
  medidor.textContent = `${Math.round(mCuadros * 1000 / mTiempo)} fps · peor cuadro ${Math.round(mPeor)} ms · resolución ${Math.round(densidad / (devicePixelRatio || 1) * 100)} %`;
  mCuadros = mTiempo = mPeor = 0;
}

function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const ms = Math.max(0, ahora - ultimo); ultimo = ahora;
  if (medidor) medirCuadro(ms);
  if (reducido) return;
  for (sobra += Math.min(.1, ms / 1000) * RITMO; sobra >= PASO; sobra -= PASO) paso();
  seguirDedo();
  if (e.mano) { proyectar(pelicula, e.t); rodar(pelicula, Infinity, 24); sonido.mano(nochedad()); } else adelantarPelicula();
  dibujar(); vigilarCalidad(ms);
}
if (PRUEBA) window.__agujero = { congelar, estado: () => ({ ...e, x: valores().x || DIA_X, motas: polvo.filter((p) => p.viva).length }), arrastrar, grabar: sonido.grabar, perder: () => gl.getExtension('WEBGL_lose_context').loseContext() };
if (PRUEBA && ['ida', 'vuelta', 'reposo'].some((k) => consulta.has(k))) {
  congelado = true;
  if (consulta.has('reposo')) congelar(consulta.get('reposo') === 'noche' ? 'noche' : 'dia');
  else congelar(consulta.has('ida') ? 'ida' : 'vuelta', Number(consulta.get('ida') ?? consulta.get('vuelta')) || 0);
} else requestAnimationFrame(cuadro);
