import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { AvisosCalendario } from '../avisos/avisos';
import { avisosPuestos } from '../dominio/calendario';
import { Hoja } from '../comun/hoja';
import { PtIcono } from '../comun/iconos';
import { Mensaje } from '../comun/mensaje';
import { textoToma } from '../comun/textos';
import { avisosAntes, textoAviso } from '../dominio/apuntar';
import { HORA, MINUTO, sumarDias, textoDia, textoHora, textoMinuto } from '../dominio/tiempo';
import { siguiente, tomasEntre } from '../dominio/tomas';
import { Apunte, Medicina, Pauta, Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { PtPersona } from '../personas/persona';
import { normal } from './medicinas';
import { crearPauta, desdeMedicina, Formulario, formularioNuevo, sobranHoy, Tipo } from './pauta';
import { PtPlanificador } from './planificador';
import { PtSelector } from './selector';

const MAX_HORAS = 6;

/** Añadir una medicación o editar la pauta de una que ya existe. */
@Component({
  selector: 'pt-anadir',
  imports: [Hoja, PtIcono, PtPersona, PtPlanificador, PtSelector],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja [fija]="true" [titulo]="editar() ? 'Editar pauta' : 'Añadir medicación'" (cerrar)="cerrar.emit()">
      <form class="cuerpo" novalidate (submit)="$event.preventDefault(); guardar()">
        @if (editar()) {
          <p>
            <b>{{ quePauta() }}.</b> El cambio vale desde ahora. Lo ya apuntado no cambia.
          </p>
          <label
            >Cantidad<input
              maxlength="30"
              placeholder="Opcional"
              [value]="f().cantidad"
              (input)="poner({ cantidad: valor($event) })"
          /></label>
        } @else {
          <div class="campo">
            <span id="et-medicina">Medicina</span>
            <button
              type="button"
              class="elegir"
              aria-labelledby="et-medicina va-medicina"
              aria-haspopup="dialog"
              (click)="eligiendo.set(true)"
            >
              <span id="va-medicina">{{ f().nombre || 'Elige o escribe una' }}</span>
              <pt-icono cual="derecha" [tam]="22" />
            </button>
          </div>
          <div [class.dos]="varias()">
            @if (varias()) {
              <label
                >Para quién<select (change)="ponerPersona(valor($event))">
                  @for (p of estado.personas(); track p.id) {
                    <option [value]="p.id" [selected]="p.id === f().personaId">{{ p.nombre }}</option>
                  }
                </select></label
              >
            }
            <label
              >Cantidad<input
                maxlength="30"
                placeholder="Opcional"
                [value]="f().cantidad"
                (input)="poner({ cantidad: valor($event) })"
            /></label>
          </div>
        }

        <fieldset>
          <legend>¿Cuántas veces?</legend>
          <div class="tres">
            @for (t of tipos; track t.tipo) {
              <button type="button" [attr.aria-pressed]="f().tipo === t.tipo" (click)="poner({ tipo: t.tipo })">
                {{ t.texto }}
              </button>
            }
          </div>
        </fieldset>

        @switch (f().tipo) {
          @case ('suelta') {
            @if (!editar()) {
              <div class="dos">
                <label>Hora<input type="time" [value]="f().hora" (input)="poner({ hora: valor($event) })" /></label>
                <label
                  >Esta toma<select (change)="poner({ ya: valor($event) === 'ya' })">
                    <option value="ya" [selected]="f().ya">Ya se tomó</option>
                    <option value="prevista" [selected]="!f().ya">Está prevista</option>
                  </select></label
                >
              </div>
            }
            <div class="dos">
              <label
                >Repetir tras (horas)<input
                  type="number"
                  inputmode="numeric"
                  min="1"
                  max="72"
                  placeholder="Opcional"
                  [value]="f().cadaHoras ?? ''"
                  (input)="poner({ cadaHoras: numero($event) })"
              /></label>
              <label
                >Máximo en 24 h<input
                  type="number"
                  inputmode="numeric"
                  min="1"
                  max="24"
                  placeholder="Opcional"
                  [value]="f().maximo ?? ''"
                  (input)="poner({ maximo: numero($event) })"
              /></label>
            </div>
          }
          @case ('cada') {
            <div class="intervalos">
              @for (h of [4, 6, 8, 12]; track h) {
                <button
                  type="button"
                  [attr.aria-pressed]="f().horas === h"
                  [attr.aria-label]="'Cada ' + h + ' h'"
                  (click)="poner({ horas: h })"
                >
                  {{ h }} h
                </button>
              }
              <label
                >Otro<input
                  type="number"
                  inputmode="numeric"
                  min="3"
                  max="24"
                  aria-label="Otro intervalo en horas"
                  [value]="otroIntervalo()"
                  (input)="poner({ horas: numero($event) })"
              /></label>
            </div>
            @if (intervaloValido(); as h) {
              <pt-planificador
                class="cuerpo"
                [horas]="h"
                [persona]="persona()"
                [varias]="varias()"
                [primera]="f().primera"
                (primeraChange)="poner({ primera: $event })"
              />
            }
            @if (!editar()) {
              <label class="casilla"
                ><input
                  type="checkbox"
                  [checked]="f().primeraTomada"
                  (change)="poner({ primeraTomada: marcada($event) })"
                />
                La primera ya está tomada</label
              >
            }
            <p class="sueno">
              {{ sueno() }} <button type="button" class="discreto" (click)="cambiandoSueno.set(true)">Cambiar</button>
            </p>
          }
          @case ('dias') {
            <label
              >Qué días<select (change)="poner({ frecuencia: $any(valor($event)) })">
                @for (x of frecuencias; track x.valor) {
                  <option [value]="x.valor" [selected]="x.valor === f().frecuencia">{{ x.texto }}</option>
                }
              </select></label
            >
            @if (f().frecuencia === 'varios') {
              <label
                >Cada cuántos días<input
                  type="number"
                  inputmode="numeric"
                  min="2"
                  max="90"
                  [value]="f().cada ?? ''"
                  (input)="poner({ cada: numero($event) })"
              /></label>
            }
            @if (f().frecuencia === 'semana') {
              <div class="semana" role="group" aria-label="Días de la semana">
                @for (d of semana; track d.nombre; let i = $index) {
                  <button
                    type="button"
                    [attr.aria-pressed]="f().semana.includes(i)"
                    [attr.aria-label]="d.nombre"
                    (click)="alternarDia(i)"
                  >
                    {{ d.letra }}
                  </button>
                }
              </div>
            }
            @for (t of f().tomas; track $index; let i = $index) {
              <div class="toma">
                <label
                  >Hora<input
                    type="time"
                    [value]="t.minuto === null ? '' : textoMinuto(t.minuto)"
                    (input)="ponerToma(i, { minuto: aMinuto(valor($event)) })"
                /></label>
                <label
                  >Cantidad<input
                    maxlength="30"
                    [placeholder]="f().cantidad || 'La misma'"
                    [value]="t.cantidad"
                    (input)="ponerToma(i, { cantidad: valor($event) })"
                /></label>
                @if (f().tomas.length > 1) {
                  <button type="button" [attr.aria-label]="'Quitar la hora ' + (i + 1)" (click)="quitarToma(i)">
                    ✕
                  </button>
                }
              </div>
            }
            @if (f().tomas.length < maximo) {
              <button type="button" (click)="otraToma()">Añadir otra hora</button>
            }
          }
        }
        @if (f().tipo !== 'suelta') {
          <label
            >{{ editar() ? 'Días que quedan' : 'Durante cuántos días'
            }}<input
              type="number"
              inputmode="numeric"
              min="1"
              max="365"
              placeholder="Sin fecha de fin"
              [value]="f().dias ?? ''"
              (input)="poner({ dias: numero($event) })"
          /></label>
        }
        <small>Copia la pauta del prospecto o de lo que te haya dicho el médico.</small>
        @if (error()) {
          <p class="aviso" role="alert">{{ error() }}</p>
        }
        @if (dudaHoy()) {
          <p class="aviso" role="alert">
            Hoy ya hay una toma de esta pauta y con el cambio saldría otra. ¿Desde cuándo vale?
          </p>
          <button type="button" class="principal" (click)="guardar(true, true)">Desde mañana</button>
          <button type="button" (click)="guardar(true)">También hoy</button>
        } @else if (duda()) {
          <p class="aviso" role="alert">{{ duda() }}</p>
          <button type="button" class="principal" (click)="guardar(true)">Guardar igualmente</button>
        } @else {
          <div class="abajo"><button class="principal">Guardar</button></div>
        }
      </form>
    </pt-hoja>
    @if (eligiendo()) {
      <pt-selector (elegir)="ponerNombre($event)" (cerrar)="eligiendo.set(false)" />
    }
    @if (cambiandoSueno()) {
      <pt-persona [persona]="persona()" [quitable]="false" (cerrar)="cambiandoSueno.set(false)" />
    }
  `,
})
export class PtAnadir {
  protected readonly estado = inject(Estado);
  private readonly mensaje = inject(Mensaje);
  private readonly avisos = inject(AvisosCalendario);
  /** Minuto del día con el que empezar, si se ha tocado un hueco del reloj. */
  readonly minuto = input<number>();
  readonly editar = input<Medicina>();
  readonly cerrar = output<void>();
  /** Toma de una medicina que ya existe: se apunta en ella, con sus avisos. */
  readonly apuntar = output<{ toma: Toma; hora: number }>();

  protected readonly tipos: { tipo: Tipo; texto: string }[] = [
    { tipo: 'suelta', texto: 'Una toma' },
    { tipo: 'cada', texto: 'Cada X horas' },
    { tipo: 'dias', texto: 'Por días' },
  ];
  protected readonly frecuencias: { valor: Formulario['frecuencia']; texto: string }[] = [
    { valor: 'todos', texto: 'Todos los días' },
    { valor: 'alternos', texto: 'Un día sí y otro no' },
    { valor: 'varios', texto: 'Cada varios días' },
    { valor: 'semana', texto: 'Días de la semana' },
  ];
  protected readonly semana = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'].map(
    (nombre, i) => ({ nombre, letra: 'LMXJVSD'[i] }),
  );
  protected readonly maximo = MAX_HORAS;
  protected readonly textoMinuto = textoMinuto;

  protected readonly eligiendo = signal(false);
  protected readonly cambiandoSueno = signal(false);
  protected readonly error = signal('');
  protected readonly duda = signal('');
  private readonly injector = inject(Injector);
  private readonly el: HTMLElement = inject(ElementRef).nativeElement;
  protected readonly dudaHoy = signal(false);
  private guardando = false;
  /** Próxima toma al abrir, para no mover una pauta que solo cambia de cantidad. */
  private readonly proxima = linkedSignal(() => {
    const m = this.editar();
    return m ? untracked(() => this.leerProxima(m)) : null;
  });
  // Lo que cambie en los datos mientras tanto no borra lo escrito
  protected readonly f = linkedSignal<Formulario>(() => {
    const m = this.editar();
    const minuto = this.minuto();
    return untracked(() => {
      const ahora = Date.now();
      if (m) return desdeMedicina(m, this.proxima(), ahora);
      return formularioNuevo(ahora, (this.estado.persona() ?? this.estado.personas()[0]).id, minuto);
    });
  });

  protected readonly varias = computed(() => this.estado.personas().length > 1);
  protected readonly persona = computed(
    () => this.estado.buscarPersona(this.f().personaId) ?? this.estado.personas()[0],
  );
  protected readonly quePauta = computed(() =>
    textoToma({ medicina: this.editar()! }, this.persona().nombre, this.varias()),
  );
  protected readonly intervaloValido = computed(() => {
    const h = this.f().horas;
    return h !== null && Number.isInteger(h) && h >= 3 && h <= 24 ? h : null;
  });
  /** Vacío si el intervalo es uno de los botones. */
  protected readonly otroIntervalo = computed(() => {
    const h = this.f().horas;
    return h === null || [4, 6, 8, 12].includes(h) ? '' : h;
  });
  protected readonly sueno = computed(() => {
    const p = this.persona();
    return `${p.nombre === 'Yo' ? 'Duermes' : p.nombre + ' duerme'} de ${textoMinuto(p.duerme)} a ${textoMinuto(p.despierta)}.`;
  });

  protected readonly valor = (e: Event) => (e.target as HTMLInputElement).value;
  protected readonly marcada = (e: Event) => (e.target as HTMLInputElement).checked;
  protected numero(e: Event): number | null {
    const v = this.valor(e);
    return v === '' ? null : Number(v);
  }
  protected aMinuto(v: string): number | null {
    const [h, m] = v.split(':').map(Number);
    return v ? h * 60 + m : null;
  }

  protected poner(c: Partial<Formulario>): void {
    this.f.update((f) => ({ ...f, ...c }));
    this.error.set('');
    this.duda.set('');
    this.dudaHoy.set(false);
  }
  protected ponerNombre(nombre: string): void {
    this.eligiendo.set(false);
    this.poner({ nombre });
    this.proponerCantidad();
  }
  protected ponerPersona(personaId: string): void {
    this.poner({ personaId });
    this.proponerCantidad();
  }
  protected alternarDia(d: number): void {
    const { semana } = this.f();
    this.poner({ semana: semana.includes(d) ? semana.filter((x) => x !== d) : [...semana, d] });
  }
  protected ponerToma(i: number, c: Partial<Formulario['tomas'][0]>): void {
    this.poner({ tomas: this.f().tomas.map((t, k) => (k === i ? { ...t, ...c } : t)) });
  }
  protected quitarToma(i: number): void {
    this.poner({ tomas: this.f().tomas.filter((_, k) => k !== i) });
  }
  protected otraToma(): void {
    const ultima = this.f().tomas.at(-1)?.minuto ?? 540;
    this.poner({ tomas: [...this.f().tomas, { minuto: (ultima + 720) % 1440, cantidad: '' }] });
  }

  /** Si esa persona ya la tomaba, se propone la misma cantidad que se apuntó. */
  private proponerCantidad(): void {
    if (this.f().cantidad) return;
    const antes = this.estado
      .medicinas()
      .filter((m) => this.esLaMisma(m))
      .sort((a, b) => b.cambiado - a.cambiado)[0];
    if (antes) this.poner({ cantidad: antes.versiones.at(-1)!.cantidad });
  }
  private esLaMisma(m: Medicina): boolean {
    return m.personaId === this.f().personaId && normal(m.nombre) === normal(this.f().nombre);
  }
  private leerProxima(m: Medicina): number | null {
    const s = siguiente(m, this.estado.apuntes());
    if (s !== null) return s;
    const ahora = Date.now();
    return tomasEntre(m, this.estado.apuntes(), ahora, sumarDias(ahora, 100), ahora)[0]?.hora ?? null;
  }

  /** Los avisos salen al final del formulario, que puede no caber: que se vean. */
  private verAviso(): void {
    afterNextRender(() => this.el.querySelector('form [role=alert]')?.scrollIntoView({ block: 'center' }), {
      injector: this.injector,
    });
  }

  /** `igualmente`: ya se ha visto el aviso. `manana`: el cambio empieza mañana, y hoy sigue lo de antes. */
  protected async guardar(igualmente = false, manana = false): Promise<void> {
    if (this.guardando) return;
    // Al minuto: una toma de las 09:00 añadida a las 09:00:30 es de hoy
    const ahora = Math.floor(Date.now() / MINUTO) * MINUTO;
    const desde = manana ? sumarDias(ahora, 1) : ahora;
    const m = this.editar();
    const r = crearPauta(this.f(), desde, m && { medicina: m, siguiente: this.proxima() });
    if ('error' in r) {
      this.error.set(r.error);
      return this.verAviso();
    }
    if (m && !igualmente && this.avisar(m, r.pauta, ahora)) {
      return this.verAviso();
    }
    this.guardando = true;
    await (m ? this.guardarEdicion(m, r.pauta, desde) : this.guardarNueva(r.pauta, ahora, r.tomada));
    this.guardando = false;
  }

  /** Un cambio que pondría dos tomas demasiado juntas se pregunta antes. */
  private avisar(m: Medicina, pauta: Pauta, ahora: number): boolean {
    if (sobranHoy(m, pauta, this.estado.apuntes(), ahora)) {
      this.dudaHoy.set(true);
      return true;
    }
    if (pauta.tipo !== 'cada') return false;
    const editada = { ...m, versiones: [...m.versiones, { desde: ahora, cantidad: '', pauta }] };
    const toma: Toma = { medicina: editada, hora: pauta.primera, estado: 'luego', cantidad: '' };
    const cerca = avisosAntes(toma, pauta.primera, this.estado.apuntes())[0];
    if (cerca)
      this.duda.set(
        `La siguiente sería ${textoDia(pauta.primera, ahora)} a las ${textoHora(pauta.primera)}. ${textoAviso(cerca, ahora)}`,
      );
    return !!cerca;
  }

  private async guardarEdicion(m: Medicina, pauta: Pauta, desde: number): Promise<void> {
    const version = { desde, cantidad: this.f().cantidad.trim(), pauta };
    const editada = { ...m, versiones: [...m.versiones, version] };
    if (await this.estado.guardarMedicina(editada)) this.terminar(editada, 'Pauta cambiada.');
  }

  private async guardarNueva(pauta: Pauta, desde: number, tomada?: number): Promise<void> {
    const f = this.f();
    const cantidad = f.cantidad.trim();
    const version = { desde, cantidad, pauta };
    const suelta =
      pauta.tipo === 'suelta' &&
      this.estado
        .medicinas()
        .find((m) => !m.parada && this.esLaMisma(m) && m.versiones.at(-1)!.pauta.tipo === 'suelta');
    if (suelta) return this.enLaQueHay(suelta, pauta, cantidad, tomada);

    const m: Medicina = {
      ...this.estado.registro(),
      personaId: f.personaId,
      nombre: f.nombre.trim(),
      versiones: [version],
    };
    const apuntes: Apunte[] =
      tomada === undefined
        ? []
        : [
            {
              ...this.estado.registro(),
              medicinaId: m.id,
              hora: tomada,
              prevista: tomada,
              version: 0,
              estado: 'tomada',
              cantidad,
            },
          ];
    if (!(await this.estado.guardarMedicina(m, apuntes))) return;
    this.terminar(
      m,
      tomada !== undefined && pauta.tipo === 'suelta' ? `tomada a las ${textoHora(tomada)}.` : 'añadida.',
    );
  }

  /** La persona ya tenía esa medicina suelta: se usa la misma, para que cuenten el intervalo y el máximo. */
  private async enLaQueHay(m: Medicina, nueva: Pauta, cantidad: string, tomada?: number): Promise<void> {
    const actual = m.versiones.at(-1)!;
    const antes = actual.pauta as Extract<Pauta, { tipo: 'suelta' }>;
    const apuntes = this.estado.apuntes();
    const pendientes = tomasEntre(m, apuntes, 0, Infinity, Date.now())
      .filter((t) => !t.apunte && t.estado !== 'repetible')
      .map((t) => t.hora);
    const nuevas = nueva.tipo === 'suelta' ? (nueva.previstas ?? []) : [];
    const previstas = [...new Set([...pendientes, ...nuevas])];
    const pauta = { ...antes, ...nueva, ...(previstas.length ? { previstas } : {}) };
    const cambia = JSON.stringify([pauta, cantidad]) !== JSON.stringify([antes, actual.cantidad]);
    const medicina = cambia ? { ...m, versiones: [...m.versiones, { desde: Date.now(), cantidad, pauta }] } : m;
    if (tomada === undefined) {
      if (!cambia || (await this.estado.guardarMedicina(medicina))) this.terminar(medicina, 'añadida.');
      return;
    }
    // Si había una prevista cerca de esa hora, es esa. La pauta cambiada se guarda junto con la toma
    const hora = pendientes.find((t) => Math.abs(t - tomada) <= 2 * HORA) ?? tomada;
    this.apuntar.emit({ toma: { medicina, hora, estado: 'toca', cantidad }, hora: tomada });
  }

  private terminar(m: Medicina, que: string): void {
    const ahora = Date.now();
    const sig = tomasEntre(m, this.estado.apuntes(), ahora - MINUTO, sumarDias(ahora, 100), ahora).find(
      (t) => !t.apunte,
    );
    const texto = textoToma({ medicina: m }, this.persona().nombre, this.varias());
    const cuando = sig
      ? ` ${sig.estado === 'repetible' ? 'Se puede repetir' : 'Siguiente:'} ${textoDia(sig.hora, ahora)} a las ${textoHora(sig.hora)}.`
      : '';
    // Si se miraba a otra persona, se pasa a la de esta medicina para que se vea
    if (this.estado.persona() && this.estado.persona()!.id !== m.personaId) void this.estado.elegir(m.personaId);
    this.cerrar.emit();
    const cambio = que.startsWith('Pauta');
    const frase = cambio ? que : `${texto}${que.startsWith('tomada') ? ':' : ''} ${que}`;
    if (!cambio && avisosPuestos(m, this.estado.apuntes(), ahora)) void this.avisos.ofrecer(m, frase, cuando.trim());
    else this.mensaje.mostrar(frase + cuando, () => this.estado.deshacer());
  }
}
