import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PtAvisos } from './avisos/pt-avisos';
import { PtMensaje } from './comun/mensaje';
import { Estado } from './estado/estado';
import { PtBienvenida } from './bienvenida/bienvenida';
import { PtHoy } from './hoy/hoy';

@Component({
  selector: 'pt-app',
  imports: [PtHoy, PtBienvenida, PtAvisos, PtMensaje],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (estado.listo()) {
      <pt-hoy />
      <pt-avisos />
      <pt-bienvenida />
    } @else if (estado.errorCarga()) {
      <main class="app cuerpo">
        <h1>No se pueden abrir tus datos</h1>
        <p>
          El navegador no deja guardar en este móvil. Suele pasar en una ventana privada: abre la app en una normal.
        </p>
        <button type="button" class="principal" (click)="estado.cargar()">Volver a intentarlo</button>
      </main>
    }
    <pt-mensaje />
  `,
})
export class App {
  protected readonly estado = inject(Estado);

  constructor() {
    void this.estado.cargar();
  }
}
