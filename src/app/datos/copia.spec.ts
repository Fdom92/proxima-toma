import { h, medicina, apunte, temperatura } from '../dominio/ayuda.spec-util';
import { Persona } from '../dominio/tipos';
import { AJUSTES, Datos } from './almacen';
import { CopiaNoValida, exportar, leer, tocaCopia } from './copia';

const yo: Persona = {
  id: 'yo',
  cambiado: 1,
  dispositivo: 'x',
  nombre: 'Yo',
  color: 0,
  tono: 200,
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
const t = temperatura(h('08:00'), 38.5, { nota: 'oído' });
const datos = (): Datos =>
  structuredClone({ personas: [yo], medicinas: [m, s], apuntes: [a], temperaturas: [t], ajustes: AJUSTES });
const estropeada = (c: (d: any) => void) => {
  const x = JSON.parse(exportar(datos(), 5));
  c(x);
  return () => leer(JSON.stringify(x));
};

it('exportar y leer devuelve lo mismo, fotos y borrados incluidos', () =>
  expect(leer(exportar(datos(), 5))).toEqual({ creada: 5, datos: datos() }));
it('rechaza un archivo ajeno, posterior, incompleto o roto', () => {
  const malos: ((x: any) => void)[] = [
    (x) => (x.app = 'otra'),
    (x) => (x.version = 3),
    (x) => (x.datos.medicinas[0].personaId = 'nadie'),
    (x) => (x.datos.medicinas[0].versiones[0].pauta.horas = 0),
    (x) => (x.datos.personas[0].tono = 360),
    (x) => (x.datos.apuntes[0].medicinaId = 'nada'),
    (x) => (x.datos.apuntes[0].hora = '07:00'),
    (x) => delete x.datos.temperaturas,
    (x) => (x.datos.temperaturas[0].personaId = 'nadie'),
    (x) => (x.datos.temperaturas[0].grados = 385),
  ];
  for (const c of malos) expect(estropeada(c), String(c)).toThrow(CopiaNoValida);
  for (const t of ['', '{', 'null', '[]', '"hola"']) expect(() => leer(t), t).toThrow(CopiaNoValida);
});
it('admite una copia de la primera versión, sin temperaturas', () => {
  const { temperaturas, ...antes } = datos();
  const x = JSON.stringify({ app: 'proxima-toma', version: 1, creada: 5, datos: antes });
  expect(leer(x).datos).toEqual({ ...antes, temperaturas: [] });
});
it('recuerda la copia cada mes si hay algo sin copiar, y no antes', () => {
  const DIA = 24 * 3_600_000;
  const ahora = 1000 * DIA;
  const con = (cuantos: number, cambiado: number, ajustes: Partial<Datos['ajustes']> = {}) =>
    tocaCopia(
      {
        ...datos(),
        apuntes: Array.from({ length: cuantos }, () => ({ ...a, cambiado })),
        temperaturas: [],
        ajustes: { ...AJUSTES, ...ajustes },
      },
      ahora,
    );
  expect(con(9, ahora)).toBe(false);
  expect(con(10, ahora)).toBe(true);
  expect(con(10, ahora, { copiaPospuesta: ahora - 29 * DIA })).toBe(false);
  expect(con(10, ahora, { copiaPospuesta: ahora - 30 * DIA })).toBe(true);
  expect(con(10, ahora, { ultimaCopia: ahora - 29 * DIA })).toBe(false);
  expect(con(10, ahora, { ultimaCopia: ahora - 31 * DIA })).toBe(true);
  expect(con(10, ahora - 40 * DIA, { ultimaCopia: ahora - 31 * DIA })).toBe(false);
});
