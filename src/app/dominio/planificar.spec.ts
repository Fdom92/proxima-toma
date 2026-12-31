import { aCuartos, enSueno, horarioFijo, mejorInicio, tomasDelPlan } from './planificar';
import { minutoDe, textoHora } from './tiempo';
import { h } from './ayuda.spec-util';

const dormido = (t: number) => enSueno(minutoDe(t), 1380, 420);

it('el sueño cruza la medianoche y sus extremos no cuentan', () =>
  expect([1380, 1381, 0, 419, 420].map((m) => enSueno(m, 1380, 420))).toEqual([false, true, true, true, false]));
it('sueño de día, por turno de noche', () =>
  expect([600, 1000].map((m) => enSueno(m, 540, 960))).toEqual([true, false]));
it('cada 8 h son 3 tomas y cada 5 h, 5', () => {
  expect(tomasDelPlan(h('07:00'), 8).map(textoHora)).toEqual(['07:00', '15:00', '23:00']);
  expect(tomasDelPlan(h('07:00'), 5)).toHaveLength(5);
  expect(tomasDelPlan(h('07:00'), 24)).toHaveLength(1);
});
it('cada 8 h con sueño de 23:00 a 07:00 puede no molestar', () => {
  const i = mejorInicio(8, 1380, 420, h('09:00'));
  expect(tomasDelPlan(i, 8).filter(dormido)).toHaveLength(0);
  expect(textoHora(i)).toBe('15:00');
});
it('el mejor inicio nunca es una hora pasada', () => {
  expect(mejorInicio(24, 1380, 420, h('09:07'))).toBe(h('09:15'));
});
it('cada 5 h cambia de hora a diario', () => expect([4, 5, 8, 24].map(horarioFijo)).toEqual([true, false, true, true]));
it('redondea al cuarto de hora', () => {
  expect(textoHora(aCuartos(h('09:07')))).toBe('09:00');
  expect(textoHora(aCuartos(h('09:08')))).toBe('09:15');
});
