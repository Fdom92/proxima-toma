import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { mayuscula } from '../comun/colores';
import { Hoja } from '../comun/hoja';
import { PtLinea } from '../comun/linea';
import { Mensaje } from '../comun/mensaje';
import { Datos } from '../datos/almacen';
import { leer } from '../datos/copia';
import { inicioDia, sumarDias, textoFecha } from '../dominio/tiempo';
import { Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { Instalacion } from '../instalar/instalar';
import { PtInforme } from '../informe/pt-informe';
import { Copia } from './copia';

const DIAS = 14;

/** Tomas apuntadas y sin apuntar, por días, y la copia de seguridad. */
@Component({
  selector: 'pt-historial',
  imports: [Hoja, PtInforme, PtLinea],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja
      [titulo]="'Historial' + (estado.persona() ? ' de ' + estado.persona()!.nombre : '')"
      (cerrar)="cerrar.emit()"
    >
      <button type="button" (click)="viendoInforme.set(true)">Informe para el médico</button>
      @for (d of porDias(); track d.dia) {
        <section class="dia">
          <h3>{{ d.titulo }}</h3>
          @for (t of d.tomas; track t.medicina.id + (t.apunte?.id ?? t.hora)) {
            <pt-linea [toma]="t" [tarde]="true" (abrir)="abrir.emit($event)" />
          }
        </section>
      } @empty {
        <p>{{ hayMas() ? 'Nada en los últimos ' + dias() + ' días.' : 'Aún no hay tomas apuntadas.' }}</p>
      }
      @if (hayMas()) {
        <button type="button" class="ancho" (click)="dias.set(dias() + ${DIAS})">Ver más</button>
      }
      <section class="cuerpo copia">
        <h3>Copia de seguridad</h3>
        <p>
          Tus datos solo están en este móvil. La copia lleva nombres, fotos, medicinas y temperaturas: guárdala en un
          sitio tuyo.
        </p>
        <button type="button" (click)="guardar()">Guardar una copia</button>
        <button type="button" (click)="archivo.click()">Importar una copia</button>
        <input
          #archivo
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Archivo de la copia"
          (change)="abrirCopia($event)"
        />
        @if (error()) {
          <p class="aviso" role="alert">{{ error() }}</p>
        }
        @if (!instalacion.instalada()) {
          <button type="button" class="discreto" (click)="cerrar.emit(); instalacion.ayuda.set(true)">
            Cómo instalar la app
          </button>
        }
      </section>
    </pt-hoja>
    @if (viendoInforme()) {
      <pt-informe (cerrar)="viendoInforme.set(false)" />
    }
    @if (leida(); as c) {
      <pt-hoja titulo="Importar una copia" (cerrar)="leida.set(null)">
        <div class="cuerpo">
          <p>Es del {{ fecha(c.creada) }}. Tiene {{ c.resumen }}.</p>
          <p class="aviso">Se sustituirán todos los datos de este móvil.</p>
          <button type="button" class="principal" (click)="importar(c.datos)">Importar</button>
          <button type="button" (click)="leida.set(null)">Cancelar</button>
        </div>
      </pt-hoja>
    }
  `,
})
export class PtHistorial {
  protected readonly estado = inject(Estado);
  protected readonly instalacion = inject(Instalacion);
  private readonly copia = inject(Copia);
  private readonly mensaje = inject(Mensaje);
  readonly cerrar = output<void>();
  readonly abrir = output<Toma>();

  protected readonly dias = signal(DIAS);
  protected readonly viendoInforme = signal(false);
  protected readonly error = signal('');
  protected readonly leida = signal<{ creada: number; datos: Datos; resumen: string } | null>(null);
  protected readonly fecha = textoFecha;

  protected readonly porDias = computed(() => {
    const grupos = new Map<number, Toma[]>();
    // De hoy solo lo apuntado: lo pendiente ya está en el registro
    const hoy = inicioDia(this.estado.ahora());
    for (const t of this.estado.entre(1 - this.dias(), 1).reverse()) {
      if (t.estado === 'repetible' || (!t.apunte && t.hora >= hoy)) continue;
      const dia = inicioDia(t.hora);
      grupos.set(dia, [...(grupos.get(dia) ?? []), t]);
    }
    return [...grupos].map(([dia, tomas]) => ({ dia, tomas, titulo: mayuscula(textoFecha(dia)) }));
  });
  protected readonly hayMas = computed(() => {
    const desde = sumarDias(this.estado.ahora(), 1 - this.dias());
    const ids = new Set(this.estado.filtradas().map((m) => m.id));
    return this.estado.apuntes().some((a) => ids.has(a.medicinaId) && a.hora < desde);
  });

  protected async guardar(): Promise<void> {
    if (await this.copia.guardar()) void this.estado.ajustar({ copiaAvisada: true });
  }

  protected async abrirCopia(e: Event): Promise<void> {
    const campo = e.target as HTMLInputElement;
    const archivo = campo.files?.[0];
    this.error.set('');
    if (!archivo) return;
    try {
      const { creada, datos } = leer(await archivo.text());
      const vivos = (x: { borrado?: boolean }[]) => x.filter((r) => !r.borrado).length;
      const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
      const resumen = `${cuantos(vivos(datos.personas), 'persona', 'personas')}, ${cuantos(vivos(datos.medicinas), 'medicina', 'medicinas')}, ${cuantos(vivos(datos.apuntes), 'toma apuntada', 'tomas apuntadas')} y ${cuantos(vivos(datos.temperaturas), 'temperatura', 'temperaturas')}`;
      this.leida.set({ creada, datos, resumen });
    } catch {
      this.error.set('Ese archivo no es una copia de Próxima toma, o está dañado. No se ha cambiado nada.');
    }
    // Para poder elegir otra vez el mismo archivo
    campo.value = '';
  }

  protected async importar(d: Datos): Promise<void> {
    if (!(await this.copia.sustituir(d))) return;
    this.leida.set(null);
    this.cerrar.emit();
    const avisos = Object.keys(d.ajustes.avisos).length;
    this.mensaje.mostrar(`Copia importada.${avisos ? ' Los avisos del calendario hay que ponerlos otra vez.' : ''}`);
  }
}
