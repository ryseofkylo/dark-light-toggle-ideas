/** Posición aparente del cielo desde Mendoza. Ángulos en radianes. Tiempo en milisegundos Unix (UTC). */
export const MENDOZA = { latitude: -32.89, longitude: -68.84, zone: 'America/Argentina/Mendoza' } as const;

export const DEG = Math.PI / 180;
const ARCSEC = DEG / 3600;

export interface Horizontal {
  readonly altitude: number;
  /** Desde el norte hacia el este: 0 norte, π/2 este, π sur, 3π/2 oeste. */
  readonly azimuth: number;
}

/** Siglos julianos desde J2000. No distingue UTC de tiempo terrestre: 70 s no mueven nada visible. */
function centuries(ms: number): number {
  return (ms / 86_400_000 + 2440587.5 - 2451545) / 36525;
}

/** Tiempo sidéreo medio en Greenwich (Meeus, cap. 12). */
export function greenwichSiderealTime(ms: number): number {
  const t = centuries(ms);
  const degrees = 280.46061837 + 360.98564736629 * t * 36525 + 0.000387933 * t * t - (t * t * t) / 38710000;
  return (((degrees % 360) + 360) % 360) * DEG;
}

export type Matrix = readonly [number, number, number, number, number, number, number, number, number];

/** Precesión IAU 1976, de J2000 a la fecha: el eje de la Tierra se movió 0,37° de 2000 a 2026. */
export function precession(ms: number): Matrix {
  const t = centuries(ms);
  const zeta = (2306.2181 * t + 0.30188 * t * t + 0.017998 * t ** 3) * ARCSEC;
  const z = (2306.2181 * t + 1.09468 * t * t + 0.018203 * t ** 3) * ARCSEC;
  const theta = (2004.3109 * t - 0.42665 * t * t - 0.041833 * t ** 3) * ARCSEC;
  const [cx, sx, cz, sz, ct, st] = [Math.cos(zeta), Math.sin(zeta), Math.cos(z), Math.sin(z), Math.cos(theta), Math.sin(theta)];
  return [
    cx * ct * cz - sx * sz, -sx * ct * cz - cx * sz, -st * cz,
    cx * ct * sz + sx * cz, -sx * ct * sz + cx * cz, -st * sz,
    cx * st, -sx * st, ct,
  ];
}

const IDENTITY: Matrix = [1, 0, 0, 0, 1, 0, 0, 0, 1];

/** Convierte ascensión recta y declinación en altura y acimut, para un instante y un lugar. */
export function createHorizon(ms: number, latitude: number, longitude: number, frame: 'j2000' | 'date' = 'j2000') {
  const m = frame === 'j2000' ? precession(ms) : IDENTITY;
  const sidereal = greenwichSiderealTime(ms) + longitude * DEG;
  const sinLat = Math.sin(latitude * DEG);
  const cosLat = Math.cos(latitude * DEG);
  const cosSid = Math.cos(sidereal);
  const sinSid = Math.sin(sidereal);
  return (ra: number, dec: number): Horizontal => {
    const x0 = Math.cos(dec) * Math.cos(ra);
    const y0 = Math.cos(dec) * Math.sin(ra);
    const z0 = Math.sin(dec);
    const x = m[0] * x0 + m[1] * y0 + m[2] * z0;
    const y = m[3] * x0 + m[4] * y0 + m[5] * z0;
    const z = m[6] * x0 + m[7] * y0 + m[8] * z0;
    // Giro diario: `south` apunta al ecuador sobre el meridiano, `west` al oeste.
    const meridian = x * cosSid + y * sinSid;
    const west = x * sinSid - y * cosSid;
    const up = meridian * cosLat + z * sinLat;
    const north = z * cosLat - meridian * sinLat;
    const azimuth = Math.atan2(-west, north);
    return { altitude: Math.asin(Math.min(1, Math.max(-1, up))), azimuth: azimuth < 0 ? azimuth + 2 * Math.PI : azimuth };
  };
}

/** Altura del centro del Sol, con la fórmula corta del Astronomical Almanac (error menor a 0,02°). */
export function sunAltitude(ms: number, latitude: number, longitude: number): number {
  const days = centuries(ms) * 36525;
  const anomaly = (357.528 + 0.9856003 * days) * DEG;
  const lon = (280.46 + 0.9856474 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * DEG;
  const tilt = (23.439 - 0.0000004 * days) * DEG;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(lon), Math.cos(lon));
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lon));
  return createHorizon(ms, latitude, longitude, 'date')(ra, dec).altitude;
}

/** Fecha y hora de pared en Mendoza para un instante. */
export function localParts(ms: number): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: MENDOZA.zone, hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** Instante que corresponde a una fecha y hora de pared en Mendoza. */
export function fromLocal(date: string, time: string): number {
  const wall = Date.parse(`${date}T${time}:00Z`);
  // El desfase puede cambiar según la fecha: se mide, no se supone. Dos vueltas cubren un cambio de horario.
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const seen = localParts(guess);
    guess += wall - Date.parse(`${seen.date}T${seen.time}:00Z`);
  }
  return guess;
}

/** Borde superior del Sol en el horizonte, con refracción. */
const SUNRISE = -0.833 * DEG;

/** Instante cuyo cielo se muestra: el pedido si es de noche, o las 22:00 de esa fecha si es de día. */
export function skyInstant(ms: number): number {
  return sunAltitude(ms, MENDOZA.latitude, MENDOZA.longitude) > SUNRISE ? fromLocal(localParts(ms).date, '22:00') : ms;
}

/** Aplica la fecha y la hora fijadas por URL. Sin hora, las 22:00. Sin fecha, la de hoy. */
export function requestedInstant(now: number, date: string | null, time: string | null): number {
  if (date === null && time === null) return now;
  return fromLocal(date ?? localParts(now).date, time ?? '22:00');
}
