export const MINUTO = 60_000;
export const HORA = 3_600_000;

const dos = (n: number) => String(n).padStart(2, '0');

/** Las 00:00 locales del día de `t`. */
export function inicioDia(t: number): number {
  return new Date(t).setHours(0, 0, 0, 0);
}

/** Las 00:00 locales `n` días después. No suma 24 h: hay días de 23 y de 25. */
export function sumarDias(t: number, n: number): number {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
}

export function enMinuto(dia: number, minuto: number): number {
  return new Date(dia).setHours(0, minuto, 0, 0);
}

export function minutoDe(t: number): number {
  const d = new Date(t);
  return d.getHours() * 60 + d.getMinutes();
}

/** Días de calendario entre dos momentos. */
export function diasEntre(a: number, b: number): number {
  return Math.round((inicioDia(b) - inicioDia(a)) / (24 * HORA));
}

export function textoMinuto(minuto: number): string {
  return `${dos(Math.floor(minuto / 60))}:${dos(minuto % 60)}`;
}

export function textoHora(t: number): string {
  return textoMinuto(minutoDe(t));
}

/** '2026-12-31T09:00', con la fecha local de `dia` y la hora pautada. */
export function claveDe(dia: number, minuto: number): string {
  const d = new Date(dia);
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${textoMinuto(minuto)}`;
}

/** Las 00:00 locales de una fecha 'AAAA-MM-DD'. */
export function diaDe(fecha: string): number {
  const [a, m, d] = fecha.split('-').map(Number);
  return new Date(a, m - 1, d).getTime();
}

export function claveLocal(t: number): string {
  return claveDe(t, minutoDe(t));
}

export function textoDuracion(ms: number): string {
  const m = Math.max(0, Math.round(ms / MINUTO));
  if (m >= 2880) return `${Math.floor(m / 1440)} días`;
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
}

export function textoFecha(t: number): string {
  return new Date(t).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Para sitios estrechos: «ayer» o «lun 4». */
export function textoDiaCorto(t: number, ahora: number): string {
  if (diasEntre(t, ahora) === 1) return 'ayer';
  return new Date(t).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' }).replace(',', '');
}

export function textoDia(t: number, ahora: number): string {
  const n = diasEntre(ahora, t);
  return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : textoFecha(t);
}
