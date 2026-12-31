import { ChangeDetectionStrategy, Component, inject, Injectable, signal } from '@angular/core';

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
    <div role="status" class="mensaje" [class.vacio]="!mensaje.actual()">
      @if (mensaje.actual(); as m) {
        <span>{{ m.texto }}</span>
        @if (m.deshacer) {
          <button type="button" (click)="deshacer(m.deshacer)">Deshacer</button>
        }
      }
    </div>
  `,
})
export class PtMensaje {
  protected readonly mensaje = inject(Mensaje);

  protected deshacer(accion: () => unknown): void {
    this.mensaje.cerrar();
    accion();
  }
}
