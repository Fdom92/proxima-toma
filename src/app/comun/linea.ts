import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { textoDiaCorto, textoHora } from '../dominio/tiempo';
import { Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { bordeDe, colorDe } from './colores';
import { textoToma } from './textos';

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
    <button type="button" class="linea" [class.con-boton]="conBoton()" (click)="abrir.emit(toma())">
      <span class="hora"
        ><b>{{ hora() }}</b>
        @if (conDia()) {
          <small>{{ dia() }}</small>
        }
      </span>
      <i
        [class.tomada]="toma().estado === 'tomada'"
        [class.no]="toma().estado === 'no'"
        [style.color]="color()"
        [style.border-color]="borde()"
      ></i>
      <span
        ><b>{{ toma().medicina.nombre }}</b
        ><small>{{ detalle() }}</small></span
      >
      <span class="estado" [class.oculto]="conBoton()" [class.tomada]="toma().estado === 'tomada'">
        @if (toma().estado === 'toca') {
          <span class="etiqueta">{{ tarde() ? 'Sin apuntar' : 'Toca ahora' }}</span>
        } @else {
          {{ marca() }}{{ textos[toma().estado] }}
        }
      </span>
    </button>
    @if (conBoton()) {
      <button type="button" class="rapida" [attr.aria-label]="'Apuntar: ' + nombre()" (click)="tomada.emit(toma())">
        Apuntar
      </button>
    }
  `,
})
export class PtLinea {
  private readonly estado = inject(Estado);
  readonly toma = input.required<Toma>();
  readonly tarde = input(false);
  /** Dice de qué día es, si la lista no lo dice. */
  readonly conDia = input(false);
  /** Con botón para apuntarla sin abrirla. */
  readonly rapida = input(false);
  readonly abrir = output<Toma>();
  readonly tomada = output<Toma>();
  protected readonly conBoton = computed(() => this.rapida() && this.toma().estado === 'toca');
  protected readonly textos = TEXTO_ESTADO;
  private readonly persona = computed(() => this.estado.buscarPersona(this.toma().medicina.personaId));
  protected readonly nombre = computed(() =>
    textoToma(this.toma(), this.persona()?.nombre, this.estado.personas().length > 1),
  );
  protected readonly hora = computed(() => textoHora(this.toma().hora));
  protected readonly dia = computed(() => textoDiaCorto(this.toma().hora, this.estado.ahora()));
  protected readonly color = computed(() => colorDe(this.persona()));
  protected readonly borde = computed(() => bordeDe(this.color()));
  protected readonly marca = computed(() => ({ tomada: '✓ ', no: '✕ ' })[this.toma().estado as string] ?? '');
  protected readonly detalle = computed(() => {
    const t = this.toma();
    const quien = this.estado.personas().length > 1 ? this.persona()?.nombre : '';
    return [[quien, t.cantidad].filter(Boolean).join(', '), t.apunte?.nota].filter(Boolean).join('. ');
  });
}
