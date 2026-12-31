import { ChangeDetectionStrategy, Component, computed, inject, Injectable, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { filter, map, merge } from 'rxjs';
import { Hoja } from '../comun/hoja';
import { Estado } from '../estado/estado';

interface PeticionInstalar extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Instalación y versiones nuevas. */
@Injectable({ providedIn: 'root' })
export class Instalacion {
  private readonly sw = inject(SwUpdate);
  readonly peticion = signal<PeticionInstalar | null>(null);
  readonly ayuda = signal(false);
  readonly instalada = signal(
    matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone,
  );
  // Los iPad se presentan como un Mac, pero con pantalla táctil
  readonly apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  /** Hay una versión nueva lista, o la guardada se ha estropeado y hay que volver a cargarla. */
  readonly nueva = toSignal(
    merge(this.sw.versionUpdates.pipe(filter((e) => e.type === 'VERSION_READY')), this.sw.unrecoverable).pipe(
      map(() => true),
    ),
    { initialValue: false },
  );

  constructor() {
    addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.peticion.set(e as PeticionInstalar);
    });
    addEventListener('appinstalled', () => {
      this.instalada.set(true);
      this.peticion.set(null);
    });
    // Instalada puede pasar días abierta: se mira al volver a ella
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.sw.isEnabled) this.sw.checkForUpdate().catch(() => false);
    });
  }

  async instalar(): Promise<void> {
    const p = this.peticion();
    if (!p) return;
    // Solo se puede usar una vez
    this.peticion.set(null);
    await p.prompt();
    if ((await p.userChoice).outcome === 'accepted') this.instalada.set(true);
  }

  recargar(): void {
    location.reload();
  }
}

/** Notas de Hoy: versión nueva y oferta de instalar. */
@Component({
  selector: 'pt-notas-app',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (instalacion.nueva()) {
      <section class="nota">
        <p><b>Hay una versión nueva.</b> Tus datos no cambian.</p>
        <div><button type="button" (click)="instalacion.recargar()">Actualizar</button></div>
      </section>
    }
    @if (ofrecer()) {
      <section class="nota">
        <p><b>Instala Próxima toma en tu móvil.</b> Se abre como una app más, también sin conexión.</p>
        <div>
          <button type="button" (click)="visto(); instalacion.ayuda.set(true)">Ver cómo</button>
          <button type="button" class="discreto" (click)="visto()">Ahora no</button>
        </div>
      </section>
    }
  `,
})
export class PtNotasApp {
  private readonly estado = inject(Estado);
  protected readonly instalacion = inject(Instalacion);
  protected readonly ofrecer = computed(
    () => !this.instalacion.instalada() && !this.estado.ajustes().instalarVisto && this.estado.medicinas().length > 0,
  );
  protected visto(): void {
    void this.estado.ajustar({ instalarVisto: true });
  }
}

@Component({
  selector: 'pt-instalar',
  imports: [Hoja],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja titulo="Instalar la app" (cerrar)="cerrar.emit()">
      <div class="cuerpo">
        @if (instalacion.apple) {
          <ol class="pasos-instalar">
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 9H6v11h12V9h-2M12 14V3M8.500 6.500L12 3l3.500 3.500" />
              </svg>
              <span>En Safari, toca <b>Compartir</b>. Si no lo ves, está dentro del botón de los tres puntos.</span>
            </li>
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="4" width="16" height="16" rx="4" />
                <path d="M12 8v8M8 12h8" />
              </svg>
              <span>Baja y elige <b>Añadir a pantalla de inicio</b>.</span>
            </li>
            <li>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>
              <span>Toca <b>Añadir</b> y ábrela desde su icono.</span>
            </li>
          </ol>
          <p class="aviso">
            En iPhone, la app instalada puede empezar vacía, sin lo que ya has apuntado en Safari. Si tienes datos,
            guarda antes una copia en el historial e impórtala en la app instalada.
          </p>
        } @else if (instalacion.peticion()) {
          <p>Se abre como una app más, también sin conexión. Tus datos siguen siendo los mismos.</p>
          <button type="button" class="principal" (click)="instalar()">Instalar</button>
        } @else {
          <p>
            Abre el menú del navegador (los tres puntos) y elige <b>Instalar app</b> o
            <b>Añadir a pantalla de inicio</b>.
          </p>
          <p>Si no aparece, prueba con Chrome.</p>
        }
      </div>
    </pt-hoja>
  `,
})
export class PtInstalar {
  protected readonly instalacion = inject(Instalacion);
  readonly cerrar = output<void>();

  protected async instalar(): Promise<void> {
    await this.instalacion.instalar();
    this.cerrar.emit();
  }
}
