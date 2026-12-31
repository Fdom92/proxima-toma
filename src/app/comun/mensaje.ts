import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injectable,
  signal,
  viewChild,
} from '@angular/core';

/** Mensaje breve al pie, con «Deshacer» si la acción lo permite. */
@Injectable({ providedIn: 'root' })
export class Mensaje {
  readonly actual = signal<{ texto: string; deshacer?: () => unknown } | null>(null);
  private reloj?: ReturnType<typeof setTimeout>;

  mostrar(texto: string, deshacer?: () => unknown): void {
    clearTimeout(this.reloj);
    this.actual.set({ texto, deshacer });
    this.reloj = setTimeout(() => this.actual.set(null), 6000);
  }

  cerrar(): void {
    clearTimeout(this.reloj);
    this.actual.set(null);
  }
}

@Component({
  selector: 'pt-mensaje',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p role="status" class="oculto">{{ mensaje.actual()?.texto }}</p>
    <div #caja popover="manual" class="mensaje">
      <span>{{ mensaje.actual()?.texto }}</span>
      @if (mensaje.actual()?.deshacer; as accion) {
        <button type="button" (click)="deshacer(accion)">Deshacer</button>
      }
    </div>
  `,
})
export class PtMensaje {
  protected readonly mensaje = inject(Mensaje);
  private readonly raiz: HTMLElement = inject(ElementRef).nativeElement;
  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');

  constructor() {
    // Como «popover» se ve por encima de todo. Con una hoja abierta va dentro de ella: fuera no se podría tocar
    afterRenderEffect(() => {
      const caja = this.caja().nativeElement;
      const hay = this.mensaje.actual();
      if (caja.matches(':popover-open')) caja.hidePopover();
      if (!hay) return;
      [this.raiz, ...document.querySelectorAll('dialog[open]')].at(-1)!.append(caja);
      caja.showPopover();
    });
  }

  protected deshacer(accion: () => unknown): void {
    this.mensaje.cerrar();
    accion();
  }
}
