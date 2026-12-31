import { h } from './ayuda.spec-util';
import { grafica, leerGrados, textoGrados } from './temperatura';

it('lee los grados con coma o punto y rechaza lo que no puede ser', () => {
  expect(['38,5', '38.5', ' 37 ', '36,65'].map(leerGrados)).toEqual([38.5, 38.5, 37, 36.65]);
  for (const t of ['', '385', '3,85', '29,9', '45,1', '38,', '38,5 °C', 'abc', '1e2'])
    expect(leerGrados(t), t).toBeNull();
});
it('escribe los grados con coma y al menos un decimal', () =>
  expect([37, 38.5, 36.65].map(textoGrados)).toEqual(['37,0 °C', '38,5 °C', '36,65 °C']));
it('la gráfica solo lleva lo medido en su tramo, en orden y dentro de sus márgenes', () => {
  const t = (hora: number, grados: number) => ({ hora, grados });
  const ahora = h('12:00');
  const g = grafica([t(h('11:59'), 37), t(h('08:00'), 39.4), t(h('11:00', '2027-01-09'), 40)], 1, ahora);
  expect(g.puntos.map((p) => p.t.grados)).toEqual([39.4, 37]);
  expect(g.puntos[0].x).toBeLessThan(g.puntos[1].x);
  expect(g.puntos[0].y).toBeLessThan(g.puntos[1].y);
  expect(g.grados.map((x) => x.texto)).toEqual(['36', '37', '38', '39', '40']);
  expect(g.horas.map((x) => x.texto)).toEqual(['18:00', '00:00', '06:00']);
});
