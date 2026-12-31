import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, model } from '@angular/core';
import { colorDe, ConColor, libreHacia, minimoEntre, separar, tonoDe } from '../comun/colores';
import { Persona } from '../dominio/tipos';

const degradado = Array.from({ length: 73 }, (_, i) => `${colorDe({ color: 0, tono: (i * 5) % 360 })} ${i * 5}deg`);

/** Rueda de colores. Marca los de las demás personas y se salta los que se parecen. En el centro, lo que se le ponga. */
@Component({
  selector: 'pt-rueda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="rueda"
      tabindex="0"
      role="slider"
      aria-label="Color"
      aria-valuemin="0"
      aria-valuemax="359"
      [attr.aria-valuenow]="tono()"
      [attr.aria-valuetext]="'Tono ' + tono() + ' de 360'"
      [style.background]="fondo"
      (pointerdown)="tocar($event)"
      (pointermove)="arrastrar($event)"
      (keydown)="tecla($event)"
    >
      @for (p of otras(); track p.id) {
        <i class="ocupado" [style.transform]="sitio(tonoDe(p))"
          ><b [style.transform]="'rotate(' + -tonoDe(p) + 'deg)'">{{ inicial(p.nombre) }}</b></i
        >
      }
      <i class="mando" [style.transform]="sitio(tono())" [style.background]="color()"></i>
      <span class="centro"><ng-content /></span>
    </div>
  `,
})
export class PtRueda {
  private readonly raiz: HTMLElement = inject(ElementRef).nativeElement;
  readonly valor = model.required<ConColor>();
  readonly otras = input.required<Persona[]>();

  protected readonly fondo = `conic-gradient(${degradado.join(',')})`;
  protected readonly tonoDe = tonoDe;
  protected readonly tono = computed(() => tonoDe(this.valor()));
  protected readonly color = computed(() => colorDe(this.valor()));
  private readonly ocupados = computed(() => this.otras().map(tonoDe));
  private readonly minimo = computed(() => minimoEntre(this.otras().length));
  protected readonly inicial = (n: string) => ([...n.trim()][0] ?? '').toUpperCase();
  /** Del centro al medio del aro, que mide 28 px, en una rueda de 168. */
  protected readonly sitio = (tono: number) => `rotate(${tono}deg) translateY(-70px)`;

  protected tocar(e: PointerEvent): void {
    const r = this.caja(e);
    // Solo el aro: el centro es la muestra
    if (r.lejos < 48 || r.lejos > 92) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.poner(r.tono);
  }

  protected arrastrar(e: PointerEvent): void {
    if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) this.poner(this.caja(e).tono);
  }

  protected tecla(e: KeyboardEvent): void {
    const paso = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (!paso) return;
    e.preventDefault();
    this.valor.update((v) => ({ ...v, tono: libreHacia(this.tono(), paso, this.ocupados(), this.minimo()) }));
  }

  private poner(tono: number): void {
    this.valor.update((v) => ({ ...v, tono: separar(tono, this.ocupados(), this.minimo()) }));
  }

  private caja(e: PointerEvent): { tono: number; lejos: number } {
    const c = this.raiz.firstElementChild!.getBoundingClientRect();
    const x = e.clientX - c.left - c.width / 2;
    const y = e.clientY - c.top - c.height / 2;
    return { tono: (Math.atan2(x, -y) * 180) / Math.PI, lejos: Math.hypot(x, y) };
  }
}
