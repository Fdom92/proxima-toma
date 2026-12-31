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
  { tipo: 'dias', dia: '2027-01-10', semana: [0], tomas: [{ minuto: 540, cantidad: 'media' }] },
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
it.each<[string, (x: any) => void]>([
  ['otra aplicación', (x) => (x.app = 'otra')],
  ['una versión superior', (x) => (x.version = 2)],
  ['una medicina sin persona', (x) => (x.datos.medicinas[0].personaId = 'nadie')],
  ['cada 0 horas', (x) => (x.datos.medicinas[0].versiones[0].pauta.horas = 0)],
  ['un apunte sin medicina', (x) => (x.datos.apuntes[0].medicinaId = 'nada')],
  ['una hora que no es número', (x) => (x.datos.apuntes[0].hora = '07:00')],
])('rechaza %s', (_, c) => expect(estropeada(c)).toThrow(CopiaNoValida));
it('rechaza un texto roto', () => {
  for (const t of ['', '{', 'null', '[]', '"hola"']) expect(() => leer(t)).toThrow(CopiaNoValida);
});
