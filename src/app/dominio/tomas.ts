import { claveDe, diaDe, diasEntre, enMinuto, HORA, inicioDia, sumarDias } from './tiempo';
import { Apunte, EstadoToma, Medicina, Pauta, Toma, Version } from './tipos';

const DIAS_ATRAS = 7;
type PautaDias = Extract<Pauta, { tipo: 'dias' }>;

/** Versión de la pauta que valía en ese momento. La primera vale también hacia atrás. */
export function versionEn(m: Medicina, t: number): Version {
  return m.versiones.findLast((v) => v.desde <= t) ?? m.versiones[0];
}

/** Apuntes vivos de una medicina, del más antiguo al más reciente. */
export function apuntesDe(m: Medicina, apuntes: Apunte[]): Apunte[] {
  return apuntes.filter((a) => a.medicinaId === m.id && !a.borrado).sort((a, b) => a.hora - b.hora);
}

/** Próxima toma de una pauta suelta o de «cada X horas»; null si no hay o si va por días. */
export function siguiente(m: Medicina, apuntes: Apunte[]): number | null {
  const suyos = apuntesDe(m, apuntes);
  const { pauta } = m.versiones.at(-1)!;
  if (pauta.tipo === 'cada') {
    // Tras editar, el plan nuevo empieza en su primera toma y no mira lo apuntado antes
    const u = suyos.filter((a) => a.version === m.versiones.length - 1).at(-1);
    if (!u) return pauta.primera;
    return (u.estado === 'no' || u.mantenerPlan ? u.prevista : u.hora) + pauta.horas * HORA;
  }
  if (pauta.tipo === 'suelta') {
    const pendientes = previstasPendientes(pauta, suyos);
    if (pendientes.length) return Math.min(...pendientes);
    const u = suyos.findLast((a) => a.estado === 'tomada');
    return u && pauta.cadaHoras ? u.hora + pauta.cadaHoras * HORA : null;
  }
  return null;
}

function previstasPendientes(p: Extract<Pauta, { tipo: 'suelta' }>, suyos: Apunte[]): number[] {
  return (p.previstas ?? []).filter((t) => !suyos.some((a) => a.prevista === t));
}

function tocaEseDia(p: PautaDias, dia: number): boolean {
  if (p.semana) return p.semana.includes((new Date(dia).getDay() + 6) % 7);
  return diasEntre(diaDe(p.dia), dia) % (p.cada ?? 1) === 0;
}

/** Tomas hechas y pendientes en [desde, hasta), por orden de hora. */
export function tomasEntre(m: Medicina, apuntes: Apunte[], desde: number, hasta: number, ahora: number): Toma[] {
  const suyos = apuntesDe(m, apuntes);
  const tomas: Toma[] = suyos
    .filter((a) => a.hora >= desde && a.hora < hasta)
    .map((a) => ({ medicina: m, hora: a.hora, estado: a.estado, cantidad: a.cantidad, clave: a.clave, apunte: a }));
  if (!m.parada) {
    const pendiente = (hora: number, cantidad: string, estado?: EstadoToma, clave?: string) => {
      if (hora >= desde && hora < hasta)
        tomas.push({ medicina: m, hora, estado: estado ?? (hora <= ahora ? 'toca' : 'luego'), cantidad, clave });
    };
    const claves = new Set(suyos.map((a) => a.clave));
    m.versiones.forEach((v, i) => {
      if (v.pauta.tipo !== 'dias') return;
      const p = v.pauta;
      const a = Math.max(desde, diaDe(p.dia), v.desde);
      const b = Math.min(hasta, p.fin ?? Infinity, m.versiones[i + 1]?.desde ?? Infinity);
      for (let dia = inicioDia(a); dia < b; dia = sumarDias(dia, 1)) {
        if (!tocaEseDia(p, dia)) continue;
        for (const t of p.tomas) {
          const hora = enMinuto(dia, t.minuto);
          const clave = claveDe(dia, t.minuto);
          if (hora >= a && hora < b && !claves.has(clave)) pendiente(hora, t.cantidad ?? v.cantidad, undefined, clave);
        }
      }
    });
    const { pauta, cantidad } = m.versiones.at(-1)!;
    const sig = siguiente(m, apuntes);
    if (sig !== null && pauta.tipo === 'suelta') {
      const previstas = previstasPendientes(pauta, suyos);
      previstas.forEach((t) => pendiente(t, cantidad));
      if (!previstas.length) pendiente(sig, cantidad, 'repetible');
    }
    if (sig !== null && pauta.tipo === 'cada') {
      const fin = pauta.fin ?? Infinity;
      const paso = pauta.horas * HORA;
      if (sig < fin) pendiente(sig, cantidad);
      // De las que ya pasaron solo queda pendiente la primera; las demás dependen de ella
      const saltos = Math.max(1, Math.floor((Math.max(ahora, desde - 1) - sig) / paso) + 1);
      for (let t = sig + saltos * paso; t < Math.min(hasta, fin); t += paso) pendiente(t, cantidad);
    }
  }
  return tomas.sort((a, b) => a.hora - b.hora);
}

