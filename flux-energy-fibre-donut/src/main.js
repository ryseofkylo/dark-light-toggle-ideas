import { NOMBRES, consumo, bordes } from './datos.js';
import { VR, clamp, lerp, ss, polar, porcionEn, centros } from './geometria.js';
import { LOOP, demoEn } from './demo.js';
import { crearFibras } from './fibras.js';

const $ = id => document.getElementById(id);
const app = $('app'), orbe = $('orbe'), st = $('st'), mid = $('mid'), cur = $('cur'), detalle = $('detalle');
const params = new URLSearchParams(location.search), REC = params.has('rec') || params.has('render');
const fibras = crearFibras($('gl'), REC);
const num = x => x.toFixed(1).replace('.', ',');
const escribir = (e, texto) => { if (e.textContent !== texto) e.textContent = texto; };

/* ---------- textos y botones ---------- */
const boton = (donde, i, html) => {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.i = i; b.innerHTML = html; b.setAttribute('aria-pressed', 'false');
  donde.append(b);
  const q = s => b.querySelector(s);
  return { b, v: q('.v span'), k: q('.k') };
};
const labs = NOMBRES.map((n, i) => boton($('labs'), i, `<span class="v"><span>0</span><small>%</small></span><span class="n">${n}</span><span class="k"></span>`));
const filas = NOMBRES.map((n, i) => boton($('lista'), i, `<span class="n">${n}</span><span class="k"></span>`));
const midV = mid.querySelector('.v'), midN = mid.querySelector('.n');
const perfiles = [...document.querySelectorAll('.perfil button')];

/* ---------- estado ---------- */
// vista: lo que se ve ahora. En la demo sigue a demoEn(t); con la persona al mando, va hacia lo que ella eligió.
let vista = demoEn(0), escala = 1, compacto = false;
let enDemo = true, tDemo = 0, ambiente = 0;
let elegida = -1, encima = -1, foco = -1, noche = 0;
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
function pintar(e, T, m = MANO_QUIETA, o = SIN_ONDA) {
  const D = consumo(e.k), B = bordes(D.v), suma = D.v.reduce((a, b) => a + b, 0);
  const algo = Math.min(1, e.hv.reduce((a, b) => a + b, 0)), LP = [], M = centros(B, separacion);
  labs.forEach(({ b, v, k }, i) => {
    const ancho = B[i + 1] - B[i], [x, y] = polar(M[i], ancho < .12 ? .64 : .6), on = clamp(e.hv[i], 0, 1);
    LP.push(x, y);
    escribir(v, String(Math.round(D.v[i] / suma * 100 * e.cuenta)));
    const kwh = `${num(D.kwh * D.v[i] / suma)}\u00a0kWh`;
    escribir(k, kwh); escribir(filas[i].k, kwh);
    b.style.opacity = (e.show * (1 - .15 * algo * (1 - on))).toFixed(3);
    b.style.transform = `translate(-50%,-50%) translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${((.92 + .08 * e.show) * (1 + .1 * on)).toFixed(4)})`;
  });
  fibras?.dibujar({ B: new Float32Array(B), H: new Float32Array(e.hv.map(v => v - .3 * algo * (1 - v))), G: e.G, T, LS: e.show, LP, VR: VR + .03 * e.centro, mano: m, onda: o });
  const una = !enDemo && elegida >= 0;
  escribir(midV, num((una ? D.kwh * D.v[elegida] / suma : D.kwh) * e.cuenta));
  escribir(midN, una && !compacto ? `de ${num(D.kwh)}\u00a0kWh` : 'kWh');
  mid.style.opacity = e.show; mid.style.transform = `translate(-50%,-50%) scale(${.9 + .1 * e.show})`;
  cur.style.opacity = e.cursor[2]; cur.style.transform = `translate(${e.cursor[0] - 5}px,${e.cursor[1] - 5}px)`;
}

function objetivo() {
  if (enDemo) return demoEn(tDemo);
  const hv = [0, 0, 0, 0, 0], mira = encima >= 0 ? encima : foco;
  if (mira >= 0) hv[mira] = elegida >= 0 && elegida !== mira ? .5 : 1;
  if (elegida >= 0) hv[elegida] = 1;
  // Los textos esperan a que se abra el núcleo.
  return { G: 1, show: ss(.6, .95, vista.G), cuenta: 1, k: noche, hv, centro: elegida >= 0 ? 1 : 0, cursor: [vista.cursor[0], vista.cursor[1], 0] };
}

