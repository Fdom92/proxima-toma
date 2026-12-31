import { h, medicina, apunte } from '../dominio/ayuda.spec-util';
import { Persona } from '../dominio/tipos';
import { AJUSTES, Datos } from './almacen';
import { CopiaNoValida, exportar, leer } from './copia';

const yo: Persona = {
  id: 'yo',
  cambiado: 1,
  dispositivo: 'x',
  nombre: 'Yo',
  color: 0,
  avatar: { tipo: 'foto', datos: 'data:image/jpeg;base64,AAAA' },
  duerme: 1380,
  despierta: 420,
  creada: 1,
};
const m = medicina({ tipo: 'cada', horas: 8, primera: h('07:00') });
const s = medicina(
  { tipo: 'dias', desde: h('07:00'), semana: [0], tomas: [{ minuto: 540, cantidad: 'media' }] },
  { borrado: true },
);
const a = apunte(m, h('07:00'));
const datos = (): Datos => structuredClone({ personas: [yo], medicinas: [m, s], apuntes: [a], ajustes: AJUSTES });
const estropeada = (c: (d: any) => void) => {
  const x = JSON.parse(exportar(datos(), 5));
  c(x);
  return () => leer(JSON.stringify(x));
};

it('exportar y leer devuelve lo mismo, fotos y borrados incluidos', () =>
  expect(leer(exportar(datos(), 5))).toEqual({ creada: 5, datos: datos() }));
it('completa las preferencias que falten', () =>
  expect(estropeada((x) => delete x.datos.ajustes)().datos.ajustes).toEqual(AJUSTES));
it.each<[string, (x: any) => void]>([
  ['otra aplicación', (x) => (x.app = 'otra')],
  ['una versión superior', (x) => (x.version = 2)],
  ['sin fecha', (x) => delete x.creada],
  ['sin datos', (x) => delete x.datos],
  ['sin nadie', (x) => (x.datos.personas = [])],
  ['todas las personas borradas', (x) => (x.datos.personas[0].borrado = true)],
  ['identificadores repetidos', (x) => x.datos.personas.push(x.datos.personas[0])],
  ['un nombre que no es texto', (x) => (x.datos.personas[0].nombre = 3)],
  ['un avatar desconocido', (x) => (x.datos.personas[0].avatar = { tipo: 'web' })],
  ['una foto que no es una imagen', (x) => (x.datos.personas[0].avatar.datos = 'https://ejemplo.es/a.png')],
  ['una medicina sin persona', (x) => (x.datos.medicinas[0].personaId = 'nadie')],
  ['una medicina sin pauta', (x) => (x.datos.medicinas[0].versiones = [])],
  ['cada 0 horas', (x) => (x.datos.medicinas[0].versiones[0].pauta.horas = 0)],
  ['cada 0 días', (x) => Object.assign(x.datos.medicinas[1].versiones[0].pauta, { semana: undefined, cada: 0 })],
  ['un minuto fuera del día', (x) => (x.datos.medicinas[1].versiones[0].pauta.tomas[0].minuto = 1440)],
  ['un tipo de pauta desconocido', (x) => (x.datos.medicinas[0].versiones[0].pauta.tipo = 'mes')],
  ['un apunte sin medicina', (x) => (x.datos.apuntes[0].medicinaId = 'nada')],
  ['una hora que no es número', (x) => (x.datos.apuntes[0].hora = '07:00')],
  ['un estado desconocido', (x) => (x.datos.apuntes[0].estado = 'quizá')],
])('rechaza %s', (_, c) => expect(estropeada(c)).toThrow(CopiaNoValida));
it('rechaza un texto roto', () => {
  for (const t of ['', '{', 'null', '[]', '"hola"']) expect(() => leer(t)).toThrow(CopiaNoValida);
});
