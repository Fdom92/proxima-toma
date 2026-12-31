import { inject, Injectable } from '@angular/core';
import { entregar } from '../comun/archivo';
import { Datos } from '../datos/almacen';
import { exportar } from '../datos/copia';
import { claveLocal } from '../dominio/tiempo';
import { Estado } from '../estado/estado';

/** Copia de seguridad en un archivo. */
@Injectable({ providedIn: 'root' })
export class Copia {
  private readonly estado = inject(Estado);

  guardar(): Promise<boolean> {
    const ahora = Date.now();
    const nombre = `proxima-toma-${claveLocal(ahora).slice(0, 10)}.json`;
    return entregar(exportar(this.estado.todo(), ahora), nombre, 'application/json');
  }

  /** Los avisos del calendario son de cada móvil: no vienen con la copia. */
  sustituir(d: Datos): Promise<boolean> {
    return this.estado.sustituir({ ...d, ajustes: { ...d.ajustes, persona: null, avisos: {} } });
  }
}
