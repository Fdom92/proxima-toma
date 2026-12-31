import { MAXIMO, MINIMO } from '../dominio/temperatura';
import { AJUSTES, Datos } from './almacen';

const APP = 'proxima-toma';
/** La 2 añade las temperaturas. */
const VERSION = 2;

const MES = 30 * 24 * 3_600_000;

/** Recordar la copia: con algo que perder, cambios sin copiar y un mes desde la última o desde que se pospuso. */
export function tocaCopia(d: Datos, ahora: number): boolean {
  const { ultimaCopia, copiaPospuesta } = d.ajustes;
  const apuntado = [...d.apuntes, ...d.temperaturas];
  if (apuntado.filter((x) => !x.borrado).length < 10) return false;
  if (ahora - Math.max(ultimaCopia, copiaPospuesta) < MES) return false;
  return [...apuntado, ...d.medicinas, ...d.personas].some((x) => x.cambiado > ultimaCopia);
}

/** El archivo no es una copia que se pueda usar. */
export class CopiaNoValida extends Error {}

export function exportar(datos: Datos, creada: number): string {
  return JSON.stringify({ app: APP, version: VERSION, creada, datos });
}

type Ficha = Record<string, unknown>;
const exigir = (bien: boolean): void => {
  if (!bien) throw new CopiaNoValida();
};
const ficha = (x: unknown): Ficha => {
  exigir(typeof x === 'object' && x !== null && !Array.isArray(x));
  return x as Ficha;
};
const lista = (x: unknown): unknown[] => {
  exigir(Array.isArray(x));
  return x as unknown[];
};
const texto = (...v: unknown[]) => exigir(v.every((x) => typeof x === 'string'));
const numero = (...v: unknown[]) => exigir(v.every((x) => Number.isFinite(x)));
const entero = (x: unknown, a: number, b: number) =>
  exigir(Number.isInteger(x) && (x as number) >= a && (x as number) <= b);
const siHay = (x: unknown, ver: (x: unknown) => void) => {
  if (x !== undefined) ver(x);
};

function registros(x: unknown): Map<unknown, Ficha> {
  const todos = lista(x).map(ficha);
  todos.forEach((r) => {
    texto(r['id'], r['dispositivo']);
    numero(r['cambiado']);
  });
  const porId = new Map(todos.map((r) => [r['id'], r]));
  exigir(porId.size === todos.length);
  return porId;
}

function verPersona(p: Ficha): void {
  texto(p['nombre']);
  numero(p['creada']);
  entero(p['color'], 0, 99);
  siHay(p['tono'], (x) => entero(x, 0, 359));
  entero(p['duerme'], 0, 1439);
  entero(p['despierta'], 0, 1439);
  const a = ficha(p['avatar']);
  if (a['tipo'] === 'icono') texto(a['icono']);
  else if (a['tipo'] === 'foto') exigir(typeof a['datos'] === 'string' && a['datos'].startsWith('data:image/'));
  else exigir(a['tipo'] === 'inicial');
}

function verPauta(p: Ficha): void {
  siHay(p['fin'], numero);
  if (p['tipo'] === 'suelta') {
    siHay(p['previstas'], (x) => numero(...lista(x)));
    siHay(p['cadaHoras'], (x) => entero(x, 1, 72));
    siHay(p['maximo'], (x) => entero(x, 1, 24));
  } else if (p['tipo'] === 'cada') {
    entero(p['horas'], 3, 24);
    numero(p['primera']);
  } else {
    exigir(p['tipo'] === 'dias');
    exigir(typeof p['dia'] === 'string' && /^\d{4}-\d\d-\d\d$/.test(p['dia']));
    siHay(p['cada'], (x) => entero(x, 1, 90));
    siHay(p['semana'], (x) => lista(x).forEach((d) => entero(d, 0, 6)));
    exigir(p['cada'] !== undefined || p['semana'] !== undefined);
    const tomas = lista(p['tomas']).map(ficha);
    exigir(tomas.length > 0);
    tomas.forEach((t) => {
      entero(t['minuto'], 0, 1439);
      siHay(t['cantidad'], texto);
    });
  }
}

/** Lee una copia. Lo revisa todo antes de darla por buena, porque sustituye a los datos del móvil. */
export function leer(contenido: string): { creada: number; datos: Datos } {
  let x: unknown;
  try {
    x = JSON.parse(contenido);
  } catch {
    throw new CopiaNoValida();
  }
  const copia = ficha(x);
  exigir(copia['app'] === APP);
  entero(copia['version'], 1, VERSION);
  numero(copia['creada']);
  const d = ficha(copia['datos']);

  const personas = registros(d['personas']);
  personas.forEach(verPersona);
  exigir([...personas.values()].some((p) => !p['borrado']));

  const medicinas = registros(d['medicinas']);
  medicinas.forEach((m) => {
    texto(m['nombre']);
    siHay(m['parada'], numero);
    exigir(personas.has(m['personaId']));
    const versiones = lista(m['versiones']).map(ficha);
    exigir(versiones.length > 0);
    versiones.forEach((v) => {
      numero(v['desde']);
      texto(v['cantidad']);
      verPauta(ficha(v['pauta']));
    });
  });

  const apuntes = registros(d['apuntes']);
  apuntes.forEach((a) => {
    exigir(medicinas.has(a['medicinaId']));
    numero(a['hora'], a['prevista']);
    texto(a['cantidad']);
    siHay(a['clave'], texto);
    siHay(a['nota'], texto);
    entero(a['version'], 0, 9999);
    exigir(a['estado'] === 'tomada' || a['estado'] === 'no');
  });

  const temperaturas = registros(copia['version'] === 1 ? [] : d['temperaturas']);
  temperaturas.forEach((t) => {
    exigir(personas.has(t['personaId']));
    numero(t['hora'], t['grados']);
    exigir((t['grados'] as number) >= MINIMO && (t['grados'] as number) <= MAXIMO);
    siHay(t['nota'], texto);
  });

  const datos = {
    personas: [...personas.values()],
    medicinas: [...medicinas.values()],
    apuntes: [...apuntes.values()],
    temperaturas: [...temperaturas.values()],
    ajustes: { ...AJUSTES, ...(d['ajustes'] === undefined ? {} : ficha(d['ajustes'])) },
  } as unknown as Datos;
  return { creada: copia['creada'] as number, datos };
}
