import { Injectable } from '@angular/core';
import { AvisosPuestos } from '../dominio/calendario';
import { Apunte, Medicina, Persona, Temperatura } from '../dominio/tipos';

export interface Ajustes {
  /** Las dos secciones de Hoy: como mucho, una abierta. */
  registroAbierto: boolean;
  temperaturaAbierta: boolean;
  persona: string | null;
  /** Cuándo se guardó la última copia y cuándo se cerró el último recordatorio; 0 = nunca. */
  ultimaCopia: number;
  copiaPospuesta: number;
  instalarVisto: boolean;
  bienvenida: boolean;
  /** Por medicina, lo que se llevó al calendario. */
  avisos: Record<string, AvisosPuestos>;
}

/** Todo lo guardado, también lo marcado como borrado. */
export interface Datos {
  personas: Persona[];
  medicinas: Medicina[];
  apuntes: Apunte[];
  temperaturas: Temperatura[];
  ajustes: Ajustes;
}
export type Cambios = Partial<Datos>;

export const AJUSTES: Ajustes = {
  registroAbierto: false,
  temperaturaAbierta: false,
  persona: null,
  ultimaCopia: 0,
  copiaPospuesta: 0,
  instalarVisto: false,
  bienvenida: false,
  avisos: {},
};

const BASE = 'proxima-toma';
const VERSION = 2;
const TABLAS = ['personas', 'medicinas', 'apuntes', 'temperaturas'] as const;
const TODO = [...TABLAS, 'ajustes'];

@Injectable({ providedIn: 'root' })
export class Almacen {
  readonly dispositivo = this.leerDispositivo();
  private base?: Promise<IDBDatabase>;
  private pedido = false;

  async abrir(): Promise<Datos> {
    const t = (await this.conexion()).transaction(TODO);
    const [personas, medicinas, apuntes, temperaturas, ajustes] = await Promise.all([
      ...TABLAS.map((n) => pedir(t.objectStore(n).getAll())),
      pedir(t.objectStore('ajustes').get('ajustes')),
    ]);
    const datos: Datos = { personas, medicinas, apuntes, temperaturas, ajustes: { ...AJUSTES, ...ajustes } };
    if (!datos.personas.some((p) => !p.borrado)) {
      const yo: Persona = {
        id: crypto.randomUUID(),
        cambiado: Date.now(),
        dispositivo: this.dispositivo,
        nombre: 'Yo',
        color: 0,
        avatar: { tipo: 'inicial' },
        duerme: 1380,
        despierta: 420,
        creada: Date.now(),
      };
      await this.escribir({ personas: [yo] });
      datos.personas.push(yo);
    }
    return datos;
  }

  /** Añade o sustituye por id. O se guarda todo o nada. */
  async guardar(c: Cambios): Promise<void> {
    await this.escribir(c);
    // Con datos de verdad, se pide al navegador que no los borre por falta de espacio
    if (!this.pedido) void navigator.storage?.persist?.();
    this.pedido = true;
  }

  sustituir(d: Datos): Promise<void> {
    return this.escribir(d, true);
  }

  private async escribir(c: Cambios, vaciar = false): Promise<void> {
    const t = (await this.conexion()).transaction(TODO, 'readwrite');
    const fin = new Promise<void>((ok, mal) => {
      t.oncomplete = () => ok();
      t.onabort = () => mal(t.error ?? new Error('No se ha podido guardar'));
    });
    try {
      if (vaciar) TODO.forEach((n) => t.objectStore(n).clear());
      for (const n of TABLAS) c[n]?.forEach((x) => t.objectStore(n).put(x));
      if (c.ajustes) t.objectStore('ajustes').put(c.ajustes, 'ajustes');
    } catch (e) {
      t.abort();
      await fin.catch(() => undefined);
      throw e;
    }
    return fin;
  }

  private conexion(): Promise<IDBDatabase> {
    return (this.base ??= new Promise<IDBDatabase>((ok, mal) => {
      const r = indexedDB.open(BASE, VERSION);
      r.onupgradeneeded = (e) => {
        if (e.oldVersion < 1) {
          for (const n of ['personas', 'medicinas', 'apuntes']) r.result.createObjectStore(n, { keyPath: 'id' });
          r.result.createObjectStore('ajustes');
        }
        if (e.oldVersion < 2) r.result.createObjectStore('temperaturas', { keyPath: 'id' });
      };
      r.onsuccess = () => {
        const soltar = () => (this.base = undefined);
        // Otra pestaña con una versión nueva necesita que esta cierre; el sistema también puede cerrarla
        r.result.onversionchange = () => (r.result.close(), soltar());
        r.result.onclose = soltar;
        ok(r.result);
      };
      r.onerror = () => mal(r.error);
    }).catch((e) => {
      this.base = undefined;
      throw e;
    }));
  }

  private leerDispositivo(): string {
    try {
      const id = localStorage.getItem('dispositivo') ?? crypto.randomUUID();
      localStorage.setItem('dispositivo', id);
      return id;
    } catch {
      return crypto.randomUUID();
    }
  }
}

function pedir<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, mal) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}
