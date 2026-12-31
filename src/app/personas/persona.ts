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
import { proponer, tonoDe } from '../comun/colores';
import { Hoja } from '../comun/hoja';
import { Mensaje } from '../comun/mensaje';
import { textoMinuto } from '../dominio/tiempo';
import { Avatar, Persona } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { abrirFoto } from './foto';
import { PtRecorte } from './recorte';
import { PtRueda } from './rueda';

const ICONOS = ['👶', '👧', '👦', '👩', '👨', '👵', '👴', '🐶', '🐱', '🦊', '🐰', '🌻'];

/** Añadir o editar a una persona. */
@Component({
  selector: 'pt-persona',
  imports: [Hoja, PtAvatar, PtRecorte, PtRueda],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja
      [fija]="true"
      [titulo]="persona() ? 'Editar a ' + persona()!.nombre : 'Añadir una persona'"
      (cerrar)="cerrar.emit()"
    >
      <form class="cuerpo" novalidate (submit)="$event.preventDefault(); guardar()">
        <label
          >Nombre<input
            maxlength="14"
            autocomplete="off"
            [value]="f().nombre"
            (input)="poner({ nombre: valor($event) })"
        /></label>
        <div class="muestra">
          <pt-rueda [valor]="f().color" (valorChange)="poner({ color: $event })" [otras]="otras()">
            <pt-avatar [persona]="vista()" [tam]="92" />
          </pt-rueda>
          <small
            >Toca la rueda para elegir su color.
            @if (otras().length) {
              Las letras son los que ya usan otros: se saltan solos.
            }
          </small>
        </div>
        <fieldset>
          <legend>En el círculo</legend>
          <div class="tres">
            @for (m of modos; track m.tipo) {
              <button type="button" [attr.aria-pressed]="f().modo === m.tipo" (click)="poner({ modo: m.tipo })">
                {{ m.texto }}
              </button>
            }
          </div>
        </fieldset>
        @if (f().modo === 'icono') {
          <div class="iconos" role="group" aria-label="Icono">
            @for (i of iconos; track i) {
              <button
                type="button"
                [attr.aria-label]="'Icono ' + i"
                [attr.aria-pressed]="f().icono === i"
                (click)="poner({ icono: i })"
              >
                {{ i }}
              </button>
            }
          </div>
        }
        @if (f().modo === 'foto') {
          <div class="fila">
            <button type="button" (click)="archivo.click()">{{ f().foto ? 'Cambiar foto' : 'Elegir foto' }}</button>
            @if (abierta()) {
              <button type="button" (click)="ajustando.set(true)">Ajustar</button>
            }
          </div>
          <small>La foto no sale de este móvil.</small>
        }
        <input #archivo type="file" accept="image/*" hidden aria-label="Foto" (change)="abrir($event)" />
        <div class="dos">
          <label>Se duerme<input type="time" [value]="f().duerme" (input)="poner({ duerme: valor($event) })" /></label>
          <label
            >Se levanta<input type="time" [value]="f().despierta" (input)="poner({ despierta: valor($event) })"
          /></label>
        </div>
        <small>Las horas de sueño ayudan a planificar tomas que no despierten.</small>
        <div class="abajo cuerpo">
          @if (error()) {
            <p class="aviso" role="alert">{{ error() }}</p>
          }
          <button class="principal">Guardar</button>
        </div>
        @if (quitable() && persona() && estado.personas().length > 1) {
          <button type="button" class="discreto" (click)="quitar()">Quitar persona, con sus medicinas y apuntes</button>
        }
      </form>
    </pt-hoja>
    @if (ajustando() && abierta(); as foto) {
      <pt-recorte
        [foto]="foto"
        (cerrar)="ajustando.set(false)"
        (listo)="poner({ foto: $event }); ajustando.set(false)"
      />
    }
  `,
})
export class PtPersona {
  protected readonly estado = inject(Estado);
  private readonly mensaje = inject(Mensaje);
  /** Vacío para añadir una. */
  readonly persona = input<Persona | null>(null);
  readonly quitable = input(true);
  readonly cerrar = output<void>();

  protected readonly modos: { tipo: Avatar['tipo']; texto: string }[] = [
    { tipo: 'inicial', texto: 'Inicial' },
    { tipo: 'icono', texto: 'Icono' },
    { tipo: 'foto', texto: 'Foto' },
  ];
  protected readonly iconos = ICONOS;
  protected readonly error = signal('');
  private guardando = false;
  /** Foto elegida ahora, entera, para poder volver a ajustarla. */
  protected readonly abierta = signal<HTMLCanvasElement | null>(null);
  protected readonly ajustando = signal(false);
  protected readonly otras = computed(() => this.estado.personas().filter((p) => p.id !== this.persona()?.id));
  protected readonly f = linkedSignal(() => {
    const p = this.persona();
    const a = p?.avatar;
    return {
      nombre: p?.nombre ?? '',
      color: p ? { color: p.color, tono: p.tono } : proponer(untracked(this.estado.personas).map(tonoDe)),
      // Solo se guarda lo del modo elegido; lo demás se recuerda por si se vuelve a él
      modo: a?.tipo ?? ('inicial' as Avatar['tipo']),
      icono: a?.tipo === 'icono' ? a.icono : ICONOS[0],
      foto: a?.tipo === 'foto' ? a.datos : '',
      duerme: textoMinuto(p?.duerme ?? 1260),
      despierta: textoMinuto(p?.despierta ?? 450),
    };
  });
  private readonly avatar = computed<Avatar>(() => {
    const { modo, icono, foto } = this.f();
    if (modo === 'icono') return { tipo: 'icono', icono };
    return modo === 'foto' && foto ? { tipo: 'foto', datos: foto } : { tipo: 'inicial' };
  });
  protected readonly vista = computed(() => ({
    ...this.f().color,
    avatar: this.avatar(),
    nombre: this.f().nombre || 'A',
  }));

  protected readonly valor = (e: Event) => (e.target as HTMLInputElement).value;
  protected poner(c: Partial<ReturnType<typeof this.f>>): void {
    this.f.update((f) => ({ ...f, ...c }));
    this.error.set('');
  }

  protected async abrir(e: Event): Promise<void> {
    const campo = e.target as HTMLInputElement;
    const archivo = campo.files?.[0];
    if (!archivo) return;
    try {
      this.abierta.set(await abrirFoto(archivo));
      this.ajustando.set(true);
      this.error.set('');
    } catch {
      this.error.set('No se ha podido leer esa foto. Prueba con otra.');
    }
    // Para poder elegir otra vez el mismo archivo
    campo.value = '';
  }

  protected async guardar(): Promise<void> {
    const f = this.f();
    const nombre = f.nombre.trim();
    if (!nombre) return this.error.set('Escribe el nombre.');
    if (this.otras().some((p) => normal(p.nombre) === normal(nombre)))
      return this.error.set('Ya hay alguien con ese nombre.');
    if (f.modo === 'foto' && !f.foto) return this.error.set('Elige una foto, o usa la inicial o un icono.');
    if (!f.duerme || !f.despierta) return this.error.set('Escribe a qué hora se duerme y se levanta.');
    if (this.guardando) return;
    this.guardando = true;
    const minuto = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    const antes = this.persona();
    const p: Persona = {
      ...(antes ?? { ...this.estado.registro(), creada: Date.now() }),
      nombre,
      ...f.color,
      avatar: this.avatar(),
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
