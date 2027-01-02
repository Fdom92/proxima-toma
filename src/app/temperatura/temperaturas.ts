import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { mayuscula } from '../comun/colores';
import { Hoja } from '../comun/hoja';
import { textoGrados } from '../dominio/temperatura';
import { inicioDia, textoDia, textoHora } from '../dominio/tiempo';
import { Temperatura } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { PtGrafica } from './grafica';
import { PtMedicion } from './medicion';

/** Pocas al abrir, para no tener que desplazarse; las demás, con «Ver más». */
const CUANTAS = 8;
const MAS = 30;

/** Sección de temperatura de una persona: su gráfica, apuntar otra y corregir las que hay. */
@Component({
  selector: 'pt-temperaturas',
  imports: [Hoja, NgTemplateOutlet, PtGrafica, PtMedicion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #deQuien>
      @if (estado.personas().length > 1 && !estado.persona()) {
        <label
          >De quién<select (change)="elegir($event)">
            <option value="" disabled [selected]="!persona()">Elegir</option>
            @for (p of estado.personas(); track p.id) {
              <option [value]="p.id" [selected]="p.id === persona()?.id">{{ p.nombre }}</option>
            }
          </select></label
        >
      }
    </ng-template>
    <div class="cuerpo">
      <ng-container [ngTemplateOutlet]="deQuien" />
      @if (suyas().length) {
        <pt-grafica [mediciones]="suyas()" />
      }
      <button type="button" class="medir" (click)="anadiendo.set(true)">Añadir medición</button>
      @if (suyas().length) {
        <button type="button" class="discreto" (click)="viendo.set(true)">Ver y corregir las apuntadas</button>
      }
    </div>
    @if (anadiendo()) {
      <pt-hoja [titulo]="titulo()" [fija]="true" (cerrar)="anadiendo.set(false)">
        <div class="cuerpo">
          <ng-container [ngTemplateOutlet]="deQuien" />
          <pt-medicion [persona]="persona()" (hecho)="anadiendo.set(false)" />
        </div>
      </pt-hoja>
    }
    @if (viendo() && suyas().length) {
      <pt-hoja [titulo]="titulo()" (cerrar)="cerrarLista()">
        <div>
          @for (d of porDias(); track d.dia) {
            <section class="dia">
              <h3>{{ d.titulo }}</h3>
              @for (t of d.mediciones; track t.id) {
                <button type="button" class="linea temperatura" (click)="corrigiendo.set(t)">
                  <b>{{ hora(t.hora) }}</b>
                  <span>{{ t.nota }}</span>
                  <b>{{ grados(t.grados) }}</b>
                </button>
              }
            </section>
          }
          @if (suyas().length > cuantas()) {
            <button type="button" class="ancho" (click)="cuantas.set(cuantas() + ${MAS})">Ver más</button>
          }
        </div>
      </pt-hoja>
    }
    @if (corrigiendo(); as t) {
      <pt-hoja titulo="Corregir temperatura" [fija]="true" (cerrar)="corrigiendo.set(null)">
        <pt-medicion [persona]="persona()" [medicion]="t" (hecho)="corrigiendo.set(null)" />
      </pt-hoja>
    }
  `,
})
export class PtTemperaturas {
  protected readonly estado = inject(Estado);
  protected readonly anadiendo = signal(false);
  protected readonly viendo = signal(false);
  protected readonly corrigiendo = signal<Temperatura | null>(null);
  protected readonly cuantas = signal(CUANTAS);
  private readonly elegida = signal('');
  /** Viendo a «Todos» no se da a nadie por elegido, para no apuntarla a quien no es. */
  protected readonly persona = computed(() => {
    const todas = this.estado.personas();
    return (
      this.estado.persona() ?? (todas.length === 1 ? todas[0] : (this.estado.buscarPersona(this.elegida()) ?? null))
    );
  });
  protected readonly titulo = computed(() => {
    const p = this.estado.personas().length > 1 ? this.persona() : null;
    return p ? `Temperatura de ${p.nombre}` : 'Temperatura';
  });
  protected readonly suyas = computed(() =>
    this.estado.temperaturas().filter((t) => t.personaId === this.persona()?.id),
  );
  protected readonly porDias = computed(() => {
    const grupos = new Map<number, Temperatura[]>();
    for (const t of this.suyas().slice(0, this.cuantas())) {
      const dia = inicioDia(t.hora);
      grupos.set(dia, [...(grupos.get(dia) ?? []), t]);
    }
    return [...grupos].map(([dia, mediciones]) => ({
      dia,
      mediciones,
      titulo: mayuscula(textoDia(dia, this.estado.ahora())),
    }));
  });
  protected readonly hora = textoHora;
  protected readonly grados = textoGrados;

  protected cerrarLista(): void {
    this.viendo.set(false);
    this.cuantas.set(CUANTAS);
  }

  protected elegir(e: Event): void {
    this.elegida.set((e.target as HTMLSelectElement).value);
    this.cuantas.set(CUANTAS);
  }
}
