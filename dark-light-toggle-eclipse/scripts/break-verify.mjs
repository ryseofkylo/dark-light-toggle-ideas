// Mete un error a propósito, confirma que el control falla por el motivo esperado.
// Trabaja en copias temporales: nunca toca los archivos del proyecto.
// Uso: node scripts/break-verify.mjs [filtro]
import { exec } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const UNIT = 'npm run test';
const E2E = 'npm run build && npx playwright test --project=webgl2 -x';
const SKY = 'npm run build && npx playwright test sky --project=webgl2 -x';
const TOGGLE = 'npm run build && npx playwright test toggle --project=webgl2 -x';
const ROBUST = 'npm run build && npx playwright test robust --project=webgl2 -x';
const SHADING = 'npm run build && npx playwright test shading --project=webgl2 -x';
const ADAPT = 'npm run build && npx playwright test adapt --project=webgl2 -x';
const FAILED_UNIT = /Tests\s+.*\d+ failed/;
const FAILED_E2E = /✘/;
const swap = (from, to) => (s) => s.replace(from, to);
const append = (code) => (s) => `${s}\n${code}\n`;

// [nombre, archivo, cambio, comando, texto que tiene que aparecer en la salida]
const cases = [
  ['base: tipos', 'src/core/random.ts', append("export const broken: number = 'x';"), 'npm run verify', /TS2322/],
  ['base: la lógica no ve el navegador', 'src/core/random.ts', append('export const broken = location.href;'), 'npm run verify', /TS2304/],
  ['base: lint, azar sin semilla', 'src/core/random.ts', append('export const broken = Math.random();'), 'npm run verify', /no-restricted-properties/],
  ['base: lint, prueba salteada', 'tests/unit/random.test.ts', swap('test(', 'test.skip('), 'npm run verify', /no-restricted-syntax/],
  ['base: prueba unitaria', 'src/core/random.ts', swap('/ 4294967296', '/ 2147483648'), 'npm run verify', FAILED_UNIT],
  ['base: build', 'src/style.css', (s) => `@import './no-existe.css';\n${s}`, 'npm run verify', /no-existe/],
  ['base: error tardío en consola', 'src/main.ts', append("setTimeout(() => { console.error('a propósito'); }, 1000);"), 'npm run verify', /error: a propósito/],
  ['base: falla solo la página normal', 'src/main.ts', append("if (!params.test) throw new Error('a propósito');"), E2E, /excepción: a propósito/],

  ['interacción: disparar antes del umbral', 'src/core/toggle.ts', swap('progress >= ON_THRESHOLD);', 'progress >= 0.5);'), UNIT, FAILED_UNIT],
  ['interacción: no volver al soltar', 'src/core/toggle.ts', swap('const target = s.checked ? 1 : 0;\n  let {', 'const target = s.checked ? 1 : s.progress;\n  let {'), UNIT, FAILED_UNIT],
  ['interacción: salto al interrumpir', 'src/core/toggle.ts', swap('dragging: false, fired: false };', 'dragging: false, fired: false, burst: s.checked ? 1 : 0 };'), UNIT, FAILED_UNIT],
  ['interacción: explosión con movimiento reducido', 'src/core/toggle.ts', swap('reducedMotion ? stepReduced(next, dt) :', ''), UNIT, FAILED_UNIT],
  ['interacción: aria-checked fijo', 'src/main.ts', swap('String(state.checked)', "'false'"), E2E, FAILED_E2E],
  ['interacción: clic extra al soltar', 'src/input.ts', swap('swallowClick && e.detail > 0', 'false'), E2E, FAILED_E2E],
  ['interacción: ignorar el cambio de tamaño', 'src/main.ts', swap('  input.rebase();\n', ''), E2E, FAILED_E2E],

  ['gestos: no mirar hacia dónde va', 'src/core/toggle.ts', swap(' && s.progress < s.grabbed', ''), UNIT, FAILED_UNIT],
  ['gestos: decidir la vuelta al cruzar', 'src/core/toggle.ts', swap('const crossed = !s.checked &&', 'if (s.checked && progress <= OFF_THRESHOLD) return { ...s, progress, checked: false, dragging: false, fired: false };\n  const crossed = !s.checked &&'), UNIT, FAILED_UNIT],
  ['gestos: las estrellas no siguen a la mano', 'src/core/toggle.ts', swap('if (s.dragging && fired) {', 'if (s.dragging && !fired) {'), UNIT, FAILED_UNIT],
  ['gestos: chispas antes del eclipse al agarrar', 'src/core/toggle.ts', swap('if (s.dragging && fired) {', 'if (s.dragging && s.checked) {'), UNIT, FAILED_UNIT],
  ['gestos: agarrar apura la explosión', 'src/core/toggle.ts', swap('s.burst < grabbedBurst ? FOLLOW_RATE : wanted', 'FOLLOW_RATE'), UNIT, FAILED_UNIT],
  ['gestos: el tirón al soltar tapa el sol', 'src/core/toggle.ts', swap(', velocity: Math.min(0, s.velocity) };\n  }', ' };\n  }'), UNIT, FAILED_UNIT],
  ['gestos: seguir a la mano sin tope', 'src/core/toggle.ts', swap('Math.max(-FOLLOW_RATE, ', '('), UNIT, FAILED_UNIT],
  ['gestos: arrepentirse a paso de explosión', 'src/core/toggle.ts', swap('? FOLLOW_RATE : wanted', '? wanted : wanted'), UNIT, FAILED_UNIT],
  ['gestos: las estrellas rebotan', 'src/core/toggle.ts', swap('FOLLOW_GAIN = 3', 'FOLLOW_GAIN = 7'), UNIT, FAILED_UNIT],
  ['gestos: tirar hacia el día saca chispas', 'src/core/toggle.ts', swap('progress < s.grabbed ? Math.min(held(progress), grabbedBurst) : held(progress)', 'held(progress)'), UNIT, FAILED_UNIT],
  ['gestos: explosión en la mano apurada', 'src/core/toggle.ts', swap('fired && !s.fired ? s.burst : s.grabbedBurst', 's.grabbedBurst'), UNIT, FAILED_UNIT],
  ['gestos: el corte del sistema decide', 'src/input.ts', swap("e.type === 'pointerup' ? endDrag : cancelDrag", 'endDrag'), TOGGLE, FAILED_E2E],
  ['gestos: inercia que completa el eclipse', 'src/core/toggle.ts', swap('dragging: false, velocity };', 'dragging: false };'), UNIT, FAILED_UNIT],
  ['gestos: perder el primer tramo', 'src/input.ts', swap('anchor(anchorX + Math.sign(e.clientX - anchorX) * DRAG_SLOP);', 'anchor(e.clientX);'), TOGGLE, FAILED_E2E],
  ['gestos: ignorar pointercancel', 'src/input.ts', swap("  button.addEventListener('pointercancel', finish);\n", ''), TOGGLE, FAILED_E2E],
  ['gestos: aceptar el botón derecho', 'src/input.ts', swap('if (!e.isPrimary || e.button !== 0) return;', ''), TOGGLE, FAILED_E2E],
  ['gestos: aceptar otro dedo', 'src/input.ts', swap("if (e.pointerId !== pointer) return;\n    lastX", 'lastX'), TOGGLE, FAILED_E2E],
  ['gestos: sin tolerancia al temblor', 'src/input.ts', swap('DRAG_SLOP = 6', 'DRAG_SLOP = 0'), TOGGLE, FAILED_E2E],
  ['gestos: tragarse el clic del lector de pantalla', 'src/input.ts', swap(' && e.detail > 0', ''), TOGGLE, FAILED_E2E],
  ['gestos: repetir con la tecla apretada', 'src/input.ts', swap('if (e.repeat) e.preventDefault();', ''), TOGGLE, FAILED_E2E],
  ['imagen: botón corrido del hueco', 'src/main.ts', swap('`${layout.button[key]}px`', "`${layout.button[key] * (key === 'left' ? 0.8 : 1)}px`"), TOGGLE, FAILED_E2E],
  ['imagen: luna solo en los extremos', 'src/render/uniforms.ts', swap('moonX(layout, progress)', 'moonX(layout, Math.round(progress))'), TOGGLE, FAILED_E2E],
  ['imagen: el sistema apaga la animación solo', 'src/main.ts', swap('asksReduced.matches && calm;', 'asksReduced.matches;'), TOGGLE, FAILED_E2E],
  ['imagen: corte seco con movimiento reducido', 'src/main.ts', swap('String(1 - state.veil * state.veil * (3 - 2 * state.veil))', "'1'"), TOGGLE, FAILED_E2E],
  ['imagen: tema de la página fijo', 'src/main.ts', swap("state.checked ? 'dark' : 'light'", "'light'"), TOGGLE, FAILED_E2E],

  ['luz: anochecer lineal, sin mirar el eclipse', 'src/core/ambience.ts', swap('ambientAt(Math.max(covered, night))', 'ambientAt(Math.max(progress, night))'), UNIT, FAILED_UNIT],
  ['luz: amanecer atrasado respecto de la luna', 'src/core/ambience.ts', swap('smooth(0.14, 0.76, burst)', 'smooth(0.03, 0.42, burst)'), UNIT, FAILED_UNIT],
  ['luz: la luna vuelve antes que el día', 'src/core/toggle.ts', swap('RETURN_SPRING = 4', 'RETURN_SPRING = 6.5'), UNIT, FAILED_UNIT],
  ['imagen: chispas invisibles de día', 'src/render/sparks.ts', swap('.mul(outside).mul(0.95)', '.mul(0)'), SHADING, FAILED_E2E],
  ['luz: día de golpe al volver', 'src/core/ambience.ts', swap('Math.max(covered, night)', 'covered'), UNIT, FAILED_UNIT],
  ['luz: área tapada mal calculada', 'src/core/ambience.ts', swap('moon ** 2 * b - kite', 'moon ** 2 * b - kite / 2'), UNIT, FAILED_UNIT],
  ['luz: fondo frío de día', 'src/core/ambience.ts', swap('srgb(233, 227, 219)', 'srgb(219, 227, 233)'), E2E, FAILED_E2E],
  ['luna: rueda al revés', 'src/core/layout.ts', swap('return (layout.travel', 'return -(layout.travel'), UNIT, FAILED_UNIT],
  ['luna: radio del sol en la luna', 'src/render/uniforms.ts', swap('= layout.moonRadius', '= layout.sunRadius'), TOGGLE, FAILED_E2E],
  ['luna: mapa invertido', 'src/render/moon.ts', swap('latitude.add(0.5)', 'latitude.negate().add(0.5)'), 'npm run build && npx playwright test moon --project=webgl2 -x', FAILED_E2E],
  ['luz: chispas iluminando al revés', 'src/core/ambience.ts', swap('sparks: sparkLight(burst)', 'sparks: sparkLight(1 - burst)'), UNIT, FAILED_UNIT],
  ['chispas: una fuga por noche', 'src/render/stage.ts', (s) => s.replace('      sparks.dispose();\n', '').replace('sparks?.count === next.count', 'false'), ROBUST, FAILED_E2E],
  ['calidad: decide pero no cambia el dibujo', 'src/main.ts', swap('stage.setQuality(applied, particles);', ''), ADAPT, FAILED_E2E],
  ['calidad: se saltea el nivel medio', 'src/main.ts', swap('if (governor.quality === applied) governor =', 'governor ='), ADAPT, FAILED_E2E],
  ['calidad: placa lentísima ignorada', 'src/core/governor.ts', swap('stalls < STALLS', 'true'), UNIT, FAILED_UNIT],
  ['calidad: nunca pedir los mapas grandes', 'src/main.ts', swap('if (!wantsLarge()) return;', 'if (wantsLarge()) return;'), ADAPT, FAILED_E2E],
  ['calidad: menos chispas en alta', 'src/core/particles.ts', swap('total: 100_000', 'total: 28_000'), UNIT, FAILED_UNIT],
  ['cierre: HDR sin preguntar', 'src/render/stage.ts', swap('options.forceWebGL, options.hdr,', 'options.forceWebGL, true,'), 'npm run build && npx playwright test adapt --project=webgpu -x', FAILED_E2E],
  ['cierre: ?sound=1 no hace nada', 'src/main.ts', swap('sound.set(true)', 'sound.set(false)'), ADAPT, FAILED_E2E],
  ['cierre: el dibujo no sigue a la ventana', 'src/main.ts', swap("addEventListener('resize', () => stage?.resize());", ''), ADAPT, FAILED_E2E],
  ['cierre: sin placa no se ve nada', 'src/style.css', swap("#switch::after {\n  height: 87.4%", "#switch::after {\n  display: none; height: 87.4%"), ADAPT, FAILED_E2E],
  ['cierre: el canvas muerto tapa la página', 'src/style.css', swap(":root[data-backend='none'] #scene { display: none; }", ''), ROBUST, FAILED_E2E],
  ['chispas: compilar recién al explotar', 'src/render/sparks.ts', swap('geometry.instanceCount = flying ? particles.count : 1;', 'geometry.instanceCount = particles.count; mesh.visible = flying;'), ROBUST, FAILED_E2E],
  ['imagen: rosa y violeta cambiados', 'src/render/sparks.ts', (s) => s.replace("color('#f2508a')", "color('#X')").replace("color('#7f68ff')", "color('#f2508a')").replace("color('#X')", "color('#7f68ff')"), SHADING, FAILED_E2E],
  ['imagen: las chispas no iluminan la cerámica', 'src/render/backdrop.ts', swap('.mul(0.085)', '.mul(0)'), SHADING, FAILED_E2E],
  ['imagen: el sol se quema al volver', 'src/render/sparks.ts', swap('sparkLight.mul(day.oneMinus())', 'sparkLight'), SHADING, FAILED_E2E],
  ['imagen: el fondo salta con movimiento reducido', 'src/style.css', swap(' transition: background-color 0.6s;', ''), TOGGLE, FAILED_E2E],
  ['cierre: no rearmar tras perder la placa', 'src/main.ts', swap('startStage().catch(reportStart); }, 250', '/* nada */ }, 250'), ROBUST, FAILED_E2E],
  ['cierre: sonido encendido de entrada', 'src/sound.ts', swap('let enabled = false;', 'let enabled = true; setTimeout(() => { apply(); });'), ROBUST, FAILED_E2E],
  ['cierre: sonido con la pestaña oculta', 'src/sound.ts', swap('enabled && !document.hidden', 'enabled'), ROBUST, FAILED_E2E],
  ['cierre: el sonido no calla', 'src/core/soundscape.ts', swap('const flying = limit(', 'const flying = limit(0.1 + '), UNIT, FAILED_UNIT],
  ['cierre: esperar los mapas para siempre', 'src/main.ts', swap('maps || performance.now() - started > 2000', 'maps'), ROBUST, FAILED_E2E],
  ['cierre: el medidor aparece sin pedirlo', 'src/main.ts', swap('params.stats', 'true'), ROBUST, FAILED_E2E],
  ['imagen: relieve invertido', 'src/render/moon.ts', swap('o.sub(east.mul(slope.x)).sub(north', 'o.add(east.mul(slope.x)).add(north'), SHADING, FAILED_E2E],
  ['imagen: la luna no recibe sol', 'src/render/moon.ts', swap('.mul(17)', '.mul(0)'), SHADING, FAILED_E2E],
  ['imagen: el sol no tiñe la luna al volver', 'src/render/moon.ts', swap('vec3(1, 0.36, 0.1)', 'vec3(1, 0.9, 0.74)'), SHADING, FAILED_E2E],
  ['imagen: sin corona', 'src/render/backdrop.ts', swap('c.addAssign(corona(u, maps.relief, p));', ''), SHADING, FAILED_E2E],
  ['imagen: corona sin filamentos', 'src/render/corona.ts', swap('streamers.mul(0.42)', 'streamers.mul(0)'), SHADING, FAILED_E2E],
  ['imagen: sin luz entre los valles', 'src/render/corona.ts', swap('beads.mul(1.6)', 'beads.mul(0)'), SHADING, FAILED_E2E],
  ['imagen: sol congelado', 'src/render/sun.ts', swap('const t = u.time;', 'const t = u.time.mul(0);'), SHADING, FAILED_E2E],
  ['imagen: sol granulado', 'src/render/sun.ts', swap('surface.mul(2.6)', 'surface.mul(19)'), SHADING, FAILED_E2E],
  ['imagen: sol sin brasa', 'src/render/sun.ts', swap('return surfaceLight.add', 'return live.add'), SHADING, FAILED_E2E],
  ['imagen: luz ambiente del lado contrario', 'src/render/shading.ts', swap('vec3(0.24, 0.64, 0.73)', 'vec3(-0.42, 0.62, 0.66)'), SHADING, FAILED_E2E],
  ['imagen: estrellas sobre el sol', 'src/render/sparks.ts', swap('smoothstep(0.98, 1.04, length(vec2(state.x, state.y)).div(u.sunRadius))', '1'), SHADING, FAILED_E2E],
  ['cierre: contar pausas como placa lenta', 'src/core/governor.ts', swap('if (seconds > STALL) {', 'if (seconds > 1e9) {'), UNIT, FAILED_UNIT],
  ['gestos: arrastre con movimiento reducido', 'src/core/toggle.ts', swap('s.dragging ? s.progress : target;', 'target;'), UNIT, FAILED_UNIT],
  ['cielo: sin precesión', 'src/core/astro.ts', swap("frame === 'j2000' ? precession(ms) :", ''), UNIT, FAILED_UNIT],
  ['cielo: longitud con signo cambiado', 'src/core/astro.ts', swap('+ longitude * DEG', '- longitude * DEG'), UNIT, FAILED_UNIT],
  ['cielo: hora de otra zona', 'src/core/astro.ts', swap('America/Argentina/Mendoza', 'America/Santiago'), UNIT, FAILED_UNIT],
  ['cielo: este y oeste cambiados', 'src/core/sky.ts', swap('x: scale *', 'x: -scale *'), UNIT, FAILED_UNIT],
  ['cielo: estrellas bajo el horizonte', 'src/core/particles.ts', swap('if (position.altitude <= 0) continue;', ''), UNIT, FAILED_UNIT],
  ['cielo: crepúsculo contado como día', 'src/core/astro.ts', swap('-0.833 * DEG', '-18 * DEG'), UNIT, FAILED_UNIT],
  ['cielo: color de otra estrella', 'src/core/particles.ts', swap('catalog.bv[i]', 'catalog.bv[slot]'), UNIT, FAILED_UNIT],
  ['cielo: aceptar un catálogo alterado', 'src/core/sky.ts', swap(' || head.getUint32(8, true) !== hash', ''), UNIT, FAILED_UNIT],
  ['cielo: no actualizar la noche', 'src/main.ts', swap('Math.abs(instant - sky) < 60_000', '!Number.isNaN(sky)'), SKY, FAILED_E2E],
  ['chispas: dibujadas sobre la luna', 'src/render/sparks.ts', swap('.mul(uncovered)', ''), SKY, FAILED_E2E],
  ['chispas: no llegan a su estrella', 'src/core/trajectory.ts', swap('const left = o.pow(o.sub(one,', 'const left = o.pow(o.sub(o.num(1.05),'), UNIT, FAILED_UNIT],
  ['chispas: salto a mitad de camino', 'src/core/trajectory.ts', swap('  const c = o.cos(turn);', '  const c = o.cos(burst as unknown as number > 0.5 ? turn : o.add(turn, o.num(0.1)));'), UNIT, FAILED_UNIT],
  ['chispas: el dibujo invierte el eje vertical', 'src/render/sparks.ts', swap('const middle = vec2(u.sunX, 0).add(head.add(tail).mul(0.5));', 'const middle = vec2(u.sunX, 0).add(head.add(tail).mul(vec2(0.5, -0.5)));'), E2E, FAILED_E2E],
];

