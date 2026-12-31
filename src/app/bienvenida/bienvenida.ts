import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Hoja } from '../comun/hoja';
import { Estado } from '../estado/estado';
import { Instalacion, PtPasosInstalar } from '../instalar/instalar';

/** Primera vez: enseña a instalarla antes de apuntar nada y dice lo que hay que saber. */
@Component({
  selector: 'pt-bienvenida',
  imports: [Hoja, PtPasosInstalar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (toca()) {
      @if (instalando()) {
        <pt-hoja titulo="Primero, instala la app" [fija]="true" (cerrar)="seguir.set(true)">
          <div class="cuerpo">
            <p>
              Aquí apuntas la medicación de cada uno en casa y ves en un reloj qué toca hoy. Es gratis y no hace falta
              cuenta.
            </p>
            <pt-pasos-instalar />
            <button type="button" class="discreto" (click)="seguir.set(true)">Seguir sin instalar</button>
          </div>
        </pt-hoja>
      } @else {
        <pt-hoja titulo="Antes de empezar" [fija]="true" (cerrar)="empezar()">
          <div class="cuerpo">
            <p>
              <b>Cerrada, no suena sola.</b> Al añadir una medicina puedes llevar sus avisos al calendario del móvil.
            </p>
            <p>
              <b>Los datos solo están en este móvil.</b> No los ve nadie más. Guarda una copia de vez en cuando, desde
              el historial.
            </p>
            <p>
              <b>No sustituye al médico.</b> Repite la pauta que tú escribes: no calcula dosis ni comprueba mezclas.
            </p>
            <button type="button" class="principal" (click)="empezar()">Empezar</button>
          </div>
        </pt-hoja>
      }
    }
  `,
})
export class PtBienvenida {
  private readonly estado = inject(Estado);
  private readonly instalacion = inject(Instalacion);
  /** A quien ya usa la app no se le interrumpe. */
  protected readonly toca = computed(
    () => !this.estado.ajustes().bienvenida && !this.estado.medicinas().length && !this.estado.temperaturas().length,
  );
  protected readonly seguir = signal(false);
  protected readonly instalando = computed(() => !this.instalacion.instalada() && !this.seguir());

  protected empezar(): void {
    // La oferta de instalar de Hoy ya no hace falta
    void this.estado.ajustar({ bienvenida: true, instalarVisto: true });
  }
}
