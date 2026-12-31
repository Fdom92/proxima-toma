import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { Hoja } from '../comun/hoja';
import { Estado } from '../estado/estado';
import { buscar, MEDICINAS, normal } from './medicinas';

/** Lista de medicinas a pantalla completa: las de casa, las habituales o lo que se escriba. */
@Component({
  selector: 'pt-selector',
  imports: [Hoja],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja titulo="¿Qué medicina?" [completa]="true" (cerrar)="cerrar.emit()">
      <div class="buscador">
        <input
          type="search"
          maxlength="40"
          autocomplete="off"
          enterkeyhint="done"
          placeholder="Busca o escribe otra"
          aria-label="Buscar o escribir una medicina"
          [value]="texto()"
          (input)="texto.set(valor($event))"
          (keydown.enter)="$event.preventDefault(); aceptar()"
        />
      </div>
      <div class="lista">
        @if (nueva() && !hay()) {
          <button type="button" class="usar" (click)="elegir.emit(nueva())">Usar «{{ nueva() }}»</button>
        }
        @if (usadas().length) {
          <h3>Usadas en casa</h3>
          <div>
            @for (u of usadas(); track u.nombre) {
              <button type="button" class="usada" (click)="elegir.emit(u.nombre)">
                {{ u.nombre }}<small>{{ u.quienes }}</small>
              </button>
            }
          </div>
        }
        @for (g of grupos(); track g.grupo) {
          <h3>{{ g.grupo }}</h3>
          <div>
            @for (n of g.nombres; track n) {
              <button type="button" (click)="elegir.emit(n)">{{ n }}</button>
            }
          </div>
        }
        @if (nueva() && hay()) {
          <button type="button" class="usar suave" (click)="elegir.emit(nueva())">Usar «{{ nueva() }}»</button>
        }
      </div>
    </pt-hoja>
  `,
})
export class PtSelector {
  private readonly estado = inject(Estado);
  readonly elegir = output<string>();
  readonly cerrar = output<void>();
  protected readonly texto = signal('');
  protected readonly valor = (e: Event) => (e.target as HTMLInputElement).value;

  private readonly deCasa = computed(() => {
    const quienes = new Map<string, Set<string>>();
    for (const m of [...this.estado.medicinas()].sort((a, b) => b.cambiado - a.cambiado)) {
      const nombre = this.estado.buscarPersona(m.personaId)?.nombre ?? '';
      quienes.set(m.nombre, (quienes.get(m.nombre) ?? new Set()).add(nombre));
    }
    return [...quienes].map(([nombre, q]) => ({
      nombre,
      quienes: this.estado.personas().length > 1 ? [...q].join(', ') : '',
    }));
  });
  protected readonly usadas = computed(() =>
    this.deCasa().filter((u) => normal(u.nombre).includes(normal(this.texto()))),
  );
  protected readonly grupos = computed(() => {
    const encontradas = new Set(buscar(this.texto()));
    const usadas = new Set(this.deCasa().map((u) => normal(u.nombre)));
    return MEDICINAS.map((g) => ({
      ...g,
      nombres: g.nombres.filter((n) => encontradas.has(n) && !usadas.has(normal(n))),
    })).filter((g) => g.nombres.length);
  });
  protected readonly hay = computed(() => this.usadas().length + this.grupos().length > 0);
  private readonly exacta = computed(() =>
    [...this.deCasa().map((u) => u.nombre), ...buscar(this.texto())].find((n) => normal(n) === normal(this.texto())),
  );
  /** Lo escrito, si no es ya una de la lista. */
  protected readonly nueva = computed(() => (this.exacta() ? '' : this.texto().trim()));

  protected aceptar(): void {
    const nombre = this.exacta() ?? this.nueva();
    if (nombre) this.elegir.emit(nombre);
  }
}
