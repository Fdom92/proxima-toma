import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  model,
} from '@angular/core';
import { colorDe } from '../comun/colores';
import { enSueno, horarioFijo, mejorInicio } from '../dominio/planificar';
import { minutoDe, textoMinuto } from '../dominio/tiempo';
import { Persona } from '../dominio/tipos';
import { PtEsfera } from '../reloj/esfera';
import { minutoEn, punto } from '../reloj/geometria';

const LADO = 360;
const C = LADO / 2;
const RADIO_PASTILLAS = 104;
const vuelta = (m: number) => ((m % 1440) + 1440) % 1440;
const aCuarto = (m: number) => vuelta(Math.round(m / 15) * 15);

/** Reloj para elegir la primera toma de «cada X horas»; las demás la siguen. */
@Component({
  selector: 'pt-planificador',
  imports: [PtEsfera],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 360 360"
      role="group"
      aria-label="Reloj para elegir la primera toma"
      (pointerdown)="coger($event)"
      (pointermove)="mover($event)"
      (pointerup)="arrastre = null"
      (pointercancel)="arrastre = null"
    >
      <g
        ptEsfera
        [cx]="180"
        [cy]="180"
        [radio]="148"
        [radioNumeros]="164"
        [duerme]="persona().duerme"
        [despierta]="persona().despierta"
        [tinte]="tinte()"
        (click)="tocar($event)"
      ></g>
      <g class="centro" text-anchor="middle" fill="#2b1240">
        <circle cx="180" cy="180" r="56" fill="#fff" />
        <text x="180" y="170" font-size="14">cada</text>
        <text x="180" y="196" font-size="24" font-weight="700">{{ horas() }} h</text>
      </g>
      @for (p of pastillas(); track p.i) {
        @if (p.i) {
          <g class="pastilla" [attr.data-i]="p.i" [attr.transform]="p.sitio">
            <circle r="40" fill="transparent" />
            <rect
              x="-34"
              y="-16"
              width="68"
              height="32"
              rx="16"
              stroke-width="3"
              [attr.fill]="color()"
              [attr.stroke]="p.duerme ? '#ffd447' : '#fff'"
            />
            <text y="6" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">{{ p.hora }}</text>
          </g>
        } @else {
          <g
            class="pastilla primera"
            data-i="0"
            tabindex="0"
            role="slider"
            aria-label="Primera toma"
            aria-valuemin="0"
            aria-valuemax="1439"
            [attr.aria-valuenow]="p.minuto"
            [attr.aria-valuetext]="p.hora"
            [attr.transform]="p.sitio"
            (keydown)="tecla($event)"
          >
            <circle r="48" fill="transparent" />
            <rect
              x="-48"
              y="-21"
              width="96"
              height="42"
              rx="21"
              stroke-width="3"
              [attr.fill]="color()"
              [attr.stroke]="p.duerme ? '#ffd447' : '#2b1240'"
            />
            <path
              d="M-35-6l-6 6 6 6M35-6l6 6-6 6"
              fill="none"
              stroke="#fff"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <text y="6" text-anchor="middle" font-size="17" font-weight="700" fill="#fff">{{ p.hora }}</text>
          </g>
        }
      }
    </svg>
    <small class="centrado">Arrastra una toma o toca una hora.</small>
    <div class="pasos">
      <button
        type="button"
        aria-label="Empezar 15 minutos antes"
        (pointerdown)="mantener(-15)"
        (pointerup)="soltar()"
        (pointerleave)="soltar()"
        (pointercancel)="soltar()"
        (contextmenu)="$event.preventDefault()"
        (click)="paso(-15)"
      >
        −
      </button>
      <label
        >Primera toma<input type="time" required [value]="textoMinuto(primera())" (change)="escribir($event)"
      /></label>
      <button
        type="button"
        aria-label="Empezar 15 minutos después"
        (pointerdown)="mantener(15)"
        (pointerup)="soltar()"
        (pointerleave)="soltar()"
        (pointercancel)="soltar()"
        (contextmenu)="$event.preventDefault()"
        (click)="paso(15)"
      >
        +
      </button>
    </div>
    <p class="centrado" aria-live="polite">
      <b>{{ veredicto() }}</b>
      @if (!fijo()) {
        Solo el primer día: cada {{ horas() }} horas, el horario cambia a diario.
      }
    </p>
    <div class="fila">
      @if (mejor(); as x) {
        <button type="button" (click)="primera.set(x.minuto)">
          Empezar a las {{ textoMinuto(x.minuto) }}: {{ x.molestan ? x.molestan + ' de noche' : 'ninguna de noche' }}
        </button>
      }
      <button type="button" (click)="primera.set(ahora())">Empiezo ahora</button>
    </div>
  `,
})
export class PtPlanificador {
  private readonly raiz: HTMLElement = inject(ElementRef).nativeElement;
  readonly primera = model.required<number>();
  readonly horas = input.required<number>();
  readonly persona = input.required<Persona>();
  readonly varias = input(false);

  protected readonly textoMinuto = textoMinuto;
  protected readonly ahora = () => minutoDe(Date.now());
  protected readonly color = computed(() => colorDe(this.persona()));
  protected readonly tinte = computed(() => (this.varias() ? this.color() : null));
  protected readonly fijo = computed(() => horarioFijo(this.horas()));
  protected arrastre: { i: number; desvio: number } | null = null;

  protected readonly pastillas = computed(() =>
    this.minutos(this.primera()).map((minuto, i) => {
      const p = punto(minuto, RADIO_PASTILLAS, C, C);
      return { i, minuto, hora: textoMinuto(minuto), sitio: `translate(${p.x} ${p.y})`, duerme: this.molesta(minuto) };
    }),
  );
  protected readonly veredicto = computed(() => {
    const n = this.cuantas(this.primera());
    const { nombre } = this.persona();
    const cuantas = n ? (n === 1 ? 'Una toma cae' : `${n} tomas caen`) : 'Ninguna toma cae';
    return `${cuantas} mientras ${nombre === 'Yo' ? 'duermes' : nombre + ' duerme'}.`;
  });
  protected readonly mejor = computed(() => {
    const { duerme, despierta } = this.persona();
    const minuto = minutoDe(mejorInicio(this.horas(), duerme, despierta, Date.now()));
    const molestan = this.cuantas(minuto);
    return molestan < this.cuantas(this.primera()) ? { minuto, molestan } : null;
  });

  private espera?: ReturnType<typeof setTimeout>;
  private repite?: ReturnType<typeof setInterval>;
  private mantenido = false;

  constructor() {
    // Con el dedo sobre una pastilla no se desplaza la página. Angular escucha en pasivo y ahí no se puede evitar
    const parar = (e: TouchEvent) => {
      if ((e.target as Element).closest('.pastilla')) e.preventDefault();
    };
    this.raiz.addEventListener('touchstart', parar, { passive: false });
    inject(DestroyRef).onDestroy(() => {
      this.raiz.removeEventListener('touchstart', parar);
      this.soltar();
    });
  }

  private minutos(primera: number): number[] {
    return Array.from({ length: Math.ceil(24 / this.horas()) }, (_, i) => vuelta(primera + i * this.horas() * 60));
  }
  private molesta(minuto: number): boolean {
    return enSueno(minuto, this.persona().duerme, this.persona().despierta);
  }
  private cuantas(primera: number): number {
    return this.minutos(primera).filter((m) => this.molesta(m)).length;
  }
  private minutoDelPuntero(e: MouseEvent): number {
    const r = this.raiz.querySelector('svg')!.getBoundingClientRect();
    const escala = LADO / r.width;
    return minutoEn((e.clientX - r.left) * escala, (e.clientY - r.top) * escala, C, C);
  }

  protected coger(e: PointerEvent): void {
    const i = (e.target as Element).closest('.pastilla')?.getAttribute('data-i');
    if (i == null) return;
    this.arrastre = { i: +i, desvio: this.minutos(this.primera())[+i] - this.minutoDelPuntero(e) };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  }
  protected mover(e: PointerEvent): void {
    if (!this.arrastre) return;
    const { i, desvio } = this.arrastre;
    this.primera.set(vuelta(aCuarto(this.minutoDelPuntero(e) + desvio) - i * this.horas() * 60));
  }
  protected tocar(e: MouseEvent): void {
    this.primera.set(aCuarto(this.minutoDelPuntero(e)));
  }
  protected tecla(e: KeyboardEvent): void {
    const n = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15 }[e.key];
    if (!n) return;
    e.preventDefault();
    this.avanzar(n);
  }
  protected escribir(e: Event): void {
    const campo = e.target as HTMLInputElement;
    if (!campo.value) return void (campo.value = textoMinuto(this.primera()));
    const [h, m] = campo.value.split(':').map(Number);
    this.primera.set(h * 60 + m);
  }

  /** Avanza al siguiente cuarto de hora en punto. */
  private avanzar(n: number): void {
    const cuartos = this.primera() / 15;
    this.primera.set(vuelta((n > 0 ? Math.floor(cuartos) + 1 : Math.ceil(cuartos) - 1) * 15));
  }
  protected paso(n: number): void {
    if (!this.mantenido) this.avanzar(n);
    this.mantenido = false;
  }
  protected mantener(n: number): void {
    this.soltar();
    this.mantenido = false;
    this.espera = setTimeout(() => {
      this.mantenido = true;
      this.repite = setInterval(() => this.avanzar(n), 120);
    }, 400);
  }
  protected soltar(): void {
    clearTimeout(this.espera);
    clearInterval(this.repite);
  }
}
