import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

/** Ventana emergente. Existe mientras se muestra: quien la usa la quita al recibir `cerrar`. */
@Component({
  selector: 'pt-hoja',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #d
      [class.completa]="completa()"
      [attr.aria-label]="titulo()"
      (cancel)="$event.preventDefault(); cerrar.emit()"
      (click)="fuera($event)"
    >
      <div class="hoja">
        <header>
          <h2 tabindex="-1" #t>{{ titulo() }}</h2>
          <button type="button" class="redondo" aria-label="Cerrar" (click)="cerrar.emit()">✕</button>
        </header>
        <ng-content />
      </div>
    </dialog>
  `,
})
export class Hoja {
  readonly titulo = input.required<string>();
  readonly completa = input(false);
  /** No se cierra al tocar fuera, para no perder lo escrito. */
  readonly fija = input(false);
  readonly cerrar = output<void>();
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('d');
  private readonly cabecera = viewChild.required<ElementRef<HTMLElement>>('t');

  constructor() {
    const antes = document.activeElement as HTMLElement | null;
    afterNextRender(() => {
      this.dialogo().nativeElement.showModal();
      this.cabecera().nativeElement.focus({ preventScroll: true });
    });
    // Al cerrar, el foco vuelve a donde estaba
    inject(DestroyRef).onDestroy(() => antes?.isConnected && antes.focus({ preventScroll: true }));
  }

  protected fuera(e: MouseEvent): void {
    if (this.fija() || e.target !== this.dialogo().nativeElement) return;
    // El margen interior también es del «dialog»: solo cierra si el toque cae fuera de su caja
    const c = this.dialogo().nativeElement.getBoundingClientRect();
    if (e.clientX < c.left || e.clientX > c.right || e.clientY < c.top || e.clientY > c.bottom) this.cerrar.emit();
  }
}
