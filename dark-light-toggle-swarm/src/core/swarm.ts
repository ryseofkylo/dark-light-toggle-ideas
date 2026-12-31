import type { Color, Picture, Sampler } from './pictures';
import { createSampler } from './pictures';
import { createRandom } from './random';

export interface Surfaces {
  /** Color de la Luna, equirectangular con la longitud 0 en el centro. */
  readonly moonColor: Picture;
  /** Pendientes de la Luna: rojo hacia el este, verde hacia el norte. */
  readonly moonRelief: Picture;
  /** Brillo del Sol en 304 Å, con el centro en el medio y `SUN_EDGE` radios hasta el borde de la imagen. */
  readonly sun: Picture;
  /** Dónde hay llamaradas fuera del disco. Mismo encuadre. */
  readonly flares: Picture;
}

/** Una sola lista de partículas. Cada una tiene un lugar en la luna y otro en el sol. */
export interface Swarm {
  readonly count: number;
  /** 4 valores: distancia al centro en radios, ángulo, profundidad y tamaño en radios. */
  readonly moon: Float32Array;
  /** 4 valores: distancia, ángulo que falta girar, profundidad y tamaño. */
  readonly sun: Float32Array;
  /** Color final en cada lado, RGB lineal. */
  readonly moonTint: Float32Array;
  readonly sunTint: Float32Array;
  /** 4 valores: turno, órbita, desvío y capa (0 interior, 1 superficie). */
  readonly seed: Float32Array;
}

interface Place { x: number; y: number; z: number; size: number; tint: Color }

export const SUN_EDGE = 1.24;
/** Un cuarto de las partículas arma el cuerpo, por debajo de la superficie: tapa el fondo entre los granos. */
const CORE_SHARE = 0.24;
const FLARE_SHARE = 0.07;
const SEED = 7;

const clamp = (v: number, low = 0, high = 1): number => Math.min(high, Math.max(low, v));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (from: number, to: number, v: number): number => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gray = (c: Color): number => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
const DEG = Math.PI / 180;

/** Punto del disco donde cae un lugar de la Luna, vista desde Mendoza: el sur arriba y el este a la izquierda. */
export function moonPoint(latitude: number, longitude: number): { x: number; y: number; z: number } {
  const [a, b] = [latitude * DEG, longitude * DEG];
  return { x: -Math.cos(a) * Math.sin(b), y: -Math.sin(a), z: Math.cos(a) * Math.cos(b) };
}

/** Alrededor de Tycho los granos son más finos: si no, el cráter y sus rayos no se distinguen. */
const TYCHO = moonPoint(-43.3, -11.4);
const TYCHO_REACH = 0.2;
const TYCHO_PULL = 0.42;
const TYCHO_CONTRAST = 1.1;
const TYCHO_CONTRAST_REACH = 0.42;

/** Dirección de la luz de la Luna: de costado, dejando a Tycho iluminado. */
const LIGHT = ((): Color => {
  const [x, y, z] = [-0.7, 0.38, 0.6];
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
})();
const RELIEF = 3.8;

interface MoonSamplers { color: Sampler; fineColor: Sampler; soft: Sampler; relief: Sampler; fineRelief: Sampler; peak: number }

function shadeMoon(s: MoonSamplers, x: number, y: number, z: number): Color {
  // De la pantalla a la Luna: el sur arriba.
  const o: Color = [-x, -y, z];
  const u = Math.atan2(o[0], o[2]) / (2 * Math.PI) + 0.5;
  const v = 0.5 - Math.asin(clamp(o[1], -1, 1)) / Math.PI;
  const fine = Math.exp(-(((x - TYCHO.x) ** 2 + (y - TYCHO.y) ** 2) / TYCHO_REACH ** 2));
  const blend = (a: Color, b: Color): Color => [mix(a[0], b[0], fine), mix(a[1], b[1], fine), mix(a[2], b[2], fine)];
  const albedo = blend(s.color(u, v), s.fineColor(u, v)).map(linear) as Color;
  const relief = blend(s.relief(u, v), s.fineRelief(u, v));
  const slope = (channel: number): number => {
    const d = channel * 2 - 1;
    return (d * 0.25) / Math.max(1 - Math.abs(d), 0.05) * RELIEF;
  };
  const [toEast, toNorth] = [slope(relief[0]), slope(relief[1])];
  const l = Math.hypot(o[0], o[2]) || 1;
  const east: Color = [o[2] / l, 0, -o[0] / l];
  const north: Color = [o[1] * east[2], o[2] * east[0] - o[0] * east[2], -o[1] * east[0]];
  const bump: Color = [
    o[0] - east[0] * toEast - north[0] * toNorth,
    o[1] - north[1] * toNorth,
    o[2] - east[2] * toEast - north[2] * toNorth,
  ];
  const facing = (-bump[0] * LIGHT[0] - bump[1] * LIGHT[1] + bump[2] * LIGHT[2]) / Math.hypot(...bump);
  const day = x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2];
  const lit = clamp((facing + 0.04) / 1.04) ** 0.8 * smooth(-0.06, 0.16, day);

  // Contraste local: a este tamaño, sin reforzarlo, los rayos de Tycho se pierden.
  const g = gray(albedo);
  const around = gray(s.soft(u, v).map(linear) as Color);
  // En el sur la escala se mide contra Tycho: él queda igual, y lo que es menos claro se oscurece.
  const south = Math.exp(-(((x - TYCHO.x) ** 2 + (y - TYCHO.y) ** 2) / TYCHO_CONTRAST_REACH ** 2));
  const punch = clamp(g / Math.max(around, 1e-3), 0.5, 1.9) ** 1.8 * clamp(g / s.peak, 0.3, 1.15) ** (TYCHO_CONTRAST * south);
  const shade = (channel: number, direct: number, sky: number): number => {
    // El color de NASA está realzado: se baja la saturación hasta lo que ve el ojo.
    const light = mix(g, channel, 0.45) ** 1.7 * 1.72 * punch * (lit * direct + sky);
    return light / (1 + light * 0.42);
  };
  return [shade(albedo[0], 2.1, 0.05), shade(albedo[1], 2.02, 0.06), shade(albedo[2], 1.88, 0.09)];
}

