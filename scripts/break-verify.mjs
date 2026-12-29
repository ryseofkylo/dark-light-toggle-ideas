// Mete un error a propósito en cada paso de `verify`, confirma que ese paso falla y restaura el archivo.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const cases = [
  ['tipos', 'src/core/random.ts', (s) => s + "\nexport const broken: number = 'x';\n", 'npm run types'],
  ['lint: azar sin semilla en la lógica', 'src/core/random.ts', (s) => s + '\nexport const broken = Math.random();\n', 'npm run lint'],
  ['prueba unitaria', 'src/core/random.ts', (s) => s.replace('t >>> 14)) >>> 0) / 4294967296', 't >>> 14)) >>> 0) / 2147483648'), 'npm run test'],
  ['build', 'src/main.ts', (s) => s + "\nimport './no-existe';\n", 'npm run build'],
  ['error en consola', 'src/main.ts', (s) => s + "\nconsole.error('a propósito');\n", 'npm run build && npm run e2e'],
];

let ok = true;
for (const [name, file, edit, command] of cases) {
  const original = readFileSync(file, 'utf8');
  const changed = edit(original);
  if (changed === original) throw new Error(`El cambio "${name}" no modificó ${file}`);
  let failed = false;
  try {
    writeFileSync(file, changed);
    execSync(command, { stdio: 'pipe' });
  } catch {
    failed = true;
  } finally {
    writeFileSync(file, original);
  }
  console.log(`${failed ? 'detectado   ' : 'NO DETECTADO'} ${name}`);
  ok &&= failed;
}
process.exit(ok ? 0 : 1);
