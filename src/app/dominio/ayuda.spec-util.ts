// Ayudas para los tests: horas locales legibles y registros mínimos
import { Apunte, Medicina, Pauta, Temperatura, Toma } from './tipos';
import { claveLocal } from './tiempo';

export const hora = (t: string): number => new Date(t.replace(' ', 'T')).getTime();
export const DIA = '2027-01-10';
export const h = (hhmm: string, dia = DIA): number => hora(`${dia} ${hhmm}`);

let n = 0;
const registro = () => ({ id: `r${++n}`, cambiado: 0, dispositivo: 'x' });
export const medicina = (pauta: Pauta, extra: Partial<Medicina> = {}): Medicina => ({
  ...registro(),
  personaId: 'yo',
  nombre: 'Medicina',
  versiones: [{ desde: 0, cantidad: '1', pauta }],
  ...extra,
});
export const apunte = (m: Medicina, real: number, prevista = real, extra: Partial<Apunte> = {}): Apunte => ({
  ...registro(),
  medicinaId: m.id,
  hora: real,
  prevista,
  version: m.versiones.findLastIndex((v) => v.desde <= real),
  estado: 'tomada',
  cantidad: '1',
  ...(m.versiones.at(-1)!.pauta.tipo === 'dias' ? { clave: claveLocal(prevista) } : {}),
  ...extra,
});
export const temperatura = (hora: number, grados: number, extra: Partial<Temperatura> = {}): Temperatura => ({
  ...registro(),
  personaId: 'yo',
  hora,
  grados,
  ...extra,
});
export const toma = (m: Medicina, t: number, extra: Partial<Toma> = {}): Toma => ({
  medicina: m,
  hora: t,
  estado: 'toca',
  cantidad: '1',
  ...extra,
});
