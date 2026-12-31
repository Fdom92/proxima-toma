import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { Hoja } from '../comun/hoja';
import { encajar, Encuadre, medidas, mover, pintar, recortar } from './foto';

/** Mueve y acerca la foto dentro del círculo del avatar. */
@Component({
  selector: 'pt-recorte',
  imports: [Hoja],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pt-hoja titulo="Ajusta la foto" [fija]="true" (cerrar)="cerrar.emit()">
      <div class="cuerpo">
        <canvas
          #lienzo
          class="recorte"
          width="480"
          height="480"
          tabindex="0"
          role="img"
          aria-label="Foto. Muévela con las flechas"
          (pointerdown)="coger($event)"
          (pointermove)="arrastrar($event)"
          (pointerup)="soltar($event)"
          (pointercancel)="soltar($event)"
          (keydown)="tecla($event)"
        ></canvas>
        <small class="centrado">Arrástrala para moverla y acércala con dos dedos o con la barra.</small>
        <label
          >Acercar<input
            type="range"
            min="1"
            max="5"
            step="0.05"
            [value]="encuadre().zoom"
            (input)="acercar(+$any($event.target).value)"
        /></label>
        <button type="button" class="principal" (click)="listo.emit(hecho())">Usar esta foto</button>
      </div>
    </pt-hoja>
  `,
})
export class PtRecorte {
  readonly foto = input.required<HTMLCanvasElement>();
  readonly cerrar = output<void>();
  readonly listo = output<string>();
  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly tam = computed(() => medidas(this.foto()));
  protected readonly encuadre = linkedSignal<Encuadre>(() => {
    const { ancho, alto } = this.tam();
    return encajar(this.tam(), { x: ancho / 2, y: alto / 2, zoom: 1 });
  });
  /** Dedos sobre la foto: uno la mueve y dos, además, la acercan. */
  private readonly dedos = new Map<number, { x: number; y: number }>();

  constructor() {
    afterRenderEffect(() => pintar(this.foto(), this.encuadre(), this.lienzo().nativeElement));
  }

  protected readonly hecho = () => recortar(this.foto(), this.encuadre());

  protected acercar(zoom: number): void {
    this.encuadre.update((e) => encajar(this.tam(), { ...e, zoom }));
  }

  protected coger(e: PointerEvent): void {
    this.lienzo().nativeElement.setPointerCapture(e.pointerId);
    this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  protected arrastrar(e: PointerEvent): void {
    const antes = this.dedos.get(e.pointerId);
    if (!antes) return;
    const ahora = { x: e.clientX, y: e.clientY };
    const otro = [...this.dedos].find(([id]) => id !== e.pointerId)?.[1];
    this.dedos.set(e.pointerId, ahora);
    const caja = this.lienzo().nativeElement.clientWidth;
    // Con dos dedos se mueve lo que se mueve su punto medio
    const parte = otro ? 2 : 1;
    this.encuadre.update((x) => mover(this.tam(), x, (ahora.x - antes.x) / parte, (ahora.y - antes.y) / parte, caja));
    if (!otro) return;
    const separados = (p: { x: number; y: number }) => Math.max(20, Math.hypot(p.x - otro.x, p.y - otro.y));
    this.acercar((this.encuadre().zoom * separados(ahora)) / separados(antes));
  }

  protected soltar(e: PointerEvent): void {
    this.dedos.delete(e.pointerId);
  }

  protected tecla(e: KeyboardEvent): void {
    const paso = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!paso) return;
    e.preventDefault();
    this.encuadre.update((x) =>
      mover(this.tam(), x, paso[0] * 10, paso[1] * 10, this.lienzo().nativeElement.clientWidth),
    );
  }
}
