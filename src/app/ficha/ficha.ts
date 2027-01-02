import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { AvisosCalendario } from '../avisos/avisos';
import { PtAvatar } from '../comun/avatar';
import { mayuscula } from '../comun/colores';
import { Hoja } from '../comun/hoja';
import { Mensaje } from '../comun/mensaje';
import { textoPauta, textoToma } from '../comun/textos';
import { avisosAntes, horaCorregida, horasIndicadas, opcionesSiguiente, textoAviso } from '../dominio/apuntar';
import { HORA, inicioDia, minutoDe, textoDia, textoDuracion, textoHora } from '../dominio/tiempo';
import { apuntesDe, siguiente } from '../dominio/tomas';
import { avisosPuestos } from '../dominio/calendario';
import { Medicina, Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';

export const aMinuto = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Detalle de una toma: apuntarla, corregirla o borrarla. */
@Component({
  selector: 'pt-ficha',
  imports: [Hoja, PtAvatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja [titulo]="titulo()" (cerrar)="cerrar.emit()">
      <div class="cuerpo">
        @if (persona(); as p) {
          <div class="quien"><pt-avatar [persona]="p" />{{ p.nombre }}</div>
        }
        @if (pendienteDeConfirmar(); as c) {
          @if (c.paso === 'avisos') {
            <div class="aviso">
              @for (a of c.avisos; track a) {
                <p>
                  <b>{{ a }}</b>
                </p>
              }
              <p>Si ya se la tomó, apúntala para que el registro sea correcto.</p>
            </div>
            <button type="button" class="principal" [disabled]="reciente()" (click)="trasAvisos(c.hora)">
              Apuntar igualmente
            </button>
            <button type="button" (click)="cerrar.emit()">Cancelar</button>
          } @else {
            <p>
              {{ toma().medicina.nombre }} estaba prevista {{ cuando(toma().hora) }} y se tomó {{ cuando(c.hora) }}.
            </p>
            <button type="button" class="principal" [disabled]="reciente()" (click)="guardar(c.hora)">
              {{ grande(c.desdeReal) }}
            </button>
            <small class="centrado">{{ horas() }} horas después de esta toma. Se mueve todo el plan.</small>
            @if (c.mantener) {
              <button type="button" [disabled]="reciente()" (click)="guardar(c.hora, true)">
                {{ grande(c.mantener) }}
              </button>
              <small class="centrado"
                >Se mantiene el plan. Pasan {{ duracion(c.mantener - c.hora) }} entre tomas.</small
              >
            }
            <small>Si dudas, pregunta al médico o al farmacéutico.</small>
          }
        } @else if (toma().apunte; as a) {
          <p>{{ a.estado === 'tomada' ? 'Tomada' : 'No tomada' }} {{ cuando(a.hora) }}. {{ pauta() }}</p>
          @if (a.estado === 'tomada') {
            <label
              >Se tomó a las<input
                type="time"
                required
                [value]="horaEscrita()"
                (input)="horaEscrita.set(valor($event))"
            /></label>
          }
          <label
            >Nota<input
              maxlength="60"
              placeholder="Por ejemplo, vomitó"
              [value]="nota()"
              (input)="nota.set(valor($event))"
          /></label>
          @if (error()) {
            <p class="aviso" role="alert">{{ error() }}</p>
          }
          <button type="button" class="principal" (click)="corregir()">Guardar</button>
          <button type="button" (click)="borrar()">Borrar este apunte</button>
        } @else {
          <p>
            @if (deAntes()) {
              <b>¿Se tomó {{ cuando(toma().hora) }}?</b>
            } @else {
              <b
                >{{ toma().estado === 'repetible' ? 'Se puede repetir desde' : 'Prevista' }}
                {{ cuando(toma().hora) }}.</b
              >
            }
            {{ pauta() }}
          </p>
          @if (ultima(); as u) {
            <p>Última: {{ cuando(u.hora) }}, hace {{ duracion(estado.ahora() - u.hora) }}.</p>
          }
          @if (deAntes()) {
            <button type="button" class="principal" (click)="intentar(toma().hora)">Sí, a su hora</button>
          } @else {
            <button type="button" class="principal" (click)="intentar(ahora())">Tomada ahora</button>
          }
          <button type="button" [attr.aria-expanded]="otraHora()" (click)="otraHora.set(!otraHora())">
            {{ deAntes() ? 'Se tomó a otra hora' : 'Fue a otra hora' }}
          </button>
          @if (otraHora()) {
            @if (deAntes()) {
              <button type="button" (click)="intentar(ahora())">Tomada ahora</button>
            }
            <div class="fila">
              <label
                >¿A qué hora?<input
                  type="time"
                  required
                  [value]="horaEscrita()"
                  (input)="horaEscrita.set(valor($event))"
              /></label>
              @for (h of indicadas(); track h) {
                <button type="button" (click)="intentar(h)">Apuntar {{ cuando(h) }}</button>
              }
            </div>
          }
          @if (sePuedeSaltar()) {
            <button type="button" (click)="noSeTomo()">No se tomó</button>
          }
        }
        @if (!pendienteDeConfirmar() && !toma().medicina.parada) {
          <button type="button" (click)="editar.emit(toma().medicina)">Editar pauta</button>
          @if (conAvisos()) {
            <button type="button" (click)="cerrar.emit(); avisos.ofrecer(toma().medicina)">
              Poner avisos en el calendario
            </button>
          }
          <button type="button" class="discreto" (click)="dejar()">Dejar de tomar esta medicina</button>
        }
      </div>
    </pt-hoja>
  `,
})
export class PtFicha {
  protected readonly estado = inject(Estado);
  private readonly mensaje = inject(Mensaje);
  protected readonly avisos = inject(AvisosCalendario);
  protected readonly conAvisos = computed(() =>
    avisosPuestos(this.toma().medicina, this.estado.apuntes(), this.estado.ahora()),
  );
  readonly toma = input.required<Toma>();
  /** Hora ya elegida, si se llega con ella desde «Añadir medicación». */
  readonly horaElegida = input<number>();
  readonly cerrar = output<void>();
  readonly editar = output<Medicina>();

  /** Pendiente de un día anterior: «Tomada ahora» se confundiría con la de hoy, así que se pregunta por la suya. */
  protected readonly deAntes = computed(
    () => this.toma().estado === 'toca' && this.toma().hora < inicioDia(this.estado.ahora()),
  );
  protected readonly otraHora = signal(false);
  protected readonly error = signal('');
  protected readonly nota = linkedSignal(() => this.toma().apunte?.nota ?? '');
  protected readonly horaEscrita = linkedSignal(() => {
    const t = this.toma();
    // Para una pendiente se propone su hora prevista o, si aún no ha llegado, hace una hora
    return textoHora(t.apunte?.hora ?? Math.min(t.hora, Date.now() - HORA));
  });
  private readonly elegida = signal<
    | { paso: 'avisos'; hora: number; avisos: string[] }
    | { paso: 'siguiente'; hora: number; desdeReal: number; mantener: number | null }
    | null
  >(null);
  protected readonly pendienteDeConfirmar = computed(() => this.elegida());
  private guardando = false;
  private readonly id = crypto.randomUUID();
  /** El segundo toque de un doble toque no debe elegir en el paso siguiente. */
  protected readonly reciente = signal(false);
  private pasar(paso: NonNullable<ReturnType<typeof this.elegida>>): void {
    this.elegida.set(paso);
    this.reciente.set(true);
    setTimeout(() => this.reciente.set(false), 400);
  }

  protected readonly titulo = computed(() => {
    const e = this.elegida();
    return e ? (e.paso === 'avisos' ? 'Antes de apuntar' : '¿Y la siguiente?') : this.toma().medicina.nombre;
  });
  protected readonly persona = computed(() => this.estado.buscarPersona(this.toma().medicina.personaId));
  protected readonly pauta = computed(() => textoPauta(this.toma().medicina, this.toma().cantidad));
  protected readonly ultima = computed(() =>
    apuntesDe(this.toma().medicina, this.estado.apuntes()).findLast((a) => a.estado === 'tomada'),
  );
  protected readonly indicadas = computed(() => {
    this.estado.ahora();
    return this.horaEscrita() ? horasIndicadas(aMinuto(this.horaEscrita()), this.toma().hora, Date.now()) : [];
  });
  /** En «cada X horas», solo la primera pendiente: saltarse una posterior se llevaría también la que está pendiente. */
  protected readonly sePuedeSaltar = computed(() => {
    const { medicina, hora, estado } = this.toma();
    if (estado === 'repetible') return false;
    return medicina.versiones.at(-1)!.pauta.tipo !== 'cada' || siguiente(medicina, this.estado.apuntes()) === hora;
  });
  protected readonly horas = computed(() => {
    const { pauta } = this.toma().medicina.versiones.at(-1)!;
    return pauta.tipo === 'cada' ? pauta.horas : 0;
  });

  constructor() {
    afterNextRender(() => {
      const hora = this.horaElegida();
      if (hora !== undefined) this.intentar(hora);
    });
  }

  protected readonly duracion = textoDuracion;
  protected readonly ahora = () => Date.now();
  protected readonly valor = (e: Event) => (e.target as HTMLInputElement).value;
  protected cuando(t: number): string {
    return `${textoDia(t, this.estado.ahora())} a las ${textoHora(t)}`;
  }
  protected grande(t: number): string {
    return mayuscula(this.cuando(t));
  }

  protected intentar(hora: number): void {
    const avisos = avisosAntes(this.toma(), hora, this.estado.apuntes()).map((a) => textoAviso(a, this.estado.ahora()));
    if (avisos.length) this.pasar({ paso: 'avisos', hora, avisos });
    else this.trasAvisos(hora);
  }

  protected trasAvisos(hora: number): void {
    const o = opcionesSiguiente(this.toma(), hora);
    // En una toma posterior a la pendiente, mantener su plan se saltaría la pendiente
    if (o) this.pasar({ paso: 'siguiente', hora, ...o, mantener: this.sePuedeSaltar() ? o.mantener : null });
    else void this.guardar(hora);
  }

  protected guardar(hora: number, mantenerPlan = false): Promise<void> {
    const cuando = hora < inicioDia(Date.now()) ? this.cuando(hora) : `a las ${textoHora(hora)}`;
    return this.hacer(
      () => this.estado.apuntar(this.toma(), hora, { id: this.id, ...(mantenerPlan ? { mantenerPlan } : {}) }),
      `${this.texto()}: tomada ${cuando}`,
    );
  }

  protected noSeTomo(): Promise<void> {
    const hora = Math.min(this.toma().hora, Date.now());
    return this.hacer(
      () => this.estado.apuntar(this.toma(), hora, { id: this.id, estado: 'no' }),
      `${this.texto()}: no tomada`,
    );
  }

  protected corregir(): Promise<void> | void {
    const a = this.toma().apunte!;
    let hora = a.hora;
    if (a.estado === 'tomada') {
      if (!this.horaEscrita()) return this.error.set('Escribe la hora.');
      // Sin tocar la hora se conserva exacta, con sus segundos
      const nueva =
        aMinuto(this.horaEscrita()) === minutoDe(a.hora)
          ? a.hora
          : horaCorregida(aMinuto(this.horaEscrita()), a.hora, Date.now());
      if (nueva === null) return this.error.set('Esa hora aún no ha llegado.');
      hora = nueva;
    }
    return this.hacer(() => this.estado.corregir(a, { hora, nota: this.nota().trim() }), 'Apunte guardado');
  }

  protected borrar(): Promise<void> {
    return this.hacer(() => this.estado.borrarApunte(this.toma().apunte!), 'Apunte borrado');
  }

  protected dejar(): Promise<void> {
    return this.hacer(() => this.estado.dejarDeTomar(this.toma().medicina), `${this.texto()} ya no se tomará`);
  }

  private texto(): string {
    return textoToma(this.toma(), this.persona()?.nombre, this.estado.personas().length > 1);
  }

  private async hacer(accion: () => Promise<boolean | 'ya'>, texto: string): Promise<void> {
    if (this.guardando) return;
    this.guardando = true;
    const bien = await accion();
    this.guardando = false;
    if (!bien) return;
    this.cerrar.emit();
    if (bien === 'ya') this.mensaje.mostrar('Ya estaba apuntada.');
    else this.mensaje.mostrar(texto, () => this.estado.deshacer());
  }
}
