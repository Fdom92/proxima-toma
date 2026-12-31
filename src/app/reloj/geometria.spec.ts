import { h, medicina, toma } from '../dominio/ayuda.spec-util';
import { textoHora } from '../dominio/tiempo';
import { agrupar, agruparParaCaber, ALTO, ANCHO, colocar, minutoEn, punto } from './geometria';

const m = medicina({ tipo: 'suelta' });
const tomas = (...hs: string[]) => hs.map((x) => toma(m, h(x)));

it('el mediodía queda arriba y avanza como un reloj', () => {
  const c = { x: ANCHO / 2, y: ALTO / 2 };
  const cerca = (a: { x: number; y: number }, x: number, y: number) => {
    expect(a.x).toBeCloseTo(x);
    expect(a.y).toBeCloseTo(y);
  };
  cerca(punto(720, 90), c.x, c.y - 90);
  cerca(punto(1080, 90), c.x + 90, c.y);
  cerca(punto(0, 90), c.x, c.y + 90);
  cerca(punto(360, 90), c.x - 90, c.y);
});
it('minutoEn deshace punto', () => {
  for (const x of [0, 1, 359, 720, 721, 1080, 1439]) {
    const p = punto(x, 80);
    expect(Math.round(minutoEn(p.x, p.y)) % 1440).toBe(x);
  }
});
it('agrupa las que están a menos de 30 minutos de la primera', () => {
  const g = agrupar(tomas('09:00', '09:15', '09:29', '09:30', '09:45', '14:00'));
  expect(g.map((x) => x.map((t) => textoHora(t.hora)))).toEqual([
    ['09:00', '09:15', '09:29'],
    ['09:30', '09:45'],
    ['14:00'],
  ]);
});
it('con muchas tomas ensancha los grupos para que quepan, sin perder ninguna', () => {
  const todas = Array.from({ length: 40 }, (_, i) => toma(m, h('00:00') + i * 36 * 60_000));
  const g = agruparParaCaber(todas);
  expect(g.length).toBeLessThanOrEqual(12);
  expect(g.flat()).toHaveLength(40);
  expect(agruparParaCaber(tomas('09:00', '09:40'))).toHaveLength(2);
});

const casos = [
  { n: 1, ancho: 106, alto: 38 },
  { n: 10, ancho: 106, alto: 38 },
  { n: 12, ancho: 106, alto: 38 },
  { n: 15, ancho: 76, alto: 30 },
  { n: 6, ancho: 106, alto: 75 },
];
for (const { n, ancho, alto } of casos)
  for (const [donde, a, b] of [
    ['repartidas', 0, 1440],
    ['juntas de 08:00 a 12:00', 480, 720],
    ['alrededor de medianoche', -120, 120],
  ] as const)
    it(`${n} cajas de ${ancho}×${alto} ${donde} no se pisan y caben`, () => {
      const cajas = Array.from({ length: n }, (_, i) => ({
        minuto: (a + ((b - a) * i) / n + 1440) % 1440,
        ancho,
        alto,
      }));
      const p = colocar(cajas);
      p.forEach((x, i) => {
        expect(x.x - ancho / 2).toBeGreaterThanOrEqual(0);
        expect(x.x + ancho / 2).toBeLessThanOrEqual(ANCHO);
        expect(x.y - alto / 2).toBeGreaterThanOrEqual(0);
        expect(x.y + alto / 2).toBeLessThanOrEqual(ALTO);
        for (let j = i + 1; j < n; j++)
          expect(Math.abs(x.x - p[j].x) >= ancho || Math.abs(x.y - p[j].y) >= alto, `${i} y ${j}`).toBe(true);
      });
    });
