import { ChangeDetectionStrategy, Component, computed, effect, inject, untracked } from '@angular/core';
import { Hoja } from '../comun/hoja';
import { Mensaje } from '../comun/mensaje';
import { textoToma } from '../comun/textos';
import { DIAS_AVISOS } from '../dominio/calendario';
import { MINUTO, textoHora } from '../dominio/tiempo';
import { tomasEntre } from '../dominio/tomas';
import { Medicina, Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { AvisosCalendario, Pendiente } from './avisos';

/** Oferta de llevar los avisos al calendario y aviso al llegar la hora con la app abierta. */
@Component({
  selector: 'pt-avisos',
  imports: [Hoja],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (avisos.oferta(); as o) {
      <pt-hoja [titulo]="o.titulo" (cerrar)="avisos.oferta.set(null)">
        <div class="cuerpo">
          @if (o.texto) {
            <p>{{ o.texto }}</p>
          }
          <p>Con la app cerrada no suena nada. Para que el móvil te avise, lleva las tomas a tu calendario.</p>
          @if (limitados(o.medicina)) {
            <p>Son los próximos {{ dias }} días. Antes de que se acaben te lo recordaremos aquí.</p>
          }
          <button type="button" class="principal" (click)="poner(o.medicina)">Poner avisos en el calendario</button>
          <small>Tu calendario puede guardar una copia en la nube, según cómo lo tengas configurado.</small>
          <button type="button" (click)="avisos.oferta.set(null)">Ahora no</button>
          @if (o.nueva) {
            <button type="button" class="discreto" (click)="avisos.oferta.set(null); estado.deshacer()">
              Deshacer
            </button>
          }
        </div>
      </pt-hoja>
    }
    @if (sonando().length) {
      <div class="toca" role="alert">
        <div>
          <b>Toca ahora</b>
          @for (t of sonando(); track $index) {
            <span>{{ hora(t) }} {{ nombre(t.medicina) }}</span>
          }
        </div>
        <button type="button" (click)="avisos.sonando.set([])">Vale</button>
      </div>
    }
  `,
})
export class PtAvisos {
  protected readonly estado = inject(Estado);
  protected readonly avisos = inject(AvisosCalendario);
  private readonly mensaje = inject(Mensaje);
  protected readonly dias = DIAS_AVISOS;
  private vistoHasta = Date.now();

  /** Las que siguen sin apuntar. */
  protected readonly sonando = computed(() => {
    const [medicinas, apuntes, ahora] = [this.estado.medicinas(), this.estado.apuntes(), this.estado.ahora()];
    return this.avisos.sonando().filter((t) => {
      const m = medicinas.find((x) => x.id === t.medicina.id);
      return m && tomasEntre(m, apuntes, t.hora, t.hora + 1, ahora).some((x) => x.estado === 'toca');
    });
  });

  constructor() {
    effect(() => {
      const ahora = this.estado.ahora();
      untracked(() => {
        // Al volver a la app después de un rato, lo atrasado ya se ve en el reloj
        const desde = Math.max(this.vistoHasta, ahora - 5 * MINUTO);
        this.vistoHasta = Math.max(this.vistoHasta, ahora);
        this.estado
          .medicinas()
          .flatMap((m) => tomasEntre(m, this.estado.apuntes(), desde + 1, ahora + 1, ahora))
          .filter((t) => t.estado === 'toca')
          .forEach((t) => this.avisos.toca(t));
      });
    });
  }

  protected limitados(m: Medicina): boolean {
    const { pauta } = m.versiones.at(-1)!;
    return pauta.tipo === 'cada' && !pauta.fin;
  }
  protected nombre(m: Medicina): string {
    return textoToma(
      { medicina: m },
      this.estado.buscarPersona(m.personaId)?.nombre,
      this.estado.personas().length > 1,
    );
  }
  protected hora(t: Toma): string {
    return textoHora(t.hora);
  }
  protected async poner(m: Medicina): Promise<void> {
    if (!(await this.avisos.poner(m))) return;
    this.avisos.oferta.set(null);
    this.mensaje.mostrar('Abre el archivo con tu calendario para añadir los avisos.');
  }
}

/** Recuerda en Hoy que los avisos del calendario ya no valen. */
@Component({
  selector: 'pt-avisos-pendientes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (p of avisos.pendientes(); track p.id) {
      <section class="nota">
        @if (p.estado === 'quitar') {
          <p>
            {{ p.medicina ? nombre(p) + ' ya no se toma' : 'Has borrado una medicina' }}. Borra sus avisos del
            calendario a mano.
          </p>
        } @else if (p.estado === 'antiguos') {
          <p>
            <b>Los avisos del calendario han quedado antiguos.</b> Son los de {{ nombre(p) }}. Pon los nuevos y borra a
            mano los anteriores.
          </p>
        } @else {
          <p>Los avisos de {{ nombre(p) }} en el calendario se acaban en menos de dos días.</p>
        }
        <div>
          @if (p.estado !== 'quitar') {
            <button type="button" (click)="avisos.ofrecer(p.medicina!)">Poner los nuevos</button>
          }
          <button type="button" class="discreto" (click)="avisos.olvidar(p.id)">
            {{ p.estado === 'quitar' ? 'Hecho' : 'No hace falta' }}
          </button>
        </div>
      </section>
    }
  `,
})
export class PtAvisosPendientes {
  private readonly estado = inject(Estado);
  protected readonly avisos = inject(AvisosCalendario);
  protected nombre(p: Pendiente): string {
    const m = p.medicina!;
    return textoToma(
      { medicina: m },
      this.estado.buscarPersona(m.personaId)?.nombre,
      this.estado.personas().length > 1,
    );
  }
}
