import { buscar, MEDICINAS } from './medicinas';

const todas = MEDICINAS.flatMap((g) => g.nombres);
it('no distingue tildes ni mayúsculas', () => expect(buscar('acido')).toEqual(['Ácido fólico']));
it('encuentra por cualquier parte del nombre', () =>
  expect(buscar(' AMOX ')).toEqual(['Amoxicilina', 'Amoxicilina con clavulánico']));
it('sin texto salen todas, unas 60 y sin repetir', () => {
  expect(buscar('')).toEqual(todas);
  expect(todas.length).toBeGreaterThanOrEqual(60);
  expect(new Set(todas).size).toBe(todas.length);
});
it('no incluye insulina ni anticoagulantes, ni cantidades', () => {
  for (const x of ['insulina', 'acenocumarol', 'sintrom', 'warfarina', 'heparina']) expect(buscar(x)).toEqual([]);
  expect(todas.filter((n) => /\d+\s*(mg|ml|g|mcg|ui)/i.test(n))).toEqual([]);
});
