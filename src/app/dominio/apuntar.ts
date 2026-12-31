import { enMinuto, HORA, inicioDia, MINUTO, sumarDias, textoDia, textoDuracion, textoHora } from './tiempo';
import { apuntesDe } from './tomas';
import { Apunte, Medicina, Toma } from './tipos';

const DIA = 24 * HORA;
/** Margen en «cada X horas»: por debajo no se avisa ni se pregunta por el plan. */
const MARGEN = 30 * MINUTO;

export type Aviso =
  | { tipo: 'cerca'; otra: Apunte; separacion: number; cadaHoras: number }
  | { tipo: 'antes'; prevista: number }
  | { tipo: 'maximo'; van: number; maximo: number };

/** Horas mínimas entre tomas según la pauta actual, si las tiene. */
export function horasEntreTomas(m: Medicina): number | undefined {
  const { pauta } = m.versiones.at(-1)!;
  return pauta.tipo === 'cada' ? pauta.horas : pauta.tipo === 'suelta' ? pauta.cadaHoras : undefined;
}

/** Lo que conviene saber antes de apuntar `toma` a esa hora. Nunca impide apuntarla. */
export function avisosAntes(toma: Toma, hora: number, apuntes: Apunte[]): Aviso[] {
  const { pauta } = toma.medicina.versiones.at(-1)!;
  const otras = apuntesDe(toma.medicina, apuntes).filter((a) => a.estado === 'tomada');
  const avisos: Aviso[] = [];

  const cadaHoras = horasEntreTomas(toma.medicina);
  if (cadaHoras) {
    const limite = cadaHoras * HORA - (pauta.tipo === 'cada' ? MARGEN : 0);
    const separacion = (a: Apunte) => Math.abs(a.hora - hora);
    // La más cercana, anterior o posterior: apuntar con retraso no debe esconderla
    const otra = otras.sort((a, b) => separacion(a) - separacion(b))[0];
    if (otra && separacion(otra) < limite)
      avisos.push({ tipo: 'cerca', otra, separacion: separacion(otra), cadaHoras });
  }
  if (pauta.tipo !== 'cada' && toma.estado !== 'repetible' && toma.hora - hora > HORA)
    avisos.push({ tipo: 'antes', prevista: toma.hora });

  if (pauta.tipo === 'suelta' && pauta.maximo) {
    // El peor tramo de 24 h que incluya esta toma empieza en ella o en una de las 24 h anteriores
    const inicios = [hora, ...otras.map((a) => a.hora).filter((t) => t <= hora && t > hora - DIA)];
    const van = Math.max(...inicios.map((i) => otras.filter((a) => a.hora >= i && a.hora < i + DIA).length));
    if (van >= pauta.maximo) avisos.push({ tipo: 'maximo', van, maximo: pauta.maximo });
  }
  return avisos;
}

export function textoAviso(a: Aviso, ahora: number): string {
  switch (a.tipo) {
    case 'cerca': {
      const lejos = a.separacion < MINUTO ? '' : `, a ${textoDuracion(a.separacion)} de esta`;
      return `Ya hay una toma ${textoDia(a.otra.hora, ahora)} a las ${textoHora(a.otra.hora)}${lejos}. Tu pauta es cada ${a.cadaHoras} horas.`;
    }
    case 'antes':
      return `Está prevista para las ${textoHora(a.prevista)}.`;
    case 'maximo':
      return `Ya hay ${a.van} ${a.van === 1 ? 'toma' : 'tomas'} en 24 horas, tu máximo.`;
  }
}

/** Si la toma se desvía 30 minutos o más de su plan, desde cuándo puede contar la siguiente. */
export function opcionesSiguiente(toma: Toma, hora: number): { desdeReal: number; mantener: number | null } | null {
  const { pauta } = toma.medicina.versiones.at(-1)!;
  if (pauta.tipo !== 'cada' || Math.abs(hora - toma.hora) < MARGEN) return null;
  const mantener = toma.hora + pauta.horas * HORA;
  return { desdeReal: hora + pauta.horas * HORA, mantener: mantener > hora ? mantener : null };
}

/** Pasado este tiempo, lo normal es que se tomara a su hora y no ahora: hay que preguntarlo. */
const RETRASO = 2 * HORA;

/** Las que se pueden apuntar como tomadas ahora sin avisar ni preguntar nada; una por medicina. */
export function directas(tomas: Toma[], ahora: number, apuntes: Apunte[]): Toma[] {
  const vistas = new Set<string>();
  return tomas.filter((t) => {
    if (t.estado !== 'toca' || ahora - t.hora > RETRASO || vistas.has(t.medicina.id)) return false;
    if (avisosAntes(t, ahora, apuntes).length || opcionesSiguiente(t, ahora)) return false;
    vistas.add(t.medicina.id);
    return true;
  });
}

/** La última vez que el reloj marcó ese minuto del día: a las 00:10, «23:50» es ayer. */
export function horaPasada(minuto: number, ahora: number): number {
  const hoy = enMinuto(ahora, minuto);
  return hoy <= ahora ? hoy : enMinuto(sumarDias(ahora, -1), minuto);
}

function masCercana(minuto: number, a: number, ahora: number): number | undefined {
  return [-1, 0, 1]
    .map((n) => enMinuto(sumarDias(a, n), minuto))
    .filter((t) => t <= ahora)
    .sort((x, y) => Math.abs(x - a) - Math.abs(y - a))[0];
}

/**
 * Momentos a los que puede referirse quien escribe «fue a las…» sobre una toma prevista, el más reciente primero.
 * Si es de un día anterior puede haber dos: cerca de su hora o la última vez que fue esa hora.
 */
export function horasIndicadas(minuto: number, prevista: number, ahora: number): number[] {
  const ultima = horaPasada(minuto, ahora);
  const deOtroDia = inicioDia(prevista) < inicioDia(ahora);
  const cercana = (deOtroDia && masCercana(minuto, prevista, ahora)) || ultima;
  return cercana === ultima ? [ultima] : [ultima, cercana];
}

/** Corrige la hora de un apunte sin sacarlo de su día, salvo alrededor de medianoche. Null si aún no ha llegado. */
export function horaCorregida(minuto: number, original: number, ahora: number): number | null {
  const mismoDia = enMinuto(original, minuto);
  if (Math.abs(mismoDia - original) > 18 * HORA) return masCercana(minuto, original, ahora) ?? null;
  return mismoDia <= ahora ? mismoDia : null;
}
