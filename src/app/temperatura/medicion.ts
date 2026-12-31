import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Mensaje } from '../comun/mensaje';
import { leerGrados, numeroGrados, textoGrados } from '../dominio/temperatura';
import { claveLocal } from '../dominio/tiempo';
import { Persona, Temperatura } from '../dominio/tipos';
import { Estado } from '../estado/estado';

/** Campos para apuntar una temperatura o corregir la que se pasa. */
@Component({
  selector: 'pt-medicion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="cuerpo" novalidate (submit)="$event.preventDefault(); guardar()">
      <div class="medicion">
        <label
          >Grados (°C)<input #grados inputmode="decimal" autocomplete="off" maxlength="6" placeholder="36,5"
        /></label>
        <label>Cuándo<input #cuando type="datetime-local" required /></label>
      </div>
      <label
        >Nota<input #nota maxlength="60" autocomplete="off" placeholder="Opcional. Por ejemplo, en el oído"
      /></label>
      @if (error()) {
        <p class="aviso" role="alert">{{ error() }}</p>
      }
      <button class="principal">{{ medicion() ? 'Guardar' : 'Apuntar temperatura' }}</button>
      @if (medicion(); as m) {
        <button type="button" (click)="borrar(m)">Borrar esta temperatura</button>
      }
    </form>
  `,
})
export class PtMedicion implements OnInit {
  private readonly estado = inject(Estado);
  private readonly mensaje = inject(Mensaje);
  /** null si aún no se ha elegido a nadie. */
  readonly persona = input.required<Persona | null>();
  readonly medicion = input<Temperatura>();
  readonly hecho = output<void>();

  protected readonly error = signal('');
  private readonly grados = viewChild.required<ElementRef<HTMLInputElement>>('grados');
  private readonly cuando = viewChild.required<ElementRef<HTMLInputElement>>('cuando');
  private readonly nota = viewChild.required<ElementRef<HTMLInputElement>>('nota');
  private propuesta = '';
  private guardando = false;

  ngOnInit(): void {
    this.rellenar();
  }

  /** Se escribe directamente en los campos: enlazarlos borraría una fecha a medio escribir. */
  private rellenar(): void {
    const m = this.medicion();
    this.propuesta = claveLocal(m?.hora ?? Date.now());
    this.grados().nativeElement.value = m ? numeroGrados(m.grados) : '';
    this.cuando().nativeElement.value = this.propuesta;
    this.nota().nativeElement.value = m?.nota ?? '';
  }

  protected async guardar(): Promise<void> {
    if (this.guardando) return;
    const persona = this.persona();
    if (!persona) return this.error.set('Elige de quién es.');
    const grados = leerGrados(this.grados().nativeElement.value);
    if (grados === null) return this.error.set('Escribe los grados, entre 30 y 45. Por ejemplo, 36,5.');
    const escrito = this.cuando().nativeElement.value;
    const m = this.medicion();
    // Si no se ha tocado, vale la hora exacta: la guardada o la de ahora
    const hora = escrito === this.propuesta ? (m?.hora ?? Date.now()) : new Date(escrito).getTime();
    if (!Number.isFinite(hora)) return this.error.set('Escribe el día y la hora.');
    if (hora > Date.now()) return this.error.set('Esa hora aún no ha llegado.');
    this.error.set('');
    const nota = this.nota().nativeElement.value.trim();
    const base = m ?? { ...this.estado.registro(), personaId: persona.id };
    const nueva: Temperatura = { ...base, hora, grados, nota: nota || undefined };
    const de = this.estado.personas().length > 1 ? ` de ${persona.nombre}` : '';
    await this.hacer(() => this.estado.guardarTemperatura(nueva), `Temperatura${de}: ${textoGrados(grados)}`);
  }

  protected borrar(m: Temperatura): Promise<void> {
    return this.hacer(() => this.estado.borrarTemperatura(m), 'Temperatura borrada');
  }

  private async hacer(accion: () => Promise<boolean>, texto: string): Promise<void> {
    if (this.guardando) return;
    this.guardando = true;
    const bien = await accion();
    this.guardando = false;
    if (!bien) return;
    if (!this.medicion()) this.rellenar();
    this.hecho.emit();
    this.mensaje.mostrar(texto, () => this.estado.deshacer());
  }
}
