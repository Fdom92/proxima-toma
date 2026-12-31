import { Persona } from '../dominio/tipos';
import { colorLibre, visibles } from './visibles';

const gente = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, color: i }) as Persona);
const ids = (n: number, elegida: string | null) => {
  const v = visibles(gente(n), elegida);
  return [v.mostradas.map((p) => p.id).join(' '), v.resto];
};

it('con 4 salen todas', () => expect(ids(4, null)).toEqual(['p1 p2 p3 p4', 0]));
it('con 10 salen 4 y quedan 6', () => expect(ids(10, 'p2')).toEqual(['p1 p2 p3 p4', 6]));
it('una elegida que no estaba ocupa el cuarto hueco', () => expect(ids(10, 'p9')).toEqual(['p1 p2 p3 p9', 6]));
it('propone el primer color libre y, si no queda ninguno, da la vuelta', () => {
  expect(colorLibre([{ color: 0 }, { color: 2 }] as Persona[], 8)).toBe(1);
  expect(colorLibre(gente(8), 8)).toBe(0);
  expect(colorLibre(gente(9), 8)).toBe(1);
});
