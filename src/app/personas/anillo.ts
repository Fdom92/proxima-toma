import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { PtAvatar } from '../comun/avatar';
import { colorDe, mayuscula } from '../comun/colores';
import { textoHora } from '../dominio/tiempo';
import { sinApuntarDeAntes } from '../dominio/tomas';
import { Persona } from '../dominio/tipos';
import { Estado } from '../estado/estado';

const LARGO = 2 * Math.PI * 20;

/** Cómo lleva el día una persona, o toda la casa si es null. */
export function comoVa(estado: Estado, persona: Persona | null): { parte: number; toca: boolean; texto: string } {
  const ms = estado.medicinas().filter((m) => !persona || m.personaId === persona.id);
  const hoy = estado.entre(0, 1, ms);
  const cuentan = hoy.filter((t) => t.estado !== 'repetible');
  const hechas = cuentan.filter((t) => t.apunte).length;
  const ahora = hoy.find((t) => t.estado === 'toca');
  const luego = hoy.find((t) => t.estado === 'luego');
  const antes = sinApuntarDeAntes(ms, estado.apuntes(), estado.ahora())[0];
  const texto = ahora
    ? `toca ahora: ${ahora.medicina.nombre}`
    : antes
      ? `sin apuntar de antes: ${antes.medicina.nombre}`
      : luego
        ? `${luego.medicina.nombre} a las ${textoHora(luego.hora)}`
        : hoy.length
          ? 'nada pendiente hoy'
          : 'sin tomas hoy';
  return { parte: cuentan.length ? hechas / cuentan.length : 0, toca: !!(ahora || antes), texto };
}

/** Avatar con un anillo por la parte del día ya hecha y un punto si le toca algo. */
@Component({
  selector: 'pt-anillo',
  imports: [PtAvatar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 46 46">
      <circle cx="23" cy="23" r="20" fill="none" stroke="var(--linea)" stroke-width="3" opacity=".45" />
      @if (va().parte) {
        <circle
          cx="23"
          cy="23"
          r="20"
          fill="none"
          stroke-width="3"
          stroke-linecap="round"
          transform="rotate(-90 23 23)"
          [style.stroke]="color()"
          [attr.stroke-dasharray]="trazo()"
        />
      }
    </svg>
    @if (persona(); as p) {
      <pt-avatar [persona]="p" [tam]="33" />
    } @else {
      <span class="todos">{{ estado.personas().length }}</span>
    }
    @if (va().toca) {
      <i></i>
    }
  `,
})
export class PtAnillo {
  protected readonly estado = inject(Estado);
  readonly persona = input.required<Persona | null>();
  protected readonly va = computed(() => comoVa(this.estado, this.persona()));
  protected readonly color = computed(() => (this.persona() ? colorDe(this.persona()) : 'var(--tinta)'));
  protected readonly trazo = computed(() => `${LARGO * this.va().parte} ${LARGO}`);
}

export const frase = (estado: Estado, p: Persona): string => mayuscula(comoVa(estado, p).texto);