/* ---------- frase de detalle ---------- */
const ORDEN = ['el mayor consumo', 'el segundo consumo', 'el tercer consumo', 'el cuarto consumo', 'el menor consumo'];
const tactil = matchMedia('(pointer: coarse)');
function contar() {
  let texto;
  if (enDemo) texto = `Demo en curso. ${tactil.matches ? 'Tocá' : 'Pasá el mouse por'} las fibras para tomar el control.`;
  else if (elegida < 0) texto = tactil.matches ? 'Arrastrá el dedo por las fibras o tocá un consumo.' : 'Mové las fibras con el mouse o elegí un consumo.';
  else {
    const D = consumo(noche), suma = D.v.reduce((a, b) => a + b, 0), puesto = D.v.filter(x => x > D.v[elegida]).length;
    texto = `${NOMBRES[elegida]}: ${num(D.kwh * D.v[elegida] / suma)}\u00a0kWh, el ${Math.round(D.v[elegida] / suma * 100)}\u00a0% del total. Es ${ORDEN[puesto]} ${noche ? 'de la noche' : 'del día'}.`;
  }
  escribir(detalle, texto);
  escribir($('demo'), enDemo ? 'Pausar demo' : 'Ver demo');
  app.classList.toggle('manual', !enDemo);
  [...labs, ...filas].forEach(({ b }) => b.setAttribute('aria-pressed', String(!enDemo && +b.dataset.i === elegida)));
  perfiles.forEach(b => b.setAttribute('aria-pressed', String(!enDemo && +b.dataset.k === noche)));
  const c = $('calma');
  c.hidden = !pideCalma.matches; escribir(c, calma ? 'Permitir movimiento' : 'Reducir movimiento');
}

/* ---------- acciones ---------- */
function tomar() { // La persona toma el control: los datos quedan en el momento que estaba viendo.
  if (!enDemo) return;
  enDemo = false; noche = vista.k > .5 ? 1 : 0; elegida = -1;
  contar();
}
function elegir(i) { tomar(); elegida = i === elegida ? -1 : i; contar(); }
function verDemo() {
  if (!enDemo) { enDemo = true; tDemo = 1.9; elegida = encima = foco = -1; mano.activa = false; contar(); } else tomar();
}

function punto(ev) {
  const c = st.getBoundingClientRect();
  return [(ev.clientX - c.left) / escala, (ev.clientY - c.top) / escala];
}
const adentro = ([x, y]) => Math.hypot(x - 540, y - 540) < 425;
function mover(ev) {
  const p = punto(ev), dentro = adentro(p);
  if (dentro) {
    tomar();
    if (!mano.activa && mano.fuerza < .05) { mano.x = p[0]; mano.y = p[1]; mano.vx = mano.vy = 0; }
    mano.mx = p[0]; mano.my = p[1];
  }
  mano.activa = dentro;
  const b = ev.target.closest?.('[data-i]');
  encima = b ? +b.dataset.i : porcionEn(...p, bordes(consumo(vista.k).v), VR, 1);
  orbe.classList.toggle('sobre', encima >= 0);
}
const soltar = () => { mano.activa = false; encima = -1; orbe.classList.remove('sobre'); };

