import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { bordeDe, colorDe, cortar } from '../comun/colores';
import { TEXTO_ESTADO } from '../comun/linea';
import { HORA, MINUTO, minutoDe, textoDiaCorto, textoDuracion, textoHora } from '../dominio/tiempo';
import { Persona, Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { PtEsfera } from './esfera';
import { agruparParaCaber, altoMinimo, altoPara, ANCHO, colocar, minutoEn, punto } from './geometria';

const RADIO = 92;
const CX = ANCHO / 2;

/** El reloj de hoy: cada toma, un pin con su nombre. */
@Component({
  selector: 'pt-reloj',
  imports: [PtEsfera],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--minimo]': 'minimo()' },
  template: `
    <svg [attr.viewBox]="'0 0 400 ' + alto()" role="group" aria-label="Tomas de hoy en un reloj de 24 horas">
      <g
        ptEsfera
        [cx]="CX"
        [cy]="cy()"
        [radio]="92"
        [radioNumeros]="71"
        [duerme]="dormilon().duerme"
        [despierta]="dormilon().despierta"
        [tinte]="tinte()"
        (click)="enHueco($event)"
      ></g>
      <line class="aguja fondo" [attr.x1]="CX" [attr.y1]="cy()" [attr.x2]="aguja().x" [attr.y2]="aguja().y" />
      <line class="aguja" [attr.x1]="CX" [attr.y1]="cy()" [attr.x2]="aguja().x" [attr.y2]="aguja().y" />
      @for (g of grupos(); track g.clave) {
        @for (p of g.puntas; track $index) {
          <line
            [attr.x1]="p.x"
            [attr.y1]="p.y"
            [attr.x2]="g.x"
            [attr.y2]="g.y"
            [attr.stroke]="p.color"
            stroke-width="3"
          />
          <circle
            [attr.cx]="p.x"
            [attr.cy]="p.y"
            r="4.5"
            [attr.fill]="p.fondo ?? '#fff'"
            [attr.stroke]="p.fondo ? '#fff' : p.color"
            [attr.stroke-width]="p.fondo ? 1.5 : 2.5"
          />
        }
      }
      @for (g of grupos(); track g.clave) {
        <g
          class="pin"
          tabindex="0"
          role="button"
          [attr.aria-label]="g.etiqueta"
          [attr.transform]="'translate(' + g.x + ' ' + g.y + ')'"
          (click)="toma.emit(g.tomas)"
          (keydown.enter)="toma.emit(g.tomas)"
          (keydown.space)="$event.preventDefault(); toma.emit(g.tomas)"
        >
          @if (g.toca) {
            <rect
              [attr.x]="-g.ancho / 2 - 4"
              [attr.y]="-g.alto / 2 - 4"
              [attr.width]="g.ancho + 8"
              [attr.height]="g.alto + 8"
              rx="15"
              fill="#ffd447"
            />
          }
          <rect
            class="caja"
            [attr.x]="-g.ancho / 2"
            [attr.y]="-g.alto / 2"
            [attr.width]="g.ancho"
            [attr.height]="g.alto"
            rx="11"
            [style.fill]="g.uno?.fondo ?? 'var(--tarjeta)'"
            [style.stroke]="g.uno ? borde(g.uno.color) : 'var(--tinta)'"
            stroke-width="2"
          />
          @if (g.uno; as u) {
            <text
              y="-3"
              text-anchor="middle"
              font-size="13.5"
              font-weight="700"
              [style.fill]="u.fondo ? '#fff' : 'var(--tinta)'"
            >
              {{ u.nombre }}
            </text>
            <text y="13" text-anchor="middle" font-size="13" [style.fill]="u.fondo ? '#fff' : 'var(--tinta)'">
              {{ u.pie }}
            </text>
          } @else {
            @for (f of g.franjas; track $index) {
              <rect
                [attr.x]="-g.ancho / 2 + 3"
                [attr.y]="-g.alto / 2 + 3.5 + $index * 23"
                [attr.width]="g.ancho - 6"
                height="22"
                rx="7"
                [style.fill]="f.fondo ?? 'var(--tarjeta)'"
                [style.stroke]="borde(f.color)"
                stroke-width="1.5"
              />
              <text
                [attr.x]="-g.ancho / 2 + 9"
                [attr.y]="-g.alto / 2 + 19 + $index * 23"
                [attr.font-size]="f.marcada ? 11.8 : 12.5"
                font-weight="700"
                [style.fill]="f.fondo ? '#fff' : 'var(--tinta)'"
              >
                {{ f.texto }}
              </text>
            }
          }
        </g>
      }
      <g
        class="centro medio"
        [class.pulsable]="pulsable()"
        [attr.role]="pulsable() ? 'button' : null"
        [attr.tabindex]="pulsable() ? 0 : null"
        [attr.aria-label]="pulsable() ? medio().arriba + ' ' + medio().grande + ' ' + medio().abajo : null"
        (click)="tocarCentro()"
        (keydown.enter)="tocarCentro()"
        (keydown.space)="$event.preventDefault(); tocarCentro()"
      >
        <circle [attr.cx]="CX" [attr.cy]="cy()" r="52" [attr.fill]="medio().urgente ? '#ffd447' : '#fff'" />
        <g text-anchor="middle" fill="#2b1240">
          <text [attr.x]="CX" [attr.y]="cy() - 14" font-size="13">{{ medio().arriba }}</text>
          <text
            [attr.x]="CX"
            [attr.y]="cy() + 6"
            [attr.font-size]="medio().grande.length > 7 ? 15.5 : 20"
            font-weight="700"
          >
            {{ medio().grande }}
          </text>
          <text [attr.x]="CX" [attr.y]="cy() + 24" font-size="12.5">{{ medio().abajo }}</text>
        </g>
      </g>
    </svg>
  `,
})
export class PtReloj {
  private readonly estado = inject(Estado);
  private readonly raiz: HTMLElement = inject(ElementRef).nativeElement;
  readonly tomas = input.required<Toma[]>();
  readonly persona = input.required<Persona | null>();
  readonly ahora = input.required<number>();
  readonly toma = output<Toma[]>();
  /** Minuto del día, en cuartos de hora, al tocar la esfera. */
  readonly hueco = output<number>();
  /** Se ha tocado el centro, y dice algo que se puede hacer. */
  readonly centro = output<void>();

