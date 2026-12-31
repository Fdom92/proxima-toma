import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { textoHora } from '../dominio/tiempo';
import { Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { colorDe } from './colores';

export const TEXTO_ESTADO = {
  tomada: 'Tomada',
  no: 'No tomada',
  toca: 'Toca ahora',
  luego: 'Pendiente',
  repetible: 'Si hace falta',
};

/** Una toma en una lista: hora, medicina, persona y estado. */
@Component({
  selector: 'pt-linea',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="linea" (click)="abrir.emit(toma())">
      <b>{{ hora() }}</b>
      <i [style.background]="color()"></i>
      <span
        ><b>{{ toma().medicina.nombre }}</b
        ><small>{{ detalle() }}</small></span
      >
      <span class="estado">
        @if (toma().estado === 'toca') {
          <span class="etiqueta">{{ tarde() ? 'Sin apuntar' : 'Toca ahora' }}</span>
        } @else {
          {{ marca() }}{{ textos[toma().estado] }}
        }
      </span>
    </button>
  `,
})
export class PtLinea {
  private readonly estado = inject(Estado);
  readonly toma = input.required<Toma>();
  readonly tarde = input(false);
  readonly abrir = output<Toma>();
  protected readonly textos = TEXTO_ESTADO;
  private readonly persona = computed(() => this.estado.buscarPersona(this.toma().medicina.personaId));
  protected readonly hora = computed(() => textoHora(this.toma().hora));
  protected readonly color = computed(() => colorDe(this.persona()));
  protected readonly marca = computed(() => ({ tomada: '✓ ', no: '✕ ' })[this.toma().estado as string] ?? '');
  protected readonly detalle = computed(() => {
    const t = this.toma();
    const quien = this.estado.personas().length > 1 ? this.persona()?.nombre : '';
    return [[quien, t.cantidad].filter(Boolean).join(', '), t.apunte?.nota].filter(Boolean).join('. ');
  });
}
