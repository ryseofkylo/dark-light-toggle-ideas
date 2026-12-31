// Mete un error a propósito, confirma que el control falla por el motivo esperado.
// Trabaja en copias temporales: nunca toca los archivos del proyecto.
// Uso: node scripts/break-verify.mjs [filtro]
import { exec } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const UNIT = 'npm run test';
const e2e = (file) => `npm run build && npx playwright test ${file} --project=webgl2 -x`;
const IMAGE = e2e('image');
const TOGGLE = e2e('toggle');
const ROBUST = e2e('robust');
const ADAPT = e2e('adapt');
const TYPES = 'npm run types && npm run lint';
const FAILED_UNIT = /Tests\s+.*\d+ failed/;
const FAILED_E2E = /✘/;
const swap = (from, to) => (s) => s.replace(from, to);
const append = (code) => (s) => `${s}\n${code}\n`;

// [nombre, archivo, cambio, comando, texto que tiene que aparecer en la salida]
const cases = [
  ['base: tipos', 'src/core/random.ts', append("export const broken: number = 'x';"), TYPES, /TS2322/],
  ['base: la lógica no ve el navegador', 'src/core/random.ts', append('export const broken = location.href;'), TYPES, /TS2304/],
  ['base: lint, azar sin semilla', 'src/core/random.ts', append('export const broken = Math.random();'), TYPES, /no-restricted-properties/],
  ['base: lint, prueba salteada', 'tests/unit/random.test.ts', swap('test(', 'test.skip('), TYPES, /no-restricted-syntax/],
  ['base: error tardío en consola', 'src/main.ts', append("setTimeout(() => { console.error('a propósito'); }, 1000);"), TOGGLE, /error: a propósito/],
  ['base: falla solo la página normal', 'src/main.ts', append("if (!params.test) throw new Error('a propósito');"), ROBUST, /excepción: a propósito/],

  ['perilla: no se pasa al llegar', 'src/core/toggle.ts', swap('-Math.log(0.09)', '-Math.log(0.001)'), UNIT, FAILED_UNIT],
  ['perilla: más lenta', 'src/core/toggle.ts', swap('Math.PI / 0.35', 'Math.PI / 0.5'), UNIT, FAILED_UNIT],
  ['perilla: soltar sin mirar el envión', 'src/core/toggle.ts', swap('LOOK_AHEAD = 0.14', 'LOOK_AHEAD = 0'), UNIT, FAILED_UNIT],
  ['perilla: no se estira', 'src/core/toggle.ts', swap('1 + 0.09 * (', '1 + 0 * ('), UNIT, FAILED_UNIT],
  ['perilla: el corte del sistema decide', 'src/input.ts', swap("e.type === 'pointerup' ? endDrag : cancelDrag", 'endDrag'), TOGGLE, FAILED_E2E],
  ['perilla: dibujada solo en los extremos', 'src/render/uniforms.ts', swap('knobX(layout, view.progress)', 'knobX(layout, Math.round(view.progress))'), IMAGE, FAILED_E2E],
  ['enjambre: no espera a la perilla', 'src/core/toggle.ts', swap('const goal = clamp(progress, 0, 1);\n  const wanted', 'const goal = s.checked ? 1 : 0;\n  const wanted'), UNIT, FAILED_UNIT],
  ['enjambre: se queda cerca pero no llega', 'src/core/toggle.ts', swap('swarm = goal;\n    swarmRate = 0;', 'swarmRate = 0;'), UNIT, FAILED_UNIT],
  ['enjambre: distinta imagen a la vuelta', 'src/core/toggle.ts', swap('Math.round(position * 1e5) / 1e5', 'position + (s.checked ? 2e-4 : 0)'), TOGGLE, FAILED_E2E],
  ['enjambre: fundido en vez de viaje', 'src/core/swarm.ts', swap('const j = Math.floor(random() * (i + 1));', 'const j = i;'), UNIT, FAILED_UNIT],
  ['enjambre: sin rebote', 'src/core/trajectory.ts', swap('BOUNCE = 2', 'BOUNCE = 0'), UNIT, FAILED_UNIT],
  ['enjambre: todas a la vez', 'src/core/trajectory.ts', swap('scale(s0, 0.38))), STAGGER)', 'scale(s0, 0.38))), 0)'), UNIT, FAILED_UNIT],
  ['enjambre: no llega a su lugar', 'src/core/trajectory.ts', swap('scale(lap, TAU)', 'scale(lap, 6)'), UNIT, FAILED_UNIT],
  ['enjambre: el dibujo invierte el eje vertical', 'src/render/swarm.ts', swap('vec2(state.x, state.y)', 'vec2(state.x, state.y.negate())'), IMAGE, FAILED_E2E],
  ['enjambre: suma luz en vez de cubrir', 'src/render/swarm.ts', swap('vec4(vTint.mul(bead).mul(cover), cover)', 'vec4(vTint.mul(bead).mul(cover), 0)'), IMAGE, FAILED_E2E],
  ['enjambre: tamaño nuevo, partículas viejas', 'src/main.ts', swap('if (still || isSettled(state)) updateSwarm();', ''), ROBUST, FAILED_E2E],
  ['enjambre: una fuga por cambio de tamaño', 'src/render/stage.ts', swap('        mesh.dispose();\n', ''), ROBUST, FAILED_E2E],

  ['luna: espejada', 'src/core/swarm.ts', swap('const o: Color = [-x, -y, z];', 'const o: Color = [x, -y, z];'), IMAGE, FAILED_E2E],
  ['luna: el norte arriba', 'src/core/swarm.ts', swap('const o: Color = [-x, -y, z];', 'const o: Color = [x, y, z];'), IMAGE, FAILED_E2E],
  ['luna: Tycho sin resaltar', 'src/core/swarm.ts', swap('TYCHO_CONTRAST = 1.1', 'TYCHO_CONTRAST = 0'), IMAGE, FAILED_E2E],
  ['luna: se mueve en reposo', 'src/render/swarm.ts', swap('.mul(0.35).mul(own)', '.mul(0.35)'), ROBUST, FAILED_E2E],
  ['sol: congelado', 'src/render/swarm.ts', swap('const t = u.seconds;', 'const t = u.seconds.mul(0);'), ROBUST, FAILED_E2E],
  ['sol: quemado', 'src/core/swarm.ts', swap('255, 232, 168]', '255, 255, 255]'), UNIT, FAILED_UNIT],
  ['sol: liso', 'src/core/swarm.ts', swap('clamp((value - 0.15) / 0.5) ** 0.82', '0.5 + value * 0'), IMAGE, FAILED_E2E],
  ['granos: demasiado lisos, parece una foto', 'src/render/swarm.ts', swap('state.size.mul(u.body)', 'state.size.mul(u.body).mul(2.5)'), IMAGE, FAILED_E2E],

  ['tira: siempre abajo', 'src/render/light.ts', swap('p.sub(0.5).mul(Math.PI)', 'p.mul(0).sub(0.5).mul(Math.PI)'), IMAGE, FAILED_E2E],
  ['tira: mismo color de día', 'src/render/light.ts', swap("hex('#ff9a0c')", "hex('#5f74ff')"), IMAGE, FAILED_E2E],
  ['tira: invisible de día', 'src/render/light.ts', swap("hex('#ff9a0c')", "hex('#e6e0d6')"), IMAGE, FAILED_E2E],
  ['vidrio: sin separar colores', 'src/render/glass.ts', swap('.mul(0.055)', '.mul(0)'), IMAGE, FAILED_E2E],
  ['vidrio: sin deformar ni esmerilar', 'src/render/glass.ts', (s) => s.replace('.mul(0.27)', '.mul(0)').replace('g.mul(0.024)', '0'), IMAGE, FAILED_E2E],

  ['gestos: aria-checked fijo', 'src/main.ts', swap('String(state.checked)', "'false'"), TOGGLE, FAILED_E2E],
  ['gestos: clic extra al soltar', 'src/input.ts', swap('swallowClick && e.detail > 0', 'false'), TOGGLE, FAILED_E2E],
  ['gestos: ignorar el cambio de tamaño', 'src/main.ts', swap('  input.rebase();\n', ''), TOGGLE, FAILED_E2E],
  ['gestos: flechas al revés', 'src/input.ts', swap('ArrowLeft: false', 'ArrowLeft: true'), TOGGLE, FAILED_E2E],
  ['gestos: aceptar el botón derecho', 'src/input.ts', swap('if (!e.isPrimary || e.button !== 0) return;', ''), TOGGLE, FAILED_E2E],
  ['gestos: repetir con la tecla apretada', 'src/input.ts', swap('if (e.repeat) e.preventDefault();', ''), TOGGLE, FAILED_E2E],
  ['gestos: botón corrido del hueco', 'src/main.ts', swap('`${layout.button[key]}px`', "`${layout.button[key] * (key === 'left' ? 0.8 : 1)}px`"), TOGGLE, FAILED_E2E],

  ['movimiento reducido: partículas en vuelo', 'src/core/toggle.ts', swap('reducedMotion ? stepReduced(next, elapsed / steps) :', ''), UNIT, FAILED_UNIT],
  ['movimiento reducido: corte seco', 'src/main.ts', swap('String(1 - state.veil * state.veil * (3 - 2 * state.veil))', "'1'"), TOGGLE, FAILED_E2E],
  ['calidad: decide pero no cambia el dibujo', 'src/main.ts', swap('  stage.setQuality(applied);', ''), ADAPT, FAILED_E2E],
  ['calidad: placa lentísima ignorada', 'src/core/governor.ts', swap('stalls < STALLS', 'true'), UNIT, FAILED_UNIT],
  ['cierre: no rearmar tras perder la placa', 'src/main.ts', swap('startStage().catch(reportStart); }, 250', '/* nada */ }, 250'), ROBUST, FAILED_E2E],
  ['cierre: el canvas muerto tapa la página', 'src/style.css', swap(":root[data-backend='none'] #scene { display: none; }", ''), ROBUST, FAILED_E2E],
  ['cierre: la forma simple no sigue a la perilla', 'src/main.ts', swap("if (!stage) button.style.setProperty('--progress', String(state.progress));", ''), ROBUST, FAILED_E2E],
  ['cierre: esperar los datos para siempre', 'src/main.ts', swap('await Promise.race([loading, new Promise((resolve) => setTimeout(resolve, 2000))]);', 'await loading;'), ROBUST, FAILED_E2E],
  ['cierre: el medidor aparece sin pedirlo', 'src/main.ts', swap('params.stats', 'true'), ROBUST, FAILED_E2E],
];

const pexec = promisify(exec);

async function check([name, file, edit, command, expected], dir, port) {
  const path = join(dir, file);
  const original = readFileSync(path, 'utf8');
  writeFileSync(path, edit(original));
  let failed = false;
  let output;
  try {
    ({ stdout: output } = await pexec(command, { cwd: dir, env: { ...process.env, PORT: String(port), WORKERS: '2' }, maxBuffer: 1 << 26 }));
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
const root = mkdtempSync(join(tmpdir(), 'swarm-break-'));
let ok = queue.length > 0;
try {
  await Promise.all([0, 1].map(async (worker) => {
    const dir = join(root, String(worker));
    cpSync('.', dir, { recursive: true, filter: (f) => !/^(node_modules|dist|test-results|\.git|\.cache)$/.test(f) });
    symlinkSync(resolve('node_modules'), join(dir, 'node_modules'), 'junction');
    for (let next = queue.shift(); next; next = queue.shift()) ok = (await check(next, dir, 4310 + worker)) && ok;
  }));
} finally {
  rmSync(root, { recursive: true, force: true });
}
process.exit(ok ? 0 : 1);
