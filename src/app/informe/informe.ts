import { mayuscula } from '../comun/colores';
import { textoPauta } from '../comun/textos';
import { textoGrados } from '../dominio/temperatura';
import { inicioDia, MINUTO, sumarDias, textoFecha, textoHora, textoMinuto } from '../dominio/tiempo';
import { tomasEntre } from '../dominio/tomas';
import { Apunte, Medicina, Temperatura, Toma } from '../dominio/tipos';

export interface Fila {
  hora: string;
  texto: string;
  estado?: string;
  nota?: string;
}
export interface DiaInforme {
  titulo: string;
  filas: Fila[];
}
export interface Informe {
  nombre: string;
  periodo: string;
  medicinas: { nombre: string; pauta: string }[];
  tomas: DiaInforme[];
  temperaturas: DiaInforme[];
}

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** Lo apuntado de una persona en los últimos días, hoy incluido. Solo lo recoge: no lo interpreta. */
export function crearInforme(
  nombre: string,
  medicinas: Medicina[],
  apuntes: Apunte[],
  temperaturas: Temperatura[],
  dias: number,
  ahora: number,
): Informe {
  const desde = sumarDias(ahora, 1 - dias);
  const tomas = medicinas
    .flatMap((m) => tomasEntre(m, apuntes, desde, ahora + 1, ahora))
    .filter((t) => t.apunte || t.estado === 'toca')
    .sort((a, b) => a.hora - b.hora);
  const conTomas = new Set(tomas.map((t) => t.medicina.id));
  return {
    nombre,
    periodo: `Del ${textoFecha(desde)} al ${textoFecha(ahora)} de ${new Date(ahora).getFullYear()}`,
    medicinas: medicinas
      .filter((m) => conTomas.has(m.id) || !m.parada)
      .map((m) => ({
        nombre: m.nombre,
        pauta: pautaCompleta(m) + (m.parada ? ` Dejó de tomarse el ${textoFecha(m.parada)}.` : ''),
      })),
    tomas: porDias(tomas, (t) => ({
      hora: textoHora(t.hora),
      texto: [t.medicina.nombre, t.cantidad].filter(Boolean).join(', '),
      estado: textoEstado(t),
      nota: t.apunte?.nota || undefined,
    })),
    temperaturas: porDias(
      temperaturas.filter((t) => t.hora >= desde).sort((a, b) => a.hora - b.hora),
      (t) => ({ hora: textoHora(t.hora), texto: textoGrados(t.grados), nota: t.nota }),
    ),
  };
}

/** Del día más reciente al más antiguo; dentro del día, por hora. */
function porDias<T extends { hora: number }>(cosas: T[], fila: (x: T) => Fila): DiaInforme[] {
  const grupos = new Map<number, Fila[]>();
  for (const x of cosas) {
    const dia = inicioDia(x.hora);
    grupos.set(dia, [...(grupos.get(dia) ?? []), fila(x)]);
  }
  return [...grupos].sort(([a], [b]) => b - a).map(([dia, filas]) => ({ titulo: mayuscula(textoFecha(dia)), filas }));
}

function textoEstado({ medicina, apunte: a }: Toma): string {
  if (!a) return 'Sin apuntar';
  if (a.estado === 'no') return 'No tomada';
  // En las sueltas, la prevista es desde cuándo se podía repetir: no es un retraso
  const suelta = medicina.versiones[a.version]?.pauta.tipo === 'suelta';
  if (suelta || Math.abs(a.hora - a.prevista) < 30 * MINUTO) return 'Tomada';
  const otroDia = inicioDia(a.hora) !== inicioDia(a.prevista) ? `el ${textoFecha(a.prevista)} ` : '';
  return `Tomada (prevista ${otroDia}a las ${textoHora(a.prevista)})`;
}

function pautaCompleta(m: Medicina): string {
  const { pauta: p, cantidad } = m.versiones.at(-1)!;
  if (p.tipo !== 'dias') return textoPauta(m, cantidad);
  const cuando = p.semana
    ? [...p.semana]
        .sort()
        .map((d) => DIAS[d])
        .join(', ')
    : (p.cada ?? 1) === 1
      ? 'todos los días'
      : p.cada === 2
        ? 'un día sí y otro no'
        : `cada ${p.cada} días`;
  const horas = p.tomas.map((t) => {
    const cuanto = t.cantidad ?? cantidad;
    return textoMinuto(t.minuto) + (cuanto ? ` (${cuanto})` : '');
  });
  return `${mayuscula(cuando)}: ${horas.join(', ')}${p.fin ? `, hasta el ${textoFecha(p.fin)}` : ''}.`;
}
