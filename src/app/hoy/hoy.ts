import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Hoja } from '../comun/hoja';
import { PtIcono } from '../comun/iconos';
import { PtLinea } from '../comun/linea';
import { textoToma } from '../comun/textos';
import { textoFecha, textoHora } from '../dominio/tiempo';
import { resumen } from '../dominio/tomas';
import { Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { PtFicha } from '../ficha/ficha';
import { PtReloj } from '../reloj/reloj';

@Component({
  selector: 'pt-hoy',
  imports: [Hoja, PtFicha, PtIcono, PtLinea, PtReloj],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="app">
      <div class="cabecera">
        <div>
          <h1>Hoy, {{ fecha() }}</h1>
          <div class="resumen">
            <p>{{ cuenta().total ? cuenta().hechas + ' de ' + cuenta().total + ' tomas hechas' : 'Sin tomas hoy' }}</p>
          </div>
        </div>
      </div>
      <pt-reloj [tomas]="estado.hoy()" [persona]="estado.persona()" [ahora]="estado.ahora()" (toma)="abrir($event)" />
      @if (manana(); as m) {
        <p class="manana">{{ m }}</p>
      }
      @if (!estado.medicinas().length) {
        <p class="manana">Añade la primera medicación para verla en el reloj.</p>
      }
      @if (estado.antes().length) {
        <section class="antes">
          <h3>Sin apuntar de antes</h3>
          @for (t of estado.antes(); track t.medicina.id + t.hora) {
            <pt-linea [toma]="t" [tarde]="true" (abrir)="abrir([$event])" />
          }
        </section>
      }
      <button
        type="button"
        class="plegar"
        [attr.aria-expanded]="abierto()"
        aria-controls="registro"
        (click)="estado.ajustar({ registroAbierto: !abierto() })"
      >
        <span
          ><b>Registro de hoy</b><small>{{ quedan() }}</small></span
        >
        <pt-icono cual="abajo" />
      </button>
      <div id="registro" class="registro" [hidden]="!abierto()">
        @for (t of estado.hoy(); track t.medicina.id + (t.apunte?.id ?? t.hora)) {
          <pt-linea [toma]="t" (abrir)="abrir([$event])" />
        } @empty {
          <p>Aún no hay tomas hoy.</p>
        }
      </div>
    </main>
    @if (grupo(); as g) {
      <pt-hoja [titulo]="tituloGrupo(g)" (cerrar)="grupo.set(null)">
        <div>
          @for (t of g; track $index) {
            <pt-linea [toma]="t" (abrir)="abrir([$event])" />
          }
        </div>
      </pt-hoja>
    }
    @if (toma(); as t) {
      <pt-ficha [toma]="t" (cerrar)="toma.set(null)" />
    }
  `,
})
export class PtHoy {
  protected readonly estado = inject(Estado);
  protected readonly toma = signal<Toma | null>(null);
  protected readonly grupo = signal<Toma[] | null>(null);

  protected readonly fecha = computed(() => textoFecha(this.estado.ahora()).replace(',', ''));
  protected readonly cuenta = computed(() => resumen(this.estado.hoy()));
  protected readonly abierto = computed(() => this.estado.ajustes().registroAbierto);
  protected readonly quedan = computed(() => {
    const { pendientes } = this.cuenta();
    if (!this.estado.hoy().length) return 'Sin tomas';
    return pendientes ? `${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}` : 'Nada pendiente';
  });
  protected readonly manana = computed(() => {
    const t = this.estado.manana();
    if (!t) return '';
    const que = textoToma(
      t,
      this.estado.buscarPersona(t.medicina.personaId)?.nombre,
      this.estado.personas().length > 1,
    );
    return `Mañana empieza con ${que}${t.estado === 'repetible' ? ', si hace falta, desde' : ', a'} las ${textoHora(t.hora)}.`;
  });

  protected abrir(tomas: Toma[]): void {
    this.grupo.set(tomas.length > 1 ? tomas : null);
    this.toma.set(tomas.length > 1 ? null : tomas[0]);
  }

  protected tituloGrupo(g: Toma[]): string {
    const [a, b] = [textoHora(g[0].hora), textoHora(g.at(-1)!.hora)];
    return a === b ? `A las ${a}` : `De ${a} a ${b}`;
  }
}
