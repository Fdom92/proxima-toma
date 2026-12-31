import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { Almacen, Datos } from './almacen';
import { apunte, h, medicina } from '../dominio/ayuda.spec-util';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  localStorage.clear();
});
const abrir = async () => {
  const a = new Almacen();
  return { a, d: await a.abrir() };
};

it('lo guardado sigue al reabrir y se sustituye por id', async () => {
  const { a, d } = await abrir();
  const m = medicina({ tipo: 'suelta' });
  const x = apunte(m, h('09:00'));
  await a.guardar({ medicinas: [m], apuntes: [x], ajustes: { ...d.ajustes, registroAbierto: true } });
  await a.guardar({ apuntes: [{ ...x, nota: 'vomitó' }] });
  const otra = (await abrir()).d;
  expect(otra.medicinas).toEqual([m]);
  expect(otra.apuntes).toEqual([{ ...x, nota: 'vomitó' }]);
  expect(otra.ajustes.registroAbierto).toBe(true);
});
it('si algo no se puede guardar, falla y no queda nada a medias', async () => {
  const { a } = await abrir();
  const m = medicina({ tipo: 'suelta' });
  const malo = { ...apunte(m, h('09:00')), nota: (() => 1) as unknown as string };
  await expect(a.guardar({ medicinas: [m], apuntes: [malo] })).rejects.toThrow();
  expect((await abrir()).d.medicinas).toEqual([]);
});
it('sustituir cambia todo, y si falla conserva lo anterior', async () => {
  const { a, d } = await abrir();
  const m = medicina({ tipo: 'suelta' });
  await a.guardar({ medicinas: [m] });
  const nuevo: Datos = { ...d, medicinas: [medicina({ tipo: 'suelta' })] };
  const roto = { ...nuevo, apuntes: [{ ...apunte(m, 0), nota: (() => 1) as unknown as string }] };
  await expect(a.sustituir(roto)).rejects.toThrow();
  expect((await abrir()).d.medicinas).toEqual([m]);
  await a.sustituir(nuevo);
  expect((await abrir()).d.medicinas).toEqual(nuevo.medicinas);
});