  protected readonly CX = CX;
  protected readonly borde = bordeDe;
  /** Hueco que deja el resto de la pantalla. */
  private readonly medidas = signal({ ancho: 0, alto: 0 });
  private readonly juntas = computed(() => agruparParaCaber(this.tomas()));
  protected readonly minimo = computed(() => altoMinimo(this.juntas().length));
  protected readonly alto = computed(() => altoPara(this.medidas().ancho, this.medidas().alto, this.minimo()));
  protected readonly cy = computed(() => this.alto() / 2);
  private readonly varias = computed(() => this.estado.personas().length > 1);
  protected readonly dormilon = computed(
    () => this.persona() ?? this.estado.personas()[0] ?? { duerme: 1380, despierta: 420 },
  );
  protected readonly tinte = computed(() => (this.persona() && this.varias() ? colorDe(this.persona()) : null));
  protected readonly aguja = computed(() => punto(minutoDe(this.ahora()), RADIO + 3, CX, this.cy()));

  protected readonly grupos = computed(() => {
    const grupos = this.juntas().map((tomas) => {
      const visibles = Math.min(tomas.length, 3);
      return {
        tomas,
        visibles,
        ancho: 106,
        alto: tomas.length === 1 ? 38 : visibles * 23 + 6,
        minuto: (minutoDe(tomas[0].hora) + minutoDe(tomas.at(-1)!.hora)) / 2,
      };
    });
    const sitios = colocar(grupos, this.alto());
    return grupos.map((g, i) => ({
      ...g,
      ...sitios[i],
      clave: g.tomas.map((t) => t.medicina.id + (t.apunte?.id ?? t.hora)).join(),
      toca: g.tomas.some((t) => t.estado === 'toca'),
      etiqueta: g.tomas.map((t) => this.etiqueta(t)).join('; '),
      puntas: g.tomas.map((t) => ({
        ...punto(minutoDe(t.hora), RADIO - 4, CX, this.cy()),
        color: this.color(t),
        fondo: this.fondo(t),
      })),
      uno:
        g.tomas.length === 1
          ? {
              color: this.color(g.tomas[0]),
              fondo: this.fondo(g.tomas[0]),
              nombre: cortar(g.tomas[0].medicina.nombre, 13),
              pie: this.pie(g.tomas[0]),
            }
          : null,
      franjas: this.franjas(g.tomas, g.visibles),
    }));
  });

