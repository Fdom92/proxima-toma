import { Apunte, Medicina } from './tipos';
import { avisosAntes, directas, horaCorregida, horasIndicadas, horaPasada, opcionesSiguiente } from './apuntar';
import { MINUTO } from './tiempo';
import { apunte, h, hora, medicina, toma } from './ayuda.spec-util';

const suelta = medicina({ tipo: 'suelta', cadaHoras: 8 });
const pautada = medicina({ tipo: 'cada', horas: 8, primera: h('07:00') });
const max3 = medicina({ tipo: 'suelta', maximo: 3 });
const diaria = medicina({ tipo: 'dias', dia: '2027-01-01', cada: 1, tomas: [{ minuto: 1260 }] });
const a = (m: Medicina, t: string, extra: Partial<Apunte> = {}) => apunte(m, h(t), h(t), extra);
const avisos = (m: Medicina, t: string, otros: Apunte[], prevista = t) =>
  avisosAntes(toma(m, h(prevista)), h(t), otros);
const tipos = (x: { tipo: string }[]) => x.map((y) => y.tipo);

it('avisa aunque la otra toma sea del mismo minuto', () =>
  expect(tipos(avisos(suelta, '12:08', [a(suelta, '12:08')]))).toEqual(['cerca']));
it('avisa al apuntar con retraso una anterior a otra', () =>
  expect(avisos(suelta, '11:30', [a(suelta, '12:08')])[0]).toMatchObject({ separacion: 38 * MINUTO, cadaHoras: 8 }));
it('cada 8 h: 30 minutos de margen si está pautada, ninguno si es suelta', () => {
  expect(avisos(pautada, '14:30', [a(pautada, '07:00')], '15:00')).toEqual([]);
  expect(tipos(avisos(pautada, '14:29', [a(pautada, '07:00')], '15:00'))).toEqual(['cerca']);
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

it('pregunta desde 30 minutos de desvío', () => {
  expect(opcionesSiguiente(toma(pautada, h('15:00')), h('15:29'))).toBeNull();
  expect(opcionesSiguiente(toma(pautada, h('15:00')), h('15:30'))).toEqual({
    desdeReal: h('23:30'),
    mantener: h('23:00'),
  });
});
it('tras días sin abrir no ofrece un plan ya pasado', () =>
  expect(opcionesSiguiente(toma(pautada, h('07:00', '2027-01-07')), h('10:00'))).toEqual({
    desdeReal: h('18:00'),
    mantener: null,
  }));

it('23:50 apuntado a las 00:10 es ayer', () => expect(horaPasada(1430, hora('2027-01-11 00:10'))).toBe(h('23:50')));

describe('hora indicada a mano', () => {
  const ahora = h('10:00');
  it('para una toma de hoy es la última vez que fue esa hora', () => {
    expect(horasIndicadas(540, h('08:00'), ahora)).toEqual([h('09:00')]);
    expect(horasIndicadas(1380, h('08:00'), ahora)).toEqual([h('23:00', '2027-01-09')]);
  });
  it('para una de días anteriores ofrece también el día más reciente', () => {
    const ayer = h('16:00', '2027-01-09');
    expect(horasIndicadas(510, ayer, h('09:00'))).toEqual([h('08:30'), h('08:30', '2027-01-09')]);
    expect(horasIndicadas(1290, h('21:00', '2027-01-07'), ahora)).toEqual([
      h('21:30', '2027-01-09'),
      h('21:30', '2027-01-07'),
    ]);
    expect(horasIndicadas(540, h('23:00', '2027-01-09'), ahora)).toEqual([h('09:00')]);
  });
});
describe('corregir la hora de un apunte', () => {
  it('cruza la medianoche si es lo cercano', () => {
    expect(horaCorregida(1430, h('00:10'), h('00:30'))).toBe(h('23:50', '2027-01-09'));
    expect(horaCorregida(10, h('23:50', '2027-01-09'), h('10:00'))).toBe(h('00:10'));
  });
  it('no admite una hora que aún no ha llegado', () => expect(horaCorregida(780, h('09:00'), h('10:00'))).toBeNull());
});
describe('directas: las que se pueden apuntar ahora sin preguntar nada', () => {
  const dia = (minuto: number) => medicina({ tipo: 'dias', dia: '2027-01-01', cada: 1, tomas: [{ minuto }] });
  const [uno, dos] = [dia(480), dia(490)];
  const las = (t: string, tomas: Parameters<typeof directas>[0], otros: Apunte[] = []) =>
    directas(tomas, h(t), otros).map((x) => x.medicina.id);

  it('las que tocan, hasta 2 horas después', () => {
    const tomas = [toma(uno, h('08:00')), toma(dos, h('08:10')), toma(dia(700), h('11:40'), { estado: 'luego' })];
    expect(las('08:30', tomas)).toEqual([uno.id, dos.id]);
    expect(las('10:05', tomas)).toEqual([dos.id]);
  });
  it('no las que tienen aviso, moverían el plan o ya están', () => {
    expect(las('15:05', [toma(suelta, h('15:00'))], [a(suelta, '09:00')])).toEqual([]);
    expect(las('15:29', [toma(pautada, h('15:00'))])).toEqual([pautada.id]);
    expect(las('15:30', [toma(pautada, h('15:00'))])).toEqual([]);
    expect(las('08:30', [toma(uno, h('08:00'), { estado: 'tomada' })])).toEqual([]);
  });
  it('de una misma medicina, solo una', () =>
    expect(las('08:30', [toma(uno, h('08:00')), toma(uno, h('08:20'))])).toEqual([uno.id]));
});
