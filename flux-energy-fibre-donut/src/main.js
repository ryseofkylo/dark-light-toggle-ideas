import { NOMBRES, DIA, AUTO, INICIO_AUTO, PICO, META, armarDia, pico, potencia, acumulado, sumar, bordes } from './datos.js';
import { VR, clamp, lerp, eio, ss, polar, porcionEn, centros } from './geometria.js';
import { ZONA, crearAnillo, direccion, horaEn, luzEn } from './anillo.js';
import { crearFibras } from './fibras.js';

const $ = id => document.getElementById(id);
const app = $('app'), orbe = $('orbe'), st = $('st'), mid = $('mid'), detalle = $('detalle');
const params = new URLSearchParams(location.search), REC = params.has('rec') || params.has('render');
const fibras = crearFibras($('gl'), REC), anillo = crearAnillo($('anillo')), perilla = $('perilla');
const num = x => x.toFixed(1).replace('.', ',');
const kw = x => x < .005 ? 'Apagado' : `${x < .1 ? x.toFixed(2).replace('.', ',') : num(x)}\u00a0kW`;
const reloj = h => { const m = Math.round(h * 4) * 15 % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
const escribir = (e, texto) => { if (e.textContent !== texto) e.textContent = texto; };

/* ---------- textos y botones ---------- */
const crear = (html, donde) => { const t = document.createElement('template'); t.innerHTML = html; const e = t.content.firstElementChild; donde.append(e); return e; };
const labs = NOMBRES.map((n, i) => {
  const b = crear(`<button type="button" data-i="${i}" aria-pressed="false"><span class="v"><span>0</span><small>%</small></span><span class="n">${n}</span></button>`, $('labs'));
  return { b, v: b.querySelector('.v span') };
});
const filas = NOMBRES.map((n, i) => {
  const f = crear(`<div class="fila"><button type="button" class="elige" data-i="${i}" aria-pressed="false"><span>${n}</span><span class="k"></span></button><button type="button" class="llave" role="switch" aria-checked="true" aria-label="${n}" data-llave="${i}"><i></i></button></div>`, $('lista'));
  return { f, b: f.querySelector('.elige'), k: f.querySelector('.k'), llave: f.querySelector('.llave') };
});
filas[AUTO].f.after($('carga')); // El horario va debajo del auto.
const midV = mid.querySelector('.v'), midK = mid.querySelector('.k');

/* ---------- estado ---------- */
const INTRO = 2, DURA = 20, SALIDA = 7; // El día completo pasa en 20 segundos y arranca a las 7.
/** La apertura y el día, solo a partir del tiempo. La usan el arranque y ?rec. */
const guion = t => ({ G: eio((t - .2) / 1.8), show: ss(1, 1.9, t), cuenta: ss(.6, 1.9, t), hora: (SALIDA + Math.max(0, t - INTRO) / DURA * 24) % 24, hv: [0, 0, 0, 0, 0], centro: 0, enc: [1, 1, 1, 1, 1], dia: DIA });

// vista: lo que se ve ahora. Va hacia lo que pide la persona o hacia la hora que se está reproduciendo.
let vista = guion(0), escala = 1, compacto = false;
let corre = true, inicio = 0, ambiente = 0, hora = SALIDA;
let elegida = -1, encima = -1, foco = -1, arrastra = false, toco = false;
// Lo que cambió la persona, y el día que resulta.
let encendido = [true, true, true, true, true], inicioAuto = INICIO_AUTO, dia = DIA, aviso = '', logrado = false, cambio = true;
const mano = { x: 540, y: 540, vx: 0, vy: 0, fuerza: 0, mx: 540, my: 540, activa: false };
const onda = { x: 0, y: 0, edad: -1 };
const MANO_QUIETA = { x: 0, y: 0, vx: 0, vy: 0, fuerza: 0 }, SIN_ONDA = { x: 0, y: 0, edad: -1 };

/* ---------- menos movimiento: igual que en Eclipse, se elige con un botón ---------- */
const pideCalma = matchMedia('(prefers-reduced-motion: reduce)');
let calma = false;
try { calma = localStorage.getItem('flux-movimiento') === 'reducido'; } catch { /* Sin memoria: arranca animado. */ }
const enCalma = () => calma && pideCalma.matches;

/* ---------- dibujo ---------- */
let separacion = .075;
const visibles = B => [0, 1, 2, 3, 4].map(i => ss(.004, .02, B[i + 1] - B[i]));
function pintar(e, T, m = MANO_QUIETA, o = SIN_ONDA) {
  const P = potencia(e.hora, e.dia), suma = sumar(P), B = bordes(P), A = acumulado(e.hora, e.dia), ver = visibles(B);
  const algo = Math.min(1, sumar(e.hv)), LP = [], M = centros(B, separacion, ver);
  labs.forEach(({ b, v }, i) => {
    const [x, y] = polar(M[i], B[i + 1] - B[i] < .12 ? .64 : .6), on = clamp(e.hv[i], 0, 1);
    LP.push(x, y);
    escribir(v, String(Math.round(P[i] / (suma || 1) * 100 * e.cuenta)));
    escribir(filas[i].k, kw(P[i]));
    b.style.opacity = (e.show * ver[i] * (1 - .15 * algo * (1 - on))).toFixed(3);
    if (!REC) b.style.visibility = ver[i] < .1 ? 'hidden' : '';
    b.style.transform = `translate(-50%,-50%) translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${((.92 + .08 * e.show) * (1 + .1 * on)).toFixed(4)})`;
  });
  fibras?.dibujar({
    B: new Float32Array(B), H: new Float32Array(e.hv.map(v => v - .3 * algo * (1 - v))), G: e.G, T, LS: e.show, LP, LV: ver, VR: VR + .03 * e.centro,
    largo: lerp(.5, 1, Math.min(1, suma / PICO)), enc: e.enc, luz: luzEn(e.hora), haciaLuz: direccion(e.hora), mano: m, onda: o,
  });
  anillo.pintar(e.hora, elegida, e.show, e.dia, cambio);
  cambio = false;
  const una = elegida >= 0 && P[elegida] > .005; // Si el elegido no está usando nada, queda el total de la casa.
  escribir(midV, num((una ? P[elegida] : suma) * e.cuenta));
  escribir(midK, `${num((una ? A[elegida] : sumar(A)) * e.cuenta)}\u00a0kWh${escala < .6 ? '' : ' hoy'}`);
  mid.style.opacity = e.show; mid.style.transform = `translate(-50%,-50%) scale(${.9 + .1 * e.show})`;
}

function objetivo() {
  const hv = [0, 0, 0, 0, 0], mira = encima >= 0 ? encima : foco;
  if (mira >= 0) hv[mira] = elegida >= 0 && elegida !== mira ? .5 : 1;
  if (elegida >= 0) hv[elegida] = 1;
  // Los textos esperan a que se abra el núcleo.
  return { G: 1, show: ss(.6, .95, vista.G), cuenta: 1, hora, hv, enc: encendido.map(Number), dia, centro: elegida >= 0 ? 1 : 0 };
}

/* ---------- textos que dependen de la hora ---------- */
// La frase se lee en voz alta solo al elegir un consumo: la hora ya la dice la perilla.
function contar(enVoz = false) {
  const P = potencia(hora, dia), suma = sumar(P), h = reloj(hora), delDia = acumulado(24, dia);
  let texto;
  if (aviso) texto = aviso;
  else if (corre) texto = 'Un día pasa en 20 segundos. Arrastrá la luz del anillo para elegir la hora.';
  else if (elegida >= 0) texto = !encendido[elegida]
    ? `${NOMBRES[elegida]}: apagado todo el día.`
    : P[elegida] < .005
      ? `${NOMBRES[elegida]}: no usa energía a las ${h}. En el día completo son ${num(delDia[elegida])}\u00a0kWh.`
      : `${NOMBRES[elegida]}: ${kw(P[elegida])} a las ${h}, el ${Math.round(P[elegida] / suma * 100)}\u00a0% del total. En el día completo son ${num(delDia[elegida])}\u00a0kWh.`;
  else texto = `A las ${h} la casa usa ${num(suma)}\u00a0kW. Desde la medianoche van ${num(sumar(acumulado(hora, dia)))}\u00a0kWh.${toco ? '' : ' Arrastrá la luz del anillo para cambiar la hora.'}`;
  detalle.setAttribute('aria-live', enVoz ? 'polite' : 'off');
  escribir(detalle, texto);
  escribir($('reloj'), h); escribir($('play'), corre ? 'Pausar' : compacto ? 'Reproducir' : 'Reproducir el día');
  perilla.setAttribute('aria-valuenow', (Math.round(hora * 4) / 4 % 24).toString());
  perilla.setAttribute('aria-valuetext', `${h}, ${num(suma)} kW`);
  [...labs, ...filas].forEach(({ b }) => b.setAttribute('aria-pressed', String(+b.dataset.i === elegida)));
  const c = $('calma');
  c.hidden = !pideCalma.matches; escribir(c, calma ? 'Permitir movimiento' : 'Reducir movimiento');
}

/* ---------- el desafío: bajar el pico sin apagar nada ---------- */
function medir() {
  const x = pico(dia), total = num(sumar(acumulado(24, dia))), entero = encendido.every(Boolean), igual = entero && inicioAuto === INICIO_AUTO;
  const antes = logrado, meta = `${META}\u00a0kW`;
  logrado = entero && x.kw <= META;
  escribir($('pico'), `${num(x.kw)}\u00a0kW`); escribir($('verpico'), `${x.hora}:00`);
  $('verpico').setAttribute('aria-label', `Ir al pico, a las ${x.hora}:00`); $('verpico').hidden = !x.kw;
  escribir($('reto'), logrado ? `¡Lo lograste! La casa usa los mismos ${total}\u00a0kWh, pero mejor repartidos.`
    : !entero && x.kw <= META ? `Bajó, pero con algo apagado. ¿Podés llegar a ${meta} con todo encendido?`
    : !entero ? `La casa usaría ${total}\u00a0kWh en el día. El desafío es llegar a ${meta} con todo encendido.`
    : igual ? `Desafío: bajalo a ${meta} sin apagar nada.`
    : `Todavía no llega a ${meta}. Probá otro horario para el auto.`);
  app.classList.toggle('logrado', logrado); $('volver').hidden = igual;
  filas.forEach(({ f, llave }, i) => { llave.setAttribute('aria-checked', String(encendido[i])); f.classList.toggle('apagada', !encendido[i]); });
  escribir($('desde'), `desde ${inicioAuto}\u00a0h`); $('carga').querySelectorAll('button').forEach(b => { b.disabled = !encendido[AUTO]; });
  if (logrado && !antes && !enCalma()) Object.assign(onda, { x: 540, y: 540, edad: 0 });
}
function cambiar(texto) { dia = armarDia(encendido, inicioAuto); aviso = texto; medir(); contar(true); }
function alternar(i) {
  encendido = encendido.map((e, j) => j === i ? !e : e);
  const kwh = num(acumulado(24, armarDia([true, true, true, true, true], inicioAuto))[i]);
  cambiar(encendido[i] ? `Encendiste ${NOMBRES[i].toLowerCase()}: ${kwh}\u00a0kWh más en el día.` : `Apagaste ${NOMBRES[i].toLowerCase()}: ${kwh}\u00a0kWh menos en el día.`);
}
function moverCarga(d) {
  inicioAuto = (inicioAuto + d + 24) % 24; elegida = AUTO; // Elegido, el anillo muestra en ámbar cuándo carga.
  cambiar(`El auto carga de ${inicioAuto} a ${(inicioAuto + 5) % 24}\u00a0h. En el anillo se ve en ámbar.`);
}

/* ---------- acciones ---------- */
function parar() { if (corre) { corre = false; hora = Math.round(hora * 4) / 4 % 24; } }
function elegir(i) { parar(); aviso = ''; elegida = i === elegida ? -1 : i; contar(true); }
function irA(h) { parar(); aviso = ''; toco = true; hora = ((Math.round(h * 4) / 4) % 24 + 24) % 24; contar(); }

function punto(ev) {
  const c = st.getBoundingClientRect();
  return [(ev.clientX - c.left) / escala, (ev.clientY - c.top) / escala];
}
const radio = ([x, y]) => Math.hypot(x - 540, y - 540);
const enAnillo = p => radio(p) >= ZONA[0] && radio(p) <= ZONA[1];
const bordesAhora = () => bordes(potencia(vista.hora, vista.dia));
function mover(ev) {
  const p = punto(ev);
  if (arrastra) return irA(horaEn(...p));
  const dentro = radio(p) < 425;
  if (dentro) {
    if (!mano.activa && mano.fuerza < .05) { mano.x = p[0]; mano.y = p[1]; mano.vx = mano.vy = 0; }
    mano.mx = p[0]; mano.my = p[1];
  }
  mano.activa = dentro;
  const b = ev.target.closest?.('[data-i]');
  encima = b ? +b.dataset.i : porcionEn(...p, bordesAhora(), VR, 1);
  orbe.classList.toggle('sobre', encima >= 0); orbe.classList.toggle('en-anillo', enAnillo(p));
}
const soltar = () => { mano.activa = false; encima = -1; orbe.classList.remove('sobre', 'en-anillo'); };

if (!REC) {
  let desde = null, eraAnillo = false;
  orbe.addEventListener('pointerdown', ev => {
    if (!ev.isPrimary || ev.button) return;
    const p = punto(ev);
    desde = [ev.clientX, ev.clientY]; eraAnillo = arrastra = enAnillo(p);
    if (arrastra) { orbe.setPointerCapture(ev.pointerId); orbe.classList.add('arrastra'); soltar(); }
    mover(ev);
  });
  orbe.addEventListener('pointermove', ev => { if (ev.isPrimary) mover(ev); });
  const fin = ev => { if (!ev.isPrimary) return; arrastra = false; orbe.classList.remove('arrastra'); if (ev.pointerType !== 'mouse' || ev.type === 'pointercancel') soltar(); };
  orbe.addEventListener('pointerup', fin);
  orbe.addEventListener('pointercancel', fin);
  orbe.addEventListener('pointerleave', () => { if (!arrastra) soltar(); });
  orbe.addEventListener('click', ev => {
    const b = ev.target.closest('[data-i]'), teclado = ev.detail === 0;
    // Un arrastre mueve las fibras o la hora; no elige.
    if (!teclado && (eraAnillo || desde && Math.hypot(ev.clientX - desde[0], ev.clientY - desde[1]) > 12)) return;
    const B = bordesAhora(), p = b && teclado ? polar(centros(B, separacion, visibles(B))[+b.dataset.i], .6) : punto(ev);
    const i = b ? +b.dataset.i : porcionEn(...p, B, VR, 1);
    if (i >= 0) { elegir(i); if (!enCalma()) Object.assign(onda, { x: p[0], y: p[1], edad: 0 }); }
    else if (elegida >= 0) { elegida = -1; aviso = ''; contar(); }
  });
  perilla.addEventListener('keydown', ev => {
    const d = { ArrowRight: .25, ArrowUp: .25, ArrowLeft: -.25, ArrowDown: -.25, PageUp: 1, PageDown: -1 }[ev.key];
    const h = d ? hora + d : { Home: 0, End: 23.75 }[ev.key];
    if (h === undefined) return;
    ev.preventDefault(); irA(h);
  });
  document.querySelectorAll('[data-paso]').forEach(b => b.addEventListener('click', () => irA(hora + +b.dataset.paso)));
  $('play').addEventListener('click', () => { aviso = ''; if (corre) parar(); else { corre = true; toco = true; } contar(); });
  $('lista').addEventListener('click', ev => {
    const { i, llave, carga } = ev.target.closest('button')?.dataset ?? {};
    if (i) elegir(+i); else if (llave) alternar(+llave); else if (carga) moverCarga(+carga);
  });
  $('verpico').addEventListener('click', () => irA(pico(dia).hora));
  $('volver').addEventListener('click', () => { encendido = [true, true, true, true, true]; inicioAuto = INICIO_AUTO; elegida = -1; cambiar(''); $('play').focus(); });
  for (const grupo of [labs, filas]) for (const { b: propio } of grupo) {
    propio.addEventListener('focus', () => { if (propio.matches(':focus-visible')) foco = +propio.dataset.i; });
    propio.addEventListener('blur', () => { foco = -1; });
    propio.addEventListener('keydown', ev => {
      const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      if (!paso) return;
      ev.preventDefault();
      let i = +propio.dataset.i, vueltas = 5;
      do i = (i + paso + 5) % 5; while (grupo[i].b.style.visibility === 'hidden' && --vueltas);
      grupo[i].b.focus();
    });
  }
  addEventListener('keydown', ev => { if (ev.key === 'Escape' && elegida >= 0) { elegida = -1; aviso = ''; contar(); } });
  $('calma').addEventListener('click', () => {
    calma = !calma;
    try { localStorage.setItem('flux-movimiento', calma ? 'reducido' : 'completo'); } catch { /* Dura hasta recargar. */ }
    if (calma) parar();
    contar();
  });
  pideCalma.addEventListener('change', () => contar());
}

/* ---------- tamaño ---------- */
let tope = 2;
function ajustar() {
  const w = innerWidth, h = innerHeight;
  compacto = !REC && (w < 1080 || h < 600);
  app.classList.toggle('compacto', compacto); app.classList.toggle('rec', REC);
  app.classList.toggle('acostado', compacto && w > h);
  const c = orbe.getBoundingClientRect();
  // En escritorio deja libres los costados para la lista y el desafío.
  escala = REC ? Math.min(c.width, c.height) / 1080 : compacto ? Math.min(c.width, c.height) / 1090 : Math.min(c.height / 1130, (c.width - 552) / 1040);
  st.style.transform = `translate(${(c.width - 1080 * escala) / 2}px,${(c.height - 1080 * escala) / 2}px) scale(${escala})`;
  st.style.setProperty('--u', 1 / escala); // un píxel de pantalla, en medidas del escenario
  separacion = clamp((compacto ? 40 : 78) / escala / (2 * Math.PI * 262), .075, .17);
  fibras?.escala(REC ? parseFloat(params.get('q') || '1') : clamp((devicePixelRatio || 1) * escala, Math.min(1, tope), tope));
}

/* ---------- reloj ---------- */
let antes = 0, lentos = 0, medidos = 0, nivel = 0;
function cuidarFluidez(dt) { // Si el equipo no llega, primero baja la resolución y después la cantidad de fibras.
  if (dt > .25 || nivel > 2) return;
  medidos++; if (dt > .026) lentos++;
  if (medidos < 90) return;
  if (lentos > 45) { nivel++; if (nivel === 1) tope = 1.25; else if (nivel === 2) fibras?.densidad(.65); else tope = .75; ajustar(); }
  medidos = lentos = 0;
}
function paso(ahora) {
  const real = (ahora - antes) / 1000, dt = clamp(real, 0, .05), quieto = enCalma();
  antes = ahora; cuidarFluidez(real);
  inicio += dt;
  if (corre && inicio > INTRO) { const antesDe = reloj(hora); hora = (hora + dt / DURA * 24) % 24; if (reloj(hora) !== antesDe) contar(); }
  if (!quieto) ambiente = (ambiente + dt / 14 * Math.PI * 2) % (Math.PI * 2);
  const o = objetivo(), ir = v => quieto ? 1 : 1 - Math.exp(-dt * v), a = ir(9);
  if (inicio < INTRO && !quieto) Object.assign(vista, (({ G, show, cuenta }) => ({ G, show, cuenta }))(guion(inicio)));
  else { vista.G = lerp(vista.G, 1, ir(4.5)); vista.show = lerp(vista.show, o.show, a); vista.cuenta = lerp(vista.cuenta, 1, a); }
  vista.centro = lerp(vista.centro, o.centro, a); vista.hv = vista.hv.map((v, i) => lerp(v, o.hv[i], a));
  vista.enc = vista.enc.map((v, i) => lerp(v, o.enc[i], ir(5)));
  if (vista.dia !== dia) { // El día anterior se transforma en el nuevo.
    const f = ir(5);
    let resto = 0;
    vista.dia = vista.dia.map((d, i) => d.map((v, h) => { const n = lerp(v, dia[i][h], f); resto = Math.max(resto, Math.abs(n - dia[i][h])); return n; }));
    if (resto < .004) vista.dia = dia;
    cambio = true;
  }
  // La hora va por el camino más corto del anillo.
  const falta = ((hora - vista.hora) % 24 + 36) % 24 - 12;
  vista.hora = Math.abs(falta) < .002 ? hora : (vista.hora + falta * ir(corre ? 30 : 10) + 24) % 24;
  // La mano arrastra a las fibras con un resorte: siguen un poco y vuelven.
  mano.fuerza = lerp(mano.fuerza, mano.activa ? 1 : 0, 1 - Math.exp(-dt * (mano.activa ? 10 : 4)));
  const x = mano.x, y = mano.y, sigue = 1 - Math.exp(-dt * 16);
  mano.x = lerp(x, mano.mx, sigue); mano.y = lerp(y, mano.my, sigue);
  if (dt > 0) {
    const f = 1 - Math.exp(-dt * 9), lim = v => clamp(v / dt * .05, -46, 46);
    mano.vx = lerp(mano.vx, lim(mano.x - x), f); mano.vy = lerp(mano.vy, lim(mano.y - y), f);
  }
  if (onda.edad >= 0 && (onda.edad += dt) > 2) onda.edad = -1;
  pintar(vista, ambiente, mano, onda);
  requestAnimationFrame(paso);
}

addEventListener('resize', () => { ajustar(); contar(); });
new ResizeObserver(ajustar).observe(orbe);
const letras = ['300', '400', '500'].map(p => document.fonts.load(`${p} 16px Geist`));
Promise.race([Promise.all(letras), new Promise(r => setTimeout(r, 3000))]).catch(() => {}).then(() => {
  ajustar();
  if (enCalma() && !REC) { corre = false; vista.G = 1; vista = objetivo(); }
  medir(); contar();
  app.classList.add('lista-para-ver');
  // Con ?rec el reloj no corre: el mismo t da siempre el mismo cuadro.
  const cuadro = t => pintar(guion(t), t / 14 * Math.PI * 2 % (Math.PI * 2));
  if (REC) { cuadro(0); window.__render = cuadro; } else { antes = performance.now(); requestAnimationFrame(paso); }
  window.ready = true;
});