/** Lo pendiente de días anteriores: los últimos 7 días, y siempre las de «cada X horas», que frenan su plan. */
export function sinApuntarDeAntes(ms: Medicina[], apuntes: Apunte[], ahora: number): Toma[] {
  const hoy = inicioDia(ahora);
  const limite = sumarDias(ahora, -DIAS_ATRAS);
  return ms
    .flatMap((m) => {
      const cada = m.versiones.at(-1)!.pauta.tipo === 'cada';
      const sig = cada ? siguiente(m, apuntes)! : limite;
      return tomasEntre(m, apuntes, Math.min(limite, sig), hoy, ahora).filter((t) => t.hora >= limite || !t.clave);
    })
    .filter((t) => t.estado === 'toca')
    .sort((a, b) => a.hora - b.hora);
}

/** Las tomas «si hace falta» no cuentan. */
export function resumen(tomas: Toma[]): { hechas: number; total: number; pendientes: number } {
  const cuentan = tomas.filter((t) => t.estado !== 'repetible');
  return {
    hechas: cuentan.filter((t) => t.estado === 'tomada').length,
    total: cuentan.length,
    pendientes: cuentan.filter((t) => t.estado === 'toca' || t.estado === 'luego').length,
  };
}

export type Centro = { tipo: 'antes' | 'toca' | 'falta' | 'repetible'; toma: Toma } | { tipo: 'listo' };

/** Pendientes de antes que además esconden otra de hoy: en «cada X horas», la siguiente no sale hasta resolver la primera. */
function escondeOtra(t: Toma, ahora: number): boolean {
  const { pauta } = t.medicina.versiones.at(-1)!;
  return pauta.tipo === 'cada' && t.hora + pauta.horas * HORA <= ahora;
}

/** Lo más urgente de hoy, para el centro del reloj. Lo de antes va en su lista, salvo si esconde una toma de hoy. */
export function centro(antes: Toma[], hoy: Toma[], ahora: number): Centro {
  const primera = (tipo: Exclude<Centro['tipo'], 'listo'>, toma?: Toma): Centro | null =>
    toma ? { tipo, toma } : null;
  return (
    primera(
      'toca',
      hoy.find((t) => t.estado === 'toca'),
    ) ??
    primera(
      'antes',
      antes.find((t) => escondeOtra(t, ahora)),
    ) ??
    primera(
      'falta',
      hoy.find((t) => t.estado === 'luego' || (t.estado === 'repetible' && t.hora > ahora)),
    ) ??
    primera(
      'repetible',
      hoy.find((t) => t.estado === 'repetible'),
    ) ?? { tipo: 'listo' }
  );
}
