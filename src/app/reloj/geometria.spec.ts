import { ALTO, altoMinimo, altoPara, ANCHO, colocar } from './geometria';

it('el lienzo llena el hueco sin bajar de lo que piden las cajas ni pasar del máximo', () => {
  expect([altoPara(370, 344, 340), altoPara(370, 200, 340), altoPara(370, 900, 340), altoPara(0, 0, 340)]).toEqual([
    372,
    340,
    ALTO,
    ALTO,
  ]);
});
it('con el alto mínimo, las cajas ni se tapan ni se salen', () => {
  for (let n = 1; n <= 12; n++) {
    // Repartidas por el día, y todas juntas por la tarde
    for (const cada of [1440 / n, 45]) {
      const cajas = Array.from({ length: n }, (_, i) => ({ minuto: (840 + i * cada) % 1440, ancho: 106, alto: 38 }));
      const alto = altoMinimo(n);
      const sitios = colocar(cajas, alto);
      sitios.forEach((a, i) => {
        const caso = `${n} cajas cada ${cada}`;
        expect(a.x >= 53 && a.x <= ANCHO - 53 && a.y >= 19 && a.y <= alto - 19, caso).toBe(true);
        for (const b of sitios.slice(i + 1))
          expect(Math.abs(a.x - b.x) >= 106 || Math.abs(a.y - b.y) >= 38, caso).toBe(true);
      });
    }
  }
});
