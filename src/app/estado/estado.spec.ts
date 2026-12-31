import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { TestBed } from '@angular/core/testing';
import { Almacen } from '../datos/almacen';
import { Mensaje } from '../comun/mensaje';
import { Medicina } from '../dominio/tipos';
import { h, medicina } from '../dominio/ayuda.spec-util';
import { textoHora } from '../dominio/tiempo';
import { Estado } from './estado';

let estado: Estado;
let almacen: Almacen;
let yo: string;
const nueva = async (pauta: Parameters<typeof medicina>[0], extra: Partial<Medicina> = {}) => {
  const m = medicina(pauta, { personaId: yo, ...extra });
  await estado.guardarMedicina(m);
  return estado.medicinas().find((x) => x.id === m.id)!;
};
const diaria = (minuto: number) => ({ tipo: 'dias' as const, dia: '2027-01-10', cada: 1, tomas: [{ minuto }] });

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(h('09:30'));
  globalThis.indexedDB = new IDBFactory();
  TestBed.resetTestingModule();
  almacen = TestBed.inject(Almacen);
  estado = TestBed.inject(Estado);
  await estado.cargar();
  yo = estado.personas()[0].id;
});
afterEach(() => vi.useRealTimers());

it('apuntar dos veces seguidas la misma toma deja un apunte', async () => {
  await nueva({ tipo: 'suelta', cadaHoras: 8, previstas: [h('09:00')] });
  const t = estado.hoy()[0];
  await Promise.all([estado.apuntar(t, h('09:30'), { id: 'x' }), estado.apuntar(t, h('09:30'), { id: 'x' })]);
  expect(estado.apuntes()).toHaveLength(1);
  expect((await almacen.abrir()).apuntes).toHaveLength(1);
});
it('apuntar una olvidada de antes no impide guardar la siguiente', async () => {
  await nueva({ tipo: 'suelta', cadaHoras: 8, previstas: [h('09:00')] });
  await estado.apuntar(estado.hoy()[0], h('09:00'));
  const repetir = () => estado.hoy().find((t) => t.estado === 'repetible')!;
  await estado.apuntar(repetir(), h('06:00'));
  expect(textoHora(repetir().hora)).toBe('17:00');
  vi.setSystemTime(h('17:05'));
  expect(await estado.apuntar(repetir(), h('17:05'))).toBe(true);
  expect(estado.apuntes()).toHaveLength(3);
});
it('si no se puede guardar, lo dice y nada cambia', async () => {
  await nueva(diaria(540));
  vi.spyOn(almacen, 'guardar').mockRejectedValue(new Error('lleno'));
  expect(await estado.apuntar(estado.hoy()[0], h('09:20'))).toBe(false);
  expect(estado.apuntes()).toEqual([]);
  expect(TestBed.inject(Mensaje).actual()).toMatchObject({ texto: 'No se ha podido guardar. Vuelve a intentarlo.' });
});
it('deshacer quita lo apuntado y se puede volver a apuntar', async () => {
  await nueva(diaria(540));
  await estado.apuntar(estado.hoy()[0], h('09:20'));
  expect(await estado.deshacer()).toBe(true);
  expect(estado.hoy().map((t) => t.estado)).toEqual(['toca']);
  expect(await estado.apuntar(estado.hoy()[0], h('09:25'))).toBe(true);
  expect(estado.apuntes()).toHaveLength(1);
});
it('quitar a una persona se lleva sus medicinas y apuntes; deshacer los devuelve', async () => {
  const lucia = { ...estado.personas()[0], id: 'lucia', nombre: 'Lucía' };
  await estado.guardarPersona(lucia);
  await nueva(diaria(540), { personaId: 'lucia' });
  await nueva(diaria(540));
  estado.elegir('lucia');
  await estado.apuntar(estado.hoy()[0], h('09:20'));
  await estado.quitarPersona(lucia);
  expect([estado.personas().length, estado.medicinas().length, estado.apuntes().length, estado.persona()]).toEqual([
    1,
    1,
    0,
    null,
  ]);
  await estado.deshacer();
  expect([estado.personas().length, estado.medicinas().length, estado.apuntes().length]).toEqual([2, 2, 1]);
});
it('recoge lo que haya cambiado en otra pestaña', async () => {
  await almacen.guardar({ medicinas: [medicina(diaria(600), { personaId: yo })] });
  await estado.cargar();
  expect(estado.medicinas()).toHaveLength(1);
});
