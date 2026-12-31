import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { grafica, LIENZO, textoGrados } from '../dominio/temperatura';
import { textoDia, textoHora } from '../dominio/tiempo';
import { Temperatura } from '../dominio/tipos';
import { Estado } from '../estado/estado';

/** Evolución de la temperatura. La lista de debajo da los mismos datos en texto. */
@Component({
  selector: 'pt-grafica',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tres" role="group" aria-label="Tramo de la gráfica">
      @for (t of tramos; track t.dias) {
        <button type="button" [attr.aria-pressed]="dias() === t.dias" (click)="dias.set(t.dias)">{{ t.texto }}</button>
      }
    </div>
    @if (g().puntos.length) {
      <svg
        [attr.viewBox]="'0 0 ' + l.ancho + ' ' + l.alto"
        role="img"
        [attr.aria-label]="resumen()"
        (pointerdown)="senalar($event)"
        (pointermove)="senalar($event)"
      >
        @for (m of g().grados; track m.texto) {
          <line class="guia" [attr.x1]="l.izquierda" [attr.x2]="l.derecha" [attr.y1]="m.y" [attr.y2]="m.y" />
          <text [attr.x]="l.izquierda - 8" [attr.y]="m.y + 4" text-anchor="end">{{ m.texto }}</text>
        }
        @for (m of g().horas; track m.x) {
          <text [attr.x]="m.x" [attr.y]="l.alto - 8" text-anchor="middle">{{ m.texto }}</text>
        }
        @if (elegido(); as p) {
          <line class="cursor" [attr.x1]="p.x" [attr.x2]="p.x" [attr.y1]="l.arriba" [attr.y2]="l.abajo" />
        }
        <polyline [attr.points]="linea()" />
        @for (p of g().puntos; track p.t.id) {
          <circle [attr.cx]="p.x" [attr.cy]="p.y" [attr.r]="p === elegido() ? 6 : 4" />
        }
      </svg>
      @if (elegido(); as p) {
        <p class="centrado">
          <b>{{ texto(p.t.grados) }}</b>, {{ cuando(p.t.hora) }}
        </p>
      }
    } @else {
      <p>Sin temperaturas en este tramo.</p>
    }
  `,
})
export class PtGrafica {
  private readonly estado = inject(Estado);
  readonly mediciones = input.required<Temperatura[]>();
  protected readonly l = LIENZO;
  protected readonly tramos = [
    { dias: 1, texto: '24 horas' },
    { dias: 3, texto: '3 días' },
    { dias: 7, texto: '7 días' },
  ];
  protected readonly dias = signal(3);
  protected readonly g = computed(() => grafica(this.mediciones(), this.dias(), this.estado.ahora()));
  protected readonly linea = computed(() =>
    this.g()
      .puntos.map((p) => `${p.x},${p.y}`)
      .join(' '),
  );
  /** Al apuntar o corregir, vuelve a la última. */
  private readonly id = linkedSignal<Temperatura[], string | null>({
    source: this.mediciones,
    computation: () => null,
  });
  protected readonly elegido = computed(() => {
    const { puntos } = this.g();
    return puntos.find((p) => p.t.id === this.id()) ?? puntos.at(-1);
  });
  protected readonly resumen = computed(() => {
    const { puntos } = this.g();
    const n = puntos.length;
    const ultima = puntos.at(-1)!.t;
    return `Gráfica con ${n} ${n === 1 ? 'temperatura' : 'temperaturas'}. La última, ${textoGrados(ultima.grados)} ${this.cuando(ultima.hora)}.`;
  });
  protected readonly texto = textoGrados;
  protected cuando(t: number): string {
    return `${textoDia(t, this.estado.ahora())} a las ${textoHora(t)}`;
  }

  /** Elige la medición más cercana al dedo o al ratón. */
  protected senalar(e: PointerEvent): void {
    const caja = (e.currentTarget as SVGElement).getBoundingClientRect();
    const x = ((e.clientX - caja.left) / caja.width) * LIENZO.ancho;
    const y = ((e.clientY - caja.top) / caja.height) * LIENZO.alto;
    const lejos = (p: { x: number; y: number }) => Math.hypot(p.x - x, (p.y - y) / 4);
    this.id.set(this.g().puntos.reduce((a, b) => (lejos(b) < lejos(a) ? b : a)).t.id);
  }
}
