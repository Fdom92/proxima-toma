import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Mensaje } from '../comun/mensaje';
import { AJUSTES, Ajustes, Almacen, Cambios, Datos } from '../datos/almacen';
import { inicioDia, sumarDias } from '../dominio/tiempo';
import { Centro, centro, sinApuntarDeAntes, tomasEntre } from '../dominio/tomas';
import { Apunte, Medicina, Persona, Registro, Temperatura, Toma } from '../dominio/tipos';

const TABLAS = ['personas', 'medicinas', 'apuntes', 'temperaturas'] as const;
const vivos = <T extends Registro>(x: T[]) => x.filter((r) => !r.borrado);

/** Pone los registros de `nuevos` en `lista`, sustituyendo por id. */
function poner<T extends Registro>(lista: T[], nuevos: T[] = []): T[] {
  const ids = new Map(nuevos.map((n) => [n.id, n]));
  const cambiados = lista.map((x) => ids.get(x.id) ?? x);
  const habia = new Set(lista.map((x) => x.id));
  return [...cambiados, ...nuevos.filter((n) => !habia.has(n.id))];
}

/** Datos de la app en memoria. Toda acción se guarda antes de verse. */
@Injectable({ providedIn: 'root' })
export class Estado {
  private readonly almacen = inject(Almacen);
  private readonly mensaje = inject(Mensaje);
  private readonly datos = signal<Datos>({
    personas: [],
    medicinas: [],
    apuntes: [],
    temperaturas: [],
    ajustes: AJUSTES,
  });
  private cola: Promise<unknown> = Promise.resolve();
  private anterior: Cambios | null = null;

  readonly listo = signal(false);
  readonly errorCarga = signal(false);
  readonly ahora = signal(Date.now());
  readonly ajustes = computed(() => this.datos().ajustes);
  readonly personas = computed(() => vivos(this.datos().personas).sort((a, b) => a.creada - b.creada));
  readonly medicinas = computed(() => vivos(this.datos().medicinas));
  readonly apuntes = computed(() => vivos(this.datos().apuntes));
  /** De la más reciente a la más antigua. */
  readonly temperaturas = computed(() => vivos(this.datos().temperaturas).sort((a, b) => b.hora - a.hora));
  /** Persona elegida; null = todas. */
  readonly persona = computed(() => this.personas().find((p) => p.id === this.ajustes().persona) ?? null);
  readonly filtradas = computed(() => {
    const p = this.persona();
    return p ? this.medicinas().filter((m) => m.personaId === p.id) : this.medicinas();
  });

  readonly hoy = computed(() => this.entre(0, 1));
  readonly antes = computed(() => sinApuntarDeAntes(this.filtradas(), this.apuntes(), this.ahora()));
  readonly manana = computed<Toma | null>(() => this.entre(1, 2)[0] ?? null);
  readonly centro = computed<Centro>(() => centro(this.antes(), this.hoy(), this.ahora()));

