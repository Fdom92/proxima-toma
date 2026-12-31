import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { Persona } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { comoVa, PtAnillo } from './anillo';
import { visibles } from './visibles';

/** Personas de la casa en una sola línea, sean las que sean. */
@Component({
  selector: 'pt-fila-personas',
  imports: [PtAnillo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="personas" role="group" aria-label="Persona">
      @if (varias()) {
        <button type="button" [attr.aria-pressed]="!estado.persona()" (click)="estado.elegir(null)">
          <pt-anillo [persona]="null" /><span>Todos</span>
        </button>
      }
      @for (p of fila().mostradas; track p.id) {
        <button
          type="button"
          [attr.aria-pressed]="varias() ? estado.persona()?.id === p.id : null"
          [attr.aria-label]="p.nombre + ', ' + texto(p)"
          (click)="tocar(p)"
        >
          <pt-anillo [persona]="p" /><span>{{ p.nombre }}</span>
        </button>
      }
      @if (fila().resto; as n) {
        <button
          type="button"
          [attr.aria-label]="'Ver las ' + estado.personas().length + ' personas'"
          (click)="ver.emit()"
        >
          <b class="hueco">+{{ n }}</b
          ><span>Más</span>
        </button>
      } @else {
        <button type="button" aria-label="Añadir persona" (click)="anadir.emit()">
          <b class="hueco">+</b><span>Añadir</span>
        </button>
      }
    </div>
  `,
})
export class PtFilaPersonas {
  protected readonly estado = inject(Estado);
  readonly anadir = output<void>();
  readonly ver = output<void>();
  readonly editar = output<Persona>();
  protected readonly varias = computed(() => this.estado.personas().length > 1);
  protected readonly fila = computed(() => visibles(this.estado.personas(), this.estado.persona()?.id ?? null));

  protected texto(p: Persona): string {
    return comoVa(this.estado, p).texto;
  }
  /** Con una sola persona no hay nada que filtrar: se edita. */
  protected tocar(p: Persona): void {
    if (this.varias()) void this.estado.elegir(p.id);
    else this.editar.emit(p);
  }
}
