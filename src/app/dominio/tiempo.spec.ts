import { claveLocal, enMinuto, inicioDia, minutoDe, sumarDias, textoDia, textoDuracion, textoHora } from './tiempo';
import { h, hora } from './ayuda.spec-util';

const MIN = 60_000;

it('los días empiezan a las 00:00 locales, también al cambiar la hora', () => {
  expect(inicioDia(hora('2027-03-28 12:00'))).toBe(hora('2027-03-28 00:00'));
  expect(sumarDias(hora('2027-03-28 12:00'), 1)).toBe(hora('2027-03-29 00:00'));
  expect(sumarDias(hora('2027-10-31 23:30'), 1)).toBe(hora('2027-11-01 00:00'));
  expect(sumarDias(hora('2027-01-01 10:00'), -1)).toBe(hora('2026-12-31 00:00'));
});
it('minutos del día', () => {
  expect(enMinuto(h('18:00'), 545)).toBe(h('09:05'));
  expect(minutoDe(h('09:05'))).toBe(545);
  expect(enMinuto(hora('2027-03-28 00:00'), 540)).toBe(hora('2027-03-28 09:00'));
});
it('clave y hora con dos cifras', () => {
  expect(claveLocal(h('09:05'))).toBe('2027-01-10T09:05');
  expect(textoHora(h('09:05'))).toBe('09:05');
});
it('duraciones', () => {
  expect(textoDuracion(292 * MIN)).toBe('4 h 52 min');
  expect(textoDuracion(38 * MIN)).toBe('38 min');
  expect(textoDuracion(480 * MIN)).toBe('8 h');
  expect(textoDuracion(2 * 1440 * MIN)).toBe('2 días');
});
it('días relativos', () => {
  const ahora = h('00:10');
  expect(textoDia(h('23:50'), ahora)).toBe('hoy');
  expect(textoDia(h('23:50', '2027-01-09'), ahora)).toBe('ayer');
  expect(textoDia(h('07:00', '2027-01-11'), ahora)).toBe('mañana');
  expect(textoDia(h('07:00', '2027-01-04'), ahora)).toBe('lunes, 4 de enero');
});
