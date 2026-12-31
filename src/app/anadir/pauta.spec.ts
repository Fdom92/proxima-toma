import { apunte, h, medicina } from '../dominio/ayuda.spec-util';
import { tomasEntre } from '../dominio/tomas';
import { Pauta } from '../dominio/tipos';
import { sobranHoy, crearPauta, desdeMedicina, Formulario, formularioNuevo } from './pauta';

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
    expect(pauta({ tipo: 'suelta', ya: false, hora: '18:00' })).toEqual({ tipo: 'suelta', previstas: [h('18:00')] });
    expect(pauta({ tipo: 'suelta', ya: false, hora: '09:00' })).toEqual({
      tipo: 'suelta',
      previstas: [h('09:00', '2027-01-11')],
    });
  });
});
describe('cada X horas', () => {
  it('empieza la próxima vez que sea esa hora', () => {
    expect(pauta({ tipo: 'cada', horas: 8, primera: 1380 })).toEqual({ tipo: 'cada', horas: 8, primera: h('23:00') });
    expect(pauta({ tipo: 'cada', horas: 8, primera: 480 })).toMatchObject({ primera: h('08:00', '2027-01-11') });
  });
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
      dia: '2027-01-10',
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
describe('editar', () => {
  const fin = h('07:00', '2027-01-15');
  const m = medicina({ tipo: 'cada', horas: 8, primera: h('07:00'), fin }, { nombre: 'Antibiótico' });
  it('sin tocar la hora ni la duración, la toma atrasada y el fin no se mueven', () => {
    const f = desdeMedicina(m, h('15:00'), ahora);
    expect(crearPauta({ ...f, cantidad: '2' }, ahora, { medicina: m, siguiente: h('15:00') })).toEqual({
      pauta: { tipo: 'cada', horas: 8, primera: h('15:00'), fin },
    });
  });
  it('los días alternos no cambian de turno', () => {
    const d = medicina({ tipo: 'dias', dia: '2027-01-09', cada: 2, tomas: [{ minuto: 540 }] });
    const f = desdeMedicina(d, null, ahora);
    expect(f).toMatchObject({ frecuencia: 'alternos', dias: null });
    expect(crearPauta(f, ahora, { medicina: d, siguiente: null })).toMatchObject({
      pauta: { dia: '2027-01-09', cada: 2 },
    });
  });
  it('una suelta conserva su toma prevista', () => {
    const s = medicina({ tipo: 'suelta', previstas: [h('18:00')] });
    expect(
      crearPauta({ ...desdeMedicina(s, h('18:00'), ahora), cadaHoras: 6 }, ahora, {
        medicina: s,
        siguiente: h('18:00'),
      }),
    ).toEqual({ pauta: { tipo: 'suelta', previstas: [h('18:00')], cadaHoras: 6 } });
  });
});
it('cambiar la hora de una toma ya dada hoy avisa de que saldría otra', () => {
  const m = medicina({ tipo: 'dias', dia: '2027-01-01', cada: 1, tomas: [{ minuto: 540 }] });
  const a = (minuto: number) =>
    sobranHoy(m, pauta({ tipo: 'dias', tomas: [{ minuto, cantidad: '' }] }), [apunte(m, h('09:00'))], ahora);
  expect([a(1200), a(540)]).toEqual([true, false]);
});
