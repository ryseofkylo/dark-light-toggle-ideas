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
  ['base: build', 'src/style.css', append("@import './no-existe.css';"), 'npm run verify', /no-existe/],
  ['base: error tardío en consola', 'src/main.ts', append("setTimeout(() => { console.error('a propósito'); }, 1000);"), 'npm run verify', /error: a propósito/],
  ['base: falla solo la página normal', 'src/main.ts', append("if (!params.test) throw new Error('a propósito');"), E2E, /excepción: a propósito/],

  ['interacción: disparar antes del umbral', 'src/core/toggle.ts', swap('progress >= ON_THRESHOLD);', 'progress >= 0.5);'), UNIT, FAILED_UNIT],
  ['interacción: no volver al soltar', 'src/core/toggle.ts', swap('const target = s.checked ? 1 : 0;\n  let {', 'const target = s.checked ? 1 : s.progress;\n  let {'), UNIT, FAILED_UNIT],
  ['interacción: salto al interrumpir', 'src/core/toggle.ts', swap('return { ...s, checked: !s.checked, dragging: false };', 'return { ...s, checked: !s.checked, dragging: false, burst: s.checked ? 1 : 0 };'), UNIT, FAILED_UNIT],
  ['interacción: explosión con movimiento reducido', 'src/core/toggle.ts', swap('reducedMotion ? stepReduced(next, dt) :', ''), UNIT, FAILED_UNIT],
  ['interacción: aria-checked fijo', 'src/main.ts', swap('String(state.checked)', "'false'"), E2E, FAILED_E2E],
  ['interacción: clic extra al soltar', 'src/input.ts', swap('swallowClick && e.detail > 0', 'false'), E2E, FAILED_E2E],
  ['interacción: ignorar el cambio de tamaño', 'src/main.ts', swap('  input.rebase();\n', ''), E2E, FAILED_E2E],
];

const pexec = promisify(exec);

async function check([name, file, edit, command, expected], dir, port) {
  const path = join(dir, file);
  const original = readFileSync(path, 'utf8');
  const changed = edit(original);
  if (changed === original) throw new Error(`El cambio "${name}" no modificó ${file}`);
  writeFileSync(path, changed);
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
