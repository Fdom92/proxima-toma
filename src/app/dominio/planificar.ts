import { HORA, MINUTO, minutoDe } from './tiempo';

const CUARTO = 15 * MINUTO;

/** Las tomas que caen en las 24 h desde la primera, incluida ella. */
export function tomasDelPlan(primera: number, horas: number): number[] {
  return Array.from({ length: Math.ceil(24 / horas) }, (_, i) => primera + i * horas * HORA);
}

/** A la hora de dormirse y a la de despertarse se está despierto. */
export function enSueno(minuto: number, duerme: number, despierta: number): boolean {
  const desde = (x: number) => (x - duerme + 1440) % 1440;
  return desde(minuto) > 0 && desde(minuto) < desde(despierta);
}

/** El inicio, dentro de las próximas 24 h, con menos tomas durante el sueño; a igualdad, el más cercano. */
export function mejorInicio(horas: number, duerme: number, despierta: number, ahora: number): number {
  const base = Math.ceil(ahora / CUARTO) * CUARTO;
  const molestan = (t: number) => tomasDelPlan(t, horas).filter((x) => enSueno(minutoDe(x), duerme, despierta)).length;
  let mejor = base;
  for (let i = 1; i < 96; i++) if (molestan(base + i * CUARTO) < molestan(mejor)) mejor = base + i * CUARTO;
  return mejor;
}

export function aCuartos(t: number): number {
  return Math.round(t / CUARTO) * CUARTO;
}

/** Si las tomas caen todos los días a las mismas horas. */
export function horarioFijo(horas: number): boolean {
  return 24 % horas === 0;
}
