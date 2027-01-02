import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { enSueno } from '../dominio/planificar';
import { punto, sector } from './geometria';

/** Esfera de 24 horas: el día claro, el sueño oscuro y un número cada 3 horas. Va dentro de un `<svg>`. */
@Component({
  selector: 'g[ptEsfera]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'esfera' },
  template: `
    <svg:circle [attr.cx]="cx()" [attr.cy]="cy()" [attr.r]="radio()" [style.fill]="dia()" />
    <svg:path [attr.d]="noche()" [style.fill]="oscuro()" />
    @for (h of horas(); track h.h) {
      <svg:line
        [attr.x1]="h.a.x"
        [attr.y1]="h.a.y"
        [attr.x2]="h.b.x"
        [attr.y2]="h.b.y"
        [attr.stroke]="h.color"
        [attr.stroke-width]="h.h % 3 ? 1.2 : 2.5"
      />
      @if (h.h % 3 === 0) {
        <svg:text
          [attr.x]="h.n.x"
          [attr.y]="h.n.y + 5"
          text-anchor="middle"
          font-size="14"
          font-weight="500"
          [style.fill]="fuera() ? 'var(--tinta)' : h.color"
          [style.stroke]="fuera() ? 'none' : h.fondo"
          stroke-width="4"
          stroke-linejoin="round"
          paint-order="stroke"
        >
          {{ h.h }}
        </svg:text>
      }
    }
  `,
})
export class PtEsfera {
  readonly cx = input.required<number>();
  readonly cy = input.required<number>();
  readonly radio = input.required<number>();
  readonly radioNumeros = input.required<number>();
  readonly duerme = input.required<number>();
  readonly despierta = input.required<number>();
  readonly tinte = input<string | null>(null);

  protected readonly fuera = computed(() => this.radioNumeros() > this.radio());
  protected readonly dia = computed(() => (this.tinte() ? `color-mix(in srgb, ${this.tinte()} 24%, #fff)` : '#bfe6ff'));
  protected readonly oscuro = computed(() =>
    this.tinte() ? `color-mix(in srgb, ${this.tinte()} 48%, #12081f)` : '#2c2a72',
  );
  protected readonly noche = computed(() =>
    sector(this.duerme(), this.despierta(), this.radio(), this.cx(), this.cy()),
  );
  protected readonly horas = computed(() =>
    Array.from({ length: 24 }, (_, h) => {
      const noche = enSueno(h * 60, this.duerme(), this.despierta());
      const p = (r: number) => punto(h * 60, r, this.cx(), this.cy());
      return {
        h,
        a: p(this.radio() - 3),
        b: p(this.radio() - (h % 3 ? 7 : 10)),
        n: p(this.radioNumeros()),
        color: noche ? '#fff' : '#2b1240',
        /** Reborde del número: solo se nota si cae entre el día y la noche, y es lo que deja leerlo. */
        fondo: noche ? this.oscuro() : this.dia(),
      };
    }),
  );
}
