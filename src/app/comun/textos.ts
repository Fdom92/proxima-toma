import { textoFecha } from '../dominio/tiempo';
import { Medicina, Toma } from '../dominio/tipos';
import { mayuscula } from './colores';

/** Lo que dice la pauta: «5 ml, se puede repetir tras 8 h». */
export function textoPauta(m: Medicina, cantidad: string): string {
  const { pauta } = m.versiones.at(-1)!;
  const cada =
    pauta.tipo === 'cada'
      ? `cada ${pauta.horas} h`
      : pauta.tipo === 'suelta' && pauta.cadaHoras
        ? `se puede repetir tras ${pauta.cadaHoras} h`
        : '';
  const fin = pauta.tipo !== 'suelta' && pauta.fin ? `hasta el ${textoFecha(pauta.fin)}` : '';
  const partes = [cantidad, cada, fin].filter(Boolean).join(', ');
  return partes ? mayuscula(partes) + '.' : '';
}

/** «Paracetamol de Martín», o solo la medicina si en casa hay una persona. */
export function textoToma(t: Pick<Toma, 'medicina'>, persona: string | undefined, varias: boolean): string {
  return varias && persona ? `${t.medicina.nombre} de ${persona}` : t.medicina.nombre;
}
