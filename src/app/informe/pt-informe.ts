import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { entregar } from '../comun/archivo';
import { Hoja } from '../comun/hoja';
import { claveLocal } from '../dominio/tiempo';
import { Estado } from '../estado/estado';
import { crearInforme } from './informe';
import { aPdf, AVISO } from './pdf';

/** Lo apuntado de una persona, para enseñarlo o llevárselo al médico. */
@Component({
  selector: 'pt-informe',
  imports: [Hoja],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja titulo="Informe para el médico" (cerrar)="cerrar.emit()">
      <div class="cuerpo">
        @if (estado.personas().length > 1) {
          <label
            >De quién<select (change)="elegida.set(valor($event))">
              <option value="" disabled [selected]="!persona()">Elegir</option>
              @for (p of estado.personas(); track p.id) {
                <option [value]="p.id" [selected]="p.id === persona()?.id">{{ p.nombre }}</option>
              }
            </select></label
          >
        }
        <div class="tres" role="group" aria-label="Días del informe">
          @for (n of [7, 14, 30]; track n) {
            <button type="button" [attr.aria-pressed]="dias() === n" (click)="dias.set(n)">{{ n }} días</button>
          }
        </div>
        @if (informe(); as i) {
          <button type="button" class="principal" (click)="enviar()">Enviar o guardar en PDF</button>
          <small>{{ i.periodo }}. {{ aviso }}</small>
          <section class="informe">
            <h3>Pauta actual</h3>
            @for (m of i.medicinas; track $index) {
              <p>
                <b>{{ m.nombre }}.</b> {{ m.pauta }}
              </p>
            } @empty {
              <p>Sin medicación.</p>
            }
          </section>
          @for (parte of partes(); track parte.titulo) {
            <section class="informe">
              <h3>{{ parte.titulo }}</h3>
              @for (d of parte.dias; track d.titulo) {
                <h4>{{ d.titulo }}</h4>
                @for (f of d.filas; track $index) {
                  <p>
                    <b>{{ f.hora }}</b> {{ f.texto }}{{ f.estado ? '. ' + f.estado : ''
                    }}{{ f.nota ? '. ' + f.nota : '' }}
                  </p>
                }
              } @empty {
                <p>Nada apuntado en estos días.</p>
              }
            </section>
          }
        }
      </div>
    </pt-hoja>
  `,
})
export class PtInforme {
  protected readonly estado = inject(Estado);
  readonly cerrar = output<void>();
  protected readonly aviso = AVISO;
  protected readonly dias = signal(14);
  protected readonly elegida = signal(this.estado.persona()?.id ?? '');
  protected readonly persona = computed(() => {
    const todas = this.estado.personas();
    return todas.length === 1 ? todas[0] : (this.estado.buscarPersona(this.elegida()) ?? null);
  });
  protected readonly informe = computed(() => {
    const p = this.persona();
    if (!p) return null;
    const suyo = (x: { personaId: string }) => x.personaId === p.id;
    return crearInforme(
      p.nombre,
      this.estado.medicinas().filter(suyo),
      this.estado.apuntes(),
      this.estado.temperaturas().filter(suyo),
      this.dias(),
      this.estado.ahora(),
    );
  });
  protected readonly partes = computed(() => [
    { titulo: 'Tomas', dias: this.informe()?.tomas ?? [] },
    { titulo: 'Temperatura', dias: this.informe()?.temperaturas ?? [] },
  ]);
  protected readonly valor = (e: Event) => (e.target as HTMLSelectElement).value;

  protected enviar(): void {
    const nombre = `informe-${claveLocal(Date.now()).slice(0, 10)}.pdf`;
    void entregar(aPdf(this.informe()!), nombre, 'application/pdf');
  }
}