  constructor() {
    const reloj = setInterval(() => this.actualizar(), 15_000);
    const volver = () => {
      if (document.visibilityState !== 'visible') return;
      this.actualizar();
      void this.cargar();
    };
    document.addEventListener('visibilitychange', volver);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', volver);
    });
  }

  actualizar(): void {
    this.ahora.set(Date.now());
  }

  /** Lee lo guardado. También al volver a la app, por si otra pestaña lo ha cambiado. */
  cargar(): Promise<void> {
    return this.enCola(async () => {
      try {
        const d = await this.almacen.abrir();
        // Al releer mandan las preferencias en memoria: puede haber un cambio aún sin guardar
        this.datos.set(this.listo() ? { ...d, ajustes: this.ajustes() } : d);
        this.errorCarga.set(false);
        this.listo.set(true);
      } catch {
        if (!this.listo()) this.errorCarga.set(true);
      }
    });
  }

  /** Tomas de una persona o de las filtradas, entre dos días contados desde hoy. */
  entre(desdeDia: number, hastaDia: number, medicinas = this.filtradas()): Toma[] {
    const ahora = this.ahora();
    const a = desdeDia ? sumarDias(ahora, desdeDia) : inicioDia(ahora);
    const b = sumarDias(ahora, hastaDia);
    return medicinas.flatMap((m) => tomasEntre(m, this.apuntes(), a, b, ahora)).sort((x, y) => x.hora - y.hora);
  }

  buscarPersona(id: string): Persona | undefined {
    return this.personas().find((p) => p.id === id);
  }

  elegir(id: string | null): Promise<void> {
    return this.ajustar({ persona: id });
  }

  /** Preferencias: si no se pueden guardar, valen hasta cerrar la app. */
  ajustar(c: Partial<Ajustes>): Promise<void> {
    this.datos.update((d) => ({ ...d, ajustes: { ...d.ajustes, ...c } }));
    return this.enCola(() => this.almacen.guardar({ ajustes: this.ajustes() }).catch(() => undefined));
  }

  /** `id` lo pone quien abre la ficha: un doble toque lo repite. Devuelve 'ya' si esa toma ya estaba apuntada. */
  async apuntar(
    t: Toma,
    hora: number,
    extra: { id?: string; estado?: 'no'; mantenerPlan?: boolean } = {},
  ): Promise<boolean | 'ya'> {
    let ya = false;
    const bien = await this.cambiar(() => {
      ya = this.apuntes().some(
        (a) => a.id === extra.id || (!!t.clave && a.medicinaId === t.medicina.id && a.clave === t.clave),
      );
      if (ya) return {};
      const nuevo: Apunte = { ...this.apunte(t, hora), ...extra };
      // Desde «Añadir» puede traer cambios en su pauta: se guardan a la vez que la toma, o nada
      const antes = this.medicinas().find((m) => m.id === t.medicina.id);
      if (!antes) throw new Error('La medicina ya no existe');
      const cambiada = t.medicina.versiones.length > antes.versiones.length;
      return { apuntes: [nuevo], ...(cambiada ? { medicinas: [t.medicina] } : {}) };
    });
    return bien && ya ? 'ya' : bien;
  }

  /** Tomadas todas a la vez, en un solo paso. Se salta las que ya no estén pendientes. */
  apuntarVarias(tomas: Toma[], hora: number): Promise<boolean> {
    return this.cambiar(() => {
      const hoy = this.hoy();
      const pendientes = tomas.filter((t) =>
        hoy.some((x) => x.medicina.id === t.medicina.id && x.hora === t.hora && x.estado === 'toca'),
      );
      return { apuntes: pendientes.map((t) => this.apunte(t, hora)) };
    });
  }

  corregir(a: Apunte, c: { hora?: number; nota?: string }): Promise<boolean> {
    return this.cambiar(() => ({ apuntes: [{ ...a, ...c }] }));
  }

  borrarApunte(a: Apunte): Promise<boolean> {
    return this.cambiar(() => ({ apuntes: [{ ...a, borrado: true }] }));
  }

  /** Guarda una medicina y, si hace falta, su primera toma ya tomada, en un solo paso. */
  guardarMedicina(m: Medicina, apuntes: Apunte[] = []): Promise<boolean> {
    return this.cambiar(() => ({ medicinas: [m], apuntes }));
  }

  dejarDeTomar(m: Medicina): Promise<boolean> {
    return this.cambiar(() => ({ medicinas: [{ ...m, parada: Date.now() }] }));
  }

  guardarTemperatura(t: Temperatura): Promise<boolean> {
    return this.cambiar(() => ({ temperaturas: [t] }));
  }

  borrarTemperatura(t: Temperatura): Promise<boolean> {
    return this.cambiar(() => ({ temperaturas: [{ ...t, borrado: true }] }));
  }

  guardarPersona(p: Persona): Promise<boolean> {
    return this.cambiar(() => ({ personas: [p] }));
  }

  quitarPersona(p: Persona): Promise<boolean> {
    if (this.personas().length < 2) return Promise.resolve(false);
    return this.cambiar(() => {
      const borrar = <T extends Registro>(x: T[]) => x.map((r) => ({ ...r, borrado: true }));
      const medicinas = this.medicinas().filter((m) => m.personaId === p.id);
      const ids = new Set(medicinas.map((m) => m.id));
      const apuntes = this.apuntes().filter((a) => ids.has(a.medicinaId));
      return {
        personas: borrar([p]),
        medicinas: borrar(medicinas),
        apuntes: borrar(apuntes),
        temperaturas: borrar(this.temperaturas().filter((t) => t.personaId === p.id)),
      };
    });
  }

  /** Vuelve atrás la última acción. */
  deshacer(): Promise<boolean> {
    const anterior = this.anterior;
    return anterior ? this.cambiar(() => anterior) : Promise.resolve(false);
  }

  /** Datos completos, para la copia de seguridad. */
  todo(): Datos {
    return this.datos();
  }

  sustituir(d: Datos): Promise<boolean> {
    return this.enCola(async () => {
      try {
        await this.almacen.sustituir(d);
        this.datos.set(d);
        this.anterior = null;
        return true;
      } catch {
        return this.fallo();
      }
    });
  }

  registro(): Registro {
    return { id: crypto.randomUUID(), cambiado: Date.now(), dispositivo: this.almacen.dispositivo };
  }

  private apunte(t: Toma, hora: number): Apunte {
    return {
      ...this.registro(),
      medicinaId: t.medicina.id,
      hora,
      prevista: t.hora,
      version: t.medicina.versiones.length - 1,
      estado: 'tomada',
      cantidad: t.cantidad,
      ...(t.clave ? { clave: t.clave } : {}),
    };
  }

  private cambiar(calcular: () => Cambios): Promise<boolean> {
    return this.enCola(async () => {
      const marca = { cambiado: Date.now(), dispositivo: this.almacen.dispositivo };
      let pedido: Cambios;
      try {
        pedido = calcular();
      } catch {
        return this.fallo();
      }
      const nuevos: Cambios = {};
      const previos: Cambios = {};
      const actual = this.datos();
      for (const n of TABLAS) {
        const lista = pedido[n];
        if (!lista?.length) continue;
        const antes = new Map((actual[n] as Registro[]).map((x) => [x.id, x]));
        nuevos[n] = lista.map((x) => ({ ...x, ...marca })) as never;
        // Deshacer un alta es marcarla como borrada
        previos[n] = lista.map((x) => antes.get(x.id) ?? { ...x, borrado: true }) as never;
      }
      if (!Object.keys(nuevos).length) return true;
      try {
        await this.almacen.guardar(nuevos);
      } catch {
        return this.fallo();
      }
      this.datos.update((d) => ({
        ...d,
        personas: poner(d.personas, nuevos.personas),
        medicinas: poner(d.medicinas, nuevos.medicinas),
        apuntes: poner(d.apuntes, nuevos.apuntes),
        temperaturas: poner(d.temperaturas, nuevos.temperaturas),
      }));
      this.anterior = previos;
      this.actualizar();
      return true;
    });
  }

  private fallo(): false {
    this.mensaje.mostrar('No se ha podido guardar. Vuelve a intentarlo.');
    return false;
  }

  private enCola<T>(tarea: () => Promise<T>): Promise<T> {
    const r = this.cola.then(tarea);
    this.cola = r.catch(() => undefined);
    return r;
  }
}