/** Del rojo oscuro de los filamentos al dorado pálido de las regiones activas. Nunca llega al blanco. */
const HEAT: readonly (readonly [number, number, number, number])[] = [
  [0, 58, 8, 4], [0.16, 112, 18, 6], [0.34, 186, 44, 8], [0.52, 232, 88, 14], [0.7, 250, 144, 34], [0.86, 255, 196, 84], [1, 255, 232, 168],
];

export function heatColor(value: number): Color {
  const t = clamp(value);
  const next = Math.max(1, HEAT.findIndex((stop) => stop[0] >= t));
  const [a, b] = [HEAT[next - 1], HEAT[next]];
  if (!a || !b) throw new Error('Paleta incompleta');
  const k = (t - a[0]) / (b[0] - a[0]);
  return [linear(mix(a[1], b[1], k) / 255), linear(mix(a[2], b[2], k) / 255), linear(mix(a[3], b[3], k) / 255)];
}

function shadeSun(sun: Sampler, x: number, y: number, z: number): Color {
  const [value] = sun(0.5 + x / (2 * SUN_EDGE), 0.5 - y / (2 * SUN_EDGE));
  const t = clamp((value - 0.15) / 0.5) ** 0.82;
  // En ultravioleta el borde brilla un poco más: se atraviesa más atmósfera.
  return heatColor(clamp(t * 1.02 + 0.02 + 0.1 * (1 - z) ** 2.2));
}

