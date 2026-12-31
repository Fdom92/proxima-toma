import { computed, inject, Injectable, signal } from '@angular/core';
import { entregar } from '../comun/archivo';
import { avisosPuestos, estadoAvisos, EstadoAvisos, ics, nombreArchivo } from '../dominio/calendario';
import { Medicina, Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';

/** En la web avisa el calendario del móvil; una app podría poner alarmas. */
export interface Avisos {
  ofrecer(m: Medicina): Promise<void>;
  toca(t: Toma): void;
}

export interface Pendiente {
  id: string;
  /** Vacía si se borró. */
  medicina?: Medicina;
  estado: NonNullable<EstadoAvisos>;
}

@Injectable({ providedIn: 'root' })
export class AvisosCalendario implements Avisos {
  private readonly estado = inject(Estado);
  readonly oferta = signal<{ medicina: Medicina; titulo: string; texto: string; nueva: boolean } | null>(null);
  readonly sonando = signal<Toma[]>([]);

  /** Avisos del calendario que ya no valen, de cualquier persona. */
  readonly pendientes = computed<Pendiente[]>(() => {
    const [medicinas, apuntes, ahora] = [this.estado.medicinas(), this.estado.apuntes(), this.estado.ahora()];
    return Object.entries(this.estado.ajustes().avisos).flatMap(([id, puestos]) => {
      const medicina = medicinas.find((m) => m.id === id);
      const estado = estadoAvisos(puestos, medicina, apuntes, ahora);
      return estado ? [{ id, medicina, estado }] : [];
    });
  });

  async ofrecer(medicina: Medicina, titulo = 'Avisos en el calendario', texto = ''): Promise<void> {
    this.oferta.set({ medicina, titulo, texto, nueva: !!texto });
  }

  async poner(m: Medicina): Promise<boolean> {
    const persona = this.estado.buscarPersona(m.personaId);
    const ahora = Date.now();
    const puestos = avisosPuestos(m, this.estado.apuntes(), ahora);
    if (!persona || !puestos) return false;
    if (!(await entregar(ics(m, persona, this.estado.apuntes(), ahora), nombreArchivo(m, persona), 'text/calendar')))
      return false;
    await this.estado.ajustar({ avisos: { ...this.estado.ajustes().avisos, [m.id]: puestos } });
    return true;
  }

  olvidar(id: string): void {
    const { [id]: _, ...resto } = this.estado.ajustes().avisos;
    void this.estado.ajustar({ avisos: resto });
  }

  /** Con la app abierta: aviso en pantalla, sonido y vibración si el navegador deja. */
  toca(t: Toma): void {
    this.sonando.update((l) => [...l, t]);
    try {
      navigator.vibrate?.([200, 100, 200]);
      const audio = new AudioContext();
      [0, 0.25, 0.5].forEach((s) => {
        const nota = audio.createOscillator();
        const volumen = audio.createGain();
        nota.frequency.value = 880;
        volumen.gain.value = 0.2;
        nota.connect(volumen).connect(audio.destination);
        nota.start(audio.currentTime + s);
        nota.stop(audio.currentTime + s + 0.15);
      });
      setTimeout(() => void audio.close(), 2000);
    } catch {
      // Sin sonido queda el aviso en pantalla
    }
  }
}
