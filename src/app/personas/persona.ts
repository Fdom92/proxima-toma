import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { normal } from '../anadir/medicinas';
import { PtAvatar } from '../comun/avatar';
import { COLORES } from '../comun/colores';
import { Hoja } from '../comun/hoja';
import { Mensaje } from '../comun/mensaje';
import { textoMinuto } from '../dominio/tiempo';
import { Avatar, Persona } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { reducirFoto } from './foto';
import { colorLibre } from './visibles';

const ICONOS = ['👶', '👧', '👦', '👩', '👨', '👵', '👴', '🐶', '🐱', '🦊', '🌻'];

/** Añadir o editar a una persona. */
@Component({
  selector: 'pt-persona',
  imports: [Hoja, PtAvatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja
      [fija]="true"
      [titulo]="persona() ? 'Editar a ' + persona()!.nombre : 'Añadir una persona'"
      (cerrar)="cerrar.emit()"
    >
      <form class="cuerpo" novalidate (submit)="$event.preventDefault(); guardar()">
        <div class="muestra">
          <pt-avatar [persona]="vista()" [tam]="72" />
          <label
            >Nombre<input
              maxlength="14"
              autocomplete="off"
              [value]="f().nombre"
              (input)="poner({ nombre: valor($event) })"
          /></label>
        </div>
        <fieldset>
          <legend>Color de sus pines</legend>
          <div class="colores">
            @for (c of colores; track c; let i = $index) {
              <button
                type="button"
                [style.background]="c"
                [attr.aria-pressed]="f().color === i"
                [attr.aria-label]="'Color ' + (i + 1) + (usan()[i] ? ', ya lo usa ' + usan()[i] : '')"
                (click)="poner({ color: i })"
              >
                {{ inicial(usan()[i]) }}
              </button>
            }
          </div>
          @if (usan()[f().color]; as quien) {
            <small>Ya lo usa {{ quien }}.</small>
          }
        </fieldset>
        <fieldset>
          <legend>Inicial o icono</legend>
          <div class="iconos">
            <button
              type="button"
              aria-label="Inicial"
              [attr.aria-pressed]="f().avatar.tipo === 'inicial'"
              (click)="poner({ avatar: { tipo: 'inicial' } })"
            >
              {{ inicial(f().nombre) || 'A' }}
            </button>
            @for (i of iconos; track i) {
              <button
                type="button"
                [attr.aria-label]="'Icono ' + i"
                [attr.aria-pressed]="esIcono(i)"
                (click)="poner({ avatar: { tipo: 'icono', icono: i } })"
              >
                {{ i }}
              </button>
            }
          </div>
        </fieldset>
        <label>O una foto<input type="file" accept="image/*" (change)="ponerFoto($event)" /></label>
        <small>La foto no sale de este móvil.</small>
        <div class="dos">
          <label>Se duerme<input type="time" [value]="f().duerme" (input)="poner({ duerme: valor($event) })" /></label>
          <label
            >Se levanta<input type="time" [value]="f().despierta" (input)="poner({ despierta: valor($event) })"
          /></label>
        </div>
        <small>Las horas de sueño ayudan a planificar tomas que no despierten.</small>
        @if (error()) {
          <p class="aviso" role="alert">{{ error() }}</p>
        }
        <button class="principal">Guardar</button>
        @if (quitable() && persona() && estado.personas().length > 1) {
          <button type="button" class="discreto" (click)="quitar()">Quitar persona, con sus medicinas y apuntes</button>
        }
      </form>
    </pt-hoja>
  `,
})
export class PtPersona {
  protected readonly estado = inject(Estado);
  private readonly mensaje = inject(Mensaje);
  /** Vacío para añadir una. */
  readonly persona = input<Persona | null>(null);
  readonly quitable = input(true);
  readonly cerrar = output<void>();

  protected readonly colores = COLORES;
  protected readonly iconos = ICONOS;
  protected readonly error = signal('');
  private guardando = false;
  protected readonly f = linkedSignal<{
    nombre: string;
    color: number;
    avatar: Avatar;
    duerme: string;
    despierta: string;
  }>(() => {
    const p = this.persona();
    return {
      nombre: p?.nombre ?? '',
      color: p?.color ?? colorLibre(untracked(this.estado.personas), COLORES.length),
      avatar: p?.avatar ?? { tipo: 'inicial' },
      duerme: textoMinuto(p?.duerme ?? 1260),
      despierta: textoMinuto(p?.despierta ?? 450),
    };
  });
  protected readonly vista = computed(() => ({ ...this.f(), nombre: this.f().nombre || 'A' }));
  private readonly otras = computed(() => this.estado.personas().filter((p) => p.id !== this.persona()?.id));
  protected readonly usan = computed(() =>
    COLORES.map((_, i) => this.otras().find((p) => p.color === i)?.nombre ?? ''),
  );

  protected readonly valor = (e: Event) => (e.target as HTMLInputElement).value;
  protected readonly inicial = (n: string) => ([...n.trim()][0] ?? '').toUpperCase();
  protected esIcono(i: string): boolean {
    const { avatar } = this.f();
    return avatar.tipo === 'icono' && avatar.icono === i;
  }
  protected poner(c: Partial<ReturnType<typeof this.f>>): void {
    this.f.update((f) => ({ ...f, ...c }));
    this.error.set('');
  }

  protected async ponerFoto(e: Event): Promise<void> {
    const campo = e.target as HTMLInputElement;
    const archivo = campo.files?.[0];
    if (!archivo) return;
    try {
      this.poner({ avatar: { tipo: 'foto', datos: await reducirFoto(archivo) } });
    } catch {
      campo.value = '';
      this.error.set('No se ha podido leer esa foto. Prueba con otra.');
    }
  }

  protected async guardar(): Promise<void> {
    const f = this.f();
    const nombre = f.nombre.trim();
    if (!nombre) return this.error.set('Escribe el nombre.');
    if (this.otras().some((p) => normal(p.nombre) === normal(nombre)))
      return this.error.set('Ya hay alguien con ese nombre.');
    if (!f.duerme || !f.despierta) return this.error.set('Escribe a qué hora se duerme y se levanta.');
    if (this.guardando) return;
    this.guardando = true;
    const minuto = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    const antes = this.persona();
    const p: Persona = {
      ...(antes ?? { ...this.estado.registro(), creada: Date.now() }),
      nombre,
      color: f.color,
      avatar: f.avatar,
      duerme: minuto(f.duerme),
      despierta: minuto(f.despierta),
    };
    const bien = await this.estado.guardarPersona(p);
    this.guardando = false;
    if (!bien) return;
    // Recién añadida queda elegida: lo siguiente suele ser ponerle su medicación
    if (!antes) void this.estado.elegir(p.id);
    this.cerrar.emit();
    this.mensaje.mostrar(antes ? 'Cambios guardados' : `${nombre} ya está en la lista`, () => this.estado.deshacer());
  }

  protected async quitar(): Promise<void> {
    const p = this.persona()!;
    if (!(await this.estado.quitarPersona(p))) return;
    this.cerrar.emit();
    this.mensaje.mostrar(`${p.nombre} ya no está, ni sus medicinas`, () => this.estado.deshacer());
  }
}
