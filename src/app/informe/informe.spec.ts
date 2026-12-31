import { apunte, h, medicina, temperatura } from '../dominio/ayuda.spec-util';
import { crearInforme } from './informe';
import { aPdf } from './pdf';

const ahora = h('12:00');
const diaria = medicina(
  {
    tipo: 'dias',
    dia: '2027-01-09',
    cada: 1,
    tomas: [{ minuto: 480 }, { minuto: 600, cantidad: 'media' }, { minuto: 1200 }],
  },
  { nombre: 'Omeprazol' },
);
const suelta = medicina({ tipo: 'suelta', cadaHoras: 8 }, { nombre: 'Paracetamol' });
const vieja = medicina({ tipo: 'suelta' }, { nombre: 'Antigua', parada: h('08:00', '2026-12-01') });
const apuntes = [
  apunte(diaria, h('09:15'), h('08:00')),
  apunte(diaria, h('10:00'), h('10:00'), { estado: 'no', nota: 'vomitó' }),
  apunte(suelta, h('07:00'), h('03:00')),
  apunte(suelta, h('07:00', '2027-01-01')),
];
const informe = (
  temperaturas = [temperatura(h('11:00'), 38.5, { nota: 'oído' }), temperatura(h('11:00', '2027-01-01'), 40)],
) => crearInforme('Lucía', [diaria, suelta, vieja], apuntes, temperaturas, 7, ahora);

it('recoge lo del periodo: hecho, saltado y sin apuntar, sin lo que aún no toca', () => {
  const [hoy, ayer] = informe().tomas;
  expect(hoy.filas.map((f) => [f.hora, f.texto, f.estado, f.nota])).toEqual([
    ['07:00', 'Paracetamol, 1', 'Tomada', undefined],
    ['09:15', 'Omeprazol, 1', 'Tomada (prevista a las 08:00)', undefined],
    ['10:00', 'Omeprazol, 1', 'No tomada', 'vomitó'],
  ]);
  expect(ayer.filas.map((f) => [f.hora, f.texto, f.estado])).toEqual([
    ['08:00', 'Omeprazol, 1', 'Sin apuntar'],
    ['10:00', 'Omeprazol, media', 'Sin apuntar'],
    ['20:00', 'Omeprazol, 1', 'Sin apuntar'],
  ]);
  expect(informe().tomas).toHaveLength(2);
});
it('las temperaturas van aparte y la pauta dice días y horas', () => {
  expect(informe().temperaturas.flatMap((d) => d.filas)).toEqual([{ hora: '11:00', texto: '38,5 °C', nota: 'oído' }]);
  expect(informe().medicinas).toEqual([
    { nombre: 'Omeprazol', pauta: 'Todos los días: 08:00 (1), 10:00 (media), 20:00 (1).' },
    { nombre: 'Paracetamol', pauta: '1, se puede repetir tras 8 h.' },
  ]);
});
it('el PDF pasa de página, conserva tildes y sus índices apuntan bien', () => {
  const muchas = Array.from({ length: 120 }, (_, i) =>
    temperatura(ahora - i * 3_600_000, 37, { nota: 'nota (con) \\ 😀' }),
  );
  const pdf = aPdf(informe(muchas));
  const t = Array.from(pdf, (b) => String.fromCharCode(b)).join('');
  expect(t.startsWith('%PDF-1.4')).toBe(true);
  expect(t).toContain('Lucía');
  expect(t).toContain('nota \\(con\\) \\\\');
  const paginas = Number(/\/Count (\d+)/.exec(t)![1]);
  expect(paginas).toBeGreaterThan(2);
  expect(t.match(/\/Type \/Page /g)).toHaveLength(paginas);
  const xref = Number(/startxref\n(\d+)/.exec(t)![1]);
  expect(t.slice(xref, xref + 4)).toBe('xref');
  [...t.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) =>
    expect(t.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)).toBe(true),
  );
});
