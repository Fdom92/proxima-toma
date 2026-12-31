// Viaje: lo apuntado en Madrid no vuelve a salir pendiente en Canarias
import { sumarDias, textoHora } from './tiempo';
import { tomasEntre } from './tomas';
import { apunte, h, medicina } from './ayuda.spec-util';

afterEach(() => (process.env['TZ'] = 'Europe/Madrid'));

it('cambiar de zona horaria no repite una toma por días', () => {
  const m = medicina({ tipo: 'dias', dia: '2027-01-01', cada: 1, tomas: [{ minuto: 540 }] });
  const a = apunte(m, h('09:00'));
  process.env['TZ'] = 'Atlantic/Canary';
  expect(new Date(a.hora).getHours()).toBe(8);
  const dia = h('00:00');
  const t = tomasEntre(m, [a], dia, sumarDias(dia, 1), h('12:00'));
  expect(t.map((x) => [textoHora(x.hora), x.estado])).toEqual([['08:00', 'tomada']]);
});
it('los días alternos no cambian de turno', () => {
  const m = medicina({ tipo: 'dias', dia: '2027-01-10', cada: 2, tomas: [{ minuto: 540 }] });
  process.env['TZ'] = 'Atlantic/Canary';
  const dia = h('00:00');
  expect(tomasEntre(m, [], dia, sumarDias(dia, 5), dia).map((x) => new Date(x.hora).getDate())).toEqual([10, 12, 14]);
});
