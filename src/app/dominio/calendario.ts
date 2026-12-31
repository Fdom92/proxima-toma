import { HORA, MINUTO, minutoDe, sumarDias } from './tiempo';
import { siguiente, tomasEntre } from './tomas';
import { Apunte, Medicina, Persona } from './tipos';

/** «Cada X horas» sin fecha de fin no se puede repetir en un calendario: se ponen los próximos días. */
export const DIAS_AVISOS = 14;
const DIA = 24 * HORA;
const DIAS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

const p2 = (n: number) => String(n).padStart(2, '0');
const utc = (t: number) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, '');
function local(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}T${p2(d.getHours())}${p2(d.getMinutes())}00`;
}
const escapar = (t: string) =>
  t
    .replace(/\\/g, '\\\\')
    .replace(/[;,]/g, '\\$&')
    .replace(/\r\n|[\r\n]/g, '\\n');

/** Parte las líneas de más de 75 bytes sin cortar una letra. */
function plegar(linea: string): string {
  const bytes = new TextEncoder();
  let salida = '';
  let usados = 0;
  for (const letra of linea) {
    const n = bytes.encode(letra).length;
    if (usados + n > 75) {
      salida += '\r\n ';
      usados = 1;
    }
    salida += letra;
    usados += n;
  }
  return salida;
}

interface Evento {
  id: string;
  inicio: string;
  regla?: string;
  cantidad: string;
}

function eventos(m: Medicina, apuntes: Apunte[], ahora: number): Evento[] {
  const { pauta, cantidad, desde } = m.versiones.at(-1)!;
  // Lo de ahora mismo ya no avisaría a tiempo
  const porVenir = (hasta: number) =>
    tomasEntre(m, apuntes, ahora + 1, hasta, ahora).filter((t) => !t.apunte && t.estado === 'luego');
  if (pauta.tipo !== 'dias') {
    const limite = pauta.tipo === 'suelta' ? Infinity : (pauta.fin ?? ahora + (DIAS_AVISOS + 1) * DIA);
    const tomas = porVenir(limite);
    const hasta = pauta.tipo === 'cada' && !pauta.fin && tomas.length ? tomas[0].hora + DIAS_AVISOS * DIA : limite;
    return tomas
      .filter((t) => t.hora < hasta)
      .map((t) => ({ id: String(t.hora / MINUTO), inicio: utc(t.hora), cantidad: t.cantidad }));
  }
  const proximas = porVenir(sumarDias(ahora, (pauta.cada ?? 7) + 7));
  const cada = pauta.cada ?? 1;
  const regla = [
    pauta.semana ? `FREQ=WEEKLY;BYDAY=${pauta.semana.map((d) => DIAS[d]).join()}` : 'FREQ=DAILY',
    cada > 1 && !pauta.semana ? `INTERVAL=${cada}` : '',
    pauta.fin ? `UNTIL=${local(pauta.fin - MINUTO)}` : '',
  ];
  return pauta.tomas.flatMap((x) => {
    const primera = proximas.find((t) => t.hora >= desde && minutoDe(t.hora) === x.minuto);
    if (!primera) return [];
    return [
      {
        id: `d${x.minuto}`,
        inicio: local(primera.hora),
        regla: regla.filter(Boolean).join(';'),
        cantidad: x.cantidad || cantidad,
      },
    ];
  });
}

/** Archivo de calendario con un aviso por toma. */
export function ics(m: Medicina, persona: Persona, apuntes: Apunte[], ahora: number): string {
  const quien = persona.nombre === 'Yo' ? '' : `, ${persona.nombre}`;
  const lineas = eventos(m, apuntes, ahora).flatMap((e) => {
    const titulo = escapar(m.nombre + quien + (e.cantidad ? ` (${e.cantidad})` : ''));
    return [
      'BEGIN:VEVENT',
      `UID:${m.id}-${e.id}@proxima-toma`,
      `SEQUENCE:${m.versiones.length - 1}`,
      `DTSTAMP:${utc(ahora)}`,
      `DTSTART:${e.inicio}`,
      'DURATION:PT5M',
      ...(e.regla ? [`RRULE:${e.regla}`] : []),
      `SUMMARY:${titulo}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${titulo}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    ];
  });
  return (
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Proxima toma//ES',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      ...lineas,
      'END:VCALENDAR',
    ]
      .map(plegar)
      .join('\r\n') + '\r\n'
  );
}

export function nombreArchivo(m: Medicina, persona: Persona): string {
  const nombre = `${m.nombre} ${persona.nombre}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${nombre || 'avisos'}.ics`;
}

/** Lo que se llevó al calendario, para saber si sigue valiendo. */
export interface AvisosPuestos {
  pauta: string;
  /** Solo «cada X horas»: una de sus tomas. */
  toma?: number;
  /** Último aviso; null si se repiten sin fin. */
  hasta: number | null;
  /** La pauta sigue después del último aviso. */
  sigue: boolean;
}

function huella(m: Medicina): string {
  const { cantidad, pauta } = m.versiones.at(-1)!;
  return JSON.stringify([m.nombre, cantidad, pauta.tipo === 'cada' ? { ...pauta, primera: 0 } : pauta]);
}

/** null si no hay tomas que avisar. */
export function avisosPuestos(m: Medicina, apuntes: Apunte[], ahora: number): AvisosPuestos | null {
  if (m.parada || !eventos(m, apuntes, ahora).length) return null;
  const { pauta } = m.versiones.at(-1)!;
  const base = { pauta: huella(m), sigue: false };
  if (pauta.tipo === 'suelta') return { ...base, hasta: Math.max(...pauta.previstas!) };
  if (pauta.tipo === 'dias') return { ...base, hasta: pauta.fin ?? null };
  return {
    ...base,
    toma: siguiente(m, apuntes)!,
    hasta: pauta.fin ?? ahora + DIAS_AVISOS * DIA,
    sigue: !pauta.fin,
  };
}

export type EstadoAvisos = 'antiguos' | 'acaban' | 'quitar' | null;

export function estadoAvisos(
  p: AvisosPuestos,
  m: Medicina | undefined,
  apuntes: Apunte[],
  ahora: number,
): EstadoAvisos {
  if (!m || m.parada) return p.hasta === null || p.hasta > ahora ? 'quitar' : null;
  const hoy = avisosPuestos(m, apuntes, ahora);
  if (!hoy) return null;
  if (hoy.pauta !== p.pauta) return 'antiguos';
  const { pauta } = m.versiones.at(-1)!;
  if (pauta.tipo !== 'cada') return null;
  // Unos minutos de retraso en cada toma no obligan a rehacer el calendario; media hora, sí
  const vuelta = pauta.horas * HORA;
  const desvio = (((hoy.toma! - p.toma!) % vuelta) + vuelta) % vuelta;
  if (Math.min(desvio, vuelta - desvio) >= 30 * MINUTO) return 'antiguos';
  return p.sigue && p.hasta! - ahora < 2 * DIA ? 'acaban' : null;
}
