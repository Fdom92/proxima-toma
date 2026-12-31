import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { mayuscula } from '../comun/colores';
import { Hoja } from '../comun/hoja';
import { textoGrados } from '../dominio/temperatura';
import { inicioDia, textoDia, textoHora } from '../dominio/tiempo';
import { Temperatura } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { PtGrafica } from './grafica';
import { PtMedicion } from './medicion';

/** Pocas al abrir, para no tener que desplazarse; las demás, con «Ver más». */
const CUANTAS = 5;
const MAS = 30;

/** Registro de temperatura de una persona: apuntar, ver la evolución y corregir. */
@Component({
  selector: 'pt-temperaturas',
  imports: [Hoja, PtGrafica, PtMedicion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja [titulo]="titulo()" [fija]="true" (cerrar)="cerrar.emit()">
      <div class="cuerpo">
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
        <pt-medicion [persona]="persona()" />
        @if (suyas().length) {
          <pt-grafica [mediciones]="suyas()" />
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
        } @else if (persona()) {
          <p>Aún no hay temperaturas apuntadas.</p>
        }
      </div>
    </pt-hoja>
    @if (corrigiendo(); as t) {
      <pt-hoja titulo="Corregir temperatura" [fija]="true" (cerrar)="corrigiendo.set(null)">
        <pt-medicion [persona]="persona()" [medicion]="t" (hecho)="corrigiendo.set(null)" />
      </pt-hoja>
    }
  `,
})
export class PtTemperaturas {
  protected readonly estado = inject(Estado);
  readonly cerrar = output<void>();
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
    const p = this.estado.personas().length > 1 ? this.estado.persona() : null;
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

  protected elegir(e: Event): void {
    this.elegida.set((e.target as HTMLSelectElement).value);
    this.cuantas.set(CUANTAS);
  }
}
