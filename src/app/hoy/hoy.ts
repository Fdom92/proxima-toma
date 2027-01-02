import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, signal } from '@angular/core';
import { Hoja } from '../comun/hoja';
import { PtIcono } from '../comun/iconos';
import { Mensaje } from '../comun/mensaje';
import { Copia } from '../historial/copia';
import { PtHistorial } from '../historial/historial';
import { Instalacion, PtInstalar, PtNotasApp } from '../instalar/instalar';
import { PtLinea } from '../comun/linea';
import { textoToma } from '../comun/textos';
import { tocaCopia } from '../datos/copia';
import { directas } from '../dominio/apuntar';
import { textoGrados } from '../dominio/temperatura';
import { inicioDia, textoDia, textoDuracion, textoFecha, textoHora } from '../dominio/tiempo';
import { resumen } from '../dominio/tomas';
import { Medicina, Persona, Toma } from '../dominio/tipos';
import { Estado } from '../estado/estado';
import { PtAnadir } from '../anadir/anadir';
import { PtAvisosPendientes } from '../avisos/pt-avisos';
import { PtFicha } from '../ficha/ficha';
import { PtFilaPersonas } from '../personas/fila';
import { PtListaPersonas } from '../personas/lista';
import { PtPersona } from '../personas/persona';
import { PtReloj } from '../reloj/reloj';
import { PtTemperaturas } from '../temperatura/temperaturas';

