import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { normal } from '../anadir/medicinas';
import { Hoja } from '../comun/hoja';
import { PtIcono } from '../comun/iconos';
import { Persona } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { frase, PtAnillo } from './anillo';

@Component({
  selector: 'pt-lista-personas',
  imports: [Hoja, PtAnillo, PtIcono],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja titulo="Personas" (cerrar)="cerrar.emit()">
      @if (estado.personas().length > 8) {
        <label
          >Buscar<input
            type="search"
            autocomplete="off"
            [value]="texto()"
            (input)="texto.set($any($event.target).value)"
        /></label>
      }
      <div>
        @for (p of encontradas(); track p.id) {
          <div class="persona">
            <button
              type="button"
              [attr.aria-pressed]="estado.persona()?.id === p.id"
              (click)="estado.elegir(p.id); cerrar.emit()"
            >
              <pt-anillo [persona]="p" /><span
                ><b>{{ p.nombre }}</b
                ><small>{{ como(p) }}</small></span
              >
            </button>
            <button type="button" class="redondo" [attr.aria-label]="'Editar a ' + p.nombre" (click)="editar.emit(p)">
              <pt-icono cual="lapiz" [tam]="20" />
            </button>
          </div>
        } @empty {
          <p>Nadie con ese nombre.</p>
        }
      </div>
      <button type="button" class="principal" (click)="anadir.emit()">Añadir persona</button>
    </pt-hoja>
  `,
})
export class PtListaPersonas {
  protected readonly estado = inject(Estado);
  readonly cerrar = output<void>();
  readonly anadir = output<void>();
  readonly editar = output<Persona>();
  protected readonly texto = signal('');
  protected readonly encontradas = computed(() =>
    this.estado.personas().filter((p) => normal(p.nombre).includes(normal(this.texto()))),
  );
  protected como(p: Persona): string {
    return frase(this.estado, p);
  }
}
