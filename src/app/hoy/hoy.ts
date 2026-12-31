import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Hoja } from '../comun/hoja';
import { PtIcono } from '../comun/iconos';
import { Copia } from '../historial/copia';
import { PtHistorial } from '../historial/historial';
import { Instalacion, PtInstalar, PtNotasApp } from '../instalar/instalar';
import { PtLinea } from '../comun/linea';
import { textoToma } from '../comun/textos';
import { tocaCopia } from '../datos/copia';
import { textoGrados } from '../dominio/temperatura';
import { textoDuracion, textoFecha, textoHora } from '../dominio/tiempo';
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
      <pt-reloj
        [tomas]="estado.hoy()"
        [persona]="estado.persona()"
        [ahora]="estado.ahora()"
        (toma)="abrir($event)"
        (hueco)="anadiendo.set({ minuto: $event })"
      />
      @if (manana(); as m) {
        <p class="manana">{{ m }}</p>
      }
      @if (!estado.medicinas().length) {
        <p class="manana">Añade medicación para verla en el reloj.</p>
      }
      @if (estado.antes().length) {
        <section class="antes">
          <h3>Sin apuntar de antes</h3>
          @for (t of estado.antes(); track t.medicina.id + t.hora) {
            <pt-linea [toma]="t" [tarde]="true" (abrir)="abrir([$event])" />
          }
        </section>
      }
      <div class="accesos">
        <button
          type="button"
          class="plegar"
          [attr.aria-expanded]="abierto()"
          aria-controls="registro"
          (click)="estado.ajustar({ registroAbierto: !abierto() })"
        >
          <span
            ><b>Registro</b><small>{{ quedan() }}</small></span
          >
          <pt-icono cual="abajo" [tam]="18" />
        </button>
        <button type="button" class="plegar" (click)="viendoTemperaturas.set(true)">
          <span
            ><b>Temperatura</b><small>{{ temperatura() }}</small></span
          >
          <pt-icono cual="derecha" [tam]="18" />
        </button>
      </div>
      <div id="registro" class="registro" [hidden]="!abierto()">
        @for (t of estado.hoy(); track t.medicina.id + (t.apunte?.id ?? t.hora)) {
          <pt-linea [toma]="t" (abrir)="abrir([$event])" />
        } @empty {
          <p>Aún no hay tomas hoy.</p>
        }
      </div>
      <button type="button" class="principal pegado" (click)="anadiendo.set({})">Añadir medicación</button>
    </main>
    @if (instalacion.ayuda()) {
      <pt-instalar (cerrar)="instalacion.ayuda.set(false)" />
    }
    @if (viendoTemperaturas()) {
      <pt-temperaturas (cerrar)="viendoTemperaturas.set(false)" />
    }
    @if (viendoHistorial()) {
      <pt-historial (cerrar)="viendoHistorial.set(false)" (abrir)="abrir([$event])" />
    }
    @if (grupo(); as g) {
      <pt-hoja [titulo]="tituloGrupo(g)" (cerrar)="grupo.set(null)">
        <div>
          @for (t of g; track $index) {
            <pt-linea [toma]="t" (abrir)="abrir([$event])" />
          }
        </div>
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
  protected readonly viendoTemperaturas = signal(false);
  protected readonly copia = inject(Copia);
  protected readonly avisarCopia = computed(() => tocaCopia(this.estado.todo(), this.estado.ahora()));
  protected readonly textoCopia = computed(() => {
    const { ultimaCopia } = this.estado.ajustes();
    return ultimaCopia
      ? `Tu última copia es de hace ${textoDuracion(this.estado.ahora() - ultimaCopia)}, y has apuntado cosas desde entonces.`
      : 'Tus datos solo están en este móvil: si se pierde o se borran, no se pueden recuperar.';
  });
  protected readonly viendoPersonas = signal(false);
  protected readonly persona = signal<{ editar?: Persona } | null>(null);
  protected readonly grupo = signal<Toma[] | null>(null);

  protected readonly fecha = computed(() => textoFecha(this.estado.ahora()).replace(',', ''));
  protected readonly cuenta = computed(() => resumen(this.estado.hoy()));
  protected readonly abierto = computed(() => this.estado.ajustes().registroAbierto);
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

  protected abrir(tomas: Toma[]): void {
    this.grupo.set(tomas.length > 1 ? tomas : null);
    this.toma.set(tomas.length > 1 ? null : { toma: tomas[0] });
  }

  protected tituloGrupo(g: Toma[]): string {
    const [a, b] = [textoHora(g[0].hora), textoHora(g.at(-1)!.hora)];
    return a === b ? `A las ${a}` : `De ${a} a ${b}`;
  }
}
