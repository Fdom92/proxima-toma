import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const TRAZOS = {
  historial: 'M4 5v5h5M4.5 10a8 8 0 1 1-.4 4M12 8v4.5l3 2',
  abajo: 'M6 9l6 6 6-6',
  derecha: 'M9 6l6 6-6 6',
  lapiz: 'M4 20l1-5L16 4l4 4L9 19z',
};

@Component({
  selector: 'pt-icono',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', style: 'display:grid' },
  template: `<svg
    [attr.width]="tam()"
    [attr.height]="tam()"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path [attr.d]="trazos[cual()]" />
  </svg>`,
})
export class PtIcono {
  readonly cual = input.required<keyof typeof TRAZOS>();
  readonly tam = input(24);
  protected readonly trazos = TRAZOS;
}
