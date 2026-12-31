import { horaPasada } from '../dominio/apuntar';
import { claveLocal, enMinuto, HORA, inicioDia, minutoDe, MINUTO, sumarDias, textoHora } from '../dominio/tiempo';
import { tomasEntre } from '../dominio/tomas';
import { Apunte, Medicina, Pauta } from '../dominio/tipos';

const DIA = 24 * HORA;
export type Tipo = Pauta['tipo'];

/** Lo que hay escrito en «Añadir medicación». */
export interface Formulario {
  nombre: string;
  personaId: string;
  cantidad: string;
  tipo: Tipo;
  // Una toma
  hora: string;
  ya: boolean;
  cadaHoras: number | null;
  maximo: number | null;
  // Cada X horas
  horas: number | null;
  primera: number;
  primeraTomada: boolean;
  // Por días
  frecuencia: 'todos' | 'alternos' | 'varios' | 'semana';
  cada: number | null;
  semana: number[];
  tomas: { minuto: number | null; cantidad: string }[];
  dias: number | null;
}

export function formularioNuevo(ahora: number, personaId: string, minuto?: number): Formulario {
  const hora = minuto === undefined ? ahora : enMinuto(ahora, minuto);
  return {
    nombre: '',
    personaId,
    cantidad: '',
    tipo: 'suelta',
    hora: textoHora(hora),
    ya: hora <= ahora,
    cadaHoras: null,
    maximo: null,
    horas: 8,
    primera: minuto ?? 480,
    primeraTomada: false,
    frecuencia: 'todos',
    cada: 7,
    semana: [(new Date(ahora).getDay() + 6) % 7],
    tomas: [{ minuto: minuto ?? 540, cantidad: '' }],
    dias: null,
  };
}

/** Formulario relleno con la pauta actual. `siguiente` es su próxima toma, si la tiene. */
export function desdeMedicina(m: Medicina, siguiente: number | null, ahora: number): Formulario {
  const { pauta, cantidad } = m.versiones.at(-1)!;
  const f: Formulario = {
    ...formularioNuevo(ahora, m.personaId),
    nombre: m.nombre,
    cantidad,
    tipo: pauta.tipo,
    dias: diasQueQuedan(pauta, siguiente ?? ahora),
  };
  switch (pauta.tipo) {
    case 'suelta':
      return { ...f, cadaHoras: pauta.cadaHoras ?? null, maximo: pauta.maximo ?? null };
    case 'cada':
      return { ...f, horas: pauta.horas, primera: minutoDe(siguiente ?? ahora) };
    case 'dias': {
      const cada = pauta.cada ?? 1;
      return {
        ...f,
        frecuencia: pauta.semana ? 'semana' : cada === 1 ? 'todos' : cada === 2 ? 'alternos' : 'varios',
        cada: cada > 2 ? cada : f.cada,
        semana: pauta.semana ?? f.semana,
        tomas: pauta.tomas.map((t) => ({ minuto: t.minuto, cantidad: t.cantidad ?? '' })),
      };
    }
  }
}

function diasQueQuedan(p: Pauta, desde: number): number | null {
  return p.tipo !== 'suelta' && p.fin ? Math.max(1, Math.ceil((p.fin - desde) / DIA)) : null;
}

const entre = (n: number | null, a: number, b: number) => n !== null && Number.isInteger(n) && n >= a && n <= b;

/** La próxima vez que sea esa hora; la de este mismo minuto vale. */
function horaProxima(minuto: number, ahora: number): number {
  const hoy = enMinuto(ahora, minuto);
  return hoy > ahora - MINUTO ? hoy : enMinuto(sumarDias(ahora, 1), minuto);
}

/**
 * Convierte el formulario en una pauta, o dice qué falta. `tomada` es la hora de la primera toma si ya se ha dado.
 * Al editar, lo que no se ha tocado conserva su momento exacto.
 */