  protected readonly medio = computed(() => {
    const c = this.estado.centro();
    if (c.tipo === 'listo')
      return { arriba: 'por hoy', grande: this.tomas().length ? 'Todo listo' : 'Sin tomas', abajo: '', urgente: false };
    const nombre = cortar(this.varias() ? (this.quien(c.toma)?.nombre ?? '') : c.toma.medicina.nombre, 11);
    const tiempo = (ms: number) => (ms < HORA - MINUTO / 2 ? textoDuracion(ms) : textoDuracion(ms).replace(' min', ''));
    if (c.tipo === 'falta')
      return { arriba: 'faltan', grande: tiempo(c.toma.hora - this.ahora()), abajo: nombre, urgente: false };
    if (c.tipo === 'repetible') return { arriba: 'ya se puede', grande: 'repetir', abajo: nombre, urgente: false };
    const n = c.tipo === 'antes' ? 1 : this.tomas().filter((t) => t.estado === 'toca').length;
    const cuando =
      c.tipo === 'antes'
        ? `${textoDiaCorto(c.toma.hora, this.ahora())} ${textoHora(c.toma.hora)}`
        : `hace ${tiempo(this.ahora() - c.toma.hora)}`;
    return {
      arriba: n > 1 ? `${n} tomas` : cuando,
      grande: c.tipo === 'antes' ? 'Sin apuntar' : 'Toca ahora',
      abajo: n > 1 ? '' : nombre,
      urgente: true,
    };
  });

  constructor() {
    const observador = new ResizeObserver(([x]) =>
      this.medidas.set({ ancho: x.contentRect.width, alto: x.contentRect.height }),
    );
    observador.observe(this.raiz);
    inject(DestroyRef).onDestroy(() => observador.disconnect());
  }

  protected readonly pulsable = computed(() => !['listo', 'falta'].includes(this.estado.centro().tipo));
  protected tocarCentro(): void {
    if (this.pulsable()) this.centro.emit();
  }

  protected enHueco(e: MouseEvent): void {
    const svg = this.raiz.querySelector('svg')!;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    const m = minutoEn(p.x, p.y, CX, this.cy());
    this.hueco.emit((Math.round(m / 15) * 15) % 1440);
  }

  private quien(t: Toma): Persona | undefined {
    return this.estado.buscarPersona(t.medicina.personaId);
  }
  private color(t: Toma): string {
    return colorDe(this.quien(t));
  }
  /** Relleno del color de la persona si se tomó, gris si no se tomó y nada si está pendiente. */
  private fondo(t: Toma): string | null {
    return t.estado === 'tomada' ? this.color(t) : t.estado === 'no' ? '#6b6475' : null;
  }
  private marca(t: Toma): string {
    return t.estado === 'tomada' ? '✓ ' : t.estado === 'no' ? '✕ ' : '';
  }
  private pie(t: Toma): string {
    if (t.estado === 'repetible') return `desde ${textoHora(t.hora)}`;
    const quien = this.varias() && !this.persona() ? ` ${cortar(this.quien(t)?.nombre ?? '', 7)}` : '';
    return `${this.marca(t)}${textoHora(t.hora)}${quien}`;
  }
  private etiqueta(t: Toma): string {
    const de = this.varias() ? ` de ${this.quien(t)?.nombre}` : '';
    return `${t.medicina.nombre}${de}, ${textoHora(t.hora)}, ${TEXTO_ESTADO[t.estado]}`;
  }
  private franjas(
    tomas: Toma[],
    visibles: number,
  ): { color: string; fondo: string | null; texto: string; marcada: boolean }[] {
    return tomas.slice(0, visibles).map((t, k) => {
      if (tomas.length > 3 && k === 2)
        return { color: 'var(--tinta)', fondo: null, texto: `${tomas.length - 2} más`, marcada: false };
      const marca = this.marca(t);
      return {
        color: this.color(t),
        fondo: this.fondo(t),
        texto: marca + cortar(t.medicina.nombre, marca ? 11 : 12),
        marcada: !!marca,
      };
    });
  }
}
