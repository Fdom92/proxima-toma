import { inicioDia, sumarDias } from './tiempo';
import { hora } from './ayuda.spec-util';

it('los días empiezan a las 00:00 locales, también al cambiar la hora', () => {
  expect(inicioDia(hora('2027-03-28 12:00'))).toBe(hora('2027-03-28 00:00'));
  expect(sumarDias(hora('2027-03-28 12:00'), 1)).toBe(hora('2027-03-29 00:00'));
  expect(sumarDias(hora('2027-10-31 23:30'), 1)).toBe(hora('2027-11-01 00:00'));
  expect(sumarDias(hora('2027-01-01 10:00'), -1)).toBe(hora('2026-12-31 00:00'));
});
