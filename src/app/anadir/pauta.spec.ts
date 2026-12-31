import { h, medicina } from '../dominio/ayuda.spec-util';
import { tomasEntre } from '../dominio/tomas';
import { Pauta } from '../dominio/tipos';
import { textoHora } from '../dominio/tiempo';
import { crearPauta, desdeMedicina, Formulario, formularioNuevo } from './pauta';

const ahora = h('15:20');
const crear = (f: Partial<Formulario>) => crearPauta({ ...formularioNuevo(ahora, 'yo'), nombre: 'X', ...f }, ahora);
const pauta = (f: Partial<Formulario>) => (crear(f) as { pauta: Pauta }).pauta;
const horas = (p: Pauta, dias: number) => tomasEntre(medicina(p), [], ahora, ahora + dias * 86_400_000, ahora).length;

describe('una toma', () => {
  it('ya tomada: la hora es la última vez que fue', () => {
    expect(crear({ tipo: 'suelta', hora: '15:05', cadaHoras: 8, maximo: 3 })).toEqual({
      pauta: { tipo: 'suelta', cadaHoras: 8, maximo: 3 },
      tomada: h('15:05'),
    });
    expect(crear({ tipo: 'suelta', hora: '23:00' })).toMatchObject({ tomada: h('23:00', '2027-01-09') });
  });
  it('prevista: la próxima vez que sea', () => {
    expect(pauta({ tipo: 'suelta', ya: false, hora: '18:00' })).toEqual({ tipo: 'suelta', prevista: h('18:00') });
    expect(pauta({ tipo: 'suelta', ya: false, hora: '09:00' })).toEqual({
      tipo: 'suelta',
      prevista: h('09:00', '2027-01-11'),
    });
  });
});
describe('cada X horas', () => {
  it('empieza la próxima vez que sea esa hora', () => {
    expect(pauta({ tipo: 'cada', horas: 8, primera: 1380 })).toEqual({ tipo: 'cada', horas: 8, primera: h('23:00') });
    expect(pauta({ tipo: 'cada', horas: 8, primera: 480 })).toMatchObject({ primera: h('08:00', '2027-01-11') });
  });
  it('la hora de ahora mismo no se va a mañana', () =>
    expect(
      crearPauta({ ...formularioNuevo(ahora, 'yo'), nombre: 'X', tipo: 'cada', primera: 920 }, ahora + 30_000),
    ).toMatchObject({ pauta: { primera: ahora } }));
  it('con la primera ya tomada', () =>
    expect(crear({ tipo: 'cada', horas: 8, primera: 840, primeraTomada: true })).toEqual({
      pauta: { tipo: 'cada', horas: 8, primera: h('14:00') },
      tomada: h('14:00'),
    }));
  it('7 días cada 8 h son 21 tomas', () =>
    expect(horas(pauta({ tipo: 'cada', horas: 8, primera: 1380, dias: 7 }), 20)).toBe(21));
});
describe('por días', () => {
  const tomas = (...m: number[]) => m.map((minuto) => ({ minuto, cantidad: '' }));
  it('alternos: si hoy ya han pasado todas, empieza mañana', () => {
    const p = pauta({ tipo: 'dias', frecuencia: 'alternos', tomas: tomas(540) });
    expect(
      tomasEntre(medicina(p), [], ahora, ahora + 4 * 86_400_000, ahora).map((x) => new Date(x.hora).getDate()),
    ).toEqual([11, 13]);
  });
  it('alternos: si queda alguna hoy, empieza hoy', () => {
    const p = pauta({ tipo: 'dias', frecuencia: 'alternos', tomas: tomas(540, 1260) });
    expect(tomasEntre(medicina(p), [], ahora, ahora + 2 * 86_400_000, ahora).map((x) => textoHora(x.hora))).toEqual([
      '21:00',
      '09:00',
    ]);
  });
  it('días de la semana, horas ordenadas, sin repetir y con su cantidad', () =>
    expect(
      pauta({
        tipo: 'dias',
        frecuencia: 'semana',
        semana: [3, 0],
        tomas: [
          { minuto: 1260, cantidad: ' media ' },
          { minuto: 540, cantidad: '' },
          { minuto: 540, cantidad: '2' },
        ],
      }),
    ).toEqual({
      tipo: 'dias',
      desde: ahora,
      semana: [0, 3],
      tomas: [{ minuto: 540 }, { minuto: 1260, cantidad: 'media' }],
    }));
  it('7 días a las 09:00 son 7 tomas, también si cambia la hora por medio', () => {
    const inicio = h('08:00', '2027-03-25');
    const { pauta: p } = crearPauta(
      { ...formularioNuevo(inicio, 'yo'), nombre: 'X', tipo: 'dias', tomas: tomas(540), dias: 7 },
      inicio,
    ) as { pauta: Pauta };
    expect(tomasEntre(medicina(p), [], inicio, h('00:00', '2027-05-01'), inicio)).toHaveLength(7);
  });
});
it('explica lo que falta', () => {
  expect(crear({ nombre: '  ' })).toEqual({ error: 'Elige o escribe la medicina.' });
  expect(crear({ tipo: 'suelta', hora: '' })).toEqual({ error: 'Escribe la hora.' });
  expect(crear({ tipo: 'suelta', cadaHoras: 0 })).toEqual({ error: 'Las horas para repetir van de 1 a 72.' });
  expect(crear({ tipo: 'suelta', maximo: 30 })).toEqual({ error: 'El máximo en 24 horas va de 1 a 24.' });
  expect(crear({ tipo: 'cada', horas: 2 })).toEqual({ error: 'El intervalo va de 3 a 24 horas.' });
  expect(crear({ tipo: 'cada', horas: 7.5 })).toEqual({ error: 'El intervalo va de 3 a 24 horas.' });
  expect(crear({ tipo: 'dias', tomas: [{ minuto: null, cantidad: '' }] })).toEqual({ error: 'Escribe la hora.' });
  expect(crear({ tipo: 'dias', frecuencia: 'semana', semana: [] })).toEqual({ error: 'Elige al menos un día.' });
  expect(crear({ tipo: 'dias', frecuencia: 'varios', cada: 1 })).toEqual({
    error: 'Escribe cada cuántos días, de 2 a 90.',
  });
  expect(crear({ tipo: 'dias', dias: 0 })).toEqual({ error: 'La duración va de 1 a 365 días.' });
});
describe('editar', () => {
  const fin = h('07:00', '2027-01-15');
  const m = medicina({ tipo: 'cada', horas: 8, primera: h('07:00'), fin }, { nombre: 'Antibiótico' });
  it('propone lo que ya había, con la siguiente toma', () =>
    expect(desdeMedicina(m, h('15:00'), ahora)).toMatchObject({
      nombre: 'Antibiótico',
      cantidad: '1',
      tipo: 'cada',
      horas: 8,
      primera: 900,
      dias: 5,
    }));
  it('sin tocar la hora ni la duración, la toma atrasada y el fin no se mueven', () => {
    const f = desdeMedicina(m, h('15:00'), ahora);
    expect(crearPauta({ ...f, cantidad: '2' }, ahora, { medicina: m, siguiente: h('15:00') })).toEqual({
      pauta: { tipo: 'cada', horas: 8, primera: h('15:00'), fin },
    });
  });
  it('cambiar la duración cuenta desde la siguiente', () => {
    const f = { ...desdeMedicina(m, h('15:00'), ahora), dias: 2 };
    expect(crearPauta(f, ahora, { medicina: m, siguiente: h('15:00') })).toMatchObject({
      pauta: { fin: h('15:00', '2027-01-12') },
    });
  });
  it('los días alternos no cambian de turno', () => {
    const d = medicina({ tipo: 'dias', desde: h('00:00', '2027-01-09'), cada: 2, tomas: [{ minuto: 540 }] });
    const f = desdeMedicina(d, null, ahora);
    expect(f).toMatchObject({ frecuencia: 'alternos', dias: null });
    expect(crearPauta(f, ahora, { medicina: d, siguiente: null })).toMatchObject({
      pauta: { desde: h('00:00', '2027-01-09'), cada: 2 },
    });
  });
  it('una suelta conserva su toma prevista', () => {
    const s = medicina({ tipo: 'suelta', prevista: h('18:00') });
    expect(
      crearPauta({ ...desdeMedicina(s, h('18:00'), ahora), cadaHoras: 6 }, ahora, {
        medicina: s,
        siguiente: h('18:00'),
      }),
    ).toEqual({ pauta: { tipo: 'suelta', prevista: h('18:00'), cadaHoras: 6 } });
  });
});
