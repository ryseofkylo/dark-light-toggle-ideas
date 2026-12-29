// Reduce el catálogo HYG 4.2 a un binario chico para la web.
// Uso: node scripts/build-stars.mjs [ruta a hygdata_v42.csv.gz]   (sin ruta, lo descarga a .cache/)
// Cabecera de 12 bytes: 'HYG1', cantidad de estrellas uint32, suma FNV-1a de los datos uint32.
// Después, 6 bytes por estrella, de la más brillante a la más tenue:
//   ascensión recta uint16 (0..65536 = 0..24 h), declinación int16 (±32767 = ±90°),
//   magnitud uint8 ((mag + 2) * 25), índice de color B−V uint8 ((bv + 0.5) * 80)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const SOURCE = 'https://www.astronexus.com/downloads/catalogs/hygdata_v42.csv.gz';
const FAINTEST = 7.5;

let path = process.argv[2];
if (!path) {
  path = '.cache/hygdata_v42.csv.gz';
  if (!existsSync(path)) {
    const response = await fetch(SOURCE);
    if (!response.ok) throw new Error(`${SOURCE} respondió ${response.status}`);
    mkdirSync('.cache', { recursive: true });
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  }
}

const [header, ...lines] = gunzipSync(readFileSync(path)).toString('utf8').trim().split(/\r?\n/);
const split = (line) => [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => m[2] ?? m[1]);
const column = Object.fromEntries(split(header).map((name, i) => [name, i]));

const stars = lines
  .map((line) => split(line))
  .map((c) => ({
    name: c[column.proper], ra: Number(c[column.ra]), dec: Number(c[column.dec]),
    mag: Number(c[column.mag]), bv: c[column.ci] === '' ? 0.6 : Number(c[column.ci]),
  }))
  .filter((s) => s.name !== 'Sol' && s.mag <= FAINTEST)
  .sort((a, b) => a.mag - b.mag);
if (stars.some((s) => ![s.ra, s.dec, s.mag, s.bv].every(Number.isFinite))) throw new Error('Fila ilegible');

const out = Buffer.alloc(stars.length * 6);
const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));
stars.forEach((s, i) => {
  out.writeUInt16LE(Math.round((s.ra / 24) * 65536) % 65536, i * 6);
  out.writeInt16LE(Math.round((s.dec / 90) * 32767), i * 6 + 2);
  out.writeUInt8(byte((s.mag + 2) * 25), i * 6 + 4);
  out.writeUInt8(byte((s.bv + 0.5) * 80), i * 6 + 5);
});
let hash = 0x811c9dc5;
for (const b of out) hash = Math.imul(hash ^ b, 0x01000193) >>> 0;
const head = Buffer.alloc(12);
head.write('HYG1', 'latin1');
head.writeUInt32LE(stars.length, 4);
head.writeUInt32LE(hash, 8);
writeFileSync('src/data/stars.bin', Buffer.concat([head, out]));

// Índices de estrellas con nombre: solo para las pruebas.
const names = Object.fromEntries(stars.flatMap((s, i) => (s.name ? [[s.name, i]] : [])));
writeFileSync('tests/fixtures/star-names.json', JSON.stringify(names, null, 1) + '\n');
console.log(`${stars.length} estrellas, ${out.length} bytes`);
