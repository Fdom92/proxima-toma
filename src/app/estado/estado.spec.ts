import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { TestBed } from '@angular/core/testing';
import { Almacen } from '../datos/almacen';
import { Mensaje } from '../comun/mensaje';
import { textoHora } from '../dominio/tiempo';
import { Medicina } from '../dominio/tipos';
import { h, medicina } from '../dominio/ayuda.spec-util';
import { Estado } from './estado';

let estado: Estado;
let almacen: Almacen;
let yo: string;
const reloj = (t: number) => {
  vi.setSystemTime(t);
  estado.actualizar();
};
const nueva = async (pauta: Parameters<typeof medicina>[0], extra: Partial<Medicina> = {}) => {
  const m = medicina(pauta, { personaId: yo, ...extra });
  await estado.guardarMedicina(m);
  return estado.medicinas().find((x) => x.id === m.id)!;
};
const diaria = (minuto: number) => ({ tipo: 'dias' as const, desde: h('00:00'), cada: 1, tomas: [{ minuto }] });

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
  await nueva({ tipo: 'suelta', cadaHoras: 8, prevista: h('09:00') });
  const t = estado.hoy()[0];
  await Promise.all([estado.apuntar(t, h('09:30')), estado.apuntar(t, h('09:30'))]);
  expect(estado.apuntes()).toHaveLength(1);
  expect((await almacen.abrir()).apuntes).toHaveLength(1);
});
it('guarda la hora real, la prevista, la clave y la cantidad', async () => {
  const m = await nueva(diaria(540));
  await estado.apuntar(estado.hoy()[0], h('09:20'));
  expect(estado.apuntes()[0]).toMatchObject({
    medicinaId: m.id,
    hora: h('09:20'),
    prevista: h('09:00'),
    clave: '2027-01-10T09:00',
    estado: 'tomada',
    cantidad: '1',
    dispositivo: almacen.dispositivo,
    cambiado: h('09:30'),
  });
  expect(estado.hoy().map((t) => t.estado)).toEqual(['tomada']);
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
it('corregir y borrar un apunte se pueden deshacer', async () => {
  await nueva(diaria(540));
  await estado.apuntar(estado.hoy()[0], h('09:20'));
  await estado.corregir(estado.apuntes()[0], { hora: h('09:05'), nota: 'vomitó' });
  expect(estado.apuntes()[0]).toMatchObject({ hora: h('09:05'), nota: 'vomitó' });
  await estado.deshacer();
  expect(estado.apuntes()[0]).toMatchObject({ hora: h('09:20') });
  expect(estado.apuntes()[0].nota).toBeUndefined();
  await estado.borrarApunte(estado.apuntes()[0]);
  expect(estado.apuntes()).toEqual([]);
  expect((await almacen.abrir()).apuntes[0].borrado).toBe(true);
  await estado.deshacer();
  expect(estado.apuntes()).toHaveLength(1);
});
it('dejar de tomar conserva lo apuntado y se puede deshacer', async () => {
  const m = await nueva(diaria(540));
  await estado.apuntar(estado.hoy()[0], h('09:20'));
  await estado.dejarDeTomar(m);
  expect([estado.hoy().length, estado.manana()]).toEqual([1, null]);
  await estado.deshacer();
  expect(textoHora(estado.manana()!.hora)).toBe('09:00');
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
it('no deja quitar a la última persona', async () => {
  expect(await estado.quitarPersona(estado.personas()[0])).toBe(false);
  expect(estado.personas()).toHaveLength(1);
});
it('elegir a alguien filtra y se recuerda', async () => {
  await estado.guardarPersona({ ...estado.personas()[0], id: 'lucia', nombre: 'Lucía' });
  await nueva(diaria(540), { personaId: 'lucia' });
  await nueva(diaria(600));
  expect(estado.hoy()).toHaveLength(2);
  await estado.elegir('lucia');
  expect(estado.hoy()).toHaveLength(1);
  expect((await almacen.abrir()).ajustes.persona).toBe('lucia');
});
it('a medianoche cambia el día y lo pendiente pasa a «antes»', async () => {
  await nueva(diaria(1380));
  reloj(h('23:59'));
  expect([estado.hoy().map((t) => t.estado), estado.antes().length]).toEqual([['toca'], 0]);
  reloj(h('00:00', '2027-01-11'));
  expect([estado.hoy().map((t) => t.estado), estado.antes().length]).toEqual([['luego'], 1]);
  expect(estado.centro().tipo).toBe('antes');
});
it('recoge lo que haya cambiado en otra pestaña', async () => {
  await almacen.guardar({ medicinas: [medicina(diaria(600), { personaId: yo })] });
  await estado.cargar();
  expect(estado.medicinas()).toHaveLength(1);
});
