import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Avatar, Persona } from '../dominio/tipos';
import { colorDe } from './colores';

@Component({
  selector: 'pt-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.width.px]': 'tam()',
    '[style.height.px]': 'tam()',
    '[style.fontSize.px]': 'tam() * (icono() ? 0.58 : 0.5)',
    '[style.background]': 'color()',
    'aria-hidden': 'true',
  },
  template: `@if (foto(); as f) {
      <img [src]="f" alt="" />
    } @else {
      {{ icono() || inicial() }}
    }`,
})
export class PtAvatar {
  readonly persona = input.required<Pick<Persona, 'nombre' | 'color' | 'tono' | 'avatar'>>();
  readonly tam = input(38);
  protected readonly color = computed(() => colorDe(this.persona()));
  protected readonly foto = computed(() => dato(this.persona().avatar, 'foto'));
  protected readonly icono = computed(() => dato(this.persona().avatar, 'icono'));
  protected readonly inicial = computed(() => ([...this.persona().nombre.trim()][0] ?? '?').toUpperCase());
}

function dato(a: Avatar, tipo: 'foto' | 'icono'): string {
  return a.tipo === tipo ? (a.tipo === 'foto' ? a.datos : a.tipo === 'icono' ? a.icono : '') : '';
}
