import { Apunte, Medicina } from './tipos';
import { avisosAntes, horaCorregida, horaIndicada, horaPasada, opcionesSiguiente, textoAviso } from './apuntar';
import { MINUTO } from './tiempo';
import { apunte, h, hora, medicina, toma } from './ayuda.spec-util';

const suelta = medicina({ tipo: 'suelta', cadaHoras: 8 });
const pautada = medicina({ tipo: 'cada', horas: 8, primera: h('07:00') });
const max3 = medicina({ tipo: 'suelta', maximo: 3 });
const diaria = medicina({ tipo: 'dias', desde: 0, cada: 1, tomas: [{ minuto: 1260 }] });
const a = (m: Medicina, t: string, extra: Partial<Apunte> = {}) => apunte(m, h(t), h(t), extra);
const avisos = (m: Medicina, t: string, otros: Apunte[], prevista = t) =>
  avisosAntes(toma(m, h(prevista)), h(t), otros);
const tipos = (x: { tipo: string }[]) => x.map((y) => y.tipo);

it('avisa aunque la otra toma sea del mismo minuto', () =>
  expect(tipos(avisos(suelta, '12:08', [a(suelta, '12:08')]))).toEqual(['cerca']));
it('avisa al apuntar con retraso una anterior a otra', () =>
  expect(avisos(suelta, '11:30', [a(suelta, '12:08')])[0]).toMatchObject({ separacion: 38 * MINUTO, cadaHoras: 8 }));
it('nombra la más cercana, no la última', () =>
  expect(avisos(suelta, '04:00', [a(suelta, '02:50'), a(suelta, '10:00')])[0]).toMatchObject({
    otra: { hora: h('02:50') },
  }));
it('pautada cada 8 h: 30 minutos de margen', () => {
  expect(avisos(pautada, '14:30', [a(pautada, '07:00')], '15:00')).toEqual([]);
  expect(tipos(avisos(pautada, '14:29', [a(pautada, '07:00')], '15:00'))).toEqual(['cerca']);
});
it('suelta cada 8 h: sin margen', () => {
  expect(tipos(avisos(suelta, '14:59', [a(suelta, '07:00')]))).toEqual(['cerca']);
  expect(avisos(suelta, '15:00', [a(suelta, '07:00')])).toEqual([]);
});
it('las no tomadas, las borradas y las de otra medicina no cuentan', () =>
  expect(
    avisos(suelta, '12:00', [
      a(suelta, '11:00', { estado: 'no' }),
      a(suelta, '11:00', { borrado: true }),
      a(pautada, '11:00'),
    ]),
  ).toEqual([]));
it('máximo en cualquier tramo de 24 h, también hacia delante', () => {
  const tres = [a(max3, '06:00'), a(max3, '14:00'), a(max3, '22:00')];
  expect(avisos(max3, '05:00', tres)).toEqual([{ tipo: 'maximo', van: 3, maximo: 3 }]);
  expect(avisos(max3, '05:00', tres.slice(1))).toEqual([]);
});
it('por días: avisa si falta más de 1 hora', () => {
  expect(tipos(avisos(diaria, '19:59', [], '21:00'))).toEqual(['antes']);
  expect(avisos(diaria, '20:00', [], '21:00')).toEqual([]);
});
it('textos', () => {
  const ahora = h('17:50');
  expect(textoAviso(avisos(suelta, '17:00', [a(suelta, '12:08')])[0], ahora)).toBe(
    'Ya hay una toma hoy a las 12:08, a 4 h 52 min de esta. Tu pauta es cada 8 horas.',
  );
  expect(textoAviso(avisos(suelta, '12:08', [a(suelta, '12:08')])[0], ahora)).toBe(
    'Ya hay una toma hoy a las 12:08. Tu pauta es cada 8 horas.',
  );
  expect(textoAviso({ tipo: 'maximo', van: 1, maximo: 1 }, ahora)).toBe('Ya hay 1 toma en 24 horas, tu máximo.');
  expect(textoAviso({ tipo: 'maximo', van: 3, maximo: 3 }, ahora)).toBe('Ya hay 3 tomas en 24 horas, tu máximo.');
  expect(textoAviso({ tipo: 'antes', prevista: h('21:00') }, ahora)).toBe('Está prevista para las 21:00.');
});

it('29 minutos de desvío no preguntan', () =>
  expect(opcionesSiguiente(toma(pautada, h('15:00')), h('15:29'))).toBeNull());
it('30 minutos preguntan', () =>
  expect(opcionesSiguiente(toma(pautada, h('15:00')), h('15:30'))).toEqual({
    desdeReal: h('23:30'),
    mantener: h('23:00'),
  }));
it('también si se adelanta', () =>
  expect(opcionesSiguiente(toma(pautada, h('15:00')), h('14:30'))).toEqual({
    desdeReal: h('22:30'),
    mantener: h('23:00'),
  }));
it('solo pregunta en «cada X horas»', () => expect(opcionesSiguiente(toma(diaria, h('21:00')), h('22:30'))).toBeNull());
it('tras días sin abrir no ofrece un plan ya pasado', () =>
  expect(opcionesSiguiente(toma(pautada, h('07:00', '2027-01-07')), h('10:00'))).toEqual({
    desdeReal: h('18:00'),
    mantener: null,
  }));

it('23:50 apuntado a las 00:10 es ayer', () => expect(horaPasada(1430, hora('2027-01-11 00:10'))).toBe(h('23:50')));
it('una hora ya pasada es hoy, y la de ahora también', () => {
  expect(horaPasada(540, h('12:00'))).toBe(h('09:00'));
  expect(horaPasada(720, h('12:00') + 20_000)).toBe(h('12:00'));
});

describe('hora indicada a mano', () => {
  const ahora = h('10:00');
  it('para una toma de hoy es la última vez que fue esa hora', () => {
    expect(horaIndicada(540, h('08:00'), ahora)).toBe(h('09:00'));
    expect(horaIndicada(1380, h('08:00'), ahora)).toBe(h('23:00', '2027-01-09'));
  });
  it('para una de días anteriores es la más cercana a su hora', () => {
    expect(horaIndicada(1290, h('21:00', '2027-01-07'), ahora)).toBe(h('21:30', '2027-01-07'));
    expect(horaIndicada(10, h('23:00', '2027-01-07'), ahora)).toBe(h('00:10', '2027-01-08'));
    expect(horaIndicada(540, h('23:00', '2027-01-09'), ahora)).toBe(h('09:00'));
  });
});
describe('corregir la hora de un apunte', () => {
  it('se queda en su día', () =>
    expect(horaCorregida(1290, h('09:00', '2027-01-09'), h('10:00'))).toBe(h('21:30', '2027-01-09')));
  it('cruza la medianoche si es lo cercano', () => {
    expect(horaCorregida(1430, h('00:10'), h('00:30'))).toBe(h('23:50', '2027-01-09'));
    expect(horaCorregida(10, h('23:50', '2027-01-09'), h('10:00'))).toBe(h('00:10'));
  });
  it('no admite una hora que aún no ha llegado', () => expect(horaCorregida(780, h('09:00'), h('10:00'))).toBeNull());
});