@Component({
  selector: 'pt-hoy',
  imports: [
    Hoja,
    PtAnadir,
    PtFicha,
    PtAvisosPendientes,
    PtHistorial,
    PtInstalar,
    PtNotasApp,
    PtIcono,
    PtFilaPersonas,
    PtListaPersonas,
    PtPersona,
    PtLinea,
    PtReloj,
    PtTemperaturas,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="app">
      <div class="cabecera">
        <div>
          <h1>Hoy, {{ fecha() }}</h1>
          <div class="resumen">
            <p>{{ cuenta().total ? cuenta().hechas + ' de ' + cuenta().total + ' tomas hechas' : 'Sin tomas hoy' }}</p>
            @if (estado.persona(); as p) {
              <button
                type="button"
                class="discreto"
                [attr.aria-label]="'Editar a ' + p.nombre"
                (click)="persona.set({ editar: p })"
              >
                Editar
              </button>
            }
          </div>
        </div>
        <button type="button" class="redondo" aria-label="Historial" (click)="viendoHistorial.set(true)">
          <pt-icono cual="historial" />
        </button>
      </div>
      <pt-notas-app />
      <pt-avisos-pendientes />
      @if (avisarCopia()) {
        <section class="nota">
          <p>{{ textoCopia() }}</p>
          <div>
            <button type="button" (click)="copia.guardar()">Guardar una copia</button>
            <button type="button" class="discreto" (click)="estado.ajustar({ copiaPospuesta: estado.ahora() })">
              Ahora no
            </button>
          </div>
        </section>
      }
      <pt-fila-personas
        (anadir)="persona.set({})"
        (ver)="viendoPersonas.set(true)"
        (editar)="persona.set({ editar: $event })"
      />
      @if (estado.antes().length) {
        <button type="button" class="plegar antes" (click)="abrir(estado.antes())">
          <span
            ><b>{{ estado.antes().length > 1 ? 'Pendientes de otros días' : 'Pendiente de otro día' }}</b
            ><small>{{ deAntes() }}</small></span
          >
          <pt-icono cual="derecha" [tam]="18" />
        </button>
      }
      <pt-reloj
        [tomas]="estado.hoy()"
        [persona]="estado.persona()"
        [ahora]="estado.ahora()"
        (toma)="abrir($event)"
        (centro)="abrirCentro()"
        (hueco)="anadiendo.set({ minuto: $event })"
      />
      @if (manana(); as m) {
        <p class="manana">{{ m }}</p>
      }
      @if (!estado.medicinas().length) {
        <p class="manana">Añade medicación para verla en el reloj.</p>
      }
      <div class="accesos">
        <button
          type="button"
          class="plegar"
          [attr.aria-expanded]="abierto()"
          aria-controls="registro"
          (click)="plegar('registro', $event)"
        >
          <span
            ><b>Registro</b><small>{{ quedan() }}</small></span
          >
          <pt-icono cual="abajo" [tam]="18" />
        </button>
        <button
          type="button"
          class="plegar"
          [attr.aria-expanded]="abiertaTemperatura()"
          aria-controls="temperatura"
          (click)="plegar('temperatura', $event)"
        >
          <span
            ><b>Temperatura</b><small>{{ temperatura() }}</small></span
          >
          <pt-icono cual="abajo" [tam]="18" />
        </button>
      </div>
      <div id="registro" class="seccion registro" [hidden]="!abierto()">
        @for (t of estado.hoy(); track t.medicina.id + (t.apunte?.id ?? t.hora)) {
          <pt-linea [toma]="t" [rapida]="true" (abrir)="abrir([$event])" (tomada)="tomada($event)" />
        } @empty {
          <p>Aún no hay tomas hoy.</p>
        }
      </div>
      <div id="temperatura" class="seccion" [hidden]="!abiertaTemperatura()">
        @if (abiertaTemperatura()) {
          <pt-temperaturas />
        }
      </div>
      <div class="pegado" [class.sobre-lista]="abierto() || abiertaTemperatura()">
        <button type="button" class="principal" (click)="anadiendo.set({})">Añadir medicación</button>
      </div>
    </main>
    @if (instalacion.ayuda()) {
      <pt-instalar (cerrar)="instalacion.ayuda.set(false)" />
    }
    @if (viendoHistorial()) {
      <pt-historial (cerrar)="viendoHistorial.set(false)" (abrir)="abrir([$event])" />
    }
    @if (grupo(); as g) {
      <pt-hoja [titulo]="tituloGrupo(g)" (cerrar)="grupo.set(null)">
        <div>
          @for (t of g; track t.medicina.id + t.hora) {
            <pt-linea
              [toma]="t"
              [tarde]="esDeAntes(t)"
              [conDia]="esDeAntes(t)"
              [rapida]="!esDeAntes(t)"
              (abrir)="abrir([$event])"
              (tomada)="tomada($event)"
            />
          }
        </div>
        @for (j of juntas(); track j.persona.id) {
          <button type="button" class="principal" (click)="apuntarJuntas(j.tomas)">{{ j.texto }}</button>
        }
      </pt-hoja>
    }
    @if (viendoPersonas()) {
      <pt-lista-personas
        (cerrar)="viendoPersonas.set(false)"
        (anadir)="viendoPersonas.set(false); persona.set({})"
        (editar)="viendoPersonas.set(false); persona.set({ editar: $event })"
      />
    }
    @if (persona(); as p) {
      <pt-persona [persona]="p.editar ?? null" (cerrar)="persona.set(null)" />
    }
    @if (toma(); as t) {
      <pt-ficha
        [toma]="t.toma"
        [horaElegida]="t.hora"
        (cerrar)="toma.set(null)"
        (editar)="toma.set(null); anadiendo.set({ editar: $event })"
      />
    }
    @if (anadiendo(); as a) {
      <pt-anadir
        [minuto]="a.minuto"
        [editar]="a.editar"
        (cerrar)="anadiendo.set(null)"
        (apuntar)="anadiendo.set(null); toma.set($event)"
      />
    }
  `,
})
export class PtHoy {
  protected readonly estado = inject(Estado);
  protected readonly toma = signal<{ toma: Toma; hora?: number } | null>(null);
  protected readonly anadiendo = signal<{ minuto?: number; editar?: Medicina } | null>(null);
  protected readonly instalacion = inject(Instalacion);
  protected readonly viendoHistorial = signal(false);
  protected readonly copia = inject(Copia);
  protected readonly avisarCopia = computed(() => tocaCopia(this.estado.todo(), this.estado.ahora()));
  protected readonly textoCopia = computed(() => {
    const { ultimaCopia } = this.estado.ajustes();
    return ultimaCopia
      ? `Tu última copia es de hace ${textoDuracion(this.estado.ahora() - ultimaCopia)}, y has apuntado cosas desde entonces.`
      : 'Tus datos solo están en este móvil: si se pierde o se borran, no se pueden recuperar.';
  });
  private readonly mensaje = inject(Mensaje);
  private readonly injector = inject(Injector);
  private apuntando = false;
  protected readonly viendoPersonas = signal(false);
  protected readonly persona = signal<{ editar?: Persona } | null>(null);
  protected readonly grupo = signal<Toma[] | null>(null);

  protected readonly fecha = computed(() => textoFecha(this.estado.ahora()).replace(',', ''));
  protected readonly cuenta = computed(() => resumen(this.estado.hoy()));
  protected readonly abierto = computed(() => this.estado.ajustes().registroAbierto);
  protected readonly abiertaTemperatura = computed(() => this.estado.ajustes().temperaturaAbierta);
  protected readonly quedan = computed(() => {
    const { pendientes } = this.cuenta();
    if (!this.estado.hoy().length) return 'Sin tomas';
    return pendientes ? `${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}` : 'Nada pendiente';
  });
  protected readonly temperatura = computed(() => {
    const personas = this.estado.personas();
    const p = this.estado.persona() ?? (personas.length === 1 ? personas[0] : null);
    if (!p) return 'Apuntar o ver';
    const ultima = this.estado.temperaturas().find((t) => t.personaId === p.id);
    if (!ultima) return 'Sin apuntar';
    return `${textoGrados(ultima.grados)}, hace ${textoDuracion(this.estado.ahora() - ultima.hora).replace(/ h .*/, ' h')}`;
  });
  protected readonly deAntes = computed(() => {
    const [t, ...mas] = this.estado.antes();
    if (!t) return '';
    if (mas.length) return `${mas.length + 1} tomas sin apuntar`;
    const nombre = this.estado.buscarPersona(t.medicina.personaId)?.nombre;
    const ahora = this.estado.ahora();
    return `${textoToma(t, nombre, this.estado.personas().length > 1)}, ${textoDia(t.hora, ahora)} a las ${textoHora(t.hora)}`;
  });
  protected readonly manana = computed(() => {
    const t = this.estado.manana();
    if (!t) return '';
    const que = textoToma(
      t,
      this.estado.buscarPersona(t.medicina.personaId)?.nombre,
      this.estado.personas().length > 1,
    );
    return `Mañana: ${que}${t.estado === 'repetible' ? ', si hace falta, desde' : ', a'} las ${textoHora(t.hora)}.`;
  });

  /** Abre una sección y cierra la otra. Sube hasta ella: debajo del reloj casi no se vería. */
  protected plegar(cual: 'registro' | 'temperatura', e: Event): void {
    const boton = e.currentTarget as HTMLElement;
    const abrir = !(cual === 'registro' ? this.abierto() : this.abiertaTemperatura());
    void this.estado.ajustar({
      registroAbierto: abrir && cual === 'registro',
      temperaturaAbierta: abrir && cual === 'temperatura',
    });
    if (!abrir) return;
    const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    afterNextRender(() => boton.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' }), {
      injector: this.injector,
    });
  }

  protected abrir(tomas: Toma[]): void {
    this.grupo.set(tomas.length > 1 ? tomas : null);
    this.toma.set(tomas.length > 1 ? null : { toma: tomas[0] });
  }

  /** Lo pendiente que anuncia el centro del reloj. */
  protected abrirCentro(): void {
    const c = this.estado.centro();
    if (c.tipo === 'repetible') this.abrir([c.toma]);
    else if (c.tipo === 'antes') this.abrir([c.toma]);
    else if (c.tipo !== 'listo') this.abrir(this.estado.hoy().filter((t) => t.estado === 'toca'));
  }

  protected esDeAntes(t: Toma): boolean {
    return t.estado === 'toca' && t.hora < inicioDia(this.estado.ahora());
  }

  /** Tomas del grupo que se pueden apuntar de una vez: siempre de una sola persona, para no equivocarse de quién. */
  protected readonly juntas = computed(() => {
    const g = directas(this.grupo() ?? [], this.estado.ahora(), this.estado.apuntes());
    const varias = this.estado.personas().length > 1;
    return this.estado.personas().flatMap((persona) => {
      const tomas = g.filter((t) => t.medicina.personaId === persona.id);
      if (tomas.length < 2) return [];
      return [{ persona, tomas, texto: `✓ Tomadas ${tomas.length}${varias ? ` de ${persona.nombre}` : ''}` }];
    });
  });

  /** Apunta sin abrir la ficha. Si hay algo que avisar o preguntar, la abre. */
  protected tomada(t: Toma): void {
    if (directas([t], Date.now(), this.estado.apuntes()).length) void this.apuntarJuntas([t]);
    else this.abrir([t]);
  }

  protected async apuntarJuntas(tomas: Toma[]): Promise<void> {
    if (this.apuntando) return;
    this.apuntando = true;
    const hora = Date.now();
    const bien = await this.estado.apuntarVarias(tomas, hora);
    this.apuntando = false;
    if (!bien) return;
    // En la lista se quedan las que faltan
    const quedan = this.grupo()?.filter((t) => !tomas.includes(t)) ?? [];
    this.grupo.set(quedan.some((t) => t.estado === 'toca') ? quedan : null);
    const [t] = tomas;
    const nombre = this.estado.buscarPersona(t.medicina.personaId)?.nombre;
    const varias = this.estado.personas().length > 1;
    const que =
      tomas.length > 1 ? `${tomas.length} tomas${varias ? ` de ${nombre}` : ''}` : textoToma(t, nombre, varias);
    this.mensaje.mostrar(`${que}: ${tomas.length > 1 ? 'tomadas' : 'tomada'} a las ${textoHora(hora)}`, () =>
      this.estado.deshacer(),
    );
  }

  protected tituloGrupo(g: Toma[]): string {
    if (g.some((t) => this.esDeAntes(t))) return 'Pendientes de otros días';
    const [a, b] = [textoHora(g[0].hora), textoHora(g.at(-1)!.hora)];
    return a === b ? `A las ${a}` : `De ${a} a ${b}`;
  }
}