export function createSwarm(surfaces: Surfaces, count: number): Swarm {
  const random = createRandom(SEED);
  const core = Math.round(count * CORE_SHARE);
  const surface = count - core;
  const flareCount = Math.round(count * FLARE_SHARE);
  /** Separación entre granos vecinos, en radios. */
  const spacing = Math.sqrt(Math.PI / surface);
  const grain = spacing / 2;

  const around = (2 * Math.PI) / spacing;
  const fineColor = createSampler(surfaces.moonColor, around * 5.2, true);
  const moonSamplers: MoonSamplers = {
    color: createSampler(surfaces.moonColor, around * 2.6, true),
    fineColor,
    soft: createSampler(surfaces.moonColor, 48, true),
    relief: createSampler(surfaces.moonRelief, around * 2.6, true),
    fineRelief: createSampler(surfaces.moonRelief, around * 5.2, true),
    peak: Math.max(gray(fineColor(0.5 - 11.4 / 360, 0.5 + 43.3 / 180).map(linear) as Color), 1e-3),
  };
  const sunSampler = createSampler(surfaces.sun, (2 * SUN_EDGE / spacing) * 1.5, false);

  /** Espiral de Fibonacci desordenada: pareja, pero sin un patrón que se note. */
  const disc = (n: number, edge: number, radius: number, disorder: number, put: (x: number, y: number, z: number) => Place): Place[] =>
    Array.from({ length: n }, (_, i) => {
      const u = (i + 0.5) / n;
      const r = Math.sqrt(1 - (1 - u) ** edge) * radius;
      const angle = i * 2.399963229728653;
      const jitter = (2 * disorder) / Math.sqrt(n);
      const x = r * Math.cos(angle) + (random() - 0.5) * jitter;
      const y = r * Math.sin(angle) + (random() - 0.5) * jitter;
      const inside = Math.min(1, (radius * 0.998) / Math.max(Math.hypot(x, y), 1e-9));
      return put(x * inside, y * inside, Math.sqrt(Math.max(0, 1 - (x * x + y * y) * inside * inside)));
    });

  const moonSurface = disc(surface, 1.22, 1, 0.62, (px, py) => {
    const [dx, dy] = [px - TYCHO.x, py - TYCHO.y];
    const d2 = (dx * dx + dy * dy) / TYCHO_REACH ** 2;
    const pull = TYCHO_PULL * Math.exp(-d2);
    const [x, y] = [TYCHO.x + dx * (1 - pull), TYCHO.y + dy * (1 - pull)];
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const tint = shadeMoon(moonSamplers, x, y, z);
    // El tamaño acompaña a la separación que queda después de juntarlos.
    const tight = Math.sqrt((1 - pull) * (1 - pull * (1 - 2 * d2)));
    return { x, y, z, tint, size: grain * tight * (0.8 + 0.42 * clamp(gray(tint) * 1.3) ** 0.5) };
  });
  const moonCore = disc(core, 1.1, 0.955, 0.3, (x, y, z) => {
    const c = shadeMoon(moonSamplers, x, y, z);
    return { x, y, z, size: grain * 3.4, tint: [c[0] * 0.42, c[1] * 0.42, c[2] * 0.42] };
  });
  const sunSurface = disc(surface - flareCount, 1.22, 1, 0.62, (x, y, z) => {
    const tint = shadeSun(sunSampler, x, y, z);
    return { x, y, z, tint, size: grain * (0.86 + 0.34 * clamp(gray(tint) * 1.4) ** 0.5) };
  });
  const sunCore = disc(core, 1.1, 0.955, 0.3, (x, y, z) => {
    const c = shadeSun(sunSampler, x, y, z);
    return { x, y, z, size: grain * 3.4, tint: [c[0] * 0.62, c[1] * 0.42, c[2] * 0.3] };
  });

  const out: Swarm = {
    count,
    moon: new Float32Array(count * 4),
    sun: new Float32Array(count * 4),
    moonTint: new Float32Array(count * 3),
    sunTint: new Float32Array(count * 3),
    seed: new Float32Array(count * 4),
  };
  let slot = 0;
  // Primero el cuerpo y encima la superficie: se dibujan en este orden.
  const join = (moons: Place[], suns: Place[], sectors: number, layer: number): void => {
    const [a, b] = [bySector(moons, sectors, random), bySector(suns, sectors, random)];
    a.forEach((m, i) => {
      const s = b[i];
      if (!s) throw new Error('Los dos lados tienen distinta cantidad');
      const [from, to] = [Math.atan2(m.y, m.x), Math.atan2(s.y, s.x)];
      const turn = to - from - 2 * Math.PI * Math.round((to - from) / (2 * Math.PI));
      out.moon.set([Math.hypot(m.x, m.y), from, m.z, m.size], slot * 4);
      out.sun.set([Math.hypot(s.x, s.y), turn, s.z, s.size], slot * 4);
      out.moonTint.set(m.tint, slot * 3);
      out.sunTint.set(s.tint, slot * 3);
      out.seed.set([random(), random() ** 0.64, random(), layer], slot * 4);
      slot++;
    });
  };
  join(moonCore, sunCore, 40, 0);
  join(moonSurface, [...sunSurface, ...createFlares(surfaces.flares, flareCount, grain, random)], 90, 1);
  return out;
}

/**
 * Parejas por ángulo con la distancia barajada: ninguna partícula tiene su lugar del sol donde ya estaba en la luna.
 * Así el cambio es un viaje y no un fundido.
 */
function bySector(places: Place[], sectors: number, random: () => number): Place[] {
  const groups = Array.from({ length: sectors }, (): Place[] => []);
  for (const p of places) {
    const turn = Math.atan2(p.y, p.x) / (2 * Math.PI) + 0.5;
    groups[Math.min(sectors - 1, Math.floor(turn * sectors))]?.push(p);
  }
  for (const group of groups) {
    for (let i = group.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const [a, b] = [group[i], group[j]];
      if (a && b) [group[i], group[j]] = [b, a];
    }
  }
  return groups.flat();
}

/** Siembra las llamaradas donde la imagen de NASA tiene luz fuera del disco. */
function createFlares(map: Picture, count: number, grain: number, random: () => number): Place[] {
  const total = new Float64Array(map.width * map.height);
  let sum = 0;
  for (let i = 0; i < total.length; i++) {
    const [px, py] = [(i % map.width) + 0.5, Math.floor(i / map.width) + 0.5];
    const r = Math.hypot(px / map.width - 0.5, py / map.height - 0.5) * 2 * SUN_EDGE;
    if (r > 1 && r < SUN_EDGE - 0.03) sum += ((map.data[i * 4] ?? 0) / 255) ** 1.5 + 0.02 * (1 - smooth(1, 1.025, r));
    total[i] = sum;
  }
  return Array.from({ length: count }, () => {
    const target = random() * sum;
    let [low, high] = [0, total.length - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((total[middle] ?? 0) > target) high = middle;
      else low = middle + 1;
    }
    const x = (((low % map.width) + random()) / map.width - 0.5) * 2 * SUN_EDGE;
    const y = (0.5 - (Math.floor(low / map.width) + random()) / map.height) * 2 * SUN_EDGE;
    const strength = (map.data[low * 4] ?? 0) / 255;
    return { x, y, z: 0, size: grain * (0.62 + 0.4 * random()), tint: heatColor(0.3 + 0.34 * strength) };
  });
}