const pexec = promisify(exec);

async function check([name, file, edit, command, expected], dir, port) {
  const path = join(dir, file);
  const original = readFileSync(path, 'utf8');
  writeFileSync(path, edit(original));
  let failed = false;
  let output;
  try {
    ({ stdout: output } = await pexec(command, { cwd: dir, env: { ...process.env, PORT: String(port) }, maxBuffer: 1 << 26 }));
  } catch (e) {
    failed = true;
    output = `${e.stdout}${e.stderr}`;
  }
  writeFileSync(path, original);
  const detected = failed && expected.test(output);
  console.log(`${detected ? 'detectado   ' : 'NO DETECTADO'} ${name}`);
  if (!detected) console.log(output.slice(-800));
  return detected;
}

const filter = process.argv[2] ?? '';
const queue = cases.filter(([name]) => name.includes(filter));
for (const [name, file, edit] of queue) {
  const original = readFileSync(file, 'utf8');
  if (edit(original) === original) throw new Error(`El cambio "${name}" ya no modifica ${file}: hay que actualizarlo`);
}
const root = mkdtempSync(join(tmpdir(), 'eclipse-break-'));
let ok = queue.length > 0;
try {
  await Promise.all([0, 1, 2].map(async (worker) => {
    const dir = join(root, String(worker));
    cpSync('.', dir, { recursive: true, filter: (f) => !/^(node_modules|dist|test-results|\.git|\.cache)$/.test(f) });
    symlinkSync(resolve('node_modules'), join(dir, 'node_modules'), 'junction');
    for (let next = queue.shift(); next; next = queue.shift()) ok = (await check(next, dir, 4300 + worker)) && ok;
  }));
} finally {
  rmSync(root, { recursive: true, force: true });
}
process.exit(ok ? 0 : 1);