if (!REC) {
  orbe.addEventListener('pointermove', ev => { if (ev.pointerType !== 'touch' || ev.isPrimary) mover(ev); });
  orbe.addEventListener('pointerdown', ev => { if (ev.isPrimary) mover(ev); });
  orbe.addEventListener('pointerup', ev => { if (ev.pointerType !== 'mouse') soltar(); });
  orbe.addEventListener('pointerleave', soltar);
  orbe.addEventListener('pointercancel', soltar);
  let desde = null;
  orbe.addEventListener('pointerdown', ev => { desde = [ev.clientX, ev.clientY]; }, true);
  orbe.addEventListener('click', ev => {
    const b = ev.target.closest('[data-i]'), teclado = ev.detail === 0;
    // Un arrastre mueve las fibras; no elige.
    if (!teclado && desde && Math.hypot(ev.clientX - desde[0], ev.clientY - desde[1]) > 12) return;
    const p = b && teclado ? polar(centros(bordes(consumo(vista.k).v), separacion)[+b.dataset.i], .6) : punto(ev);
    const i = b ? +b.dataset.i : porcionEn(...p, bordes(consumo(vista.k).v), VR, 1);
    if (i >= 0) { elegir(i); if (!enCalma()) Object.assign(onda, { x: p[0], y: p[1], edad: 0 }); }
    else if (elegida >= 0) { elegida = -1; contar(); }
  });
  $('lista').addEventListener('click', ev => { const b = ev.target.closest('[data-i]'); if (b) elegir(+b.dataset.i); });
  for (const grupo of [$('labs'), $('lista')]) {
    grupo.addEventListener('focusin', ev => { const b = ev.target.closest('[data-i]'); if (b?.matches(':focus-visible')) { tomar(); foco = +b.dataset.i; } });
    grupo.addEventListener('focusout', () => { foco = -1; });
    grupo.addEventListener('keydown', ev => {
      const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      if (!paso) return;
      ev.preventDefault();
      grupo.children[(+ev.target.closest('[data-i]').dataset.i + paso + 5) % 5].focus();
    });
  }
  addEventListener('keydown', ev => { if (ev.key === 'Escape' && elegida >= 0) { elegida = -1; contar(); } });
  perfiles.forEach(b => b.addEventListener('click', () => { tomar(); noche = +b.dataset.k; contar(); }));
  $('demo').addEventListener('click', verDemo);
  $('calma').addEventListener('click', () => {
    calma = !calma;
    try { localStorage.setItem('flux-movimiento', calma ? 'reducido' : 'completo'); } catch { /* Dura hasta recargar. */ }
    if (calma) tomar();
    contar();
  });
  pideCalma.addEventListener('change', contar);
}

/* ---------- tamaño ---------- */
let tope = 2;
function ajustar() {
  const w = innerWidth, h = innerHeight;
  compacto = !REC && (w < 760 || h < 520 || w / h < .95);
  app.classList.toggle('compacto', compacto); app.classList.toggle('rec', REC);
  app.classList.toggle('acostado', compacto && w > h);
  const c = orbe.getBoundingClientRect();
  escala = Math.min(c.width, c.height) / (compacto ? 900 : 1080);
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
  if (enDemo) tDemo = (tDemo + dt) % LOOP;
  if (!quieto) ambiente = (ambiente + dt / LOOP * Math.PI * 2) % (Math.PI * 2);
  const o = objetivo(), ir = v => quieto && !enDemo ? 1 : 1 - Math.exp(-dt * v), a = ir(enDemo ? 14 : 9), b = ir(enDemo ? 14 : 4.5);
  for (const c of ['show', 'cuenta', 'centro']) vista[c] = lerp(vista[c], o[c], a);
  vista.G = lerp(vista.G, o.G, b); vista.k = lerp(vista.k, o.k, b);
  vista.hv = vista.hv.map((v, i) => lerp(v, o.hv[i], a)); vista.cursor = vista.cursor.map((v, i) => lerp(v, o.cursor[i], a));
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

addEventListener('resize', ajustar);
const letras = ['300', '400', '500'].map(p => document.fonts.load(`${p} 16px Geist`));
Promise.race([Promise.all(letras), new Promise(r => setTimeout(r, 3000))]).catch(() => {}).then(() => {
  ajustar();
  if (enCalma() && !REC) { enDemo = false; vista.G = 1; vista = objetivo(); }
  contar();
  app.classList.add('lista-para-ver');
  // Con ?rec el reloj no corre: el mismo t da siempre el mismo cuadro de la demo.
  const cuadro = t => pintar(demoEn(t), (((t % LOOP) + LOOP) % LOOP) / LOOP * Math.PI * 2);
  if (REC) { cuadro(0); window.__render = cuadro; window.__LOOP = LOOP; } else { antes = performance.now(); requestAnimationFrame(paso); }
  window.ready = true;
});
