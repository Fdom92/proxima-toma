import { Page } from '@playwright/test';
import type { Ajustes, Datos } from '../src/app/datos/almacen';
import type { Apunte, Medicina, Persona } from '../src/app/dominio/tipos';

const r = (id: string) => ({ id, cambiado: 0, dispositivo: 'prueba' });
/** Milisegundos de una hora de Madrid en enero. */
export const t = (hora: string, dia = '2027-01-10') => new Date(`${dia}T${hora}:00+01:00`).getTime();

export const persona = (id: string, nombre: string, color: number, extra: Partial<Persona> = {}): Persona => ({
  ...r(id),
  nombre,
  color,
  avatar: { tipo: 'inicial' },
  duerme: 1380,
  despierta: 420,
  creada: color,
  ...extra,
});
export const med = (
  id: string,
  personaId: string,
  nombre: string,
  cantidad: string,
  pauta: Medicina['versiones'][0]['pauta'],
): Medicina => ({
  ...r(id),
  personaId,
  nombre,
  versiones: [{ desde: t('00:00', '2027-01-08'), cantidad, pauta }],
});
let n = 0;
export const hecha = (medicinaId: string, hora: number, cantidad = '', extra: Partial<Apunte> = {}): Apunte => ({
  ...r(`a${++n}`),
  medicinaId,
  hora,
  prevista: hora,
  estado: 'tomada',
  cantidad,
  ...extra,
});
const clave = (hora: string, dia = '2027-01-10') => ({ clave: `${dia}T${hora}` });

/** La casa de la maqueta, a las 15:20: 7 de 10 tomas hechas y el antibiótico de las 15:00 pendiente. */
export function casa(): Partial<Datos> {
  const ayer = '2027-01-09';
  return {
    personas: [
      persona('yo', 'Yo', 0),
      persona('martin', 'Martín', 1),
      persona('lucia', 'Lucía', 2, { avatar: { tipo: 'icono', icono: '👧' } }),
      persona('mama', 'Mamá', 3),
    ],
    medicinas: [
      med('para', 'martin', 'Paracetamol', '5 ml', { tipo: 'suelta', cadaHoras: 8, maximo: 3 }),
      med('anti', 'yo', 'Antibiótico', '1 cápsula', { tipo: 'cada', horas: 8, primera: t('07:00', ayer) }),
      med('tens', 'mama', 'Tensión', '1 pastilla', {
        tipo: 'dias',
        desde: t('00:00'),
        cada: 1,
        tomas: [{ minuto: 540 }],
      }),
      med('vitl', 'lucia', 'Vitamina D', '4 gotas', {
        tipo: 'dias',
        desde: t('00:00'),
        cada: 1,
        tomas: [{ minuto: 540 }],
      }),
      med('vitm', 'martin', 'Vitamina D', '4 gotas', {
        tipo: 'dias',
        desde: t('00:00'),
        cada: 1,
        tomas: [{ minuto: 555 }],
      }),
      med('coli', 'mama', 'Colirio', '1 gota', {
        tipo: 'dias',
        desde: t('00:00'),
        cada: 1,
        tomas: [{ minuto: 840 }, { minuto: 1290 }],
      }),
    ],
    apuntes: [
      hecha('para', t('00:20'), '5 ml'),
      hecha('para', t('09:38'), '5 ml'),
      hecha('anti', t('23:00', ayer), '1 cápsula'),
      hecha('anti', t('07:00'), '1 cápsula'),
      hecha('tens', t('09:00'), '1 pastilla', clave('09:00')),
      hecha('vitl', t('09:00'), '4 gotas', clave('09:00')),
      hecha('vitm', t('09:15'), '4 gotas', clave('09:15')),
      hecha('coli', t('14:00'), '1 gota', clave('14:00')),
    ],
  };
}

/** Fija el reloj, deja estos datos guardados y abre la app. */
export async function sembrar(page: Page, datos: Partial<Datos>, ahora = '2027-01-10T15:20:00+01:00'): Promise<void> {
  await page.clock.install({ time: new Date(ahora) });
  await page.route('**/vacio', (x) => x.fulfill({ contentType: 'text/html', body: '' }));
  await page.goto('vacio');
  const ajustes: Ajustes = {
    registroAbierto: false,
    persona: null,
    copiaAvisada: true,
    instalarVisto: true,
    avisos: {},
    ...datos.ajustes,
  };
  await page.evaluate(
    (d) =>
      new Promise<void>((ok, mal) => {
        const p = indexedDB.open('proxima-toma', 1);
        p.onerror = () => mal(p.error);
        p.onupgradeneeded = () => {
          for (const x of ['personas', 'medicinas', 'apuntes']) p.result.createObjectStore(x, { keyPath: 'id' });
          p.result.createObjectStore('ajustes');
        };
        p.onsuccess = () => {
          const tx = p.result.transaction(['personas', 'medicinas', 'apuntes', 'ajustes'], 'readwrite');
          for (const x of ['personas', 'medicinas', 'apuntes'] as const)
            (d[x] ?? []).forEach((y) => tx.objectStore(x).put(y));
          tx.objectStore('ajustes').put(d.ajustes, 'ajustes');
          tx.oncomplete = () => (p.result.close(), ok());
        };
      }),
    { ...datos, ajustes },
  );
  await page.goto('');
  await page.locator('pt-hoy').waitFor();
}

/** Recarga cuando ha terminado de guardarse lo último que se ha hecho. */
export async function recargar(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((ok) => {
        const p = indexedDB.open('proxima-toma');
        p.onsuccess = () => {
          // Espera su turno detrás de cualquier escritura pendiente
          const tx = p.result.transaction([...p.result.objectStoreNames], 'readwrite');
          tx.oncomplete = () => (p.result.close(), ok());
        };
      }),
  );
  await page.reload();
}