export function crearPauta(
  f: Formulario,
  ahora: number,
  edita?: { medicina: Medicina; siguiente: number | null },
): { pauta: Pauta; tomada?: number } | { error: string } {
  if (!f.nombre.trim()) return { error: 'Elige o escribe la medicina.' };
  const previa = edita?.medicina.versiones.at(-1)!.pauta;

  if (f.tipo === 'suelta') {
    if (f.cadaHoras !== null && !entre(f.cadaHoras, 1, 72)) return { error: 'Las horas para repetir van de 1 a 72.' };
    if (f.maximo !== null && !entre(f.maximo, 1, 24)) return { error: 'El máximo en 24 horas va de 1 a 24.' };
    const pauta: Pauta = {
      tipo: 'suelta',
      ...(f.cadaHoras ? { cadaHoras: f.cadaHoras } : {}),
      ...(f.maximo ? { maximo: f.maximo } : {}),
    };
    if (edita)
      return {
        pauta: previa?.tipo === 'suelta' && previa.previstas ? { ...pauta, previstas: previa.previstas } : pauta,
      };
    if (!f.hora) return { error: 'Escribe la hora.' };
    const [h, m] = f.hora.split(':').map(Number);
    const minuto = h * 60 + m;
    return f.ya
      ? { pauta, tomada: horaPasada(minuto, ahora) }
      : { pauta: { ...pauta, previstas: [horaProxima(minuto, ahora)] } };
  }

  if (f.dias !== null && !entre(f.dias, 1, 365)) return { error: 'La duración va de 1 a 365 días.' };
  const finPrevio = previa && previa.tipo !== 'suelta' ? previa.fin : undefined;
  const mismaDuracion = !!previa && f.dias === diasQueQuedan(previa, edita!.siguiente ?? ahora);
  const conFin = <P extends Pauta>(pauta: P, fin?: number): P => (fin ? { ...pauta, fin } : pauta);

  if (f.tipo === 'cada') {
    if (!entre(f.horas, 3, 24)) return { error: 'El intervalo va de 3 a 24 horas.' };
    const sig = edita?.siguiente ?? null;
    const sinMover = previa?.tipo === 'cada' && sig !== null && minutoDe(sig) === f.primera;
    const primera = sinMover ? sig : f.primeraTomada ? horaPasada(f.primera, ahora) : horaProxima(f.primera, ahora);
    const fin = mismaDuracion ? finPrevio : f.dias ? primera + f.dias * DIA : undefined;
    return {
      pauta: conFin({ tipo: 'cada', horas: f.horas!, primera }, fin),
      ...(f.primeraTomada ? { tomada: primera } : {}),
    };
  }

  if (f.tomas.some((t) => t.minuto === null)) return { error: 'Escribe la hora.' };
  if (f.frecuencia === 'semana' && !f.semana.length) return { error: 'Elige al menos un día.' };
  if (f.frecuencia === 'varios' && !entre(f.cada, 2, 90)) return { error: 'Escribe cada cuántos días, de 2 a 90.' };
  const tomas = f.tomas
    .map((t) => ({ minuto: t.minuto!, ...(t.cantidad.trim() ? { cantidad: t.cantidad.trim() } : {}) }))
    .filter((t, i, l) => l.findIndex((x) => x.minuto === t.minuto) === i)
    .sort((a, b) => a.minuto - b.minuto);
  const cada = { todos: 1, alternos: 2, varios: f.cada!, semana: undefined }[f.frecuencia];
  const hoyQuedan = tomas.some((t) => enMinuto(ahora, t.minuto) >= ahora);
  const mismoTurno = previa?.tipo === 'dias' && previa.cada === cada && !previa.semana;
  const dia = mismoTurno
    ? previa.dia
    : claveLocal(cada && cada > 1 && !hoyQuedan ? sumarDias(ahora, 1) : ahora).slice(0, 10);
  const pauta = {
    tipo: 'dias' as const,
    dia,
    ...(cada ? { cada } : { semana: [...f.semana].sort((a, b) => a - b) }),
    tomas,
  };
  if (mismaDuracion || !f.dias) return { pauta: conFin(pauta, mismaDuracion ? finPrevio : undefined) };
  // Los días se cuentan en el calendario: con un cambio de hora por medio no sale una toma de más
  const prueba: Medicina = {
    id: '',
    cambiado: 0,
    dispositivo: '',
    personaId: '',
    nombre: '',
    versiones: [{ desde: ahora, cantidad: '', pauta }],
  };
  const primera = tomasEntre(prueba, [], ahora, sumarDias(ahora, 100), ahora)[0].hora;
  return { pauta: conFin(pauta, enMinuto(sumarDias(primera, f.dias), minutoDe(primera))) };
}

/** Al cambiar una pauta por días, si hoy saldrían más tomas de las que tiene un día. */
export function sobranHoy(m: Medicina, nueva: Pauta, apuntes: Apunte[], ahora: number): boolean {
  if (nueva.tipo !== 'dias' || m.versiones.at(-1)!.pauta.tipo !== 'dias') return false;
  const manana = sumarDias(ahora, 1);
  const antes = tomasEntre(m, apuntes, inicioDia(ahora), manana, ahora).filter((t) => t.apunte || t.hora < ahora);
  const claves = new Set(antes.map((t) => t.clave));
  const editada = { ...m, versiones: [...m.versiones, { desde: ahora, cantidad: '', pauta: nueva }] };
  const quedan = tomasEntre(editada, apuntes, ahora, manana, ahora).filter((t) => !t.apunte && !claves.has(t.clave));
  return quedan.length > 0 && antes.length + quedan.length > nueva.tomas.length;
}
