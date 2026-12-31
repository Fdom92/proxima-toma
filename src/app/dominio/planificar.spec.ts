import { enSueno, mejorInicio, tomasDelPlan } from './planificar';
import { minutoDe, textoHora } from './tiempo';
import { h } from './ayuda.spec-util';

const dormido = (t: number) => enSueno(minutoDe(t), 1380, 420);

it('el sueño cruza la medianoche y sus extremos no cuentan', () =>
  expect([1380, 1381, 0, 419, 420].map((m) => enSueno(m, 1380, 420))).toEqual([false, true, true, true, false]));
it('cada 8 h con sueño de 23:00 a 07:00 puede no molestar', () => {
  const i = mejorInicio(8, 1380, 420, h('09:00'));
  expect(tomasDelPlan(i, 8).filter(dormido)).toHaveLength(0);
  expect(textoHora(i)).toBe('15:00');
});
it('el mejor inicio nunca es una hora pasada', () => {
  expect(mejorInicio(24, 1380, 420, h('09:07'))).toBe(h('09:15'));
});
